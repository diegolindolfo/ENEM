import type { Correction, Essay, Theme, UserProfile } from '../types';
import type { GradingResult } from './enem/rubricTypes';

const STORAGE_KEY = 'enem_dev_preview';

export function isDevStudentPreview(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const queryValue = params.get('preview');
    if (queryValue === 'off') {
      sessionStorage.removeItem(STORAGE_KEY);
      return false;
    }
    if (queryValue === 'student') {
      sessionStorage.setItem(STORAGE_KEY, 'student');
      return true;
    }
    return sessionStorage.getItem(STORAGE_KEY) === 'student';
  } catch {
    return false;
  }
}

export const DEV_PREVIEW_PROFILE: UserProfile = {
  uid: 'dev-student-marina',
  name: 'Marina Oliveira',
  email: 'marina.preview@example.com',
  role: 'student',
  avatarUrl: '',
  photoURL: null,
  dreamCourse: 'Medicina · USP',
  goalScore: '960',
  referralBonusCount: 3,
  billing: {
    plan: 'ai_30d',
    status: 'active',
    aiCreditsRemaining: 14,
    aiCreditsMonthlyLimit: 30,
    humanCreditsRemaining: 3,
  },
  createdAt: '2026-09-12T10:00:00.000Z',
};

export const DEV_PREVIEW_THEMES: Theme[] = [
  {
    id: 'theme-enem-2024',
    title: 'Desafios para a valorização da herança africana no Brasil',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a valorização da herança africana no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts:
      'Texto I: A Constituição Federal de 1988 reconhece as contribuições afro-brasileiras como patrimônio cultural nacional, enquanto a Lei 10.639/2003 tornou obrigatório o ensino de história e cultura afro-brasileira na educação básica.\n\nTexto II: Dados do IBGE apontam que manifestações religiosas de matriz africana e expressões culturais periféricas ainda enfrentam subfinanciamento público e intolerância institucional em diversas regiões do país.',
    axis: 'Cultura',
    year: 2024,
    source: 'oficial',
    difficulty: 'Média',
    active: true,
    createdAt: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'theme-enem-2023',
    title:
      'Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil',
    prompt:
      'Redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre os desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil.',
    motivatingTexts:
      'Texto I: Levantamento do IBGE indica que mulheres dedicam quase o dobro de horas semanais aos afazeres domésticos e cuidados familiares não remunerados em comparação aos homens.',
    axis: 'Sociedade e Cidadania',
    year: 2023,
    source: 'oficial',
    difficulty: 'Média',
    active: true,
    createdAt: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'theme-inedito-2026-telas',
    title:
      'Impactos da hiperconectividade e dos algoritmos de recomendação na saúde mental dos jovens',
    prompt:
      'Com base nos textos motivadores e em seu repertório sociocultural, redija texto dissertativo-argumentativo sobre os impactos da hiperconectividade e dos algoritmos de recomendação na saúde mental dos jovens brasileiros.',
    motivatingTexts:
      'Texto I: A Lei 15.100/2025 restringiu o uso de celulares em escolas básicas após estudos relacionarem notificações contínuas a quedas na atenção sustentada e picos de ansiedade adolescente.',
    axis: 'Tecnologia',
    year: 2026,
    source: 'inedito',
    difficulty: 'Difícil',
    active: true,
    createdAt: '2026-02-01T12:00:00.000Z',
  },
  {
    id: 'theme-inedito-2026-clima',
    title: 'Adaptação climática urbana e justiça ambiental nas periferias brasileiras',
    prompt:
      'Redija texto dissertativo-argumentativo sobre a adaptação climática urbana e a justiça ambiental nas periferias brasileiras.',
    motivatingTexts:
      'Texto I: Eventos extremos afetam de forma desigual áreas com menor cobertura vegetal e infraestrutura de drenagem, ampliando vulnerabilidades socioambientais.',
    axis: 'Meio Ambiente',
    year: 2026,
    source: 'inedito',
    difficulty: 'Média',
    active: true,
    createdAt: '2026-02-05T12:00:00.000Z',
  },
];

