import React, { useId, useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageCircle, ArrowRight } from 'lucide-react';
import { getAcquisition, track } from '../lib/analytics';
import { submitLead, type LeadInterest } from '../services/leads';

export interface LeadCaptureFormProps {
  interest: LeadInterest;
  title?: string;
  description?: string;
  buttonLabel?: string;
  compact?: boolean;
}

const DEFAULT_COPY: Record<
  LeadInterest,
  { title: string; description: string; buttonLabel: string; successMessage: string }
> = {
  tema_semana: {
    title: 'Receba o tema da semana no seu e-mail ou WhatsApp',
    description:
      'Todo domingo, um tema inédito no padrão ENEM com textos motivadores e repertórios curados.',
    buttonLabel: 'Quero receber',
    successMessage:
      'Tudo certo! Você entrou para a lista e vai receber o próximo tema da semana.',
  },
  repertorios_pdf: {
    title: 'Receba o guia de repertórios nota 1000',
    description:
      'Enviamos uma seleção organizada por eixo temático para você usar com segurança na redação.',
    buttonLabel: 'Receber guia grátis',
    successMessage:
      'Cadastro confirmado! Em breve você receberá o guia de repertórios no contato informado.',
  },
  diagnostico: {
    title: 'Receba dicas práticas para subir sua nota',
    description:
      'Conteúdos objetivos sobre as 5 competências do ENEM para destravar sua redação.',
    buttonLabel: 'Quero receber',
    successMessage:
      'Cadastro confirmado! Fique de olho no seu e-mail ou WhatsApp.',
  },
  com_professor_waitlist: {
    title: 'Entre na lista de espera do Com Professor',
    description:
      'Avisamos por e-mail ou WhatsApp assim que abrir vaga para correção com o Prof. Diego.',
    buttonLabel: 'Entrar na lista de espera',
    successMessage:
      'Você entrou na lista de espera! Avisaremos assim que novas vagas do Com Professor abrirem.',
  },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function parseContactInput(
  raw: string
): { kind: 'email'; email: string } | { kind: 'whatsapp'; whatsapp: string } | { kind: 'invalid'; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'invalid', error: 'Informe seu e-mail ou WhatsApp com DDD.' };
  }

  if (trimmed.includes('@')) {
    const normalized = trimmed.toLowerCase();
    if (normalized.length > 180 || !EMAIL_REGEX.test(normalized)) {
      return { kind: 'invalid', error: 'Digite um e-mail válido (ex.: voce@email.com).' };
    }
    return { kind: 'email', email: normalized };
  }

  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      kind: 'invalid',
      error: 'Digite um e-mail válido ou um número de WhatsApp com DDD (ex.: (11) 99999-9999).',
    };
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    return {
      kind: 'invalid',
      error: 'Digite um WhatsApp válido com DDD (10 a 13 dígitos).',
    };
  }

  return { kind: 'whatsapp', whatsapp: digits };
}

