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
  role: 'Professor de Redação e Língua Portuguesa · 15 anos de experiência',
  shortTagline: 'Com Prof. Diego Lindolfo · Prática guiada e correção com áudio',
  photoUrl: '',
  bio: 'Professor de Redação e Língua Portuguesa há 15 anos, desenvolvedor de ferramentas digitais voltadas para o ensino e criador de conteúdo sobre redação do ENEM. Une a vivência de sala de aula com tecnologia para tornar o preparo de qualidade mais acessível — acompanhando sempre o mesmo estudante, com correções na matriz oficial do INEP (C1–C5), marcações no texto e áudio explicativo de até 90 segundos.',
  highlights: [
    '15 anos de sala de aula em Redação e Língua Portuguesa',
    'O mesmo professor acompanha sua evolução em cada redação',
    'Correção seguindo a matriz oficial do INEP (C1–C5)',
    'Áudio explicativo de até 90s gravado sobre o seu texto (até 48h úteis)',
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
