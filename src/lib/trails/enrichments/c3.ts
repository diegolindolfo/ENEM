import type { TrailEnrichment } from './types';

export const C3_ENRICHMENT: TrailEnrichment = {
  competency: 'c3',
  sourceLabel: 'Cartilha do Participante · Matriz INEP (C3)',
  rubricLadder: [
    {
      score: 120,
      label: 'Nível 3 · Projeto com falhas',
      criteria:
        'Apresenta informações, fatos e opiniões relacionados ao tema, porém limitados aos textos motivadores e pouco organizados. O projeto de texto tem falhas e apenas algumas ideias são desenvolvidas.',
    },
    {
      score: 160,
      label: 'Nível 4 · Indícios de autoria',
      criteria:
        'Seleciona e organiza informações, fatos e opiniões em defesa de um ponto de vista, com indícios de autoria. O projeto de texto apresenta poucas falhas e desenvolve a maior parte dos argumentos.',
    },
    {
      score: 200,
      label: 'Nível 5 · Projeto estratégico',
      criteria:
        'Articula informações, fatos e opiniões de forma consistente e organizada, configurando autoria plena. O projeto de texto é estratégico e desenvolve integralmente todos os argumentos defendidos.',
    },
  ] as const,
  stepVisuals: {
    'c3-tese-dois-recortes': {
      visualId: 'c3-blueprint',
      title: 'Mapa do projeto de texto estratégico',
      caption:
        'A tese na introdução antecipa os dois eixos causais (A e B), criando simetria direta entre D1, D2 e a retomada na conclusão.',
      sourceNote: 'Baseado na Matriz de Referência INEP (C3): organizar e relacionar argumentos.',
      inepTip:
        'Na correção oficial, um projeto de texto estratégico permite ao avaliador prever o percurso de D1 e D2 já no final da introdução.',
    },
    'c3-topico-frasal': {
      visualId: 'c3-blueprint',
      title: 'Ligação entre tese e abertura de cada parágrafo',
      caption:
        'O tópico frasal de D1 materializa o Eixo A anunciado na tese; o de D2 materializa o Eixo B, mantendo coerência de ponta a ponta.',
      sourceNote: 'Baseado na Cartilha do Participante INEP (C3): progressão lógica entre parágrafos.',
      inepTip:
        'Evite abrir o parágrafo direto com citação ou dado isolado: anuncie primeiro qual eixo da tese será sustentado.',
    },
    'c3-causa-consequencia': {
      visualId: 'c3-depth',
      title: 'Escada de aprofundamento argumentativo (120 a 200)',
      caption:
        'Sair de 120 para 200 exige substituir afirmações soltas de senso comum por cadeias completas de causa, consequência e reflexão crítica.',
      sourceNote: 'Baseado nos níveis 3, 4 e 5 da grade específica de correção INEP (C3).',
      inepTip:
        'A diferença entre 160 e 200 está em fechar lacunas: toda causa apontada precisa ser interpretada até seu efeito concreto.',
    },
    'c3-fechamento-paragrafo': {
      visualId: 'c3-depth',
      title: 'O papel do fechamento reflexivo no nível 200',
      caption:
        'O último nível da escada só se completa quando o parágrafo amarra causa e consequência em uma síntese conclusiva ligada à tese.',
      sourceNote: 'Baseado na Matriz de Referência INEP (C3): interpretação e autoria na defesa do ponto de vista.',
      inepTip:
        'Encerrar o parágrafo logo após um exemplo gera impressão de texto incompleto; sintetize o impacto antes de avançar.',
    },
  },
};
