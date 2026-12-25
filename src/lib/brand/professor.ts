export interface Testimonial {
  name: string;
  context: string;
  quote: string;
  scoreBefore?: number;
  scoreAfter?: number;
}

/**
 * Configuração central da identidade editorial do professor titular.
 * Para exibir uma foto real em vez do monograma "DL", salve a imagem em
 * `public/assets/prof-diego.jpg` e preencha `photoUrl: '/assets/prof-diego.jpg'`.
 */
export const PROFESSOR_PROFILE = {
  name: 'Prof. Diego Lindolfo',
  shortName: 'Prof. Diego',
  initials: 'DL',
  role: 'Professor de Língua Portuguesa',
  shortTagline: 'Com Prof. Diego Lindolfo · Prática guiada e correção com áudio',
  photoUrl: '',
  bio: 'Professor de Língua Portuguesa que corrige seguindo a matriz oficial do INEP (C1–C5). Em vez de corretores anônimos que mudam a cada envio, é sempre o mesmo professor acompanhando sua preparação, com marcações linha a linha e áudio explicativo de até 90 segundos para você saber exatamente o que ajustar e evoluir sua nota.',
  highlights: [
    'O mesmo professor acompanha sua evolução em cada redação',
    'Correção seguindo a matriz oficial do INEP (C1–C5)',
    'Áudio explicativo de até 90s gravado sobre o seu texto',
    'Devolutiva humana entregue em até 48h úteis',
  ],
} as const;

/**
 * Depoimentos reais verificados. A seção na homepage só é renderizada
 * quando houver pelo menos um depoimento cadastrado aqui.
 */
export const TESTIMONIALS: Testimonial[] = [];

/**
 * URL pública de um áudio real de demonstração do professor (ex.: '/assets/sample-audio.mp3').
 * Enquanto estiver vazio, a homepage exibe a transcrição ilustrativa do formato de devolutiva.
 */
export const SAMPLE_CORRECTION_AUDIO_URL = '';
