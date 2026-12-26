import {
  scanEssayQuickDiagnostics,
  type PocketAlert,
} from '../enem/pocketRepertoireScanner';
import type { CompetencyKey, TrailId } from './diagnosis';

export type PracticeEvaluatorMode =
  | 'c5_elements'
  | 'c5_agent'
  | 'c5_detailing'
  | 'c5_connection'
  | 'c2_criteria'
  | 'c2_anti_pocket'
  | 'c2_specific'
  | 'c2_productive'
  | 'c2_rewrite'
  | 'c3_thesis'
  | 'c3_topic_sentence'
  | 'c3_cause_effect'
  | 'c3_paragraph_closing'
  | 'c4_interparagraph'
  | 'c4_intraparagraph'
  | 'c4_referentiation'
  | 'c4_fluidity_review'
  | 'c1_crase_regencia'
  | 'c1_concordancia'
  | 'c1_pontuacao'
  | 'c1_revisao';

export interface TrailStep {
  id: string;
  order: number;
  title: string;
  readingMinutes: number;
  understand: {
    conceptTitle: string;
    concept: string;
    keyPoints: string[];
    goodExample: {
      label: string;
      text: string;
      whyItWorks: string;
    };
    commonMistake: {
      label: string;
      text: string;
      whyItLosesPoints: string;
    };
  };
  practice: {
    prompt: string;
    context?: string;
    placeholder: string;
    minWords: number;
    evaluator: PracticeEvaluatorMode;
    criteriaLabels: string[];
  };
  apply: {
    ctaLabel: string;
    focusHint: string;
  };
}

export interface Trail {
  id: TrailId;
  competency: CompetencyKey;
  competencyCode: 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
  title: string;
  shortTitle: string;
  summary: string;
  estimatedMinutes: number;
  checkpointPrompt: string;
  steps: TrailStep[];
}

export interface PracticeCheckItem {
  id: string;
  label: string;
  ok: boolean;
  hint?: string;
}

export interface PracticeEvaluation {
  passed: boolean;
  wordCount: number;
  checks: PracticeCheckItem[];
  pocketAlerts: PocketAlert[];
  summary: string;
}

