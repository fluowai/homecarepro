import express from "express";
import crypto from "crypto";
import { SupabaseClient } from "@supabase/supabase-js";
import { logEvent } from "../app";

type NormalizedStatus = "QUEUED" | "PROCESSING" | "SENT" | "DELIVERED" | "READ" | "FAILED" | "UNKNOWN";

type NormalizedEvent = {
  event: "MESSAGE_RECEIVED" | "MESSAGE_SENT" | "MESSAGE_DELIVERED" | "MESSAGE_READ" | "MESSAGE_FAILED" | "SESSION_CONNECTED" | "SESSION_DISCONNECTED" | "SESSION_FAILED";
  instanceName: string;
  messageId?: string;
  phone?: string;
  text?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  direction?: "INBOUND" | "OUTBOUND";
  status?: NormalizedStatus;
  raw?: unknown;
};

function timingSafeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function normalizePhone(value: unknown) {
  return String(value || "").replace(/\D/g, "");
}

function normalizeStatus(value: unknown): NormalizedStatus {
  const v = String(value || "").toUpperCase();
  if (["QUEUED", "PENDING"].includes(v)) return "QUEUED";
  if (["PROCESSING"].includes(v)) return "PROCESSING";
  if (["SENT", "SERVER"].includes(v)) return "SENT";
  if (["DELIVERED", "DEVICE"].includes(v)) return "DELIVERED";
  if (["READ", "PLAYED", "SEEN"].includes(v)) return "READ";
  if (["FAILED", "ERROR", "REJECTED"].includes(v)) return "FAILED";
  return "UNKNOWN";
}

function asText(payload: any): string {
  return String(
    payload?.text ||
    payload?.body ||
    payload?.message?.conversation ||
    payload?.message?.extendedTextMessage?.text ||
    payload?.payload?.body ||
    payload?._data?.body ||
    ""
  ).trim();
}

export function normalizeWhatsAppWebhook(payload: any): NormalizedEvent | null {
  const p = payload || {};
  const eventName = String(p.event || p.type || p.action || "").toLowerCase();
  const instanceName = String(p.session || p.instance || p.instanceName || p.data?.instance || p.data?.session || "").trim();
  if (!instanceName) return null;

  // WAHA-style
  if (eventName.includes("message") || p.payload?.id || p.data?.messages?.[0]?.key?.id) {
    const msg = p.payload || p.data?.messages?.[0] || p;
    const messageId = String(msg?.id || msg?.key?.id || p.id || "").trim();
    const fromMe = Boolean(msg?.fromMe ?? msg?.key?.fromMe);
    const phone = normalizePhone(msg?.from || msg?.to || msg?.chatId || msg?.key?.remoteJid || p.from || p.to);
    const status = normalizeStatus(msg?.ackName || msg?.status || p.status);
    const failed = eventName.includes("fail") || status === "FAILED";
    const delivered = eventName.includes("delivered") || status === "DELIVERED";
    const read = eventName.includes("read") || status === "READ";
    const sent = eventName.includes("sent") || fromMe;
    let event: NormalizedEvent["event"] = fromMe ? "MESSAGE_SENT" : "MESSAGE_RECEIVED";
    if (failed) event = "MESSAGE_FAILED";
    else if (read) event = "MESSAGE_READ";
    else if (delivered) event = "MESSAGE_DELIVERED";
    else if (sent && eventName.includes("ack")) event = "MESSAGE_SENT";
    return {
      event,
      instanceName,
      messageId: messageId || undefined,
      phone: phone || undefined,
      text: asText(p) || undefined,
      mediaUrl: msg?.mediaUrl || msg?.media?.url || p.mediaUrl || undefined,
      mediaMimeType: msg?.mimetype || msg?.media?.mimetype || p.mediaMimetype || undefined,
      direction: fromMe ? "OUTBOUND" : "INBOUND",
      status: failed ? "FAILED" : read ? "READ" : delivered ? "DELIVERED" : sent ? "SENT" : "DELIVERED",
      raw: payload,
    };
  }

  if (eventName.includes("session.status") || eventName.includes("connection") || eventName.includes("state")) {
    const state = String(p.payload?.status || p.status || p.state || "").toUpperCase();
    if (["WORKING", "CONNECTED", "OPEN", "READY"].some(s => state.includes(s))) return { event: "SESSION_CONNECTED", instanceName, raw: payload };
    if (["FAILED", "ERROR"].some(s => state.includes(s))) return { event: "SESSION_FAILED", instanceName, raw: payload };
    if (["STOPPED", "CLOSED", "DISCONNECTED", "LOGOUT"].some(s => state.includes(s))) return { event: "SESSION_DISCONNECTED", instanceName, raw: payload };
  }

  return null;
}

