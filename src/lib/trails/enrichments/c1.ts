import type { TrailEnrichment } from './types';

export const C1_ENRICHMENT: TrailEnrichment = {
  competency: 'c1',
  sourceLabel: 'Cartilha do Participante · Matriz INEP (C1)',
  rubricLadder: [
    {
      score: 120,
      label: 'Mediano',
      criteria:
        'Estrutura sintática regular, com falhas como truncamento ou justaposição, e alguns desvios gramaticais ou de convenção.',
    },
    {
      score: 160,
      label: 'Bom',
      criteria:
        'Estrutura sintática boa, clara e fluida, com poucos desvios gramaticais, de registro ou de convenção da escrita.',
    },
    {
      score: 200,
      label: 'Excelente',
      criteria:
        'Estrutura sintática excelente (no máximo 1 falha leve) e até 2 desvios em todo o texto, aceitos apenas sem reincidência.',
    },
  ],
  stepVisuals: {
    'c1-crase-regencia': {
      visualId: 'c1-anatomy',
      title: 'Os 4 desvios mais comuns e como corrigir na revisão rápida',
      caption:
        'Comparação direta entre erros recorrentes de superfície (crase, concordância e vírgula) e de estrutura sintática (truncamento) frente à forma culta exigida na C1.',
      sourceNote:
        'Síntese pedagógica alinhada à Matriz de Referência da Competência I (INEP).',
      inepTip:
        'Na correção do INEP, crase e regência contam como desvios gramaticais. Repetir o mesmo tipo de erro indica reincidência e impede a nota 200.',
    },
    'c1-concordancia': {
      visualId: 'c1-anatomy',
      title: 'Os 4 desvios mais comuns e como corrigir na revisão rápida',
      caption:
        'Verbos afastados do sujeito por adjuntos no plural são um gatilho frequente de erro de concordância na pressa da prova. Retome sempre o núcleo do sujeito antes de flexionar o verbo.',
      sourceNote:
        'Síntese pedagógica alinhada à Matriz de Referência da Competência I (INEP).',
      inepTip:
        'Erros pontuais de concordância somam-se ao limite máximo de 2 desvios para a nota 200; acima disso, o teto cai para 160 pontos.',
    },
    'c1-pontuacao': {
      visualId: 'c1-matrix',
      title: 'Matriz oficial INEP da C1: estrutura sintática × desvios (120 → 160 → 200)',
      caption:
        'Na C1, a nota final é travada pelo eixo mais baixo. Mesmo um texto com poucos desvios cai para 120 pontos se acumular falhas sintáticas como truncamento ou justaposição.',
      sourceNote:
        'Recorte de 120 a 200 pontos baseado na Cartilha do Participante e nos parâmetros de correção da Competência I (INEP). Desvios muito frequentes aliados a sintaxe deficitária descem para 80 pontos.',
      inepTip:
        'A vírgula solta entre sujeito e verbo conta como desvio de pontuação; já o ponto final que isola uma oração dependente configura falha sintática (truncamento).',
    },
    'c1-revisao-rapida': {
      visualId: 'c1-matrix',
      title: 'Matriz oficial INEP da C1: estrutura sintática × desvios (120 → 160 → 200)',
      caption:
        'Use a revisão final de 5 minutos para zerar falhas de construção frasal e reduzir desvios a no máximo 2 ocorrências isoladas, única faixa que libera os 200 pontos.',
      sourceNote:
        'Recorte de 120 a 200 pontos baseado na Cartilha do Participante e nos parâmetros de correção da Competência I (INEP). Desvios muito frequentes aliados a sintaxe deficitária descem para 80 pontos.',
      inepTip:
        'Uma única revisão focada em sintaxe e desvios costuma recuperar 40 pontos sem exigir reescrita dos argumentos.',
    },
  },
};