export const TRAILS: readonly Trail[] = [
  {
    id: 'c5-intervencao',
    competency: 'c5',
    competencyCode: 'C5',
    title: 'C5: Proposta de intervenção nota 200',
    shortTitle: 'Proposta de intervenção (C5)',
    summary:
      'Domine os 5 elementos exigidos pela matriz do INEP, fuja de agentes vagos e garanta o detalhamento que completa os 200 pontos.',
    estimatedMinutes: 16,
    checkpointPrompt:
      'Você concluiu todas as etapas de prática da C5. Agora aplique os 5 elementos em uma redação completa e envie para correção humana com áudio de 90s do Prof. Diego para validar se o seu detalhamento e o encaixe com o texto fecham os 200 pontos.',
    steps: [
      {
        id: 'c5-5-elementos',
        order: 1,
        title: 'Os 5 elementos obrigatórios',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'A conta objetiva da Competência 5',
          concept:
            'Na matriz do INEP, a proposta de intervenção é avaliada de forma objetiva pela presença de 5 elementos válidos e articulados ao tema, respeitando os direitos humanos: Agente (quem faz), Ação (o que faz), Meio/Modo (como faz), Finalidade/Efeito (para quê) e Detalhamento (informação extra sobre um dos quatro elementos anteriores). Cada elemento válido soma 40 pontos.',
          keyPoints: [
            'Agente: quem executa a ação (evite sujeitos nulos como "nós" ou "a sociedade como um todo").',
            'Ação: medida concreta, nunca uma declaração vaga de intenção como "conscientizar" sem explicar o quê.',
            'Meio/Modo: instrumento ou mecanismo introduzido por expressões como "por meio de", "mediante" ou "através de".',
            'Finalidade: objetivo concreto introduzido por "a fim de", "para que" ou "com o intuito de".',
            'Detalhamento: explicação, exemplo ou justificativa ligada diretamente a um dos outros quatro elementos.',
          ],
          goodExample: {
            label: 'Proposta completa com 5 elementos',
            text: 'Portanto, cabe ao Ministério da Educação (agente), órgão responsável pela formulação de políticas escolares (detalhamento do agente), ampliar a formação continuada de professores em letramento midiático (ação), por meio de cursos semestrais em parceria com universidades públicas (meio/modo), a fim de capacitar os estudantes a identificar desinformação nas redes digitais (finalidade).',
            whyItWorks:
              'Os cinco elementos aparecem de forma explícita, concreta e encadeada, sem condicionalidades ("se o governo fizesse") e com respeito aos direitos humanos.',
          },
          commonMistake: {
            label: 'Proposta incompleta e vaga',
            text: 'Portanto, todos nós devemos refletir e o governo precisa tomar medidas urgentes para resolver esse problema grave na sociedade.',
            whyItLosesPoints:
              'Usa agente nulo ("todos nós"), ação vaga ("tomar medidas"), não informa meio/modo nem detalhamento e dificilmente passa de 40 ou 80 pontos.',
          },
        },
        practice: {
          prompt:
            'Escreva uma proposta de intervenção completa (em 1 parágrafo curto) para o desafio da desinformação digital entre jovens, contendo explicitamente os 5 elementos.',
          placeholder:
            'Ex.: Portanto, cabe ao Ministério da Educação, responsável pelas diretrizes do ensino básico, implementar oficinas de checagem de fatos, por meio de...',
          minWords: 30,
          evaluator: 'c5_elements',
          criteriaLabels: [
            'Agente válido e sem sujeito nulo',
            'Ação concreta de intervenção',
            'Meio/modo explícito ("por meio de", "mediante"...)',
            'Finalidade explícita ("a fim de", "para que"...)',
            'Detalhamento de um dos elementos',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar os 5 elementos em uma redação',
          focusHint: 'Foco no editor: revise sua conclusão conferindo Agente, Ação, Meio, Finalidade e Detalhamento.',
        },
      },
      {
        id: 'c5-agente-especifico',
        order: 2,
        title: 'Agente específico (sem "o governo deve...")',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Troque o agente genérico por quem realmente tem atribuição',
          concept:
            'Escrever apenas "o governo deve..." é aceito como agente em nível básico, mas costuma gerar ações rasas e dificulta o detalhamento. Quando você escolhe o ministério, órgão ou instituição compatível com o recorte do tema, a ação e o meio ficam naturalmente mais precisos e coerentes com a realidade brasileira.',
          keyPoints: [
            'Educação e escola: Ministério da Educação (MEC), secretarias estaduais/municipais de educação, conselhos escolares.',
            'Saúde e bem-estar: Ministério da Saúde, Sistema Único de Saúde (SUS), secretarias municipais de saúde.',
            'Cultura, trabalho e direitos: Ministério da Cultura, Ministério do Trabalho, Ministério Público, Congresso Nacional, prefeituras.',
            'Nunca use agentes nulos: "alguém", "ninguém", "todos nós", "a gente", "cada cidadão", "a sociedade como um todo".',
          ],
          goodExample: {
            label: 'Agente compatível com a competência institucional',
            text: 'Cabe ao Ministério da Saúde, em articulação com as secretarias municipais, expandir as equipes multiprofissionais nos Centros de Atenção Psicossocial (CAPS), mediante repasse direcionado de verbas federais, a fim de reduzir a fila de acolhimento em saúde mental.',
            whyItWorks:
              'Escolhe o órgão exato ligado ao problema (Ministério da Saúde + CAPS), o que torna a ação realista e já facilita o detalhamento.',
          },
          commonMistake: {
            label: 'Agente genérico ou nulo',
            text: 'O governo deve fazer alguma coisa e todos nós precisamos nos unir para melhorar a saúde mental no país.',
            whyItLosesPoints:
              '"Todos nós" é agente nulo na grade do INEP, e "o governo deve fazer alguma coisa" empobrece a articulação entre ação e meio.',
          },
        },
        practice: {
          prompt:
            'Reescreva a frase abaixo substituindo o agente genérico por um órgão ou ministério específico compatível com o problema (inclua ação, meio e finalidade).',
          context:
            'Frase para reescrever: "O governo deve agir e todos nós precisamos colaborar para reduzir o descarte irregular de lixo eletrônico nas cidades."',
          placeholder:
            'Ex.: Cabe ao Ministério do Meio Ambiente, em conjunto com as prefeituras municipais, ampliar a rede de pontos de coleta...',
          minWords: 25,
          evaluator: 'c5_agent',
          criteriaLabels: [
            'Substituiu "o governo deve" por órgão/instituição específica',
            'Eliminou agentes nulos ("todos nós", "a gente", "precisamos")',
            'Manteve ação concreta ligada ao órgão escolhido',
            'Indicou meio/modo ou finalidade',
          ],
        },
        apply: {
          ctaLabel: 'Praticar agente específico em uma redação',
          focusHint: 'Foco no editor: escolha o ministério ou instituição diretamente ligado ao eixo do tema.',
        },
      },
      {
        id: 'c5-detalhamento',
        order: 3,
        title: 'O detalhamento que vale 40 pontos',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Como garantir o 5º elemento sem deixar dúvida para o corretor',
          concept:
            'O detalhamento é o elemento que mais derruba candidatos de 200 para 160 na C5. Ele não é apenas repetir a ação com outras palavras: é acrescentar uma informação extra concreta que explica, exemplifica ou justifica o agente, a ação, o meio/modo ou a finalidade.',
          keyPoints: [
            'Detalhamento do agente: explique a função do órgão entre vírgulas ou travessões (ex.: "o Ministério da Cultura, pasta responsável pelo fomento artístico").',
            'Detalhamento do meio/modo: dê exemplos concretos usando "como", "tais como" ou "a exemplo de" (ex.: "por meio de editais públicos, tais como bolsas regionais e cineclubes itinerantes").',
            'Detalhamento da finalidade: explique o desdobramento concreto do efeito (ex.: "a fim de democratizar o acesso ao cinema, garantindo a inclusão de moradores de periferias").',
            'Dica prática: coloque o detalhamento marcado por aposto entre vírgulas ou por exemplificação explícita para facilitar a leitura da banca.',
          ],
          goodExample: {
            label: 'Detalhamento claro por exemplificação do meio',
            text: 'Portanto, o Ministério da Cultura deve ampliar o financiamento de equipamentos culturais em cidades do interior, por meio de editais descentralizados — tais como a reforma de bibliotecas comunitárias e a instalação de cinemas itinerantes —, a fim de democratizar o acesso da população de baixa renda à produção artística.',
            whyItWorks:
              'O trecho "tais como a reforma de bibliotecas comunitárias e a instalação de cinemas itinerantes" especifica concretamente o meio/modo, garantindo os 40 pontos do detalhamento.',
          },
          commonMistake: {
            label: 'Falso detalhamento (só adjetivos vagos)',
            text: 'Portanto, o Ministério da Cultura deve criar projetos muito importantes e eficientes, por meio de verbas públicas, para melhorar muito a cultura no Brasil.',
            whyItLosesPoints:
              'Adjetivos como "muito importantes" ou "eficientes" não detalham nenhum elemento: não trazem exemplo, explicação institucional nem desdobramento concreto.',
          },
        },
        practice: {
          prompt:
            'Expanda a proposta abaixo acrescentando um detalhamento concreto (explicação do agente, exemplos do meio ou desdobramento da finalidade).',
          context:
            'Base sem detalhamento: "O Ministério dos Transportes deve melhorar a mobilidade urbana por meio de investimentos públicos a fim de reduzir o tempo de deslocamento dos trabalhadores."',
          placeholder:
            'Reescreva inserindo explicação do órgão ou exemplos concretos do meio/modo (ex.: "tais como...", "a exemplo de...", ou aposto explicativo)...',
          minWords: 28,
          evaluator: 'c5_detailing',
          criteriaLabels: [
            'Manteve agente específico, ação, meio e finalidade',
            'Inseriu detalhamento concreto (exemplo, explicação ou justificativa)',
            'Evitou adjetivos vazios sem especificação',
          ],
        },
        apply: {
          ctaLabel: 'Treinar detalhamento em uma redação',
          focusHint: 'Foco no editor: marque explicitamente um detalhamento (exemplo ou aposto explicativo) na conclusão.',
        },
      },
      {
        id: 'c5-conexao-desenvolvimento',
        order: 4,
        title: 'Conectar a proposta aos problemas de D1 e D2',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'Fechar o projeto de texto (C5 + C3 trabalhando juntas)',
          concept:
            'Uma proposta completa ganha 200 na C5, mas se ignorar as causas que você defendeu nos parágrafos de desenvolvimento (D1 e D2), você perde pontos na C3 por falha no projeto de texto. A conclusão ideal retoma brevemente os dois problemas discutidos e propõe uma intervenção coerente com ambos (uma proposta completa com os 5 elementos para o eixo principal, articulada ao segundo problema).',
          keyPoints: [
            'Inicie a conclusão com conectivo conclusivo claro ("Portanto,", "Logo,", "Dessa forma,").',
            'Retome a tese ou os dois problemas trabalhados em D1 e D2 antes ou dentro da proposta.',
            'Garanta que pelo menos UMA proposta contenha os 5 elementos completos (não divida os 5 elementos entre duas propostas incompletas).',
            'Feche com uma frase de arremate que retome o repertório da introdução ou consolide o impacto social da medida.',
          ],
          goodExample: {
            label: 'Conclusão articulada a D1 (falta de fiscalização) e D2 (baixa educação ambiental)',
            text: 'Portanto, para reverter tanto a omissão fiscalizatória quanto a carência de educação ambiental, cabe ao Ministério do Meio Ambiente, órgão encarregado da política nacional de preservação, ampliar o monitoramento de áreas degradadas e ofertar oficinas escolares, por meio de convênios com prefeituras — a exemplo de patrulhas ambientais e cartilhas regionais —, a fim de coibir crimes ecológicos e formar cidadãos corresponsáveis.',
            whyItWorks:
              'Retoma explicitamente os dois eixos do desenvolvimento ("omissão fiscalizatória" e "carência de educação ambiental") dentro de uma proposta única com todos os 5 elementos.',
          },
          commonMistake: {
            label: 'Proposta desconectada do que foi argumentado',
            text: 'Portanto, o Ministério da Educação deve criar palestras nas escolas, por meio de professores, a fim de conscientizar os alunos sobre o tema.',
            whyItLosesPoints:
              'Se o texto discutiu falta de infraestrutura ou omissão legal, propor apenas "palestras" deixa o argumento principal sem resposta e penaliza o projeto de texto na C3.',
          },
        },
        practice: {
          prompt:
            'Imagine que seu D1 tratou da "falta de acessibilidade no transporte público" e seu D2 tratou da "invisibilidade de pessoas com deficiência no mercado de trabalho". Escreva uma conclusão conectando a intervenção aos dois problemas com os 5 elementos.',
          placeholder:
            'Ex.: Portanto, para superar tanto a precariedade do transporte quanto a exclusão profissional, cabe ao Ministério...',
          minWords: 35,
          evaluator: 'c5_connection',
          criteriaLabels: [
            'Iniciou com conectivo conclusivo ("Portanto", "Logo", "Dessa forma"...)',
            'Retomou os dois problemas (transporte/acessibilidade e trabalho/mercado)',
            'Incluiu os 5 elementos obrigatórios da C5 em uma proposta coesa',
          ],
        },
        apply: {
          ctaLabel: 'Escrever redação completa aplicando a trilha de C5',
          focusHint: 'Foco no editor: alinhe sua conclusão diretamente às causas defendidas em D1 e D2.',
        },
      },
    ],
  },
  {
    id: 'c2-repertorio',
    competency: 'c2',
    competencyCode: 'C2',
    title: 'C2: Repertório que não é de bolso',
    shortTitle: 'Repertório produtivo (C2)',
    summary:
      'Aprenda a escolher e articular repertórios legitimados, pertinentes e produtivos segundo a Cartilha 2026, fugindo de citações decoradas.',
    estimatedMinutes: 20,
    checkpointPrompt:
      'Você concluiu a trilha de Repertório (C2). Escreva uma redação completa usando repertórios específicos e produtivos em cada parágrafo e envie para correção com áudio de 90s do Prof. Diego para validar se nenhuma referência soa engessada.',
    steps: [
      {
        id: 'c2-tres-criterios',
        order: 1,
        title: 'Os 3 critérios do INEP: legitimado, pertinente e produtivo',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'O tripé que define a nota máxima na Competência 2',
          concept:
            'Para alcançar 200 pontos na C2, além de atender ao tema e ao gênero dissertativo-argumentativo, o texto precisa apresentar pelo menos um repertório sociocultural que cumpra os três critérios da matriz do INEP simultaneamente: legitimado (reconhecido em alguma área do conhecimento), pertinente (conectado ao tema) e produtivo (usado efetivamente para sustentar sua argumentação).',
          keyPoints: [
            'Legitimado: vem de áreas consolidadas (história, literatura, sociologia, cinema, legislação, dados de órgãos oficiais como IBGE, OMS, IPEA).',
            'Pertinente: dialoga diretamente com pelo menos um elemento real do recorte temático, não apenas com palavras soltas.',
            'Produtivo: não fica "jogado" no início do parágrafo; é explicado e conectado à sua tese, provando causa ou consequência do problema.',
            'Atenção: repertório retirado apenas dos textos motivadores não garante o nível máximo na C2.',
          ],
          goodExample: {
            label: 'Repertório legitimado, pertinente e produtivo',
            text: 'O artigo 215 da Constituição Federal de 1988 assegura o pleno exercício dos direitos culturais e a valorização das manifestações afro-brasileiras. Contudo, a baixa execução da Lei nº 10.639/2003 nas redes de ensino evidencia que essa garantia ainda falha na prática, perpetuando o apagamento histórico dessa herança.',
            whyItWorks:
              'A legislação é legitimada (artigo e lei reais), pertinente ao tema da herança cultural e produtiva porque é contrastada com a realidade para sustentar a crítica do parágrafo.',
          },
          commonMistake: {
            label: 'Repertório citado sem produtividade',
            text: 'A Constituição Federal garante direitos a todos os cidadãos. Assim, percebe-se que o problema da cultura no Brasil é muito grave e precisa mudar.',
            whyItLosesPoints:
              'Citar a Constituição sem artigo nem análise deixa o repertório genérico e improdutivo: a frase seguinte não dialoga com o que foi citado.',
          },
        },
        practice: {
          prompt:
            'Escreva 1 parágrafo curto (3 a 4 linhas) sobre evasão escolar no Brasil trazendo um repertório legitimado (lei/artigo, dado, obra ou fato histórico) e conectando-o explicitamente ao problema.',
          placeholder:
            'Ex.: Embora o artigo 205 da Constituição Federal estabeleça a educação como direito de todos, dados do IBGE revelam que a necessidade de trabalhar ainda afasta jovens da escola...',
          minWords: 28,
          evaluator: 'c2_criteria',
          criteriaLabels: [
            'Apresentou referência concreta e legitimada (artigo, lei, órgão, obra ou fato)',
            'Conectou o repertório ao tema da evasão escolar com análise',
            'Evitou citações de bolso ou clichês prontos',
          ],
        },
        apply: {
          ctaLabel: 'Praticar os 3 critérios em uma redação',
          focusHint: 'Foco no editor: verifique se seu repertório é legitimado, pertinente e produtivo.',
        },
      },
      {
        id: 'c2-alerta-bolso',
        order: 2,
        title: 'O alerta da Cartilha 2026 contra o "repertório de bolso"',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'Por que citações coringa decoradas perderam força na avaliação',
          concept:
            'A Cartilha do Participante e as orientações recentes da banca chamam atenção para o chamado "repertório de bolso": citações decoradas em modelos prontos (como Platão e "A República", Aristóteles e o "animal político", Thomas More e "Utopia" ou Bauman e a "modernidade líquida") coladas de maneira artificial em qualquer tema, sem relação orgânica com o argumento.',
          keyPoints: [
            'O problema não é o autor ser clássico, mas usar uma frase pronta que serviria para 50 temas diferentes.',
            'Se você troca o tema da redação e o período da citação continua idêntico, é sinal forte de repertório de bolso.',
            'Expressões-esqueleto ("desde a antiguidade", "na contemporaneidade", "nesse viés, cabe pontuar") reforçam a impressão de texto decorado.',
            'A banca valoriza autoria: quando o repertório nasce do recorte específico do tema, o uso produtivo fica natural.',
          ],
          goodExample: {
            label: 'Referência específica ao recorte (sem fórmula pronta)',
            text: 'No documentário "O Dilema das Redes", ex-engenheiros de plataformas digitais explicam como algoritmos de recomendação priorizam conteúdos polarizadores para ampliar o tempo de tela. Esse mecanismo ajuda a compreender por que campanhas de desinformação alcançam mais engajamento do que fontes jornalísticas verificadas.',
            whyItWorks:
              'A obra escolhida pertence diretamente ao universo do tema (algoritmos e desinformação) e explica o mecanismo causal do argumento.',
          },
          commonMistake: {
            label: 'Citação coringa colada à força',
            text: 'Segundo Aristóteles, o homem é um animal político que vive em sociedade. Entretanto, na contemporaneidade, o problema das redes sociais fere essa harmonia idealizada por Platão em A República.',
            whyItLosesPoints:
              'Empilha dois clássicos em frases prontas que poderiam ser coladas em qualquer redação, sem explicar como eles se relacionam às redes sociais.',
          },
        },
        practice: {
          prompt:
            'Reescreva a abertura de bolso abaixo usando uma referência realmente ligada ao recorte de saúde pública ou vacinação no Brasil, sem clichês decorados.',
          context:
            'Trecho de bolso para substituir: "Segundo Platão em A República, uma sociedade justa exige harmonia. Porém, na contemporaneidade, segundo Bauman na modernidade líquida, a queda na vacinação preocupa o país."',
          placeholder:
            'Ex.: A Revolta da Vacina, em 1904, já mostrava como a falta de comunicação pública gera desconfiança sanitária; hoje, a circulação de boatos digitais repete esse obstáculo...',
          minWords: 25,
          evaluator: 'c2_anti_pocket',
          criteriaLabels: [
            'Eliminou citações de bolso (Platão, Aristóteles, Bauman, Thomas More) e aberturas prontas',
            'Trouxe uma referência ligada ao recorte de saúde/vacinação',
            'Articulou a referência ao problema atual',
          ],
        },
        apply: {
          ctaLabel: 'Escrever sem repertório de bolso',
          focusHint: 'Foco no editor: evite modelos decorados e escolha referências que só façam sentido neste tema.',
        },
      },
      {
        id: 'c2-escolher-especifico',
        order: 3,
        title: 'Como escolher repertório específico',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Quatro fontes confiáveis para repertório autoral',
          concept:
            'Você não precisa decorar dezenas de filósofos para mandar bem na C2. Quatro fontes concretas costumam render repertórios muito mais precisos e fáceis de articular ao recorte da proposta: legislação com artigo específico, dado verificável de órgão oficial, marco histórico brasileiro ou obra cultural (livro, filme, série, documentário) que tematize o problema.',
          keyPoints: [
            'Lei ou artigo concreto: cite o número ou o foco real (ex.: Art. 6º da CF/88 sobre direitos sociais, Estatuto do Idoso, Marco Civil da Internet, Lei Maria da Penha).',
            'Fato histórico situado: indique período ou acontecimento específico (ex.: criação do SUS em 1988, Revolução Industrial, processo de urbanização acelerada dos anos 1950).',
            'Obra cultural bem situada: nomeie autor/diretor ou enredo central ligado à causa discutida (ex.: "Vidas Secas", "Quarto de Despejo", "Que Horas Ela Volta?").',
            'Regra de ouro: nunca invente porcentagens ou pesquisas falsas; se não lembrar o número exato, use a tendência histórica ou a norma legal que você conhece com segurança.',
          ],
          goodExample: {
            label: 'Obra literária específica conectada à desigualdade urbana',
            text: 'Em "Quarto de Despejo", Carolina Maria de Jesus registra o cotidiano de exclusão na favela do Canindé, evidenciando como a ausência de saneamento básico e moradia digna limita o exercício da cidadania. Décadas depois, essa mesma vulnerabilidade persiste nas periferias brasileiras.',
            whyItWorks:
              'Usa uma obra brasileira específica, detalha seu foco real (saneamento e moradia) e estabelece continuidade histórica com o presente.',
          },
          commonMistake: {
            label: 'Dado vago ou fonte genérica',
            text: 'Segundo pesquisas recentes feitas por especialistas, a maioria das pessoas no Brasil sofre com falta de moradia desde os primórdios.',
            whyItLosesPoints:
              '"Pesquisas recentes" sem instituição nem recorte não legitima o repertório, e "desde os primórdios" é uma generalização vazia.',
          },
        },
        practice: {
          prompt:
            'Escolha UMA das quatro fontes (lei com artigo, marco histórico, dado de órgão oficial ou obra cultural) e escreva um trecho ligando-a ao tema "desafios do trabalho de cuidado realizado por mulheres no Brasil".',
          placeholder:
            'Ex.: No filme "Que Horas Ela Volta?", a rotina da personagem Val expõe como o trabalho doméstico e de cuidado costuma ser naturalizado e desvalorizado...',
          minWords: 25,
          evaluator: 'c2_specific',
          criteriaLabels: [
            'Citou fonte específica (lei/artigo, marco histórico, instituição oficial ou obra nomeada)',
            'Ligou explicitamente a referência ao trabalho de cuidado / recorte do tema',
            'Manteve o trecho livre de repertório de bolso',
          ],
        },
        apply: {
          ctaLabel: 'Escolher repertório específico em uma redação',
          focusHint: 'Foco no editor: prefira uma lei específica, obra ou marco histórico bem conectado ao eixo do tema.',
        },
      },
      {
        id: 'c2-produtivo-paragrafo',
        order: 4,
        title: 'Tornar o repertório produtivo no parágrafo de desenvolvimento',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'A fórmula de 3 passos dentro do parágrafo (D1 ou D2)',
          concept:
            'Mesmo um repertório excelente perde força se aparecer isolado. Para torná-lo produtivo no desenvolvimento, estruture o parágrafo em três movimentos claros: (1) apresente o tópico frasal e o repertório; (2) relacione explicitamente o repertório com a sua tese ou causa defendida; (3) analise a consequência concreta desse problema na sociedade brasileira.',
          keyPoints: [
            'Passo 1 (Apresentar): traga o repertório já vinculado à ideia central do parágrafo (evite soltar a citação antes de anunciar o argumento).',
            'Passo 2 (Relacionar): use verbos analíticos como "evidencia", "reflete", "comprova" ou "contrasta" para mostrar o vínculo com a realidade atual.',
            'Passo 3 (Analisar consequência): conclua o parágrafo mostrando o que esse cenário gera, perpetua ou agrava para o grupo afetado.',
          ],
          goodExample: {
            label: 'Parágrafo com os 3 movimentos completos',
            text: 'Em primeiro plano, a negligência estatal agrava a insegurança alimentar nas áreas periféricas. Nesse sentido, o geógrafo Josué de Castro, em "Geografia da Fome", já demonstrava que a fome no Brasil não decorre de escassez natural, mas de escolhas políticas e má distribuição de renda. Essa análise evidencia que a falta de políticas contínuas de abastecimento mantém famílias vulneráveis sem acesso regular a alimentos nutritivos, o que compromete o rendimento escolar e aprofunda o ciclo da pobreza.',
            whyItWorks:
              'Apresenta tese + obra específica, relaciona com a causa política atual ("evidencia que...") e fecha analisando a consequência concreta ("compromete o rendimento escolar e aprofunda o ciclo da pobreza").',
          },
          commonMistake: {
            label: 'Repertório colado sem relação nem consequência',
            text: 'Em primeiro plano, há muita fome no Brasil. Josué de Castro escreveu o livro Geografia da Fome falando sobre isso. Portanto, esse problema é muito triste e precisa acabar logo.',
            whyItLosesPoints:
              'Apenas menciona o autor e o livro sem explicar a tese da obra nem desdobrar causas e consequências.',
          },
        },
        practice: {
          prompt:
            'Escreva 1 parágrafo de desenvolvimento completo seguindo os 3 passos (apresentar repertório específico + relacionar com a causa do problema + analisar a consequência) sobre o impacto do uso excessivo de telas na aprendizagem de crianças e adolescentes.',
          placeholder:
            'Ex.: Em primeiro plano, a exposição prolongada às telas sem mediação prejudica a concentração escolar. Segundo diretrizes da Organização Mundial da Saúde (OMS)...',
          minWords: 40,
          evaluator: 'c2_productive',
          criteriaLabels: [
            'Apresentou repertório específico (instituição, lei, obra ou fato)',
            'Relacionou o repertório à tese com conector/verbo analítico ("evidencia", "demonstra", "reflete"...)',
            'Analisou consequência concreta ("compromete", "gera", "agrava", "perpetua"...)',
            'Sem sinais de repertório de bolso',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar o parágrafo produtivo em uma redação',
          focusHint: 'Foco no editor: em D1 e D2, sempre relacione o repertório à tese e feche com a consequência.',
        },
      },
      {
        id: 'c2-substituir-citacao',
        order: 5,
        title: 'Prática final: substituir citação genérica por repertório autoral',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Revisão cirúrgica antes de entregar a folha definitiva',
          concept:
            'Uma habilidade decisiva na reta final de preparação é identificar trechos genéricos no seu próprio rascunho e substituí-los por repertório autoral articulado. Quando você faz essa troca conscientemente, elimina o risco de cair na nota mediana da C2 por repertório de bolso e ganha coerência na C3.',
          keyPoints: [
            'Pergunte ao seu rascunho: "Essa citação poderia estar igual em uma redação sobre outro assunto?" Se sim, reescreva.',
            'Substitua aberturas genéricas ("desde a antiguidade", "a obra Utopia...") por um marco legal, histórico ou cultural ligado ao recorte.',
            'Mantenha a conexão entre o repertório e o fechamento analítico do parágrafo.',
          ],
          goodExample: {
            label: 'Antes (bolso) → Depois (autoral articulado)',
            text: 'O Estatuto da Pessoa Idosa (Lei nº 10.741/2003) assegura proteção integral e participação social aos cidadãos acima de 60 anos. Contudo, a escassez de serviços públicos de inclusão digital impede que milhões de idosos acessem serviços bancários e de saúde com autonomia, ampliando sua exposição a golpes financeiros.',
            whyItWorks:
              'Substitui qualquer citação coringa por uma lei específica do recorte (Estatuto da Pessoa Idosa) e fecha com consequência concreta ligada ao tema.',
          },
          commonMistake: {
            label: 'Trocar um clichê por outro clichê',
            text: 'Conforme Zygmunt Bauman na modernidade líquida, as relações são frágeis e, por isso, a Constituição Federal não protege os idosos na contemporaneidade.',
            whyItLosesPoints:
              'Mantém dois repertórios de bolso seguidos ("Bauman / modernidade líquida" e "Constituição Federal" sem artigo) e não analisa nenhuma causa específica.',
          },
        },
        practice: {
          prompt:
            'Substitua completamente o parágrafo genérico abaixo por um parágrafo autoral com repertório específico, relação clara com a tese e consequência concreta sobre o envelhecimento da população e inclusão de idosos no Brasil.',
          context:
            'Parágrafo genérico para substituir: "Desde a antiguidade, a obra Utopia de Thomas More mostra uma sociedade perfeita. Porém, na contemporaneidade, segundo Aristóteles o homem é um animal político, mas os idosos ainda sofrem preconceito e medidas são necessárias para resolver o impasse."',
          placeholder:
            'Escreva sua versão autoral usando o Estatuto da Pessoa Idosa, dados do IBGE, fato histórico ou obra específica ligada ao envelhecimento...',
          minWords: 38,
          evaluator: 'c2_rewrite',
          criteriaLabels: [
            'Removeu todos os clichês e citações de bolso do texto original',
            'Trouxe repertório específico e pertinente ao tema dos idosos',
            'Articulou o repertório com análise de causa e consequência',
          ],
        },
        apply: {
          ctaLabel: 'Escrever redação completa aplicando a trilha de C2',
          focusHint: 'Foco no editor: revise cada parágrafo para garantir repertório específico e produtivo.',
        },
      },
    ],
  },
  {
    id: 'c3-argumentacao',
    competency: 'c3',
    competencyCode: 'C3',
    title: 'C3: Projeto de texto e argumentação',
    shortTitle: 'Argumentação (C3)',
    summary:
      'Construa uma tese clara com dois recortes, transforme tópicos frasais em argumentos consistentes e aprofunde causa e consequência sem cair no senso comum.',
    estimatedMinutes: 16,
    checkpointPrompt:
      'Você concluiu a trilha de Argumentação (C3). Escreva uma redação completa seguindo um projeto de texto fechado (tese → D1 → D2 → conclusão) e envie para o Prof. Diego validar se não há lacunas argumentativas.',
    steps: [
      {
        id: 'c3-tese-dois-recortes',
        order: 1,
        title: 'Tese clara com 2 recortes causais',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'A bússola do seu projeto de texto',
          concept:
            'Na Competência 3, o corretor procura um projeto de texto estratégico logo na introdução. A forma mais segura de sinalizá-lo é encerrar o primeiro parágrafo com uma tese opinativa que já anuncie os dois eixos causais (ou consequências) que serão desenvolvidos em D1 e D2.',
          keyPoints: [
            'Fuja da tese vaga: "é um problema grave que precisa mudar" não orienta o leitor.',
            'Use estrutura dupla explícita: "não apenas [causa 1], mas também [causa 2]" ou "tanto [eixo 1] quanto [eixo 2]".',
            'O primeiro eixo citado deve virar o tema de D1; o segundo, o tema de D2.',
            'Certifique-se de que a tese responde diretamente a todas as palavras-chave da proposta.',
          ],
          goodExample: {
            label: 'Tese com posicionamento e 2 recortes claros',
            text: 'Nesse cenário, a persistência da evasão escolar no Brasil evidencia um grave impasse social, impulsionado não apenas pela precariedade socioeconômica das famílias, mas também pela baixa atratividade pedagógica do ensino médio.',
            whyItWorks:
              'Apresenta juízo crítico claro ("grave impasse social") e delimita dois recortes objetivos que estruturam automaticamente D1 e D2.',
          },
          commonMistake: {
            label: 'Tese genérica e sem recorte',
            text: 'A evasão escolar é um problema muito grave na sociedade brasileira e precisa ser resolvida com urgência por todos.',
            whyItLosesPoints:
              'Não revela quais causas serão defendidas, deixando o projeto de texto imprevisível e reduzindo a nota da C3.',
          },
        },
        practice: {
          prompt:
            'Escreva apenas a frase de tese (1 período longo) para o tema "desafios para combater a evasão escolar no Brasil", anunciando claramente 2 causas distintas.',
          placeholder:
            'Ex.: Nesse cenário, a persistência da evasão escolar evidencia um impasse estrutural, decorrente não apenas da vulnerabilidade econômica familiar, mas também da falta de...',
          minWords: 20,
          evaluator: 'c3_thesis',
          criteriaLabels: [
            'Articulou posicionamento crítico claro sobre o tema',
            'Anunciou dois recortes/causas com conector duplo ("não apenas... mas também", "tanto... quanto")',
            'Evitou frases vagas como "problema grave que precisa mudar"',
          ],
        },
        apply: {
          ctaLabel: 'Escrever tese com 2 recortes na redação',
          focusHint: 'Foco no editor: termine sua introdução com dois eixos explícitos para D1 e D2.',
        },
      },
      {
        id: 'c3-topico-frasal',
        order: 2,
        title: 'Tópico frasal produtivo',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Abra cada desenvolvimento anunciando um argumento',
          concept:
            'O tópico frasal é a primeira frase do parágrafo de desenvolvimento. Ele deve retomar um dos recortes da sua tese em forma de afirmação analítica — nunca começando direto por uma data, citação ou história sem dizer qual ideia você vai defender.',
          keyPoints: [
            'Abra com operador interparágrafo claro ("Em primeiro plano,", "Ademais,", "Sob essa ótica,").',
            'Retome o recorte da tese como causa ou consequência concreta.',
            'Mantenha a frase objetiva (1 a 2 linhas): o aprofundamento e o repertório vêm logo em seguida.',
          ],
          goodExample: {
            label: 'Tópico frasal claro e argumentativo',
            text: 'Em primeiro plano, a vulnerabilidade socioeconômica de parte significativa dos estudantes compromete diretamente sua permanência na escola básica.',
            whyItWorks:
              'Usa conectivo interparágrafo, retoma o primeiro eixo da tese e já apresenta uma relação clara de causa e efeito.',
          },
          commonMistake: {
            label: 'Abertura expositiva ou vaga',
            text: 'Primeiramente, vou falar sobre o dinheiro das famílias e como isso tem relação com a escola no Brasil hoje em dia.',
            whyItLosesPoints:
              'Usa primeira pessoa ("vou falar") e não sustenta uma tese analítica sobre o mecanismo do problema.',
          },
        },
        practice: {
          prompt:
            'Escreva o tópico frasal (primeira frase de D1 ou D2) defendendo que a "omissão estatal" ou a "desinformação digital" agrava a saúde mental dos jovens.',
          placeholder:
            'Ex.: Sob essa ótica, a disseminação acrítica de padrões irreais nas plataformas digitais agrava o adoecimento emocional de adolescentes...',
          minWords: 16,
          evaluator: 'c3_topic_sentence',
          criteriaLabels: [
            'Iniciou com operador interparágrafo adequado',
            'Apresentou afirmação causal clara (sem primeira pessoa ou rodeios)',
            'Delimitou o foco do parágrafo de forma objetiva',
          ],
        },
        apply: {
          ctaLabel: 'Treinar tópico frasal em uma redação',
          focusHint: 'Foco no editor: leia apenas a 1ª frase de D1 e D2 e confira se cada uma resume seu argumento.',
        },
      },
      {
        id: 'c3-causa-consequencia',
        order: 3,
        title: 'Aprofundamento causa-consequência',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'Como sair do senso comum e evitar lacunas argumentativas',
          concept:
            'O erro mais comum na C3 é parar no "o quê" sem explicar o "porquê" e o "como". Aprofundar é construir uma cadeia lógica: causa estrutural → mecanismo concreto → consequência real na vida das pessoas.',
          keyPoints: [
            'Troque opiniões genéricas ("isso é muito ruim") por relações lógicas ("uma vez que...", "visto que...", "em razão de...").',
            'Pergunte "e daí?" depois de cada afirmação: se a resposta não estiver no texto, há uma lacuna.',
            'Mostre quem é afetado e qual direito ou oportunidade fica comprometido.',
          ],
          goodExample: {
            label: 'Cadeia causal completa sem senso comum',
            text: 'Isso ocorre uma vez que a escassez de creches públicas em regiões periféricas sobrecarrega majoritariamente as mães, impedindo-as de aceitar empregos formais com jornada integral. Consequentemente, essa dinâmica perpetua a dependência financeira e aprofunda a desigualdade de renda entre homens e mulheres.',
            whyItWorks:
              'Liga causa ("escassez de creches"), mecanismo ("sobrecarrega as mães / impede empregos formais") e consequência ("perpetua a dependência financeira e a desigualdade").',
          },
          commonMistake: {
            label: 'Afirmação rasa de senso comum',
            text: 'Esse problema é muito ruim e todo mundo sabe que sempre existiu no país. As pessoas precisam acordar porque isso prejudica muito a sociedade.',
            whyItLosesPoints:
              'Não explica nenhuma causa concreta, usa chavões ("todo mundo sabe", "sempre existiu") e deixa lacunas severas.',
          },
        },
        practice: {
          prompt:
            'Desenvolva uma cadeia de causa e consequência (2 a 3 frases) explicando por que a precarização do transporte público prejudica a população de baixa renda.',
          placeholder:
            'Ex.: Isso ocorre visto que a frota insuficiente nas periferias amplia o tempo de deslocamento diário dos trabalhadores. Consequentemente, essa sobrecarga compromete...',
          minWords: 28,
          evaluator: 'c3_cause_effect',
          criteriaLabels: [
            'Explicou a causa com conector explicativo/causal ("uma vez que", "visto que", "porque"...)',
            'Explicitou consequência concreta sobre o grupo afetado',
            'Evitou chavões de senso comum ("todo mundo sabe", "sempre existiu")',
          ],
        },
        apply: {
          ctaLabel: 'Aprofundar causa e consequência no editor',
          focusHint: 'Foco no editor: após cada argumento em D1 e D2, responda explicitamente ao "por quê?" e ao "qual o efeito?".',
        },
      },
      {
        id: 'c3-fechamento-paragrafo',
        order: 4,
        title: 'Fechamento reflexivo do parágrafo',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Amarre o raciocínio antes de pular para o próximo parágrafo',
          concept:
            'Parágrafos que terminam logo após um exemplo ou dado parecem inacabados. O fechamento reflexivo retoma a ideia central do tópico frasal em 1 período conclusivo, mostrando que aquele ponto da sua tese foi comprovado.',
          keyPoints: [
            'Use microconectivo conclusivo ("Logo,", "Desse modo,", "Dessa forma,", "Com isso,").',
            'Não introduza assunto novo nem proponha intervenção dentro de D1 ou D2.',
            'Retome o impacto daquela causa sobre a cidadania ou sobre o problema central do tema.',
          ],
          goodExample: {
            label: 'Fechamento reflexivo que amarra D1',
            text: 'Desse modo, enquanto persistir o déficit de investimento em infraestrutura sanitária, o direito constitucional à saúde permanecerá restrito às áreas mais ricas das cidades, perpetuando a exclusão histórica das periferias.',
            whyItWorks:
              'Fecha o raciocínio com conector conclusivo, sintetiza o efeito social e não antecipa a proposta de intervenção.',
          },
          commonMistake: {
            label: 'Fechamento moralista ou genérico',
            text: 'Por isso, essa situação é muito triste e tem que mudar logo para que o mundo seja um lugar melhor para todos.',
            whyItLosesPoints:
              'Apela para emoção vaga em vez de sintetizar a consequência analítica do argumento.',
          },
        },
        practice: {
          prompt:
            'Escreva a frase de fechamento reflexivo (1 período) de um parágrafo que argumentou sobre a falta de educação financeira nas escolas.',
          placeholder:
            'Ex.: Dessa forma, a ausência de letramento financeiro no ensino básico reforça a vulnerabilidade econômica dos jovens adultos, perpetuando o ciclo de endividamento...',
          minWords: 18,
          evaluator: 'c3_paragraph_closing',
          criteriaLabels: [
            'Usou conectivo conclusivo de fechamento ("Desse modo", "Logo", "Dessa forma", "Com isso"...)',
            'Sintetizou o efeito analítico do argumento sem chavões emocionais',
            'Evitou fechar com frase vaga ("é muito triste", "tem que mudar")',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar a trilha completa de C3 em uma redação',
          focusHint: 'Foco no editor: termine D1 e D2 com uma frase conclusiva que prove seu tópico frasal.',
        },
      },
    ],
  },
  {
    id: 'c4-coesao',
    competency: 'c4',
    competencyCode: 'C4',
    title: 'C4: Coesão e conectivos',
    shortTitle: 'Coesão e conectivos (C4)',
    summary:
      'Garanta 200 na C4 articulando parágrafos com operadores adequados, variando conectivos internos e eliminando repetições com referenciação precisa.',
    estimatedMinutes: 15,
    checkpointPrompt:
      'Você concluiu a trilha de Coesão (C4). Escreva uma redação completa cuidando da costura entre parágrafos e da referenciação, e envie para validação com áudio de 90s do Prof. Diego.',
    steps: [
      {
        id: 'c4-interparagrafos',
        order: 1,
        title: 'Operadores interparágrafos',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'A costura visível entre Introdução, D1, D2 e Conclusão',
          concept:
            'Para alcançar 200 pontos na Competência 4, a matriz do INEP exige a presença expressiva de elementos coesivos interparágrafos — ou seja, conectivos que ligam um parágrafo ao anterior na abertura de pelo menos dois parágrafos após a introdução (idealmente D1, D2 e Conclusão).',
          keyPoints: [
            'Abertura de D1 (retomada): "Em primeiro plano,", "Sob essa ótica,", "Nesse sentido,", "Em primeira análise,".',
            'Abertura de D2 (adição/contraste): "Ademais,", "Além disso,", "Outrossim,", "Em segundo plano,", "Paralelamente,".',
            'Abertura da Conclusão (síntese): "Portanto,", "Logo,", "Dessa forma,", "Diante do exposto,".',
            'Evite usar "Primeiramente" e "Segundamente" (prefira expressões formais variadas).',
          ],
          goodExample: {
            label: 'Três aberturas articuladas (D1, D2 e Conclusão)',
            text: 'Em primeiro plano, a carência de letramento digital favorece a propagação de boatos. Ademais, a lógica algorítmica das plataformas amplia o alcance de conteúdos alarmistas. Portanto, cabe ao Ministério da Educação ampliar oficinas críticas nas escolas.',
            whyItWorks:
              'Os três parágrafos pós-introdução começam com operadores distintos e semanticamente precisos (ordem, adição e conclusão).',
          },
          commonMistake: {
            label: 'Parágrafos soltos sem operador',
            text: 'A falta de educação é um problema. As redes sociais também pioram tudo. O governo precisa criar projetos.',
            whyItLosesPoints:
              'Não há nenhum operador interparágrafo articulando a progressão lógica do texto.',
          },
        },
        practice: {
          prompt:
            'Escreva 3 frases curtas simulando a abertura de D1, a abertura de D2 e a abertura da Conclusão sobre o tema "impacto da desinformação digital", usando um operador interparágrafo distinto em cada uma.',
          placeholder:
            'D1: Em primeiro plano, ... D2: Ademais, ... Conclusão: Portanto, ...',
          minWords: 24,
          evaluator: 'c4_interparagraph',
          criteriaLabels: [
            'Operador adequado na abertura de D1 ("Em primeiro plano", "Sob essa ótica", "Nesse sentido"...)',
            'Operador de adição/progressão em D2 ("Ademais", "Além disso", "Outrossim", "Em segundo plano"...)',
            'Operador conclusivo na Conclusão ("Portanto", "Logo", "Dessa forma", "Diante do exposto"...)',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar operadores interparágrafos na redação',
          focusHint: 'Foco no editor: confira se D1, D2 e Conclusão começam com operadores claros e diferentes entre si.',
        },
      },
      {
        id: 'c4-intraparagrafo',
        order: 2,
        title: 'Conectivos intraparágrafo (oposição, consequência e concessão)',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Varie a relação lógica dentro de cada parágrafo',
          concept:
            'A coesão intraparágrafo conecta uma frase à outra e mostra domínio das relações argumentativas. Alternar oposição, concessão e consequência evita um texto telegráfico cheio de frases soltas ligadas apenas por "e" ou "mas".',
          keyPoints: [
            'Oposição/contraste: "contudo", "entretanto", "todavia", "no entanto", "em contrapartida".',
            'Concessão (ressalva sofisticada): "embora", "ainda que", "apesar de", "mesmo que".',
            'Consequência: "por conseguinte", "de modo que", "em decorrência disso", "logo", "consequentemente".',
            'Atenção à vírgula: conjunções concessivas introduzem orações subordinadas e não funcionam como ponto final isolado.',
          ],
          goodExample: {
            label: 'Períodos encadeados com concessão, oposição e consequência',
            text: 'Embora a legislação garanta o direito à acessibilidade urbana, a fiscalização municipal ainda é insuficiente. Contudo, a ausência de calçadas adaptadas e rampas restringe a circulação autônoma, de modo que pessoas com deficiência permanecem excluídas do espaço público.',
            whyItWorks:
              'Articula três funções lógicas diferentes (concessão, oposição e consequência) com naturalidade e correção sintática.',
          },
          commonMistake: {
            label: 'Conectivos repetitivos ou informais',
            text: 'A lei garante direitos, mas não funciona. Aí as pessoas ficam sem acesso e daí ninguém consegue resolver direito.',
            whyItLosesPoints:
              'Usa marcas orais ("aí", "e daí") e empobrece a articulação lógica com repetição de "mas" e "e".',
          },
        },
        practice: {
          prompt:
            'Escreva 2 frases conectadas sobre acesso à saúde ou acessibilidade usando pelo menos 2 classes lógicas diferentes entre: oposição, concessão e consequência.',
          placeholder:
            'Ex.: Embora o SUS assegure atendimento universal, regiões interioranas sofrem com a falta de especialistas. Por conseguinte, pacientes precisam percorrer longas distâncias...',
          minWords: 22,
          evaluator: 'c4_intraparagraph',
          criteriaLabels: [
            'Usou pelo menos 2 tipos distintos de conectivos (oposição, concessão ou consequência)',
            'Eliminou conectores informais ("aí", "e daí", "mas tipo")',
          ],
        },
        apply: {
          ctaLabel: 'Variar conectivos internos na redação',
          focusHint: 'Foco no editor: substitua repetições de "mas" e "então" por conectivos de oposição, concessão e consequência.',
        },
      },
      {
        id: 'c4-referenciacao',
        order: 3,
        title: 'Referenciação sem repetição de palavras',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'Retome ideias com pronomes e sinônimos precisos',
          concept:
            'Repetir o mesmo substantivo várias vezes no mesmo parágrafo derruba a nota da C4. A referenciação anafórica substitui termos já citados por pronomes demonstrativos ("esse cenário", "tal problemática", "essas plataformas") ou por expressões equivalentes (sinônimos contextuais).',
          keyPoints: [
            'Pronomes anafóricos: "esse/essa", "tal/tais", "cujo/cuja", "o qual/a qual", "em que".',
            'Retomada encapsuladora: transforme uma frase inteira em um rótulo ("esse cenário", "essa dinâmica", "tal negligência").',
            'Sinônimos contextuais: "redes sociais" → "plataformas digitais", "ambientes virtuais", "tais ferramentas".',
          ],
          goodExample: {
            label: 'Retomada coesa sem repetir o núcleo',
            text: 'As redes sociais ampliaram o alcance da comunicação instantânea entre jovens. Entretanto, essas plataformas frequentemente priorizam conteúdos sensacionalistas, o que expõe a juventude a informações enganosas e reforça esse cenário de vulnerabilidade digital.',
            whyItWorks:
              'Substitui "redes sociais" por "essas plataformas" e "jovens" por "juventude", além de encapsular o problema em "esse cenário".',
          },
          commonMistake: {
            label: 'Repetição mecânica de palavras',
            text: 'As redes sociais influenciam os jovens. Mas as redes sociais trazem riscos aos jovens porque as redes sociais prendem os jovens em conteúdos ruins nas redes sociais.',
            whyItLosesPoints:
              'Repete "redes sociais" quatro vezes e "jovens" três vezes, prejudicando a fluidez e a progressão lexical.',
          },
        },
        practice: {
          prompt:
            'Reescreva o trecho repetitivo abaixo eliminando as repetições de "redes sociais" e "jovens" com pronomes referenciais ("essas", "tais", "esse cenário") e sinônimos.',
          context:
            'Trecho repetitivo: "As redes sociais moldam a opinião dos jovens. Porém, as redes sociais expõem os jovens a boatos e, por isso, as redes sociais afetam a saúde mental dos jovens."',
          placeholder:
            'Ex.: As redes sociais moldam a opinião dos jovens. Contudo, essas plataformas também expõem a juventude a boatos, afetando...',
          minWords: 20,
          evaluator: 'c4_referentiation',
          criteriaLabels: [
            'Usou referenciação anafórica ("essas", "tais", "esse cenário", "o qual", "em que"...)',
            'Evitou repetir "redes sociais" ou "jovens" mais de 1 vez',
            'Empregou sinônimos ou expressões equivalentes',
          ],
        },
        apply: {
          ctaLabel: 'Revisar repetições na redação',
          focusHint: 'Foco no editor: procure substantivos repetidos no mesmo parágrafo e troque por pronomes ou sinônimos.',
        },
      },
      {
        id: 'c4-revisao-fluidez',
        order: 4,
        title: 'Revisão de fluidez e inadequações coesivas',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Corrija as inadequações que travam a C4 em 160 pontos',
          concept:
            'Mesmo quem usa muitos conectivos perde 40 pontos na C4 quando comete inadequação semântica. O deslize mais famoso do ENEM é usar "onde" para ideias abstratas (uma situação ou período não é um lugar físico): nesses casos, use "em que" ou "no qual/na qual".',
          keyPoints: [
            'Troque "onde" abstrato por "em que", "na qual" ou "no qual" (ex.: "uma realidade em que...", não "uma realidade onde...").',
            'Elimine vícios orais de transição ("aí", "daí", "tipo assim", "meio que").',
            'Confira se duas frases seguidas não começam com a mesma palavra.',
          ],
          goodExample: {
            label: 'Texto fluido e sem inadequações coesivas',
            text: 'Vivemos uma realidade em que a hiperconexão redefine as relações escolares. Diante disso, torna-se indispensável promover o diálogo crítico, de modo que os estudantes desenvolvam autonomia frente às telas.',
            whyItWorks:
              'Usa "em que" corretamente para ideia abstrata ("realidade") e articula o parágrafo com dois operadores formais distintos.',
          },
          commonMistake: {
            label: 'Inadequação de "onde" e oralidade',
            text: 'Vivemos uma situação onde os alunos usam o celular o tempo todo. Aí isso atrapalha a aula e daí o aprendizado cai bastante.',
            whyItLosesPoints:
              'Emprega "onde" para "situação" (inadequação clássica na C4) e recorre às marcas orais "aí" e "daí".',
          },
        },
        practice: {
          prompt:
            'Reescreva o trecho abaixo corrigindo o uso inadequado de "onde", eliminando as marcas orais ("aí", "daí") e inserindo pelo menos 2 conectivos formais distintos.',
          context:
            'Trecho com falhas: "O Brasil enfrenta um cenário onde faltam políticas de leitura. Aí os estudantes leem menos e daí têm mais dificuldade de interpretação."',
          placeholder:
            'Ex.: O Brasil enfrenta um cenário em que faltam políticas de leitura. Nesse sentido, ... de modo que ...',
          minWords: 20,
          evaluator: 'c4_fluidity_review',
          criteriaLabels: [
            'Corrigiu o "onde" abstrato (usando "em que", "no qual" ou "na qual")',
            'Eliminou marcas orais ("aí", "daí", "tipo assim")',
            'Empregou pelo menos 2 operadores coesivos formais distintos',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar a trilha completa de C4 em uma redação',
          focusHint: 'Foco no editor: faça uma varredura buscando "onde", "aí" e inícios de frase repetidos.',
        },
      },
    ],
  },
  {
    id: 'c1-norma',
    competency: 'c1',
    competencyCode: 'C1',
    title: 'C1: Norma culta e fluidez',
    shortTitle: 'Norma culta (C1)',
    summary:
      'Blindagem rápida contra os desvios que mais tiram pontos na Competência 1: crase e regência, concordância, pontuação e revisão pré-entrega.',
    estimatedMinutes: 15,
    checkpointPrompt:
      'Você concluiu a trilha de Norma Culta (C1). Escreva uma redação completa, aplique a revisão final pré-entrega e envie para o Prof. Diego conferir desvios sutis de sintaxe e precisão lexical.',
    steps: [
      {
        id: 'c1-crase-regencia',
        order: 1,
        title: 'Crase e regência sem armadilhas',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Os casos de crase e regência que mais aparecem no ENEM',
          concept:
            'A crase é a fusão da preposição "a" com o artigo feminino "a(s)". Na dúvida, faça o teste do masculino: se ao trocar a palavra feminina por uma masculina surgir "ao(s)", há crase (ex.: "acesso ao ensino" → "acesso à educação"). Já na regência verbal, fique atento a verbos clássicos como "chegar a", "implicar" (sem "em") e "preferir X a Y".',
          keyPoints: [
            'Nunca use crase antes de verbos ("a fazer"), palavras masculinas ("a respeito") ou pronomes indefinidos/demonstrativos sem artigo ("a esse", "a todos", "a uma").',
            'Crase frequente no ENEM: "acesso à educação", "direito à saúde", "combate à desinformação", "frente às desigualdades".',
            'Regência segura: "chegar à escola" (não "na"), "implica mudanças" (não "implica em"), "preferir leitura a telas" (não "do que").',
          ],
          goodExample: {
            label: 'Crase e regência corretas',
            text: 'Garantir o acesso à educação de qualidade exige enfrentar a evasão escolar frente a esse cenário desigual. Além disso, a negligência estatal implica perdas severas à sociedade brasileira.',
            whyItWorks:
              'Aplica crase em "acesso à educação" e "perdas à sociedade", evita crase antes de "esse" e usa "implica" como transitivo direto (sem "em").',
          },
          commonMistake: {
            label: 'Crase proibida e erro de regência',
            text: 'Para garantir acesso a educação frente à esse problema, o Estado precisa chegar na escola rápido, pois a omissão implica em prejuízos à todos.',
            whyItLosesPoints:
              'Omite crase em "acesso à educação", coloca crase proibida em "à esse" e "à todos", e erra a regência de "chegar na" e "implica em".',
          },
        },
        practice: {
          prompt:
            'Reescreva a frase abaixo corrigindo todos os erros de crase e regência.',
          context:
            'Frase com desvios: "O acesso a educação básica é indispensável frente à esse desafio, pois a falta de investimento implica em prejuízos à todos os cidadãos que chegam na escola pública."',
          placeholder:
            'Ex.: O acesso à educação básica é indispensável frente a esse desafio, pois a falta de investimento implica prejuízos a todos...',
          minWords: 18,
          evaluator: 'c1_crase_regencia',
          criteriaLabels: [
            'Aplicou crase correta em expressão feminina (ex.: "acesso à educação", "direito à saúde")',
            'Removeu crase proibida antes de pronome/masculino/verbo ("à esse", "à todos")',
            'Corrigiu a regência verbal ("implica" sem "em", "chegar a" sem "na")',
          ],
        },
        apply: {
          ctaLabel: 'Revisar crase e regência na redação',
          focusHint: 'Foco no editor: teste todo "à" trocando o substantivo por um masculino para confirmar se vira "ao".',
        },
      },
      {
        id: 'c1-concordancia',
        order: 2,
        title: 'Concordância verbal e nominal',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'Verbos impessoais e sujeitos distantes',
          concept:
            'Na pressa da prova, dois tipos de erro derrubam a C1: pluralizar verbos impessoais ("haver" no sentido de existir e "fazer" indicando tempo) e deixar o verbo no singular quando o sujeito está no plural ou distante.',
          keyPoints: [
            '"Haver" (= existir) e "Fazer" (tempo decorrido) ficam sempre no singular: "havia problemas", "faz anos" (nunca "haviam" ou "fazem anos").',
            '"Existir" concorda normalmente: "existem muitos fatores" (nunca "existe muitos fatores").',
            '"Trata-se de" (com preposição) permanece no singular: "trata-se de medidas urgentes".',
          ],
          goodExample: {
            label: 'Concordância impecável',
            text: 'Faz anos que havia falhas na política de saneamento básico. Além disso, existem muitos dados do IBGE que mostram como trata-se de um desafio estrutural.',
            whyItWorks:
              'Mantém "faz" e "havia" no singular, flexiona "existem" e "mostram" no plural e preserva o singular em "trata-se de".',
          },
          commonMistake: {
            label: 'Desvios clássicos de concordância',
            text: 'Fazem anos que haviam falhas no sistema. Ainda hoje existe muitos dados que mostra que tratam-se de problemas graves.',
            whyItLosesPoints:
              'Pluraliza indevidamente "fazem anos", "haviam falhas" e "tratam-se de", além de deixar "existe muitos dados" no singular.',
          },
        },
        practice: {
          prompt:
            'Reescreva o trecho abaixo corrigindo todos os erros de concordância verbal.',
          context:
            'Trecho com desvios: "Fazem anos que haviam problemas graves de acessibilidade no transporte. Ainda hoje existe muitas falhas e tratam-se de medidas urgentes."',
          placeholder:
            'Ex.: Faz anos que havia problemas graves de acessibilidade no transporte. Ainda hoje existem muitas falhas...',
          minWords: 16,
          evaluator: 'c1_concordancia',
          criteriaLabels: [
            'Corrigiu verbos impessoais ("faz anos", "havia problemas")',
            'Ajustou concordância de "existem" e manteve "trata-se de" no singular',
            'Sem desvios de pluralização no trecho revisado',
          ],
        },
        apply: {
          ctaLabel: 'Conferir concordância em uma redação',
          focusHint: 'Foco no editor: faça uma busca mental por "haver", "fazer", "existir" e "trata-se de" antes de enviar.',
        },
      },
      {
        id: 'c1-pontuacao',
        order: 3,
        title: 'Pontuação: vírgula entre sujeito e verbo e deslocamentos',
        readingMinutes: 4,
        understand: {
          conceptTitle: 'A regra de ouro da vírgula na redação do ENEM',
          concept:
            'A estrutura sintática avaliada na C1 penaliza fortemente duas falhas de vírgula: separar o sujeito do verbo com uma vírgula solta (erro gravíssimo de leitura) e esquecer de isolar adjuntos adverbiais ou conectivos deslocados no início da frase.',
          keyPoints: [
            'PROIBIDO: "A falta de investimento em educação básica, compromete o futuro dos jovens." (uma única vírgula entre sujeito e verbo).',
            'CORRETO: "A falta de investimento em educação básica compromete o futuro dos jovens."',
            'PERMITIDO (aposto entre DUAS vírgulas): "O Brasil, país de dimensões continentais, enfrenta desafios urbanos."',
            'Isole conectivos e deslocamentos iniciais: "Portanto,", "No cenário atual,", "Atualmente,", "Na prática,".',
          ],
          goodExample: {
            label: 'Pontuação precisa nos deslocamentos e sem quebra sujeito-verbo',
            text: 'No cenário brasileiro atual, o acesso à saúde ainda é desigual. Portanto, a ausência de planejamento contínuo compromete o atendimento básico e amplia a vulnerabilidade social.',
            whyItWorks:
              'Isola corretamente os termos deslocados ("No cenário brasileiro atual," e "Portanto,") e mantém sujeito e verbo unidos sem vírgula indevida.',
          },
          commonMistake: {
            label: 'Vírgula entre sujeito e verbo + deslocamento sem vírgula',
            text: 'No cenário brasileiro atual o acesso à saúde ainda é desigual. A ausência de planejamento contínuo, compromete o atendimento básico.',
            whyItLosesPoints:
              'Separa o sujeito ("A ausência de planejamento contínuo") do verbo ("compromete") e omite a vírgula após o adjunto adverbial inicial.',
          },
        },
        practice: {
          prompt:
            'Reescreva o trecho abaixo removendo a vírgula proibida entre sujeito e verbo e inserindo a vírgula correta após a expressão deslocada no início da frase.',
          context:
            'Trecho com desvios: "Atualmente a falta de saneamento básico nas periferias, compromete a saúde pública e agrava a desigualdade social."',
          placeholder:
            'Ex.: Atualmente, a falta de saneamento básico nas periferias compromete a saúde pública e agrava a desigualdade social.',
          minWords: 14,
          evaluator: 'c1_pontuacao',
          criteriaLabels: [
            'Removeu a vírgula solta entre sujeito e verbo',
            'Isolou com vírgula o conectivo ou adjunto adverbial inicial ("Atualmente,", "No Brasil,"...)',
            'Pontuação final adequada e sem vírgulas duplas',
          ],
        },
        apply: {
          ctaLabel: 'Revisar vírgulas na redação',
          focusHint: 'Foco no editor: leia em voz baixa e verifique se nenhuma vírgula isolada separa quem pratica a ação do verbo.',
        },
      },
      {
        id: 'c1-revisao-rapida',
        order: 4,
        title: 'Revisão rápida pré-entrega (checklist de 5 minutos)',
        readingMinutes: 3,
        understand: {
          conceptTitle: 'O filtro final antes de passar a limpo ou enviar',
          concept:
            'Muitos alunos perdem 40 pontos na C1 por desvios que saberiam corrigir se fizessem uma revisão focada de 5 minutos. Em vez de reler só o sentido, faça uma leitura caçando 4 itens: marcas orais ("a gente", "pra", "tá"), vírgula entre sujeito e verbo, concordância de "haver/fazer" e crase/regência.',
          keyPoints: [
            'Elimine qualquer marca de oralidade: "a gente" → "a sociedade / o país"; "pra" → "para"; "vc" → "o cidadão".',
            'Confira maiúscula no início dos períodos e ponto final no encerramento.',
            'Valide se não sobrou nenhuma vírgula entre sujeito e verbo nem crase antes de pronome masculino.',
          ],
          goodExample: {
            label: 'Trecho revisado e pronto para entrega',
            text: 'Atualmente, a sociedade precisa investir em educação pública, pois faz anos que o país enfrenta falhas estruturais. A omissão estatal compromete o direito à cidadania e amplia a exclusão social.',
            whyItWorks:
              'Registro formal limpo, sem oralidade, com concordância, crase e pontuação rigorosamente adequadas.',
          },
          commonMistake: {
            label: 'Rascunho enviado sem revisão final',
            text: 'Hoje a gente precisa melhorar a educação pra valer, pois fazem anos que haviam falhas. A omissão do governo, compromete o acesso à esse direito.',
            whyItLosesPoints:
              'Acumula oralidade ("a gente", "pra"), erro de concordância ("fazem anos", "haviam"), vírgula sujeito-verbo e crase proibida ("à esse").',
          },
        },
        practice: {
          prompt:
            'Faça a revisão final do rascunho abaixo corrigindo oralidade, concordância, vírgula entre sujeito e verbo e crase proibida.',
          context:
            'Rascunho para revisar: "Atualmente a gente vê que fazem anos que haviam falhas na saúde pública. A falta de investimento, prejudica o acesso à esse serviço essencial pra população."',
          placeholder:
            'Ex.: Atualmente, observa-se que faz anos que havia falhas na saúde pública. A falta de investimento prejudica o acesso a esse serviço essencial para a população.',
          minWords: 18,
          evaluator: 'c1_revisao',
          criteriaLabels: [
            'Eliminou marcas de oralidade ("a gente", "pra", "tá", "vc"...)',
            'Corrigiu concordância ("faz anos", "havia") e crase proibida ("à esse")',
            'Removeu a vírgula entre sujeito e verbo e manteve pontuação formal',
          ],
        },
        apply: {
          ctaLabel: 'Aplicar o checklist de C1 em uma redação completa',
          focusHint: 'Foco no editor: reserve os 5 minutos finais para caçar oralidade, vírgula sujeito-verbo, concordância e crase.',
        },
      },
    ],
  },
];