export function createWhatsAppRouter(supabaseAdmin: SupabaseClient, requireAuth: any) {
  const router = express.Router();
  const wahaUrl = (process.env.WAHA_URL || process.env.WHATSAPP_API_URL || process.env.WHATSMEOW_URL || "http://waha:3000").replace(/\/$/, "");
  const wahaApiKey = process.env.WAHA_API_KEY || process.env.WHATSAPP_API_KEY || process.env.WHATSMEOW_API_KEY || "";
  const webhookSecret = process.env.WAHA_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_SECRET || process.env.WHATSMEOW_WEBHOOK_KEY || "";
  const providerName = (process.env.WHATSAPP_PROVIDER || (process.env.WAHA_URL ? "waha" : "whatsmeow")).toLowerCase();
  const seenWebhookIds = new Set<string>();

  async function getProfile(userId: string) {
    const { data } = await supabaseAdmin.from("user_profiles").select("tenant_id, role").eq("id", userId).maybeSingle();
    return data as { tenant_id: string; role: string } | null;
  }

  async function getOwnedInstance(instanceName: string, tenantId: string) {
    const { data, error } = await supabaseAdmin
      .from("whatsapp_instances")
      .select("id, tenant_id, instance_name, status")
      .eq("instance_name", instanceName)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function callProvider(path: string, options: RequestInit = {}) {
    if (!wahaApiKey) throw new Error("Provedor WhatsApp não configurado no servidor.");
    const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as Record<string, string> || {}) };
    // WAHA uses X-Api-Key; WhatsMeow legacy used X-API-Key.
    headers["X-Api-Key"] = wahaApiKey;
    headers["X-API-Key"] = wahaApiKey;
    return fetch(`${wahaUrl}${path}`, { ...options, headers });
  }

  function assertWebhookAuth(req: express.Request) {
    if (!webhookSecret) {
      if ((process.env.NODE_ENV || "").toLowerCase() === "production") {
        const err: any = new Error("Webhook WhatsApp não autenticado.");
        err.status = 503;
        throw err;
      }
      return; // non-prod fallback for local/dev only
    }
    const candidates = [
      req.header("x-webhook-secret"),
      req.header("x-wa-webhook-secret"),
      req.header("x-whatsmeow-key"),
      req.header("x-api-key"),
    ].filter(Boolean) as string[];
    const ok = candidates.some(c => timingSafeEqual(c, webhookSecret));
    if (!ok) {
      const err: any = new Error("Webhook não autorizado.");
      err.status = 401;
      throw err;
    }
  }

  async function registerWebhookEvent(eventId: string, instanceName: string, event: string) {
    if (!eventId) return false;
    if (seenWebhookIds.has(eventId)) return true;
    seenWebhookIds.add(eventId);
    if (seenWebhookIds.size > 5000) {
      const first = seenWebhookIds.values().next().value;
      if (first) seenWebhookIds.delete(first);
    }
    try {
      const { error } = await supabaseAdmin.from("whatsapp_webhook_events").insert({
        event_id: eventId,
        instance_name: instanceName,
        event_type: event,
        received_at: new Date().toISOString(),
      });
      if (error) {
        // duplicate means already processed
        if (String(error.code) === "23505") return true;
      }
    } catch {
      // table may not exist yet; in-memory dedupe still protects current process
    }
    return false;
  }

  router.get("/provider", requireAuth, async (_req, res) => {
    res.json({ provider: providerName, configured: Boolean(wahaApiKey), waha: providerName === "waha" });
  });

  router.post("/webhook", async (req, res) => {
    try {
      assertWebhookAuth(req);
      const payload = req.body || {};
      const normalized = normalizeWhatsAppWebhook(payload);
      if (!normalized) return res.json({ success: true, ignored: true });

      const eventId = String(payload.id || payload.eventId || payload?.payload?.id || payload?.data?.messages?.[0]?.key?.id || crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex"));
      const duplicate = await registerWebhookEvent(eventId, normalized.instanceName, normalized.event);
      if (duplicate) return res.json({ success: true, duplicate: true });

      const { data: instance } = await supabaseAdmin
        .from("whatsapp_instances")
        .select("id, tenant_id")
        .eq("instance_name", normalized.instanceName)
        .maybeSingle();
      if (!instance) return res.status(404).json({ error: "Instância não encontrada." });

      if (normalized.event.startsWith("SESSION_")) {
        const status = normalized.event === "SESSION_CONNECTED" ? "open" : normalized.event === "SESSION_FAILED" ? "error" : "disconnected";
        await supabaseAdmin.from("whatsapp_instances").update({ status, updated_at: new Date().toISOString() }).eq("id", instance.id);
        return res.json({ success: true });
      }

      const phone = normalizePhone(normalized.phone);
      if (!phone) return res.json({ success: true, ignored: true });

      const { data: contact, error: contactError } = await supabaseAdmin
        .from("whatsapp_contacts")
        .upsert({ tenant_id: instance.tenant_id, phone, profile_name: payload?.payload?.fromMe ? null : (payload?.payload?._data?.notifyName || payload?.pushName || null), updated_at: new Date().toISOString() }, { onConflict: "tenant_id,phone" })
        .select("id")
        .single();
      if (contactError || !contact) throw contactError || new Error("Contato não criado.");

      const direction = normalized.direction || "INBOUND";
      const status = normalized.status || (direction === "OUTBOUND" ? "SENT" : "DELIVERED");
      const messageId = normalized.messageId || eventId;
      const content = normalized.text || (normalized.mediaUrl ? "[mídia]" : "");

      const { data: existingMsg } = await supabaseAdmin.from("whatsapp_messages").select("id").eq("tenant_id", instance.tenant_id).eq("message_id", messageId).maybeSingle();
      let insertedId = existingMsg?.id;
      if (!existingMsg) {
        const { data: inserted, error: messageError } = await supabaseAdmin.from("whatsapp_messages").insert({
          tenant_id: instance.tenant_id,
          instance_id: instance.id,
          contact_id: contact.id,
          message_id: messageId,
          direction,
          message_type: normalized.mediaUrl ? "media" : "text",
          content,
          media_url: normalized.mediaUrl || null,
          media_mimetype: normalized.mediaMimeType || null,
          status,
        }).select("id").single();
        if (messageError) throw messageError;
        insertedId = inserted.id;
      } else {
        await supabaseAdmin.from("whatsapp_messages").update({ status, content: content || undefined, media_url: normalized.mediaUrl || undefined, updated_at: new Date().toISOString() }).eq("id", existingMsg.id);
      }

      const unreadInc = direction === "INBOUND" ? 1 : 0;
      const { data: thread } = await supabaseAdmin.from("whatsapp_threads").select("id, unread_count").eq("tenant_id", instance.tenant_id).eq("contact_id", contact.id).maybeSingle();
      if (thread) {
        await supabaseAdmin.from("whatsapp_threads").update({
          last_message_id: insertedId,
          last_message_time: new Date().toISOString(),
          unread_count: direction === "INBOUND" ? (Number(thread.unread_count || 0) + unreadInc) : Number(thread.unread_count || 0),
          updated_at: new Date().toISOString(),
        }).eq("id", thread.id);
      } else {
        await supabaseAdmin.from("whatsapp_threads").insert({
          tenant_id: instance.tenant_id,
          contact_id: contact.id,
          last_message_id: insertedId,
          last_message_time: new Date().toISOString(),
          unread_count: unreadInc,
        });
      }

      return res.json({ success: true });
    } catch (error: any) {
      const status = Number(error?.status) || 500;
      logEvent(status >= 500 ? "ERROR" : "WARN", "WhatsApp webhook failed", { error: error.message });
      return res.status(status).json({ error: status === 401 ? "Webhook não autorizado." : "Falha ao processar evento do WhatsApp." });
    }
  });

  router.post("/instances", requireAuth, async (req, res) => {
    try {
      const instanceName = String(req.body?.instanceName || "").trim();
      const userId = (req as any).userId;
      if (!instanceName || !/^[A-Za-z0-9_-]{3,64}$/.test(instanceName)) {
        return res.status(400).json({ error: "Informe um nome de instância válido (3-64, letras/números/_/-)." });
      }
      const profile = await getProfile(userId);
      if (!profile?.tenant_id) return res.status(403).json({ error: "Tenant não encontrado." });

      // Prevent cross-tenant name collision by prefixing internally when using WAHA sessions.
      const resolvedName = instanceName.startsWith(`hc_${profile.tenant_id}_`) ? instanceName : `hc_${profile.tenant_id}_${instanceName}`;

      if (providerName === "waha") {
        // WAHA: create/start session. Endpoints may vary by edition; attempt common defaults.
        const createResp = await callProvider("/api/sessions", { method: "POST", body: JSON.stringify({ name: resolvedName, start: true }) });
        if (!createResp.ok) {
          const startResp = await callProvider(`/api/sessions/${encodeURIComponent(resolvedName)}/start`, { method: "POST", body: JSON.stringify({}) });
          if (!startResp.ok) {
            const errData = await createResp.json().catch(() => ({}));
            return res.status(502).json({ error: errData.message || errData.error || "Falha ao criar sessão WAHA." });
          }
        }
      } else {
        const serviceResponse = await callProvider("/instances", { method: "POST", body: JSON.stringify({ instanceName: resolvedName }) });
        if (!serviceResponse.ok) {
          const errData = await serviceResponse.json().catch(() => ({}));
          return res.status(502).json({ error: errData.error || "Falha ao iniciar instância WhatsApp." });
        }
      }

      const { error: insertError } = await supabaseAdmin.from("whatsapp_instances").upsert({
        tenant_id: profile.tenant_id,
        instance_name: resolvedName,
        status: "connecting",
        updated_at: new Date().toISOString(),
      }, { onConflict: "tenant_id,instance_name" });
      if (insertError) throw insertError;

      return res.json({ success: true, instanceName: resolvedName, provider: providerName });
    } catch (error: any) {
      logEvent("ERROR", "WhatsApp instance creation failed", { error: error.message });
      return res.status(500).json({ error: "Não foi possível criar a conexão WhatsApp." });
    }
  });

  router.get("/instances/:instanceName/qr", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const profile = await getProfile(userId);
      if (!profile?.tenant_id) return res.status(403).json({ error: "Tenant não encontrado." });
      const instance = await getOwnedInstance(String(req.params.instanceName), profile.tenant_id);
      if (!instance) return res.status(404).json({ error: "Instância não encontrada." });

      if (providerName === "waha") {
        const qrResp = await callProvider(`/api/${encodeURIComponent(instance.instance_name)}/auth/qr?format=image`);
        if (qrResp.ok) {
          const contentType = qrResp.headers.get("content-type") || "";
          if (contentType.includes("image")) {
            const buf = Buffer.from(await qrResp.arrayBuffer());
            return res.json({ qrcode: { base64: `data:${contentType};base64,${buf.toString("base64")}` } });
          }
          const data = await qrResp.json().catch(() => ({}));
          return res.json(data);
        }
        const screenResp = await callProvider(`/api/screenshot?session=${encodeURIComponent(instance.instance_name)}`);
        if (screenResp.ok && (screenResp.headers.get("content-type") || "").includes("image")) {
          const buf = Buffer.from(await screenResp.arrayBuffer());
          return res.json({ qrcode: { base64: `data:image/png;base64,${buf.toString("base64")}` } });
        }
        return res.status(502).json({ error: "QR Code indisponível no provedor WAHA." });
      }

      const response = await callProvider(`/instances/${encodeURIComponent(instance.instance_name)}/qr`);
      const data = await response.json().catch(() => ({}));
      return res.status(response.ok ? 200 : 502).json(response.ok ? data : { error: "QR Code indisponível." });
    } catch (error: any) {
      logEvent("ERROR", "WhatsApp QR fetch failed", { error: error.message });
      return res.status(500).json({ error: "Falha ao buscar QR Code." });
    }
  });

  router.post("/messages", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const profile = await getProfile(userId);
      if (!profile?.tenant_id) return res.status(403).json({ error: "Tenant não encontrado." });

      const { instanceName, number, text, mediaUrl } = req.body || {};
      const instance = await getOwnedInstance(String(instanceName || ""), profile.tenant_id);
      if (!instance) return res.status(404).json({ error: "Instância não encontrada." });

      const phone = normalizePhone(number);
      const body = String(text || "").trim();
      if (!phone || (!body && !mediaUrl)) return res.status(400).json({ error: "Número e conteúdo são obrigatórios." });

      let providerResp: Response;
      if (providerName === "waha") {
        const chatId = `${phone}@c.us`;
        if (mediaUrl) {
          providerResp = await callProvider("/api/sendFile", { method: "POST", body: JSON.stringify({ session: instance.instance_name, chatId, url: mediaUrl, caption: body, filename: "arquivo" }) });
        } else {
          providerResp = await callProvider("/api/sendText", { method: "POST", body: JSON.stringify({ session: instance.instance_name, chatId, text: body }) });
        }
      } else {
        providerResp = await callProvider(`/instances/${encodeURIComponent(instance.instance_name)}/messages`, { method: "POST", body: JSON.stringify({ number: phone, text: body, mediaUrl }) });
      }

      const data = await providerResp.json().catch(() => ({}));
      if (!providerResp.ok) {
        return res.status(502).json({ error: data.message || data.error || "Falha ao enviar mensagem." });
      }

      // Persist outbound message best-effort
      try {
        const { data: contact } = await supabaseAdmin.from("whatsapp_contacts").upsert({ tenant_id: profile.tenant_id, phone, updated_at: new Date().toISOString() }, { onConflict: "tenant_id,phone" }).select("id").single();
        if (contact) {
          const messageId = String(data?.id || data?.key?.id || crypto.randomUUID());
          const { data: inserted } = await supabaseAdmin.from("whatsapp_messages").insert({
            tenant_id: profile.tenant_id,
            instance_id: instance.id,
            contact_id: contact.id,
            message_id: messageId,
            direction: "OUTBOUND",
            message_type: mediaUrl ? "media" : "text",
            content: body || "[mídia]",
            media_url: mediaUrl || null,
            status: "SENT",
          }).select("id").single();
          if (inserted) {
            await supabaseAdmin.from("whatsapp_threads").upsert({
              tenant_id: profile.tenant_id,
              contact_id: contact.id,
              last_message_id: inserted.id,
              last_message_time: new Date().toISOString(),
              unread_count: 0,
              updated_at: new Date().toISOString(),
            }, { onConflict: "tenant_id,contact_id" });
          }
        }
      } catch (persistErr: any) {
        logEvent("WARN", "WhatsApp outbound persistence failed", { error: persistErr.message });
      }

      return res.json({ success: true, data });
    } catch (error: any) {
      logEvent("ERROR", "WhatsApp send failed", { error: error.message });
      return res.status(500).json({ error: "Falha ao enviar mensagem." });
    }
  });

  return router;
}