const DEMO_ESSAY_REWRITE_TEXT = `A Constituição Federal de 1988, em seu artigo 215, assegura a proteção às manifestações das culturas populares, indígenas e afro-brasileiras. No entanto, observa-se que os desafios para a valorização da herança africana no Brasil permanecem enraizados na estrutura social contemporânea. Sob essa ótica, cumpre analisar não apenas o apagamento epistemológico no sistema educacional, mas também a persistência do racismo institucional contra expressões culturais negras.

Em primeira análise, a deficiência na aplicação efetiva do ensino étnico-racial perpetua a invisibilização histórica da matriz africana. Embora a Lei nº 10.639/2003 torne obrigatório o estudo da história e da cultura afro-brasileira na educação básica, o pensador Sueli Carneiro denuncia o fenômeno do epistemicídio como a desvalorização sistemática dos saberes produzidos por populações negras. Nesse contexto, a ausência de material didático contextualizado e de formação docente contínua reduz contribuições científicas, linguísticas e artísticas africanas a meras notas periféricas no currículo escolar, fragilizando a construção da identidade nacional.

Ademais, o racismo institucional materializa-se na marginalização de manifestações religiosas e artísticas afro-diaspóricas no espaço público. Segundo a historiadora Lilia Schwarcz, o mito da democracia racial mascarou desigualdades históricas ao naturalizar a hierarquização entre referências eurocêntricas e práticas de origem africana, como o candomblé, o jongo e a capoeira. Consequentemente, terreiros e coletivos culturais enfrentam entraves burocráticos desproporcionais para obter proteção patrimonial e fomento estadual, evidenciando que a igualdade jurídica ainda não se traduz em equidade simbólica.

Portanto, medidas integradas são urgentes para consolidar o reconhecimento da herança africana no país. Cabe ao Ministério da Educação, em parceria com as secretarias estaduais de ensino, ampliar a fiscalização e o financiamento da Lei nº 10.639/2003, por meio da criação de repositórios didáticos regionais e de cursos obrigatórios de atualização docente, a fim de garantir representatividade curricular qualificada nas escolas públicas e privadas. Paralelamente, o Ministério da Cultura deve simplificar os editais de tombamento de bens imateriais afro-brasileiros para assegurar proteção e visibilidade plena à diversidade nacional.`;

function buildAnnotation(id: string, snippet: string, comment: string) {
  const start = DEMO_ESSAY_REWRITE_TEXT.indexOf(snippet);
  if (start < 0) {
    return { id, start: 0, end: 12, text: DEMO_ESSAY_REWRITE_TEXT.slice(0, 12), comment };
  }
  return { id, start, end: start + snippet.length, text: snippet, comment };
}