export function getTrailById(trailId?: string | null): Trail | undefined {
  if (!trailId) return undefined;
  return TRAILS.find((t) => t.id === trailId);
}

const SPECIFIC_AGENT_REGEX =
  /\b(minist[eé]rio\s+d[aeos]|secretarias?\s+(?:estaduais?|municipais?)|prefeituras?|congresso\s+nacional|poder\s+(?:legislativo|judici[aá]rio)|minist[eé]rio\s+p[uú]blico|escolas?|universidades?|conselho\s+nacional|ibge|mec|sus|anvisa|inss|ipea|defensoria\s+p[uú]blica|ongs?|institui[çc][oõ]es\s+de\s+ensino|plataformas?\s+digitais?|emissoras?|empresas?\s+de\s+tecnologia)\b/i;

const GENERIC_GOV_REGEX = /\bo\s+governo\s+(?:deve|precisa|tem\s+que|poderia)\b/i;

const ACTION_REGEX =
  /\b(criar|ampliar|promover|implementar|fiscalizar|financiar|investir|oferecer|capacitar|desenvolver|reformular|instituir|garantir|elaborar|estabelecer|realizar|disponibilizar|expandir|assegurar|fomentar|incentivar|regulamentar|ofertar|inserir|integrar|modernizar|adaptar|construir|refor[çc]ar|executar|implantar)\b/i;

