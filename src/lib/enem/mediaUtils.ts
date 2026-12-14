export interface PreparedMedia {
  base64: string;
  mimeType: string;
  dataUrl: string;
  fileName: string;
  sizeBytes: number;
}

const MAX_PDF_BYTES = 3.2 * 1024 * 1024; // Cabe com folga no limite de 4,5 MB (base64 JSON) da Vercel
const MAX_IMAGE_INPUT_BYTES = 20 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 600 * 1024;

export function scaleToMaxDimension(
  width: number,
  height: number,
  maxDimension: number = 1600
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  const ratio = Math.min(maxDimension / width, maxDimension / height);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

export async function optimizeImageFile(file: File): Promise<PreparedMedia> {
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error('Imagem muito grande (máximo 20 MB).');
  }

  if (file.size <= COMPRESS_THRESHOLD_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) {
    const dataUrl = await readFileAsDataUrl(file);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      base64,
      mimeType: file.type,
      dataUrl,
      fileName: file.name,
      sizeBytes: file.size,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível decodificar a imagem enviada.'));
      el.src = objectUrl;
    });

    const { width, height } = scaleToMaxDimension(img.naturalWidth || img.width, img.naturalHeight || img.height, 1600);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexto gráfico indisponível para otimizar imagem.');
    }

    // Fundo branco garante que PNGs com transparência não fiquem pretos em JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.split(',')[1] || '';
    const estimatedBytes = Math.round((base64.length * 3) / 4);

    if (estimatedBytes > 3.5 * 1024 * 1024) {
      throw new Error('Mesmo após compressão, a imagem ficou muito pesada. Tente recortar ou reduzir a resolução.');
    }

    return {
      base64,
      mimeType: 'image/jpeg',
      dataUrl,
      fileName: file.name,
      sizeBytes: estimatedBytes,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareMediaForUpload(file: File): Promise<PreparedMedia> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage = file.type.startsWith('image/');

  if (!isPdf && !isImage) {
    throw new Error('Formato não suportado. Envie uma imagem (JPG, PNG, WEBP) ou PDF.');
  }

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(
        `O PDF possui ${(file.size / (1024 * 1024)).toFixed(1)} MB. O limite máximo é 3,2 MB para processamento seguro.`
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    const base64 = dataUrl.split(',')[1] || '';
    return {
      base64,
      mimeType: 'application/pdf',
      dataUrl,
      fileName: file.name,
      sizeBytes: file.size,
    };
  }

  return optimizeImageFile(file);
}

/**
 * Estima a quantidade aproximada de linhas na folha oficial do ENEM (~68 caracteres por linha).
 */
export function estimateEnemLines(text: string): number {
  const clean = (text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return 0;
  const paragraphs = clean.split(/\n+/).filter((p) => p.trim().length > 0);
  return paragraphs.reduce((acc, p) => acc + Math.max(1, Math.ceil(p.trim().length / 68)), 0);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
