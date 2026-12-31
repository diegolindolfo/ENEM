import type { TrailEnrichment } from './types';

export const C5_ENRICHMENT: TrailEnrichment = {
  competency: 'c5',
  sourceLabel: 'Cartilha do Participante · Matriz INEP (C5)',
  rubricLadder: [
    {
      score: 120,
      label: 'Nível 3 · Mediana',
      criteria:
        'Elabora, de forma mediana, proposta de intervenção relacionada ao tema e articulada à discussão (3 elementos válidos, respeitando os Direitos Humanos).',
    },
    {
      score: 160,
      label: 'Nível 4 · Boa',
      criteria:
        'Elabora bem proposta de intervenção relacionada ao tema e articulada ao texto (4 elementos válidos; comum quando há agente nulo ou falta detalhamento).',
    },
    {
      score: 200,
      label: 'Nível 5 · Excelente',
      criteria:
        'Elabora muito bem proposta de intervenção detalhada, relacionada ao tema e articulada ao texto (5 elementos válidos e respeito integral aos Direitos Humanos).',
    },
  ],
  stepVisuals: {
    'c5-5-elementos': {
      visualId: 'c5-ladder',
      title: 'A conta objetiva dos 5 elementos da C5',
      caption:
        'Na grade do INEP, cada um dos 5 elementos válidos soma 40 pontos até o teto de 200. Proposta que desrespeita os Direitos Humanos zera a competência.',
      sourceNote: 'Fonte: Cartilha do Participante do ENEM e Matriz de Referência da Redação (INEP, Competência V).',
      inepTip: 'Garanta os 5 elementos dentro de uma mesma proposta principal, sem dividi-los em parágrafos isolados.',
    },
    'c5-agente-especifico': {
      visualId: 'c5-ladder',
      title: 'Impacto do agente nulo na pontuação',
      caption:
        'Expressões indefinidas como "alguém", "ninguém", "você" ou verbos no imperativo sem sujeito são agentes nulos e retiram 40 pontos da soma final.',
      sourceNote: 'Fonte: Materiais de referência da Competência V e Cartilha do Participante (INEP).',
      inepTip: 'Prefira órgãos e instituições concretas (MEC, Ministério da Saúde, prefeituras, escolas) em vez de termos vagos.',
    },
    'c5-detalhamento': {
      visualId: 'c5-anatomy',
      title: 'Anatomia de uma proposta de intervenção nota 200',
      caption:
        'O detalhamento acrescenta informação concreta sobre qualquer um dos outros quatro elementos (agente, ação, meio/modo ou finalidade).',
      sourceNote: 'Fonte: Cartilha do Participante do ENEM (INEP, critérios de detalhamento da Competência V).',
      inepTip: 'Use aposto explicativo entre vírgulas ou exemplos explícitos ("tais como", "a exemplo de") para destacar o 5º elemento.',
    },
    'c5-conexao-desenvolvimento': {
      visualId: 'c5-anatomy',
      title: 'Articulação entre a proposta e o desenvolvimento',
      caption:
        'Além de reunir os 5 elementos na conclusão, a intervenção precisa responder às causas defendidas em D1 e D2 para sustentar o projeto de texto (C3 + C5).',
      sourceNote: 'Fonte: Matriz de Referência da Redação do ENEM (INEP, Competências III e V).',
      inepTip: 'Inicie com conectivo conclusivo e retome os dois eixos argumentativos antes ou dentro da proposta completa.',
    },
  },
};