const DETAILING_REGEX =
  /(?:tais\s+como|como\s+(?:a|o|os|as|por\s+exemplo)|a\s+exemplo\s+d[aeo]|por\s+exemplo|incluindo|o\s+que\s+inclui|[oó]rg[aã]o\s+respons[aá]vel|pasta\s+respons[aá]vel|institui[çc][aã]o\s+(?:respons[aá]vel|encarregada)|respons[aá]vel\s+pel[ao]|encarregad[ao]\s+d[aeo]|em\s+parceria\s+com|em\s+conjunto\s+com|em\s+articula[çc][aã]o\s+com|—[^—]{8,}—|\([^)]{8,}\)|,\s*(?:respons[aá]vel|[oó]rg[aã]o|institui[çc][aã]o|setor|medida|estruturas?|ferramentas?|a[çc][oõ]es)[^,.]{6,},)/i;

const CONCLUSIVE_CONNECTIVE_REGEX =
  /\b(portanto|logo|dessa\s+forma|desse\s+modo|assim|em\s+suma|em\s+s[ií]ntese|diante\s+disso|diante\s+do\s+exposto|por\s+conseguinte)\b/i;

const SPECIFIC_REPERTOIRE_REGEX =
  /(?:art\.?\s*\d+|artigo\s+\d+|lei\s*(?:n[º°]?\.?)?\s*[\d./]+|estatuto\s+d[aeo]|marco\s+civil|declara[çc][aã]o\s+universal|constitui[çc][aã]o\s+(?:federal(?:\s+de\s+1988)?|cidad[aã]).{0,45}(?:art\.?|artigo\s+\d|inciso)|\b(?:ibge|oms|onu|ipea|inep|unesco|unicef|fiocruz|sus|pisa|pns|pnad|organiza[çc][aã]o\s+mundial\s+da\s+sa[uú]de)\b|(?:revolta\s+da\s+vacina|revolu[çc][aã]o\s+industrial|ditadura\s+militar|per[ií]odo\s+colonial|redemocratiza[çc][aã]o|d[eé]cada\s+de\s+\d{2,4}|s[eé]culo\s+(?:x{0,2}[iv]+|\d+)|\b(?:18|19|20)\d{2}\b)|(?:filme|livro|obra|romance|document[aá]rio|s[eé]rie|novela|can[çc][aã]o|m[uú]sica|poema|pe[çc]a|estudo|pesquisa|relat[oó]rio|diretrizes?)\s+["“']?[\p{L}\d]|["“][^"”]{4,60}["”])/iu;

