import { auth } from '../firebase';
import type { EssayAudioFeedback } from '../types';

async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchEssayAudio(essayId: string): Promise<EssayAudioFeedback | null> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/essays/${encodeURIComponent(essayId)}/audio`, {
    method: 'GET',
    headers,
  });
  if (res.status === 404) {
    return null;
  }
  const data = (await res.json().catch(() => ({}))) as EssayAudioFeedback & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível carregar o áudio explicativo.');
  }
  return data;
}

export async function uploadEssayAudio(
  essayId: string,
  payload: { mimeType: string; audioBase64: string; durationSeconds: number }
): Promise<{ ok: true; durationSeconds: number; updatedAt: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/essays/${encodeURIComponent(essayId)}/audio`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    durationSeconds?: number;
    updatedAt?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Não foi possível enviar o áudio explicativo.');
  }
  return {
    ok: true,
    durationSeconds: data.durationSeconds ?? payload.durationSeconds,
    updatedAt: data.updatedAt ?? new Date().toISOString(),
  };
}

export async function deleteEssayAudio(essayId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/essays/${encodeURIComponent(essayId)}/audio`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Não foi possível remover o áudio.');
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Falha ao converter o áudio para envio.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de áudio.'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToObjectUrl(base64: string, mimeType: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/webm' });
  return URL.createObjectURL(blob);
}

export function formatAudioDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds || 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
