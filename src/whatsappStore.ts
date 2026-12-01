import { create } from 'zustand';
import { supabase, isSupabaseConfigured } from './lib/supabase';

export interface WhatsAppInstance {
  id: string;
  tenant_id: string;
  instance_name: string;
  status: string;
  qr_code: string | null;
}

export interface WhatsAppContact {
  id: string;
  phone: string;
  profile_name: string | null;
  profile_pic_url: string | null;
}

export interface WhatsAppMessage {
  id: string;
  tenant_id: string;
  instance_id: string;
  contact_id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  message_type: string;
  content: string;
  media_url: string | null;
  status: string;
  created_at: string;
}

export interface WhatsAppThread {
  id: string;
  contact_id: string;
  contact?: WhatsAppContact;
  last_message_time: string;
  unread_count: number;
}

interface WhatsAppState {
  instances: WhatsAppInstance[];
  contacts: WhatsAppContact[];
  messages: WhatsAppMessage[];
  threads: WhatsAppThread[];
  isLoading: boolean;
  error: string | null;
  fetchInstances: () => Promise<void>;
  createInstance: (name: string) => Promise<boolean>;
  fetchThreads: () => Promise<void>;
  fetchMessages: (contactId: string) => Promise<void>;
  sendMessage: (instanceName: string, phone: string, text: string, mediaUrl?: string, mediaMimetype?: string) => Promise<boolean>;
}

async function getAuthToken() {
  const { data: session } = await supabase.auth.getSession();
  return session?.session?.access_token || null;
}

export const useWhatsAppStore = create<WhatsAppState>((set, get) => ({
  instances: [],
  contacts: [],
  messages: [],
  threads: [],
  isLoading: false,
  error: null,

  fetchInstances: async () => {
    if (!isSupabaseConfigured) return;
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await supabase.from('whatsapp_instances').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      set({ instances: data || [] });
    } catch (e: any) {
      set({ error: e.message || 'Falha ao carregar instâncias.' });
    } finally {
      set({ isLoading: false });
    }
  },

  createInstance: async (name) => {
    if (!isSupabaseConfigured) return false;
    set({ isLoading: true, error: null });
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sessão inválida.');
      const response = await fetch('/api/whatsapp/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ instanceName: name })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível criar a conexão WhatsApp.');
      await get().fetchInstances();
      return true;
    } catch (e: any) {
      set({ error: e.message || 'Falha ao criar instância.' });
      return false;
    } finally {
      set({ isLoading: false });
    }
  },

  fetchThreads: async () => {
    if (!isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from('whatsapp_threads')
        .select(`*, contact:whatsapp_contacts(*)`)
        .order('last_message_time', { ascending: false });
      if (error) throw error;
      set({ threads: data || [] });
    } catch (e: any) {
      set({ error: e.message || 'Falha ao carregar conversas.' });
    }
  },

  fetchMessages: async (contactId) => {
    if (!isSupabaseConfigured) return;
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('whatsapp_messages')
        .select('*')
        .eq('contact_id', contactId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      set({ messages: data || [] });
    } catch (e: any) {
      set({ error: e.message || 'Falha ao carregar mensagens.' });
    } finally {
      set({ isLoading: false });
    }
  },

  sendMessage: async (instanceName, phone, text, mediaUrl) => {
    if (!isSupabaseConfigured) return false;
    set({ error: null });
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Sessão inválida.');
      const response = await fetch('/api/whatsapp/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ instanceName, number: phone, text, mediaUrl })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Falha ao enviar mensagem.');
      return true;
    } catch (e: any) {
      set({ error: e.message || 'Falha ao enviar mensagem.' });
      return false;
    }
  }
}));