const ANALYTICAL_LINK_REGEX =
  /\b(evidencia|comprova|ilustra|reflete|contrasta|revela|demonstra|refor[çc]a|corrobora|mostra|exp[oõ]e|aponta|dialoga|relaciona|explica|contudo|entretanto|todavia|por[eé]m|no\s+entanto|embora|apesar\s+de|na\s+pr[aá]tica|nesse\s+sentido|sob\s+essa\s+[oó]tica)\b/i;

const CONSEQUENCE_REGEX =
  /\b(gera|gerando|perpetua|perpetuando|agrava|agravando|compromete|comprometendo|impede|impedindo|mant[eé]m|mantendo|amplia|ampliando|aprofunda|aprofundando|reduz|reduzindo|limita|limitando|prejudica|prejudicando|resulta|acarreta|consequ[eê]ncia|efeito|impacto|vulnerabilidade|exclus[aã]o|desigualdade|evas[aã]o|abandono|exposi[çc][aã]o)\b/i;

const EXTRA_POCKET_CARTILHA_2026_REGEX =
  /(?:plat[aã]o[^.]{0,50}rep[uú]blica|obra\s+["“]?a\s+rep[uú]blica["”]?|arist[oó]teles[^.]{0,50}animal\s+pol[ií]tico|\banimal\s+pol[ií]tico\b)/i;