export const LeadCaptureForm: React.FC<LeadCaptureFormProps> = ({
  interest,
  title,
  description,
  buttonLabel,
  compact = false,
}) => {
  const formId = useId();
  const inputId = `${formId}-contact`;
  const consentId = `${formId}-consent`;
  const honeypotId = `${formId}-website`;

  const copy = DEFAULT_COPY[interest];
  const resolvedTitle = title ?? copy.title;
  const resolvedDescription = description ?? copy.description;
  const resolvedButtonLabel = buttonLabel ?? copy.buttonLabel;

  const [contact, setContact] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const trimmedContact = contact.trim();
  const detectedKind: 'email' | 'whatsapp' | null =
    trimmedContact.length === 0
      ? null
      : trimmedContact.includes('@')
      ? 'email'
      : /\d{4,}/.test(trimmedContact)
      ? 'whatsapp'
      : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'submitting') return;

    const parsed = parseContactInput(contact);
    if (parsed.kind === 'invalid') {
      setStatus('error');
      setErrorMessage(parsed.error);
      return;
    }

    if (!consent) {
      setStatus('error');
      setErrorMessage('Marque a caixa de consentimento para receber nossos conteúdos.');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    try {
      const acq = getAcquisition();
      const hasAcq = Boolean(acq.first || acq.last);

      await submitLead({
        ...(parsed.kind === 'email' ? { email: parsed.email } : { whatsapp: parsed.whatsapp }),
        interest,
        consent: true,
        ...(website ? { website } : {}),
        ...(hasAcq ? { acquisition: acq } : {}),
      });

      track('lead_captured', { interest });
      setStatus('success');
      setContact('');
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível concluir seu cadastro. Tente novamente em instantes.'
      );
    }
  }

  return (
    <div
      className={`bg-white border border-[#e2e7ef] rounded-2xl shadow-sm ${
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-7'
      }`}
    >
      {status === 'success' ? (
        <div
          aria-live="polite"
          className="flex items-start gap-3 rounded-xl bg-[#eff6ff] border border-blue-200/80 p-4 text-slate-900"
        >
          <CheckCircle2 className="h-5 w-5 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-serif text-base font-semibold text-slate-900">
              Inscrição confirmada
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">{copy.successMessage}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className={compact ? 'space-y-3' : 'space-y-4'}>
          <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
            <h3
              className={`font-serif font-semibold tracking-tight text-slate-900 ${
                compact ? 'text-lg leading-snug' : 'text-xl sm:text-2xl leading-snug'
              }`}
            >
              {resolvedTitle}
            </h3>
            {resolvedDescription && (
              <p className={`text-slate-600 leading-relaxed ${compact ? 'text-xs sm:text-sm' : 'text-sm'}`}>
                {resolvedDescription}
              </p>
            )}
          </div>

          {/* Honeypot visualmente oculto */}
          <div
            aria-hidden="true"
            className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0 pointer-events-none"
          >
            <label htmlFor={honeypotId}>Website</label>
            <input
              id={honeypotId}
              name="website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />
          </div>

          <div className={compact ? 'flex flex-col sm:flex-row gap-2.5' : 'space-y-3'}>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={inputId}
                  className="block text-xs font-medium uppercase tracking-wider text-slate-600"
                >
                  E-mail ou WhatsApp
                </label>
                {detectedKind && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1d4ed8]">
                    {detectedKind === 'email' ? (
                      <>
                        <Mail className="h-3 w-3" aria-hidden="true" />
                        E-mail
                      </>
                    ) : (
                      <>
                        <MessageCircle className="h-3 w-3" aria-hidden="true" />
                        WhatsApp
                      </>
                    )}
                  </span>
                )}
              </div>
              <input
                id={inputId}
                name="contact"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (status === 'error') {
                    setStatus('idle');
                    setErrorMessage('');
                  }
                }}
                placeholder="voce@email.com ou (11) 99999-9999"
                disabled={status === 'submitting'}
                aria-invalid={status === 'error' && !consent ? undefined : status === 'error'}
                className="w-full rounded-xl border border-[#e2e7ef] bg-[#f7f8fa] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
              />
            </div>

            <div className={compact ? 'sm:self-end' : ''}>
              <button
                type="submit"
                disabled={status === 'submitting'}
                className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1e40af] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/40 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70 ${
                  compact ? 'w-full sm:w-auto whitespace-nowrap' : 'w-full'
                }`}
              >
                {status === 'submitting' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Enviando...
                  </>
                ) : (
                  <>
                    {resolvedButtonLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <input
              id={consentId}
              name="consent"
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                if (status === 'error') {
                  setStatus('idle');
                  setErrorMessage('');
                }
              }}
              disabled={status === 'submitting'}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1d4ed8] focus:ring-[#1d4ed8]"
            />
            <label htmlFor={consentId} className="text-xs text-slate-600 leading-relaxed select-none">
              Aceito receber o tema da semana e conteúdos de redação. Posso cancelar quando quiser.{' '}
              <a
                href="/privacidade"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#1d4ed8] underline underline-offset-2 hover:text-[#1e40af]"
              >
                Política de Privacidade
              </a>
              .
            </label>
          </div>

          <div aria-live="polite" className="min-h-[1.25rem]">
            {status === 'submitting' && (
              <p className="text-xs text-slate-500">Registrando seu contato...</p>
            )}
            {status === 'error' && errorMessage && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {errorMessage}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
};

export default LeadCaptureForm;