const DEMO_GRADING_RESULT: GradingResult = {
  redacao_id: 'demo-essay-4',
  anulada: false,
  c1: {
    nivel: 5,
    pontos: 180,
    travas_acionadas: [],
    justificativa_oficial:
      'Excelente domínio da norma padrão e períodos bem estruturados, com apenas um deslize pontual de concordância nominal ("o pensador Sueli Carneiro").',
  },
  c2: {
    nivel: 5,
    pontos: 200,
    travas_acionadas: [],
    justificativa_oficial:
      'Abordagem completa da frase temática e uso produtivo de CF/88, Lei nº 10.639/2003, Sueli Carneiro e Lilia Schwarcz.',
  },
  c3: {
    nivel: 4,
    pontos: 180,
    travas_acionadas: [],
    justificativa_oficial:
      'Projeto de texto nítido com tese dupla espelhada em D1 e D2; pode aprofundar brevemente os dados de financiamento cultural no D2.',
  },
  c4: {
    nivel: 5,
    pontos: 200,
    travas_acionadas: [],
    justificativa_oficial:
      'Repertório coesivo expressivo entre parágrafos ("Em primeira análise", "Ademais", "Portanto") e dentro dos períodos.',
  },
  c5: {
    nivel: 4,
    pontos: 180,
    travas_acionadas: [],
    justificativa_oficial:
      'Proposta completa com agente, ação, meio/modo e efeito; o detalhamento aparece nas especificações dos materiais e cursos, podendo ficar ainda mais explícito na segunda ação.',
  },
  nota_total: 940,
  evidencias_auditadas: {
    qualidade_estrutura_sintatica: 'excelente',
    falhas_sintaticas: [],
    desvios_identificados: [
      {
        trecho_original: 'o pensador Sueli Carneiro',
        forma_correta: 'a pensadora Sueli Carneiro',
        tipo: 'gramatical',
        explicacao_curta: 'Concordância de gênero com a filósofa brasileira Sueli Carneiro.',
      },
    ],
    abordagem_tema: 'completa',
    tipo_textual: 'dissertativo_argumentativo',
    aglomerado_caotico_palavras: false,
    qtd_partes_texto: 4,
    partes_embrionarias_indices: [],
    conclusao_finalizada_ideia_incompleta: false,
    repertorios: [
      {
        trecho_citado: 'Constituição Federal de 1988, em seu artigo 215',
        fonte_ou_area: 'Legislação Brasileira',
        legitimado: true,
        pertinente: true,
        uso_produtivo: true,
        baseado_textos_motivadores: false,
      },
      {
        trecho_citado: 'Sueli Carneiro denuncia o fenômeno do epistemicídio',
        fonte_ou_area: 'Filosofia Contemporânea',
        legitimado: true,
        pertinente: true,
        uso_produtivo: true,
        baseado_textos_motivadores: false,
      },
      {
        trecho_citado: 'Lilia Schwarcz, o mito da democracia racial',
        fonte_ou_area: 'História e Antropologia',
        legitimado: true,
        pertinente: true,
        uso_produtivo: true,
        baseado_textos_motivadores: false,
      },
    ],
    copia_excessiva_motivadores: false,
    qualidade_projeto_texto: 'estrategico',
    desenvolvimento_argumentativo: 'todo_texto',
    possui_contradicao_grave: false,
    presenca_coesivos: 'expressiva',
    conectivos_interparagrafos_contagem: 3,
    inadequacoes_coesivas: [],
    repeticoes_excessivas_palavras: [],
    eh_monobloco: false,
    proposta_intervencao: {
      agente: { trecho: 'Ministério da Educação', valido: true },
      acao: { trecho: 'ampliar a fiscalização e o financiamento da Lei nº 10.639/2003', valido: true },
      modo: undefined,
      meio_modo: {
        trecho: 'por meio da criação de repositórios didáticos regionais e de cursos obrigatórios de atualização docente',
        valido: true,
      },
      efeito: {
        trecho: 'a fim de garantir representatividade curricular qualificada nas escolas públicas e privadas',
        valido: true,
      },
      detalhamento: {
        trecho: 'em parceria com as secretarias estaduais de ensino',
        valido: true,
        elemento_detalhado: 'agente',
      },
      eh_estrutura_condicional: false,
      desrespeita_direitos_humanos: false,
      nao_relacionada_ao_assunto: false,
    } as GradingResult['evidencias_auditadas']['proposta_intervencao'],
  },
  desvios_c1_validados: [
    {
      trecho_original: 'o pensador Sueli Carneiro',
      forma_correta: 'a pensadora Sueli Carneiro',
      tipo: 'gramatical',
      explicacao_curta: 'Ajustar concordância nominal para "a pensadora Sueli Carneiro".',
    },
  ],
  copia_percentual: 2,
};

const DEMO_ANNOTATIONS = [
  buildAnnotation(
    'ann-1',
    'o pensador Sueli Carneiro',
    'Atenção à concordância nominal: o correto é "a pensadora Sueli Carneiro".'
  ),
  buildAnnotation(
    'ann-2',
    'entraves burocráticos desproporcionais para obter proteção patrimonial e fomento estadual',
    'Excelente articulação entre tese e consequência prática na C3.'
  ),
];

