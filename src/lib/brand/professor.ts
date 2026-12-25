/**
 * Configuração central da identidade editorial do professor titular.
 * Para exibir uma foto real em vez do monograma "DL", salve a imagem em
 * `public/assets/prof-diego.jpg` e preencha `photoUrl: '/assets/prof-diego.jpg'`.
 */
export const PROFESSOR_PROFILE = {
  name: 'Prof. Diego Lindolfo',
  shortName: 'Prof. Diego',
  initials: 'DL',
  role: 'Professor de Língua Portuguesa · Corretor ENEM',
  shortTagline: 'por Prof. Diego Lindolfo · Correção Humana + IA Auditável',
  photoUrl: '',
  bio: 'Professor de Língua Portuguesa e corretor no modelo oficial do ENEM. Diferente das plataformas que trocam seu corretor a cada semana, aqui é sempre o mesmo professor acompanhando sua evolução do rascunho à nota 900+, com comentários linha a linha e áudio explicativo de até 90 segundos.',
  highlights: [
    'Mesmo professor acompanhando seu histórico',
    'Áudio explicativo de até 90s em cada correção humana',
    'Auditoria Anti-Repertório de Bolso (Cartilha INEP 2025/2026)',
    'Devolutiva humana em até 48h úteis',
  ],
} as const;
