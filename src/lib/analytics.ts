/**
 * Analytics leve e opcional.
 *
 * - Se `VITE_GA4_ID` estiver definido, carrega o GA4 (gtag) sob demanda e envia os eventos.
 * - Sem `VITE_GA4_ID`, `track()` é no-op (exceto log em dev), então nada quebra.
 * - Captura parâmetros `utm_*`, `ref` e `cupom` da primeira visita (first-touch) e da
 *   última visita (last-touch) em localStorage, para serem gravados no perfil no cadastro.
 */

export type AnalyticsEvent =
  | 'lead_magnet_used'
  | 'lead_magnet_cta'
  | 'lead_captured'
  | 'signup'
  | 'login'
  | 'first_essay'
  | 'essay_submitted'
  | 'trail_step_completed'
  | 'checkout_open'
  | 'purchase'
  | 'referral_shared'
  | 'share_card';

export type AnalyticsProps = Record<string, string | number | boolean | undefined>;

export interface Acquisition {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  ref?: string;
  cupom?: string;
  landing?: string;
  referrer?: string;
  at?: string;
}

const FIRST_KEY = 'enem_acq_first';
const LAST_KEY = 'enem_acq_last';
const TRACKED_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref', 'cupom'] as const;

type GtagFn = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

const GA_ID = (import.meta.env.VITE_GA4_ID as string | undefined)?.trim() || '';
let gaLoaded = false;

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function loadGa(): void {
  if (gaLoaded || !GA_ID || typeof document === 'undefined') return;
  gaLoaded = true;
  window.dataLayer = window.dataLayer || [];
  // gtag.js exige o objeto `arguments` (não um Array) no dataLayer.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);
}

/** Chamar uma vez no boot do app. */
export function initAnalytics(): void {
  if (typeof window === 'undefined') return;
  captureAcquisition();
  loadGa();
}

export function captureAcquisition(): void {
  const store = safeStorage();
  if (!store || typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const acq: Acquisition = {};
  for (const key of TRACKED_PARAMS) {
    const v = params.get(key);
    if (v) acq[key] = v.slice(0, 120);
  }
  const external = document.referrer && !document.referrer.startsWith(window.location.origin);
  if (!Object.keys(acq).length && !external) {
    if (!store.getItem(FIRST_KEY)) {
      store.setItem(FIRST_KEY, JSON.stringify({ landing: window.location.pathname, at: new Date().toISOString() }));
    }
    return;
  }
  acq.landing = window.location.pathname;
  if (external) acq.referrer = document.referrer.slice(0, 200);
  acq.at = new Date().toISOString();
  if (!store.getItem(FIRST_KEY)) store.setItem(FIRST_KEY, JSON.stringify(acq));
  store.setItem(LAST_KEY, JSON.stringify(acq));
}

export function getAcquisition(): { first?: Acquisition; last?: Acquisition } {
  const store = safeStorage();
  if (!store) return {};
  const parse = (k: string): Acquisition | undefined => {
    try {
      const raw = store.getItem(k);
      return raw ? (JSON.parse(raw) as Acquisition) : undefined;
    } catch {
      return undefined;
    }
  };
  return { first: parse(FIRST_KEY), last: parse(LAST_KEY) };
}

export function track(event: AnalyticsEvent, props: AnalyticsProps = {}): void {
  try {
    if (import.meta.env.DEV) console.debug('[analytics]', event, props);
    if (GA_ID) {
      loadGa();
      window.gtag?.('event', event, props);
    }
  } catch {
    /* analytics nunca pode quebrar a UX */
  }
}

/** Marca um evento como "uma vez por navegador" (ex.: first_essay). */
export function trackOnce(event: AnalyticsEvent, props: AnalyticsProps = {}): void {
  const store = safeStorage();
  const key = `enem_evt_once_${event}`;
  if (store?.getItem(key)) return;
  store?.setItem(key, '1');
  track(event, props);
}
