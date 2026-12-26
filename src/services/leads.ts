import type { Acquisition } from '../lib/analytics';

export type LeadInterest =
  | 'tema_semana'
  | 'repertorios_pdf'
  | 'diagnostico'
  | 'com_professor_waitlist';

export interface AcquisitionPayload {
  first?: Acquisition;
  last?: Acquisition;
}

export interface SubmitLeadPayload {
  email?: string;
  whatsapp?: string;
  name?: string;
  interest: LeadInterest;
  consent: boolean;
  website?: string;
  acquisition?: AcquisitionPayload;
}

export interface SubmitLeadResponse {
  ok: boolean;
}

export interface SyncAcquisitionResponse {
  ok: boolean;
  saved: boolean;
}

async function parseErrorMessage(response: Response, fallbackMessage: string): Promise<Error> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return new Error(body?.error || fallbackMessage);
}

export async function submitLead(payload: SubmitLeadPayload): Promise<SubmitLeadResponse> {
  const response = await fetch('/api/leads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseErrorMessage(
      response,
      'Não foi possível concluir seu cadastro. Tente novamente.'
    );
  }
  return response.json();
}

export async function syncAcquisition(
  token: string,
  acquisition: AcquisitionPayload
): Promise<SyncAcquisitionResponse> {
  const response = await fetch('/api/me/acquisition', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(acquisition),
  });
  if (!response.ok) {
    throw await parseErrorMessage(
      response,
      'Não foi possível registrar os dados de aquisição.'
    );
  }
  return response.json();
}
