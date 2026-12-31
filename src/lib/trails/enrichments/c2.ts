import type { TrailEnrichment } from './types';

export const C2_ENRICHMENT: TrailEnrichment = {
  competency: 'c2',
  sourceLabel: 'Cartilha do Participante · Matriz INEP (C2)',
  rubricLadder: [
    {
      score: 120,
      label: 'Argumentação previsível',
      criteria:
        'Atende ao tema com domínio mediano do texto dissertativo-argumentativo, mas usa senso comum ou repertório genérico pouco articulado. Cópia dos textos motivadores trava em 80 pontos e tangenciamento em 40 pontos.',
    },
    {
      score: 160,
      label: 'Repertório sem produtividade plena',
      criteria:
        'Desenvolve argumentação consistente e bom domínio estrutural com repertório legitimado e pertinente, mas ainda decorativo ou de bolso, sem desdobrar o vínculo causal com a tese.',
    },
    {
      score: 200,
      label: 'Repertório legitimado, pertinente e produtivo',
      criteria:
        'Sustenta argumentação consistente e excelente domínio dissertativo-argumentativo, articulando repertório externo de forma orgânica para comprovar causas e consequências do recorte temático.',
    },
  ],
  stepVisuals: {
    'c2-tres-criterios': {
      visualId: 'c2-triangle',
      title: 'Os 3 critérios do INEP na C2 e onde a nota trava',
      caption:
        'Progressão oficial da matriz: parar em legitimado ou pertinente limita a nota a até 160 pontos; apenas o uso produtivo libera os 200 pontos.',
      sourceNote: 'Baseado na Matriz de Referência e Cartilha do Participante do ENEM (INEP, 2024 a 2026).',
      inepTip:
        'Cópias dos textos motivadores restringem a C2 ao nível de 80 pontos e tangenciar o recorte temático reduz a nota para 40 pontos.',
    },
    'c2-alerta-bolso': {
      visualId: 'c2-triangle',
      title: 'Onde o repertório de bolso trava sua pontuação',
      caption:
        'Citações coringa costumam cumprir apenas legitimidade ou pertinência ampla. Sem articulação específica ao tema, o repertório deixa de ser produtivo.',
      sourceNote: 'Alerta oficial sobre repertório de bolso na Cartilha do Participante do ENEM (INEP, 2025 a 2026).',
      inepTip:
        'O INEP não proíbe autores clássicos, mas avalia como improdutivo o uso mecânico e genérico que caberia em qualquer redação.',
    },
    'c2-escolher-especifico': {
      visualId: 'c2-transform',
      title: 'Como sair da citação genérica para um recorte específico',
      caption:
        'Troque referências vagas por lei com número ou artigo, marco histórico situado, dado de órgão oficial ou obra cultural diretamente ligada ao problema.',
      sourceNote: 'Critérios de legitimidade e pertinência da Competência 2 na Cartilha do Participante (INEP).',
      inepTip:
        'Prefira sempre uma referência segura e específica do eixo do tema a uma citação decorada difícil de conectar à discussão.',
    },
    'c2-produtivo-paragrafo': {
      visualId: 'c2-transform',
      title: 'Do dado citado ao argumento produtivo no parágrafo',
      caption:
        'A referência só se torna produtiva quando o parágrafo fecha o ciclo entre repertório, causa defendida na tese e consequência concreta na sociedade.',
      sourceNote: 'Conceito de uso produtivo na avaliação da Competência 2 (INEP).',
      inepTip:
        'Aplique o teste da produtividade: se retirar a referência não mudar a força do parágrafo, falta explicitar o vínculo com a tese.',
    },
    'c2-substituir-citacao': {
      visualId: 'c2-transform',
      title: 'Reescrita cirúrgica: do clichê ao repertório autoral',
      caption:
        'Substituir uma abertura pronta por uma norma legal ou obra pertinente transforma um parágrafo decorativo em argumentação consistente de nível 200.',
      sourceNote: 'Diretrizes de autoria e uso produtivo na Cartilha do Participante do ENEM (INEP).',
      inepTip:
        'Na revisão final, confira se cada parágrafo mantém conexão explícita entre o repertório escolhido e o fechamento analítico.',
    },
  },
};