export const DEV_PREVIEW_CORRECTION: Correction = {
  id: 'demo-essay-4',
  essayId: 'demo-essay-4',
  studentId: DEV_PREVIEW_PROFILE.uid,
  correctorId: 'prof-diego',
  correctorName: 'Prof. Diego Lindolfo',
  gradedBy: 'human',
  scores: { c1: 180, c2: 200, c3: 180, c4: 200, c5: 180 },
  totalScore: 940,
  feedback:
    'Excelente evolução da primeira versão para esta reescrita! Você estruturou uma tese dupla objetiva, conectou Sueli Carneiro e Lilia Schwarcz com uso realmente produtivo aos dois eixos argumentativos e fechou com proposta completa na C5. Faltou apenas ajustar a concordância em "a pensadora Sueli Carneiro" para buscar os 980-1000.',
  annotations: DEMO_ANNOTATIONS,
  gradingResult: DEMO_GRADING_RESULT,
  createdAt: '2026-12-15T10:00:00.000Z',
};

export const DEV_PREVIEW_ESSAYS: Essay[] = [
  {
    id: 'demo-essay-4',
    studentId: DEV_PREVIEW_PROFILE.uid,
    studentName: DEV_PREVIEW_PROFILE.name,
    themeId: 'theme-enem-2024',
    themeTitle: 'Desafios para a valorização da herança africana no Brasil',
    text: DEMO_ESSAY_REWRITE_TEXT,
    status: 'graded',
    gradingMode: 'human',
    gradedBy: 'human',
    submittedAt: '2026-12-14T15:20:00.000Z',
    gradedAt: '2026-12-15T10:00:00.000Z',
    rewriteOf: 'demo-essay-1',
    correctorId: 'prof-diego',
    correctorName: 'Prof. Diego Lindolfo',
    totalScore: 940,
    scores: { c1: 180, c2: 200, c3: 180, c4: 200, c5: 180 },
    feedback: DEV_PREVIEW_CORRECTION.feedback,
    annotations: DEMO_ANNOTATIONS,
    gradingResult: DEMO_GRADING_RESULT,
  },
  {
    id: 'demo-essay-3',
    studentId: DEV_PREVIEW_PROFILE.uid,
    studentName: DEV_PREVIEW_PROFILE.name,
    themeId: 'theme-inedito-2026-telas',
    themeTitle:
      'Impactos da hiperconectividade e dos algoritmos de recomendação na saúde mental dos jovens',
    text: 'Na obra Sociedade do Cansaço, o filósofo Byung-Chul Han analisa como o excesso de estímulos digitais converte o indivíduo em refém do próprio desempenho...',
    status: 'grading',
    gradingMode: 'human',
    submittedAt: '2026-12-12T18:40:00.000Z',
  },
  {
    id: 'demo-essay-2',
    studentId: DEV_PREVIEW_PROFILE.uid,
    studentName: DEV_PREVIEW_PROFILE.name,
    themeId: 'theme-enem-2023',
    themeTitle:
      'Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil',
    text: 'O conceito de Cidadania de Papel, cunhado por Gilberto Dimenstein, evidencia como direitos formalmente previstos muitas vezes falham na prática cotidiana...',
    status: 'graded',
    gradingMode: 'ai_instant',
    gradedBy: 'ai',
    submittedAt: '2026-12-09T14:15:00.000Z',
    gradedAt: '2026-12-09T14:16:00.000Z',
    totalScore: 840,
    scores: { c1: 160, c2: 180, c3: 160, c4: 180, c5: 160 },
    feedback: 'Boa progressão temática e coesão consistente entre parágrafos.',
  },
  {
    id: 'demo-essay-1',
    studentId: DEV_PREVIEW_PROFILE.uid,
    studentName: DEV_PREVIEW_PROFILE.name,
    themeId: 'theme-enem-2024',
    themeTitle: 'Desafios para a valorização da herança africana no Brasil',
    text: 'Desde o período colonial, a contribuição africana foi fundamental para formar a cultura brasileira, porém ainda enfrenta barreiras educacionais e preconceito...',
    status: 'graded',
    gradingMode: 'ai_instant',
    gradedBy: 'ai',
    submittedAt: '2026-12-04T09:30:00.000Z',
    gradedAt: '2026-12-04T09:31:00.000Z',
    totalScore: 760,
    scores: { c1: 160, c2: 160, c3: 140, c4: 160, c5: 140 },
    feedback:
      'Versão inicial com boa compreensão do assunto, mas com lacunas de desenvolvimento na C3 e detalhamento incompleto na C5.',
  },
];