// --- C3 (Argumentação) ---
const THESIS_STANCE_REGEX =
  /\b(impasse|problema|desafio|obst[aá]culo|entrave|urge|necess[aá]rio|exige|evidencia|reflete|revela|decorre|impulsionad[ao]|perpetua|persist[ea]|agrava|compromete|inaceit[aá]vel|alarmante|estrutural|neglig[eê]ncia|omiss[aã]o)\b/i;

const DUAL_AXIS_REGEX =
  /(?:n[aã]o\s+(?:apenas|somente|s[oó]).{3,80}mas\s+tamb[eé]m|tanto\b.{3,80}\bquanto\b|de\s+um\s+lado.{3,80}de\s+outro|somad[ao]\s+a|aliad[ao]\s+a|bem\s+como|al[eé]m\s+d[aeo]|e\s+(?:pel[ao]|d[ao]|a|o)\s+(?:falta|aus[eê]ncia|omiss[aã]o|baixa|precariedade|escassez|desigualdade|desinforma[çc][aã]o|neglig[eê]ncia|car[eê]ncia|invisibilidade|exclus[aã]o))/i;

const COMMON_SENSE_CLICHE_REGEX =
  /\b(todo\s+mundo\s+sabe|sempre\s+existiu|precisa\s+acordar|mundo\s+seja\s+um\s+lugar\s+melhor|muito\s+triste|tem\s+que\s+mudar\s+logo|resolvida\s+com\s+urg[eê]ncia\s+por\s+todos)\b/i;

const D1_OPENING_CONNECTIVE_REGEX =
  /\b(em\s+primeiro\s+plano|em\s+primeira\s+an[aá]lise|sob\s+essa\s+[oó]tica|nesse\s+sentido|nessa\s+perspectiva|nesse\s+contexto|de\s+in[ií]cio|a\s+princ[ií]pio|diante\s+desse\s+cen[aá]rio|primeiramente)\b/i;

const D2_OPENING_CONNECTIVE_REGEX =
  /\b(ademais|al[eé]m\s+disso|outrossim|em\s+segundo\s+plano|em\s+segunda\s+an[aá]lise|somado\s+a\s+isso|paralelamente|por\s+outro\s+lado|somada\s+a\s+esse\s+cen[aá]rio|ainda\s+nessa\s+l[oó]gica)\b/i;

const CAUSAL_MARKER_REGEX =
  /\b(porque|uma\s+vez\s+que|visto\s+que|j[aá]\s+que|haja\s+vista|em\s+raz[aã]o\s+d[aeo]|em\s+virtude\s+d[aeo]|decorre|provoca|causa|devido\s+[aà]|posto\s+que|dado\s+que|na\s+medida\s+em\s+que|por\s+conta\s+d[aeo]|fomenta|sobrecarrega|impulsiona)\b/i;

const FIRST_PERSON_REGEX = /\b(eu\s+acho|eu\s+penso|vou\s+falar|vamos\s+ver|neste\s+texto\s+vou|minha\s+opini[aã]o)\b/i;

// --- C4 (Coesão) ---
const C4_OPPOSITION_REGEX =
  /\b(contudo|entretanto|todavia|por[eé]m|no\s+entanto|em\s+contrapartida|por\s+outro\s+lado)\b/i;

const C4_CONCESSION_REGEX =
  /\b(embora|ainda\s+que|apesar\s+d[aeo]|mesmo\s+que|conquanto|malgrado|se\s+bem\s+que|posto\s+que)\b/i;

const C4_CONSEQUENCE_REGEX =
  /\b(por\s+conseguinte|de\s+modo\s+que|em\s+decorr[eê]ncia\s+disso|consequentemente|assim|logo|portanto|dessa\s+forma|desse\s+modo|por\s+isso|com\s+isso|de\s+sorte\s+que)\b/i;

const C4_INFORMAL_CONNECTIVE_REGEX =
  /(?:^|[^\p{L}\d])(?:mas\s+tipo|tipo\s+assim|e\s+da[ií]|ent[aã]o\s+assim|meio\s+que)(?=$|[^\p{L}\d])|(?:^|[.!?]\s+)(?:a[ií]|da[ií])(?=$|[^\p{L}\d])/iu;

const C4_ANAPHORA_REGEX =
  /\b(ess[ea]s?|est[ea]s?|tal|tais|cuj[oa]s?|o\s+qual|a\s+qual|os\s+quais|as\s+quais|em\s+que|nele|nela|neles|nelas|disso|desse|dessa|nessa|nesse|sobre\s+ele|sobre\s+ela)\b/i;

const C4_SYNONYMS_REGEX =
  /\b(plataformas?|ambientes?\s+(?:digitais?|virtuais?)|ferramentas?|m[ií]dias?|aplicativos?|juventude|adolescentes?|p[uú]blico\s+juvenil|usu[aá]rios?|internautas?|parcela\s+jovem|grupo)\b/i;

const PHYSICAL_PLACE_BEFORE_ONDE_REGEX =
  /\b(pa[ií]s|brasil|cidade|estado|munic[ií]pio|escola|sala|rua|bairro|favela|periferia|regi[aã]o|territ[oó]rio|local|lugar|hospital|institui[çc][aã]o|casa|comunidade|campo|espa[çc]o\s+f[ií]sico|centro|pra[çc]a)\b/i;

function hasAbstractOndeError(text: string): boolean {
  const regex = /\bonde\b/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = Math.max(0, match.index - 45);
    const contextBefore = text.slice(start, match.index);
    if (!PHYSICAL_PLACE_BEFORE_ONDE_REGEX.test(contextBefore)) {
      return true;
    }
  }
  return false;
}

function countPhraseOccurrences(text: string, phraseRegex: RegExp): number {
  const global = new RegExp(phraseRegex.source, 'gi');
  const matches = text.match(global);
  return matches ? matches.length : 0;
}

function countDistinctFormalConnectors(text: string): number {
  const patterns: RegExp[] = [
    D1_OPENING_CONNECTIVE_REGEX,
    D2_OPENING_CONNECTIVE_REGEX,
    C4_OPPOSITION_REGEX,
    C4_CONCESSION_REGEX,
    C4_CONSEQUENCE_REGEX,
    CAUSAL_MARKER_REGEX,
  ];
  const matched = new Set<string>();
  for (const pat of patterns) {
    const g = new RegExp(pat.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = g.exec(text)) !== null) {
      matched.add(m[0].toLowerCase().replace(/\s+/g, ' ').trim());
    }
  }
  return matched.size;
}

// --- C1 (Norma Culta) ---
const C1_ORALITY_REGEX =
  /(?:^|[^\p{L}\d])(a\s+gente|pra|pro|pras|pros|vc|vcs|pq|tb|tbm|tipo\s+assim|t[aá]|tava|n[eé]|ent[aã]o\s+tipo|neg[oó]cio)(?=$|[^\p{L}\d])/iu;

const C1_WRONG_CRASE_REGEX =
  /(?:^|[^\p{L}\d])à\s+(?:esse|essa|este|esta|isso|todos|todas|um|uma|cada|qualquer|ele|ela|eles|elas|seu|sua|o|os|nosso|nossa|fazer|ser|ter|ir|garantir|promover|reduzir|ampliar|combater|partir|respeito)(?=$|[^\p{L}\d])/iu;

const C1_MISSING_CRASE_REGEX =
  /(?:^|[^\p{L}\d])(?:acesso|direito|combate|enfrentamento|est[ií]mulo|incentivo|apoio|obedi[eê]ncia|aten[çc][aã]o|oposi[çc][aã]o|refer[eê]ncia)\s+a\s+(?:educa[çc][aã]o|sa[uú]de|informa[çc][aã]o|cultura|cidadania|moradia|internet|popula[çc][aã]o|tecnologia|desigualdade|viol[eê]ncia|escola|sociedade)(?=$|[^\p{L}\d])/iu;

const C1_VALID_CRASE_REGEX =
  /(?:^|[^\p{L}\d])à(?:s)?\s+(?:educa[çc][aã]o|sa[uú]de|informa[çc][aã]o|internet|cultura|cidadania|moradia|popula[çc][aã]o|sociedade|viol[eê]ncia|desigualdade|desinforma[çc][aã]o|escolas?|pol[ií]ticas?|normas?|leis?|medidas?|tecnologias?|plataformas?|redes?|comunidades?|periferias?|favelas?)(?=$|[^\p{L}\d])/iu;

const C1_WRONG_REGENCIA_REGEX =
  /\b(?:chegar|chegam|chegou|ir|vai|levar)\s+n[oa]s?\b|\bpreferir\s+.{1,25}\s+do\s+que\b|\bimplic(?:a|am|ou|ar)\s+em\b|\bacarret(?:a|am|ou)\s+em\b/i;

const C1_AGREEMENT_ERROR_REGEX =
  /\bfazem\s+(?:\d+\s+|muitos?\s+|alguns?\s+|v[aá]rios?\s+)?anos?\b|\bhaviam\s+(?:muit[oa]s?|v[aá]ri[oa]s?|divers[oa]s?|algum[oa]s?|falhas?|problemas?|casos?|dados?|pessoas?|in[uú]mer[oa]s?)\b|\btratam-se\s+de\b|\bprecisam-se\s+de\b|\bnecessitam-se\s+de\b|\bexiste\s+(?:muit[oa]s?|v[aá]ri[oa]s?|divers[oa]s?|in[uú]mer[oa]s?|problemas?|falhas?|fatores?|medidas?|pessoas?|jovens?|casos?|dados?)\b|\b(?:os|as)\s+(?:dado|estudo|jovem|aluno|problema|fator|governo|escola|rede|lei|direito)\s+(?:mostra|indica|revela|aponta|sofre|precisa|deve|causa|gera|tem)\b/i;

const C1_FINITE_VERBS_PATTERN =
  '(?:é|são|foi|foram|está|estão|compromete|comprometem|prejudica|prejudicam|impede|impedem|gera|geram|causa|causam|dificulta|dificultam|agrava|agravam|mostra|mostram|indica|indicam|evidencia|evidenciam|revela|revelam|deve|devem|precisa|precisam|pode|podem|tem|têm|faz|fazem|afeta|afetam|limita|limitam|reforça|reforçam)';

const C1_SUBJECT_VERB_COMMA_REGEX = new RegExp(
  `(?:^|[.!?]\\s+)(?:(?:a|o|os|as|um|uma|esse|essa|este|esta)\\s+[^,.!?;:]{3,50}),\\s+${C1_FINITE_VERBS_PATTERN}(?=$|[^\\p{L}\\d])`,
  'iu'
);

const C1_DISPLACED_OPENING_NEEDS_COMMA_REGEX =
  /(?:^|[.!?]\s+)(?:atualmente|hodiernamente|portanto|contudo|entretanto|todavia|ademais|logo|primeiramente|diante\s+disso|nesse\s+sentido|no\s+cen[aá]rio\s+[\p{L}\s]{3,25}|no\s+brasil|na\s+pr[aá]tica)\s+(?!,)(?:o|a|os|as|um|uma|essa|esse|esta|este|muitos|muitas|falta|ainda)\b/iu;

const C1_OPENING_WITH_COMMA_REGEX =
  /(?:^|[.!?]\s+)(?:atualmente|hodiernamente|portanto|contudo|entretanto|todavia|ademais|logo|primeiramente|diante\s+disso|nesse\s+sentido|sob\s+essa\s+[oó]tica|no\s+cen[aá]rio\s+[^,.]{3,35}|no\s+brasil|na\s+pr[aá]tica|em\s+primeiro\s+plano|em\s+segundo\s+plano),/iu;

function hasSubjectVerbCommaError(text: string): boolean {
  const sentences = text.split(/(?<=[.!?])\s+/);
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    // Remove leading adverbial/connective with its own comma so "Atualmente, a falta..., compromete" is still caught
    const body = trimmed.replace(
      /^(?:atualmente|hodiernamente|portanto|contudo|entretanto|todavia|ademais|logo|primeiramente|diante\s+disso|nesse\s+sentido|sob\s+essa\s+[oó]tica|no\s+brasil|na\s+pr[aá]tica|em\s+primeiro\s+plano|em\s+segundo\s+plano|no\s+cen[aá]rio\s+[^,.]{3,35}),\s*/i,
      ''
    );
    if (C1_SUBJECT_VERB_COMMA_REGEX.test(body)) {
      return true;
    }
  }
  return false;
}

