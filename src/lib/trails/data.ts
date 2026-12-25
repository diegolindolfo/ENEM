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
  | 'c2_rewrite';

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
  competencyCode: 'C5' | 'C2';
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
