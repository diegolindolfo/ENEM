export const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || '';

const SUPPORT_WHATSAPP_RAW =
  (import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined)?.trim() || '';

const whatsappDigits = SUPPORT_WHATSAPP_RAW.replace(/\D/g, '');

export const SUPPORT_WHATSAPP_URL =
  whatsappDigits.length >= 10
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        'Olá! Preciso de ajuda na plataforma Disserte.'
      )}`
    : '';

export const hasPublicSupportChannel = Boolean(SUPPORT_EMAIL || SUPPORT_WHATSAPP_URL);