function scanPocketAlertsWithCartilha2026(text: string): {
  diag: ReturnType<typeof scanEssayQuickDiagnostics>;
  alerts: PocketAlert[];
} {
  const diag = scanEssayQuickDiagnostics(text);
  const alerts: PocketAlert[] = [...diag.pocketAlerts];
  const extraMatch = text.match(EXTRA_POCKET_CARTILHA_2026_REGEX);
  if (extraMatch?.[0] && !alerts.some((a) => a.id === 'cartilha_2026_classico_bolso')) {
    alerts.unshift({
      id: 'cartilha_2026_classico_bolso',
      label: 'Citação clássica de bolso (Platão / Aristóteles)',
      matchedText: extraMatch[0].trim(),
      severity: 'alto',
      tip: 'A Cartilha 2026 alerta contra citações decoradas como Platão/A República ou Aristóteles/animal político coladas sem vínculo real com o argumento. Troque por repertório específico ao recorte.',
    });
  }
  return { diag, alerts };
}

/**
 * Avaliador imediato no cliente para os exercícios práticos das trilhas (sem custo de crédito).
 * Reutiliza `scanEssayQuickDiagnostics` de `src/lib/enem/pocketRepertoireScanner.ts`.
 */
export function evaluateTrailPractice(step: TrailStep, rawText: string): PracticeEvaluation {
  const cleanText = (rawText || '').trim();
  const { diag, alerts } = scanPocketAlertsWithCartilha2026(cleanText);
  const wordCount = diag.wordCount;
  const hasMinLength = wordCount >= step.practice.minWords;

  const hasValidAgent = diag.c5Signals.hasAgentSignal && diag.c5Signals.nullAgentMatches.length === 0;
  const hasSpecificAgent =
    SPECIFIC_AGENT_REGEX.test(cleanText) && diag.c5Signals.nullAgentMatches.length === 0;
  const hasGenericGovOnly = GENERIC_GOV_REGEX.test(cleanText) && !SPECIFIC_AGENT_REGEX.test(cleanText);
  const hasAction = ACTION_REGEX.test(cleanText);
  const hasMeans = diag.c5Signals.hasMeansSignal;
  const hasEffect = diag.c5Signals.hasEffectSignal;
  const hasDetailing = DETAILING_REGEX.test(cleanText);
  const hasConclusive = CONCLUSIVE_CONNECTIVE_REGEX.test(cleanText);
  const hasSpecificRepertoire = SPECIFIC_REPERTOIRE_REGEX.test(cleanText);
  const hasAnalyticalLink = ANALYTICAL_LINK_REGEX.test(cleanText);
  const hasConsequence = CONSEQUENCE_REGEX.test(cleanText);
  const hasNoPocketAlerts = alerts.length === 0;

  const checks: PracticeCheckItem[] = [];

  checks.push({
    id: 'min_words',
    label: `Extensão mínima (${wordCount}/${step.practice.minWords} palavras)`,
    ok: hasMinLength,
    hint: hasMinLength
      ? undefined
      : `Escreva pelo menos ${step.practice.minWords} palavras para construir o período completo.`,
  });

  switch (step.practice.evaluator) {
    case 'c5_elements':
      checks.push(
        {
          id: 'agent',
          label: 'Agente válido (sem sujeito nulo)',
          ok: hasValidAgent,
          hint:
            diag.c5Signals.nullAgentMatches.length > 0
              ? `Evite agente nulo (${diag.c5Signals.nullAgentMatches.join(', ')}). Nomeie um órgão ou instituição.`
              : 'Informe claramente quem executará a ação (ex.: Ministério da Educação, prefeituras, escolas).',
        },
        {
          id: 'action',
          label: 'Ação concreta de intervenção',
          ok: hasAction,
          hint: 'Use um verbo de ação concreta (ex.: implementar, ampliar, oferecer, fiscalizar, financiar).',
        },
        {
          id: 'means',
          label: 'Meio/Modo explícito',
          ok: hasMeans,
          hint: 'Indique como a ação será feita usando "por meio de", "mediante" ou "através de".',
        },
        {
          id: 'effect',
          label: 'Finalidade/Efeito explícito',
          ok: hasEffect,
          hint: 'Explique o objetivo com "a fim de", "para que" ou "com o objetivo de".',
        },
        {
          id: 'detailing',
          label: 'Detalhamento de um dos elementos',
          ok: hasDetailing,
          hint: 'Acrescente uma explicação do órgão ("órgão responsável por..."), exemplos ("tais como...") ou justificativa.',
        }
      );
      break;

    case 'c5_agent':
      checks.push(
        {
          id: 'specific_agent',
          label: 'Agente específico (sem "o governo deve...")',
          ok: hasSpecificAgent && !hasGenericGovOnly,
          hint: hasGenericGovOnly
            ? 'Troque "o governo deve" por um órgão específico, como Ministério do Meio Ambiente ou prefeituras municipais.'
            : 'Nomeie um órgão ou instituição com atribuição ligada ao problema (ex.: Ministério do Meio Ambiente, prefeituras).',
        },
        {
          id: 'no_null_agent',
          label: 'Sem agentes nulos ("todos nós", "a gente")',
          ok: diag.c5Signals.nullAgentMatches.length === 0,
          hint: `Remova expressões como ${diag.c5Signals.nullAgentMatches.join(', ')}.`,
        },
        {
          id: 'action',
          label: 'Ação concreta ligada ao órgão',
          ok: hasAction,
          hint: 'Defina o que o órgão escolhido deve executar (ex.: ampliar, implantar, fiscalizar).',
        },
        {
          id: 'means_or_effect',
          label: 'Meio/modo ou finalidade indicados',
          ok: hasMeans || hasEffect,
          hint: 'Inclua "por meio de..." ou "a fim de..." para dar consistência à medida.',
        }
      );
      break;

    case 'c5_detailing':
      checks.push(
        {
          id: 'core_elements',
          label: 'Manteve agente, ação, meio e finalidade',
          ok: hasValidAgent && hasAction && hasMeans && hasEffect,
          hint: 'Preserve os quatro elementos base (órgão, ação, "por meio de" e "a fim de").',
        },
        {
          id: 'detailing',
          label: 'Detalhamento concreto (exemplo, aposto ou explicação)',
          ok: hasDetailing,
          hint: 'Adicione exemplos ("tais como...", "a exemplo de...") ou explique a função do agente ("órgão responsável por...").',
        }
      );
      break;

    case 'c5_connection': {
      const mentionsMobility =
        /\b(transporte|mobilidade|acessibilidade|[oô]nibus|metr[oô]|deslocamento|rampas?|frota)\b/i.test(
          cleanText
        );
      const mentionsWork =
        /\b(trabalho|mercado|emprego|profissional|empresas?|contrata[çc][aã]o|vagas?|cotas?|renda)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'conclusive',
          label: 'Conectivo conclusivo na abertura',
          ok: hasConclusive,
          hint: 'Comece com "Portanto,", "Logo," ou "Dessa forma,".',
        },
        {
          id: 'two_axes',
          label: 'Retomou D1 (transporte/acessibilidade) e D2 (mercado de trabalho)',
          ok: mentionsMobility && mentionsWork,
          hint: 'Cite explicitamente tanto a acessibilidade no transporte quanto a inclusão no mercado de trabalho.',
        },
        {
          id: 'five_elements',
          label: '5 elementos da C5 presentes (agente, ação, meio, efeito e detalhamento)',
          ok: hasValidAgent && hasAction && hasMeans && hasEffect && hasDetailing,
          hint: 'Confira se há órgão específico, ação concreta, "por meio de", "a fim de" e um detalhamento explícito.',
        }
      );
      break;
    }

    case 'c2_criteria': {
      const mentionsEducation =
        /\b(escola|escolar|evas[aã]o|educa[çc][aã]o|ensino|estudantes?|alunos?|jovens?|aprendizagem)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'legitimated',
          label: 'Repertório legitimado e específico',
          ok: hasSpecificRepertoire,
          hint: 'Cite uma referência concreta: artigo da Constituição (ex.: Art. 205), lei, órgão oficial (IBGE/INEP), obra ou marco histórico.',
        },
        {
          id: 'pertinent',
          label: 'Pertinente ao recorte (evasão escolar)',
          ok: mentionsEducation,
          hint: 'Relacione a referência diretamente à evasão escolar ou permanência dos jovens na escola.',
        },
        {
          id: 'productive',
          label: 'Uso produtivo (análise vinculada ao tema)',
          ok: hasAnalyticalLink || hasConsequence,
          hint: 'Mostre o que a referência evidencia ou comprova sobre a evasão escolar no Brasil.',
        },
        {
          id: 'no_pocket',
          label: 'Sem alertas de citação decorada',
          ok: hasNoPocketAlerts,
          hint: 'Remova fórmulas prontas ou citações coringa apontadas abaixo.',
        }
      );
      break;
    }

    case 'c2_anti_pocket': {
      const mentionsHealth =
        /\b(vacin|sa[uú]de|sus|sanit[aá]r|imuniza|doen[çc]as?|epidemia|boatos?|desinforma)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'no_pocket',
          label: 'Eliminou citações de bolso e aberturas prontas',
          ok: hasNoPocketAlerts,
          hint: 'Retire referências coringa (Platão, Bauman, "na contemporaneidade") e fórmulas engessadas.',
        },
        {
          id: 'specific_ref',
          label: 'Trouxe referência específica ao tema',
          ok: hasSpecificRepertoire,
          hint: 'Use um marco ou fonte concreta (ex.: Revolta da Vacina em 1904, criação do PNI/SUS, Art. 196 da CF/88, dados da OMS).',
        },
        {
          id: 'health_link',
          label: 'Conectou ao recorte de vacinação e saúde pública',
          ok: mentionsHealth && (hasAnalyticalLink || hasConsequence),
          hint: 'Explique como a referência escolhida ajuda a entender o cenário atual da vacinação.',
        }
      );
      break;
    }

    case 'c2_specific': {
      const mentionsCare =
        /\b(cuidado|dom[eé]stic|mulher|m[aã]es?|g[eê]nero|invisibil|dupla\s+jornada|remunera)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'specific_source',
          label: 'Fonte concreta (lei/artigo, marco histórico, órgão oficial ou obra)',
          ok: hasSpecificRepertoire,
          hint: 'Nomeie explicitamente a fonte: obra entre aspas, artigo/lei, período histórico ou órgão oficial (IBGE/IPEA/ONU).',
        },
        {
          id: 'care_link',
          label: 'Articulado ao recorte do trabalho de cuidado',
          ok: mentionsCare && (hasAnalyticalLink || hasConsequence),
          hint: 'Explique como essa fonte ilumina a desvalorização ou invisibilidade do trabalho de cuidado.',
        },
        {
          id: 'no_pocket',
          label: 'Sem alertas de citação decorada',
          ok: hasNoPocketAlerts,
          hint: 'Substitua expressões coringa apontadas nos alertas abaixo.',
        }
      );
      break;
    }

    case 'c2_productive':
      checks.push(
        {
          id: 'specific_source',
          label: 'Repertório específico apresentado',
          ok: hasSpecificRepertoire,
          hint: 'Apresente uma referência concreta (ex.: OMS, ECA/Lei 8.069, pesquisa educacional, obra ou marco legal).',
        },
        {
          id: 'link_thesis',
          label: 'Relacionou o repertório à tese',
          ok: hasAnalyticalLink,
          hint: 'Use verbos ou conectores analíticos ("evidencia", "demonstra", "reflete", "nesse sentido") para ligar a fonte ao argumento.',
        },
        {
          id: 'consequence',
          label: 'Analisou a consequência concreta',
          ok: hasConsequence,
          hint: 'Feche o parágrafo mostrando o efeito na aprendizagem (ex.: "compromete", "prejudica", "gera", "agrava").',
        },
        {
          id: 'no_pocket',
          label: 'Sem alertas de citação decorada',
          ok: hasNoPocketAlerts,
          hint: 'Evite citações coringa ou aberturas prontas.',
        }
      );
      break;

    case 'c2_rewrite': {
      const mentionsElderly =
        /\b(idos[oa]s?|envelhec|terceira\s+idade|longevidade|60\s+anos|etarismo|velhice)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'no_pocket',
          label: 'Removeu todos os clichês e citações de bolso',
          ok: hasNoPocketAlerts,
          hint: 'Ainda há sinais de citação decorada ou expressão pronta. Reescreva com voz autoral.',
        },
        {
          id: 'specific_source',
          label: 'Repertório específico e pertinente aos idosos',
          ok: hasSpecificRepertoire && mentionsElderly,
          hint: 'Cite uma referência concreta ligada ao tema (ex.: Estatuto da Pessoa Idosa, dados do IBGE, Art. 230 da CF/88 ou obra específica).',
        },
        {
          id: 'analysis',
          label: 'Articulou relação com a tese e consequência',
          ok: hasAnalyticalLink && hasConsequence,
          hint: 'Conecte o repertório à realidade brasileira e explique a consequência para a população idosa.',
        }
      );
      break;
    }

    case 'c3_thesis': {
      const hasStance = THESIS_STANCE_REGEX.test(cleanText);
      const hasDualAxes = DUAL_AXIS_REGEX.test(cleanText);
      const noCliche = !COMMON_SENSE_CLICHE_REGEX.test(cleanText);
      checks.push(
        {
          id: 'thesis_stance',
          label: 'Posicionamento crítico claro sobre o tema',
          ok: hasStance,
          hint: 'Use uma expressão de juízo analítico (ex.: "evidencia um grave impasse", "decorre", "agrava", "perpetua").',
        },
        {
          id: 'two_axes',
          label: 'Dois recortes/causas anunciados para D1 e D2',
          ok: hasDualAxes,
          hint: 'Conecte os dois eixos usando "não apenas... mas também", "tanto... quanto" ou "somado a".',
        },
        {
          id: 'no_cliche',
          label: 'Evitou tese vaga ou clichê de senso comum',
          ok: noCliche,
          hint: 'Substitua frases genéricas ("precisa ser resolvida com urgência por todos") por causas concretas.',
        }
      );
      break;
    }

    case 'c3_topic_sentence': {
      const hasOpening =
        D1_OPENING_CONNECTIVE_REGEX.test(cleanText) ||
        D2_OPENING_CONNECTIVE_REGEX.test(cleanText);
      const hasCausalClaim =
        /\b(compromete|agrava|dificulta|perpetua|limita|evidencia|contribui|impulsiona|resulta|fomenta|impede|aprofunda|amplia|acentua|potencializa|favorece)\b/i.test(
          cleanText
        );
      const noFirstPerson = !FIRST_PERSON_REGEX.test(cleanText);
      checks.push(
        {
          id: 'interparagraph_open',
          label: 'Operador interparágrafo adequado na abertura',
          ok: hasOpening,
          hint: 'Abra a frase com "Em primeiro plano,", "Sob essa ótica,", "Nesse sentido," ou "Ademais,".',
        },
        {
          id: 'causal_claim',
          label: 'Afirmação analítica clara (causa ou consequência)',
          ok: hasCausalClaim,
          hint: 'Use um verbo argumentativo firme (ex.: "agrava", "compromete", "limita", "perpetua").',
        },
        {
          id: 'impersonal',
          label: 'Tom impessoal (sem 1ª pessoa)',
          ok: noFirstPerson,
          hint: 'Evite "vou falar" ou "eu acho"; apresente o argumento diretamente em 3ª pessoa.',
        }
      );
      break;
    }

    case 'c3_cause_effect': {
      const hasCause = CAUSAL_MARKER_REGEX.test(cleanText);
      const hasEffect =
        hasConsequence ||
        /\b(consequentemente|levando|tornando|implicando|aprofundando|afastando|ampliando|comprometendo|restringindo|dificultando)\b/i.test(
          cleanText
        );
      const noCliche = !COMMON_SENSE_CLICHE_REGEX.test(cleanText);
      checks.push(
        {
          id: 'cause_marker',
          label: 'Explicou a causa com operador lógico',
          ok: hasCause,
          hint: 'Use conectores causais/explicativos como "uma vez que", "visto que", "porque" ou "em razão de".',
        },
        {
          id: 'consequence_depth',
          label: 'Explicitou consequência concreta sobre os afetados',
          ok: hasEffect,
          hint: 'Mostre o desdobramento do problema (ex.: "consequentemente", "compromete", "perpetua", "agrava").',
        },
        {
          id: 'no_common_sense',
          label: 'Sem chavões de senso comum',
          ok: noCliche,
          hint: 'Retire expressões vagas como "todo mundo sabe", "sempre existiu" ou "precisam acordar".',
        }
      );
      break;
    }

    case 'c3_paragraph_closing': {
      const hasClosingMarker =
        /\b(desse\s+modo|dessa\s+forma|logo|portanto|assim|com\s+isso|por\s+conseguinte|diante\s+disso|em\s+decorr[eê]ncia\s+disso|nesse\s+cen[aá]rio)\b/i.test(
          cleanText
        );
      const hasReflection =
        hasConsequence ||
        hasAnalyticalLink ||
        /\b(reafirma|refor[çc]a|consolida|permanecer[aá]|configura|vulnerabiliza|restringe)\b/i.test(
          cleanText
        );
      const noCliche = !COMMON_SENSE_CLICHE_REGEX.test(cleanText);
      checks.push(
        {
          id: 'closing_marker',
          label: 'Microconectivo conclusivo de fechamento',
          ok: hasClosingMarker,
          hint: 'Inicie com "Desse modo,", "Dessa forma,", "Logo," ou "Com isso,".',
        },
        {
          id: 'analytical_synthesis',
          label: 'Síntese analítica do argumento',
          ok: hasReflection,
          hint: 'Retome o efeito da causa sobre a cidadania ou o problema central (ex.: "reforça", "perpetua", "compromete").',
        },
        {
          id: 'no_moralism',
          label: 'Sem fechamento emocional ou vago',
          ok: noCliche,
          hint: 'Evite encerrar com frases como "é muito triste" ou "tem que mudar logo".',
        }
      );
      break;
    }

    case 'c4_interparagraph': {
      const hasD1 = D1_OPENING_CONNECTIVE_REGEX.test(cleanText);
      const hasD2 = D2_OPENING_CONNECTIVE_REGEX.test(cleanText);
      checks.push(
        {
          id: 'd1_operator',
          label: 'Operador de abertura de D1',
          ok: hasD1,
          hint: 'Use uma abertura formal como "Em primeiro plano,", "Sob essa ótica," ou "Nesse sentido,".',
        },
        {
          id: 'd2_operator',
          label: 'Operador de abertura de D2',
          ok: hasD2,
          hint: 'Use um operador de adição/progressão como "Ademais,", "Além disso,", "Outrossim," ou "Em segundo plano,".',
        },
        {
          id: 'conclusion_operator',
          label: 'Operador conclusivo na Conclusão',
          ok: hasConclusive,
          hint: 'Inicie a conclusão com "Portanto,", "Logo,", "Dessa forma," ou "Diante do exposto,".',
        }
      );
      break;
    }

    case 'c4_intraparagraph': {
      const classesUsed = [
        C4_OPPOSITION_REGEX.test(cleanText),
        C4_CONCESSION_REGEX.test(cleanText),
        C4_CONSEQUENCE_REGEX.test(cleanText),
      ].filter(Boolean).length;
      const noInformal = !C4_INFORMAL_CONNECTIVE_REGEX.test(cleanText);
      checks.push(
        {
          id: 'connector_variety',
          label: `Variedade lógica (${classesUsed}/2 classes distintas: oposição, concessão ou consequência)`,
          ok: classesUsed >= 2,
          hint: 'Combine ao menos 2 classes, como concessão ("embora"), oposição ("contudo") ou consequência ("por conseguinte", "de modo que").',
        },
        {
          id: 'no_informal',
          label: 'Sem conectivos informais ou orais',
          ok: noInformal,
          hint: 'Substitua expressões como "aí", "e daí" ou "mas tipo" por operadores formais.',
        }
      );
      break;
    }

    case 'c4_referentiation': {
      const hasAnaphora = C4_ANAPHORA_REGEX.test(cleanText);
      const redesCount = countPhraseOccurrences(cleanText, /\bredes\s+sociais\b/);
      const jovensCount = countPhraseOccurrences(cleanText, /\bjovens\b/);
      const lowRepetition = redesCount <= 1 && jovensCount <= 1;
      const hasSynonyms = C4_SYNONYMS_REGEX.test(cleanText);
      checks.push(
        {
          id: 'anaphora',
          label: 'Usou referenciação anafórica ("essas", "tais", "esse cenário"...)',
          ok: hasAnaphora,
          hint: 'Retome termos já mencionados com pronomes demonstrativos ou relativos ("essas", "tais", "o qual", "em que").',
        },
        {
          id: 'no_repetition',
          label: 'Eliminou repetições de "redes sociais" e "jovens"',
          ok: lowRepetition,
          hint: `Reduza as repetições (atual: "redes sociais" ${redesCount}x, "jovens" ${jovensCount}x). Use no máximo 1 vez cada.`,
        },
        {
          id: 'synonyms',
          label: 'Empregou sinônimos ou expressões equivalentes',
          ok: hasSynonyms,
          hint: 'Troque repetições por "plataformas", "ambientes digitais", "juventude", "adolescentes" ou "usuários".',
        }
      );
      break;
    }

    case 'c4_fluidity_review': {
      const noAbstractOnde = !hasAbstractOndeError(cleanText);
      const noInformal = !C4_INFORMAL_CONNECTIVE_REGEX.test(cleanText);
      const connectorCount = countDistinctFormalConnectors(cleanText);
      checks.push(
        {
          id: 'no_abstract_onde',
          label: 'Corrigiu o uso inadequado de "onde" abstrato',
          ok: noAbstractOnde,
          hint: 'Troque "onde" usado para situações/cenários por "em que", "no qual" ou "na qual".',
        },
        {
          id: 'no_informal',
          label: 'Eliminou marcas orais ("aí", "daí", "tipo assim")',
          ok: noInformal,
          hint: 'Remova conectivos informais e substitua por operadores formais.',
        },
        {
          id: 'formal_connectors',
          label: `Empregou operadores coesivos formais distintos (${connectorCount}/2)`,
          ok: connectorCount >= 2,
          hint: 'Insira ao menos 2 conectivos formais diferentes (ex.: "em que", "nesse sentido", "de modo que", "contudo").',
        }
      );
      break;
    }

    case 'c1_crase_regencia': {
      const hasValidCrase = C1_VALID_CRASE_REGEX.test(cleanText);
      const noWrongCrase = !C1_WRONG_CRASE_REGEX.test(cleanText);
      const noMissingCrase = !C1_MISSING_CRASE_REGEX.test(cleanText);
      const noWrongRegencia = !C1_WRONG_REGENCIA_REGEX.test(cleanText);
      checks.push(
        {
          id: 'valid_crase',
          label: 'Aplicou crase correta em expressão feminina',
          ok: hasValidCrase && noMissingCrase,
          hint: 'Escreva "acesso à educação" (com acento grave) e revise se não omitiu crase antes de nomes femininos.',
        },
        {
          id: 'no_wrong_crase',
          label: 'Removeu crase proibida ("à esse", "à todos", antes de verbo)',
          ok: noWrongCrase,
          hint: 'Retire o acento grave antes de palavras masculinas, pronomes como "esse"/"todos" ou verbos.',
        },
        {
          id: 'regencia',
          label: 'Regência verbal correta ("implica" sem "em", "chegar a")',
          ok: noWrongRegencia,
          hint: 'Use "implica prejuízos" (sem "em") e "chegar à/a" (sem "na").',
        }
      );
      break;
    }

    case 'c1_concordancia': {
      const noAgreementError = !C1_AGREEMENT_ERROR_REGEX.test(cleanText);
      const hasCorrectedForms =
        /\b(?:faz\s+(?:\d+\s+|muitos?\s+|alguns?\s+|v[aá]rios?\s+)?anos?|havia|existem|trata-se\s+de)\b/i.test(
          cleanText
        );
      checks.push(
        {
          id: 'no_agreement_error',
          label: 'Sem desvios de concordância ("fazem anos", "haviam", "tratam-se de")',
          ok: noAgreementError,
          hint: 'Mantenha "faz" (tempo), "havia" (= existir) e "trata-se de" no singular; use "existem" no plural.',
        },
        {
          id: 'corrected_forms',
          label: 'Empregou as formas verbais flexionadas corretamente',
          ok: hasCorrectedForms,
          hint: 'Reescreva com as formas corretas: "faz anos", "havia problemas", "existem muitas falhas" e "trata-se de".',
        }
      );
      break;
    }

    case 'c1_pontuacao': {
      const noSubjVerbComma = !hasSubjectVerbCommaError(cleanText);
      const hasOpeningComma =
        C1_OPENING_WITH_COMMA_REGEX.test(cleanText) &&
        !C1_DISPLACED_OPENING_NEEDS_COMMA_REGEX.test(cleanText);
      const endsProperly = /[.!?]$/.test(cleanText) && !/,,/.test(cleanText);
      checks.push(
        {
          id: 'no_subj_verb_comma',
          label: 'Sem vírgula solta entre sujeito e verbo',
          ok: noSubjVerbComma,
          hint: 'Remova a vírgula que separa o sujeito do verbo (ex.: "...nas periferias compromete...", sem vírgula antes do verbo).',
        },
        {
          id: 'displaced_comma',
          label: 'Vírgula correta após expressão/conectivo deslocado inicial',
          ok: hasOpeningComma,
          hint: 'Isole com vírgula o termo deslocado no início da frase (ex.: "Atualmente,", "No cenário atual,").',
        },
        {
          id: 'final_punct',
          label: 'Pontuação final adequada (sem vírgula dupla)',
          ok: endsProperly,
          hint: 'Encerre o período com ponto final e evite vírgulas duplicadas.',
        }
      );
      break;
    }

    case 'c1_revisao': {
      const noOrality = !C1_ORALITY_REGEX.test(cleanText);
      const noSubjVerbComma = !hasSubjectVerbCommaError(cleanText);
      const noGrammarTraps =
        !C1_AGREEMENT_ERROR_REGEX.test(cleanText) &&
        !C1_WRONG_CRASE_REGEX.test(cleanText) &&
        !C1_WRONG_REGENCIA_REGEX.test(cleanText);
      const formalClosure = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(cleanText) && /[.!?]$/.test(cleanText);
      checks.push(
        {
          id: 'no_orality',
          label: 'Eliminou marcas de oralidade ("a gente", "pra", "tá", "vc")',
          ok: noOrality,
          hint: 'Troque "a gente" por "a sociedade/observa-se" e "pra" por "para".',
        },
        {
          id: 'grammar_clean',
          label: 'Corrigiu concordância, crase e regência',
          ok: noGrammarTraps,
          hint: 'Revise "faz anos", "havia falhas", remova "à esse" e confira a regência verbal.',
        },
        {
          id: 'punctuation_clean',
          label: 'Pontuação formal sem vírgula entre sujeito e verbo',
          ok: noSubjVerbComma && formalClosure,
          hint: 'Remova vírgula entre sujeito e verbo, inicie com maiúscula e encerre com ponto final.',
        }
      );
      break;
    }
  }

  const passed = checks.every((c) => c.ok);
  const passedCount = checks.filter((c) => c.ok).length;

  const summary = passed
    ? 'Excelente prática! Todos os critérios desta etapa foram atendidos.'
    : `Você atendeu ${passedCount} de ${checks.length} critérios. Ajuste os pontos pendentes abaixo e clique em analisar novamente.`;

  return {
    passed,
    wordCount,
    checks,
    pocketAlerts: alerts,
    summary,
  };
}
