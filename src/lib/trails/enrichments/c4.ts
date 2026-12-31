import type { TrailEnrichment } from './types';

export const C4_ENRICHMENT: TrailEnrichment = {
  competency: 'c4',
  sourceLabel: 'Cartilha do Participante · Matriz INEP (C4)',
  rubricLadder: [
    {
      score: 120,
      label: 'Nível 3 · Mediano',
      criteria:
        'Articula as partes do texto de forma mediana, com inadequações, e apresenta repertório pouco diversificado de recursos coesivos.',
    },
    {
      score: 160,
      label: 'Nível 4 · Bom',
      criteria:
        'Articula as partes do texto com poucas inadequações e apresenta repertório diversificado de recursos coesivos.',
    },
    {
      score: 200,
      label: 'Nível 5 · Excelente',
      criteria:
        'Articula bem as partes do texto, com presença expressiva de operadores interparágrafos (ao menos 2 parágrafos), repertório diversificado e raras ou nenhuma inadequação ou repetição viciosa.',
    },
  ],
  stepVisuals: {
    'c4-interparagrafos': {
      visualId: 'c4-architecture',
      title: 'Arquitetura de conectivos na redação nota 200',
      caption:
        'A Matriz do INEP exige operadores argumentativos interparágrafos em pelo menos 2 parágrafos após a introdução (idealmente D1, D2 e Conclusão), estabelecendo relação lógica precisa entre as partes.',
      sourceNote: 'Base: Cartilha do Participante ENEM e Matriz de Referência INEP (Competência IV).',
      inepTip:
        'Prefira operadores variados e formais ("Sob essa ótica", "Ademais", "Portanto") em vez de fórmulas repetitivas como "Primeiramente" e "Segundamente".',
    },
    'c4-intraparagrafo': {
      visualId: 'c4-architecture',
      title: 'Articulação interna entre os períodos de cada parágrafo',
      caption:
        'Além das pontes entre parágrafos, o nível 200 pede ao menos um elemento coesivo dentro de cada parágrafo, variando relações de oposição, concessão, causa e consequência.',
      sourceNote: 'Base: Cartilha do Participante ENEM e Matriz de Referência INEP (Competência IV).',
      inepTip:
        'Substitua encadeamentos orais ("e daí", "aí") ou excesso de "mas" por conectivos de precisão ("contudo", "embora", "por conseguinte").',
    },
    'c4-referenciacao': {
      visualId: 'c4-reference',
      title: 'Cadeia de referenciação sem repetição viciosa',
      caption:
        'Alternar pronomes referenciais, sinônimos, hiperônimos e retomadas nominais preserva a progressão do texto e evita repetições mecânicas de termos-chave como "governo" ou "problema".',
      sourceNote: 'Base: Cartilha do Participante ENEM e Matriz de Referência INEP (Competência IV).',
      inepTip:
        'Use expressões encapsuladoras ("esse cenário", "tal impasse") para retomar uma frase inteira em poucas palavras.',
    },
    'c4-revisao-fluidez': {
      visualId: 'c4-reference',
      title: 'Revisão de fluidez e eliminação de inadequações',
      caption:
        'No nível 200, as inadequações e repetições devem ser raras ou ausentes. Um único uso impreciso de operador argumentativo ou de "onde" abstrato pode reter a nota em 160 pontos.',
      sourceNote: 'Base: Cartilha do Participante ENEM e Matriz de Referência INEP (Competência IV).',
      inepTip:
        'Reserve "onde" apenas para lugar físico. Para ideias, situações ou realidades, utilize "em que", "no qual" ou "na qual".',
    },
  },
};
