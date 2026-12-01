import { supabase } from './supabase';

const ALLOWED_TYPES = new Set([
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'audio/mpeg', 'audio/wav', 'audio/ogg', 'video/mp4',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);
const MAX_BYTES = 15 * 1024 * 1024;

export async function getSignedDownloadUrl(objectKey: string): Promise<string> {
  if (/^https?:\/\//i.test(objectKey)) return objectKey;
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('Não autenticado');
  const res = await fetch(`/api/upload/signed-download?key=${encodeURIComponent(objectKey)}`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Falha ao obter URL assinada');
  return data.url;
}

export async function uploadFileToMinio(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) throw new Error('Tipo de arquivo não permitido.');
  if (file.size > MAX_BYTES) throw new Error('Arquivo excede o limite de 15MB.');

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('Não autenticado');

  const res = await fetch('/api/upload/presigned-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, size: file.size }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Falha ao obter URL de upload');
  }
  const { uploadUrl, objectKey, publicUrl } = await res.json();
  const uploadRes = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!uploadRes.ok) throw new Error('Falha no upload para o storage');
  if (publicUrl) return publicUrl;
  return getSignedDownloadUrl(objectKey);
}
