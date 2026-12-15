import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const EXPECTED_PROJECT_ID = 'gen-lang-client-0951097415';
const DATABASE_ID = 'ai-studio-5f5744f0-e499-4c7f-8bcd-06cc8d9b49d1';
const VERCEL_PROJECT_ID = 'prj_pwMPF93HWhybeDYo9Tn22FIiNRKF';
const VERCEL_TEAM_ID = 'team_e8jLQ4zRdIxny59Vh86aYYpf';

function normalizeTitle(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function tryParseServiceAccount(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const trimmed = raw.trim();
    const parsed = JSON.parse(trimmed.startsWith('{') ? trimmed : Buffer.from(trimmed, 'base64').toString('utf8'));
    if (parsed && typeof parsed.project_id === 'string' && typeof parsed.private_key === 'string') {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

async function resolveProductionServiceAccount() {
  const fromEnv = tryParseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (fromEnv && fromEnv.project_id === EXPECTED_PROJECT_ID) {
    return fromEnv;
  }

  const vercelToken = process.env.VERCEL_TOKEN;
  if (!vercelToken) {
    throw new Error(
      `Credencial para o projeto ${EXPECTED_PROJECT_ID} ausente. Defina FIREBASE_SERVICE_ACCOUNT ou VERCEL_TOKEN.`
    );
  }

  const headers = { Authorization: `Bearer ${vercelToken}` };
  const listRes = await fetch(
    `https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/env?teamId=${VERCEL_TEAM_ID}`,
    { headers }
  );
  if (!listRes.ok) {
    throw new Error(`Falha ao listar variáveis na Vercel (HTTP ${listRes.status}).`);
  }
  const listData = await listRes.json();
  const envItem = (listData.envs || []).find((entry) => entry.key === 'FIREBASE_SERVICE_ACCOUNT');
  if (!envItem?.id) {
    throw new Error('Variável FIREBASE_SERVICE_ACCOUNT não encontrada no projeto Vercel.');
  }

  const detailRes = await fetch(
    `https://api.vercel.com/v1/projects/${VERCEL_PROJECT_ID}/env/${envItem.id}?teamId=${VERCEL_TEAM_ID}`,
    { headers }
  );
  if (!detailRes.ok) {
    throw new Error(`Falha ao obter FIREBASE_SERVICE_ACCOUNT da Vercel (HTTP ${detailRes.status}).`);
  }
  const detailData = await detailRes.json();
  const parsed = tryParseServiceAccount(detailData?.value);
  if (!parsed || parsed.project_id !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `Credencial obtida não corresponde ao projeto esperado (${EXPECTED_PROJECT_ID}).`
    );
  }
  return parsed;
}

/** Metadados canônicos para enriquecer os 2 temas já existentes no Firestore sem alterar seus IDs */
const EXISTING_CANONICAL_UPDATES = [
  {
    title: 'Caminhos para combater a intolerância religiosa no Brasil',
    axis: 'Direitos Humanos',
    difficulty: 'Média',
    year: 2016,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para combater a intolerância religiosa no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A Constituição Federal de 1988 assegura, em seu artigo 5º, inciso VI, que é inviolável a liberdade de consciência e de crença, garantindo o livre exercício dos cultos religiosos e a proteção aos locais de culto e às suas liturgias. Apesar da proteção constitucional, dados de denúncias ao Disque 100 apontam recorrência de agressões verbais, depredação de espaços sagrados e discriminação contra praticantes de diversas crenças no país.

TEXTO II
Estudos sociológicos indicam que religiões de matriz africana concentram a maior parte dos registros de intolerância religiosa no Brasil, revelando a articulação entre preconceito religioso e racismo estrutural. A ausência de diálogo inter-religioso e a desinformação sobre tradições culturais diversas alimentam estereótipos que comprometem a convivência democrática.

TEXTO III
Especialistas em educação defendem que a efetivação do ensino sobre história e cultura afro-brasileira e indígena, previsto nas Leis nº 10.639/2003 e nº 11.645/2008, aliado à responsabilização penal prevista na Lei nº 14.532/2023 (que equipara a injúria racial e violações conexas ao crime de racismo), é instrumento fundamental para promover o respeito à diversidade religiosa.`,
  },
  {
    title: 'O estigma associado às doenças mentais na sociedade brasileira',
    axis: 'Saúde',
    difficulty: 'Média',
    year: 2020,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "O estigma associado às doenças mentais na sociedade brasileira", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Segundo a Organização Mundial da Saúde (OMS), o Brasil figura entre os países com maior prevalência de transtornos de ansiedade e depressão no mundo. Ainda assim, o estigma social faz com que grande parte das pessoas evite buscar diagnóstico médico ou acompanhamento psicológico por medo de julgamento moral no ambiente familiar, escolar ou profissional.

TEXTO II
Historicamente, o tratamento psiquiátrico no país passou por longo período de exclusão e institucionalização manicomial. Embora a Reforma Psiquiátrica (Lei nº 10.216/2001) tenha substituído o modelo asilar pela Rede de Atenção Psicossocial (RAPS) e pelos Centros de Atenção Psicossocial (CAPS), tabus culturais ainda associam transtornos mentais à "fraqueza" ou à incapacidade individual.

TEXTO III
Campanhas de saúde pública e ações educativas em escolas e empresas mostram que a informação baseada em evidências reduz o preconceito, estimula o acolhimento e amplia a adesão aos cuidados contínuos oferecidos pelo Sistema Único de Saúde (SUS).`,
  },
];

/** 20 temas curados (5 oficiais ENEM 2021-2025 + 15 inéditos abrangendo todos os 9 eixos) */
const CURATED_THEMES = [
  {
    id: 'theme_enem_2025_envelhecimento',
    title: 'Perspectivas acerca do envelhecimento na sociedade brasileira',
    axis: 'Sociedade e Cidadania',
    difficulty: 'Média',
    year: 2025,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Perspectivas acerca do envelhecimento na sociedade brasileira", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Dados do Censo Demográfico do IBGE apontam aceleração expressiva do envelhecimento populacional brasileiro: a proporção de pessoas com 60 anos ou mais cresceu de forma contínua nas últimas décadas, transformando a pirâmide etária nacional e exigindo adaptação de políticas previdenciárias, urbanas e de saúde.

TEXTO II
Na cultura contemporânea, a velhice é frequentemente associada à perda de produtividade e dependência, alimentando o etarismo no mercado de trabalho e nos meios de comunicação. Movimentos sociais têm questionado representações estereotipadas da pessoa idosa e defendido o protagonismo social, econômico e cultural na terceira idade.

TEXTO III
O Estatuto da Pessoa Idosa (Lei nº 10.741/2003) assegura o direito à vida, à saúde, à cultura, à acessibilidade e ao trabalho sem discriminação por idade. Garantir envelhecimento ativo e digno envolve acesso a geriatria no SUS, formação continuada, inclusão digital e cidades preparadas para todas as faixas etárias.`,
  },
  {
    id: 'theme_enem_2024_heranca_africana',
    title: 'Desafios para a valorização da herança africana no Brasil',
    axis: 'Cultura',
    difficulty: 'Média',
    year: 2024,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a valorização da herança africana no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A língua portuguesa falada no Brasil, a culinária, a música, as ciências agrárias, a religiosidade e a organização comunitária guardam marcas profundas das matrizes africanas trazidas ao país ao longo de mais de três séculos. No entanto, grande parte dessas contribuições permanece apagada ou reduzida a abordagens folclóricas.

TEXTO II
Sancionada em 2003, a Lei nº 10.639 tornou obrigatório o ensino de história e cultura afro-brasileira na educação básica. Pesquisas educacionais revelam, contudo, que muitas redes de ensino ainda carecem de formação docente específica e materiais didáticos contínuos para superar visões centradas exclusivamente no período escravista.

TEXTO III
Museus comunitários, quilombos, centros de memória e políticas de fomento cultural atuam na preservação de saberes ancestrais e no reconhecimento de personalidades negras que construíram a ciência, a literatura e as artes brasileiras, fortalecendo a cidadania e o combate ao racismo.`,
  },
  {
    id: 'theme_enem_2023_trabalho_cuidado',
    title: 'Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil',
    axis: 'Trabalho e Economia',
    difficulty: 'Difícil',
    year: 2023,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Pesquisas do IBGE sobre o uso do tempo mostram que as mulheres brasileiras dedicam quase o dobro de horas semanais aos afazeres domésticos e aos cuidados de crianças, idosos e pessoas com deficiência em comparação aos homens, independentemente da participação no mercado de trabalho remunerado.

TEXTO II
A economia do cuidado sustenta a reprodução social e o funcionamento de toda a atividade produtiva, mas raramente é contabilizada no Produto Interno Bruto (PIB) ou reconhecida como trabalho socialmente valorizado. Essa sobrecarga limita a ascensão profissional, a renda e o acesso previdenciário de milhões de trabalhadoras, especialmente mulheres negras.

TEXTO III
Especialistas em políticas públicas destacam que enfrentar essa desigualdade requer expansão de creches públicas em tempo integral, centros-dia para pessoas idosas, ampliação da licença-paternidade e valorização formal das trabalhadoras domésticas e cuidadoras remuneradas.`,
  },
  {
    id: 'theme_enem_2022_povos_tradicionais',
    title: 'Desafios para a valorização de comunidades e povos tradicionais no Brasil',
    axis: 'Cultura',
    difficulty: 'Média',
    year: 2022,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a valorização de comunidades e povos tradicionais no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
O Decreto nº 6.040/2007 reconhece povos e comunidades tradicionais — como indígenas, quilombolas, ribeirinhos, caiçaras, quebradeiras de coco babaçu e pescadores artesanais — como grupos culturalmente diferenciados que mantêm modos próprios de organização social, uso sustentável do território e transmissão oral de saberes.

TEXTO II
Estudos ambientais comprovam que terras indígenas e territórios tradicionais apresentam as menores taxas de desmatamento do país, desempenhando papel estratégico na conservação da biodiversidade e na regulação climática. Ainda assim, essas populações enfrentam pressões fundiárias, garimpo ilegal e precarização de serviços básicos.

TEXTO III
Valorizar essas comunidades exige assegurar a demarcação e proteção territorial, respeitar a consulta prévia prevista na Convenção 169 da OIT, garantir educação escolar diferenciada e reconhecer suas contribuições científicas e culturais para a identidade nacional.`,
  },
  {
    id: 'theme_enem_2021_registro_civil',
    title: 'Invisibilidade e registro civil: garantia de acesso à cidadania no Brasil',
    axis: 'Direitos Humanos',
    difficulty: 'Média',
    year: 2021,
    source: 'oficial',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Invisibilidade e registro civil: garantia de acesso à cidadania no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A certidão de nascimento é gratuita para todos os cidadãos brasileiros desde a Lei nº 9.534/1997 e constitui a porta de entrada para os demais documentos pessoais. Sem ela, o indivíduo torna-se estatisticamente invisível, impedido de acessar matrícula escolar formal, vacinação regular, benefícios sociais e emprego com carteira assinada.

TEXTO II
Levantamentos do IBGE revelam que o sub-registro concentra-se sobretudo em áreas rurais remotas, periferias urbanas, comunidades ribeirinhas e populações em situação de rua, muitas vezes pela distância geográfica até os cartórios, falta de informação ou perda de documentos familiares.

TEXTO III
Maternidades com unidades interligadas de cartório, mutirões itinerantes da Defensoria Pública e digitalização acessível de registros ampliam a cobertura documental e efetivam o direito fundamental à identidade civil e à cidadania plena.`,
  },
  {
    id: 'theme_inedito_evasao_escolar',
    title: 'Caminhos para combater a evasão escolar no ensino médio brasileiro',
    axis: 'Educação',
    difficulty: 'Fácil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para combater a evasão escolar no ensino médio brasileiro", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Segundo a Pesquisa Nacional por Amostra de Domicílios (PNAD Contínua), o ensino médio concentra os maiores índices de abandono e evasão escolar no Brasil. Entre os jovens de 15 a 17 anos que deixam a escola, os principais motivos apontados são a necessidade de trabalhar para complementar a renda familiar e a falta de interesse pelo formato das aulas.

TEXTO II
Pesquisadores da área educacional observam que a reprovação repetida e a defasagem idade-série desencadeiam um ciclo de desmotivação que culmina na saída definitiva da sala de aula. Jovens pretos, pardos e moradores de áreas rurais ou periferias urbanas são os mais atingidos pela interrupção da trajetória escolar.

TEXTO III
Programas de transferência de renda condicionados à frequência e conclusão do ensino médio, combinados com ensino técnico integrado, busca ativa escolar intersetorial e acolhimento psicossocial, demonstram impacto positivo na permanência estudantil.`,
  },
  {
    id: 'theme_inedito_alfabetizacao_recomposicao',
    title: 'Desafios da alfabetização na idade certa e da recomposição das aprendizagens no Brasil',
    axis: 'Educação',
    difficulty: 'Média',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios da alfabetização na idade certa e da recomposição das aprendizagens no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
O artigo 205 da Constituição Federal estabelece a educação como direito de todos e dever do Estado e da família. Contudo, avaliações nacionais de fluência leitora mostram que parcela significativa dos estudantes conclui o 2º ano do ensino fundamental sem dominar habilidades básicas de leitura e escrita, comprometendo o aprendizado em todas as disciplinas subsequentes.

TEXTO II
As desigualdades socioeconômicas e regionais entre redes municipais de ensino agravam o atraso na alfabetização. Escolas sem bibliotecas estruturadas, turmas superlotadas e ausência de formação continuada para professores alfabetizadores reduzem o alcance das práticas pedagógicas mais eficazes.

TEXTO III
Experiências estaduais e municipais bem-sucedidas mostram que avaliações diagnósticas periódicas, tutoria individualizada para recomposição de defasagens e regime de colaboração entre União, estados e municípios aceleram a aprendizagem com equidade.`,
  },
  {
    id: 'theme_inedito_apostas_online',
    title: 'Os impactos das apostas on-line na saúde mental e financeira dos brasileiros',
    axis: 'Saúde',
    difficulty: 'Média',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Os impactos das apostas on-line na saúde mental e financeira dos brasileiros", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Nos últimos anos, plataformas de apostas esportivas e jogos on-line expandiram-se rapidamente no Brasil com forte presença publicitária em transmissões esportivas e redes sociais. Levantamentos econômicos indicam crescimento do comprometimento de renda familiar e do superendividamento associado a apostas digitais, inclusive entre beneficiários de programas sociais.

TEXTO II
A Organização Mundial da Saúde (OMS) classifica o transtorno do jogo como condição de saúde mental caracterizada pela perda de controle diante do impulso de apostar, levando a quadros de ansiedade, depressão, conflitos familiares e isolamento social. A acessibilidade 24 horas pelo celular potencializa mecanismos de recompensa imediata semelhantes a vícios comportamentais.

TEXTO III
Embora a Lei nº 14.790/2023 tenha estabelecido regras de tributação e verificação etária para apostas de quota fixa, especialistas defendem fiscalização rigorosa da publicidade enganosa, bloqueio de crédito para apostas, restrição a menores de idade e ampliação do atendimento gratuito ao jogador compulsivo no SUS.`,
  },
  {
    id: 'theme_inedito_cobertura_vacinal',
    title: 'Desafios para ampliar a cobertura vacinal e combater a hesitação no Brasil',
    axis: 'Saúde',
    difficulty: 'Fácil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para ampliar a cobertura vacinal e combater a hesitação no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
O Programa Nacional de Imunizações (PNI), criado em 1973, consolidou o Brasil como referência mundial na erradicação e controle de doenças como varíola, poliomielite e sarampo. Na última década, entretanto, oscilações nas taxas de imunização infantil acenderam o alerta de epidemiologistas quanto ao risco de reintrodução de enfermidades evitáveis.

TEXTO II
Sanitaristas apontam múltiplos fatores para a queda vacinal: a disseminação de notícias falsas sobre efeitos de imunizantes em redes sociais, a falsa sensação de segurança pela ausência recente de certas doenças e barreiras práticas como horários restritos de funcionamento das salas de vacina para famílias trabalhadoras.

TEXTO III
Estratégias de comunicação científica em linguagem acessível, busca ativa pelos agentes comunitários de saúde, vacinação nas escolas e integração de campanhas entre municípios mostram-se essenciais para recuperar a confiança coletiva e as metas de proteção populacional.`,
  },
  {
    id: 'theme_inedito_telas_criancas_jovens',
    title: 'Desafios para o uso saudável das tecnologias digitais por crianças e adolescentes no Brasil',
    axis: 'Tecnologia',
    difficulty: 'Média',
    year: 2027,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para o uso saudável das tecnologias digitais por crianças e adolescentes no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Pesquisas TIC Kids Online Brasil indicam que a imensa maioria de crianças e adolescentes brasileiros entre 9 e 17 anos acessa a internet diariamente, sobretudo pelo telefone celular. A exposição precoce e sem mediação a algoritmos de engajamento contínuo tem sido associada por pediatras e psicólogos a distúrbios do sono, queda de atenção e ansiedade social.

TEXTO II
Diante do cenário escolar, a Lei nº 15.100/2025 restringiu o uso de celulares por estudantes na educação básica, enquanto o Estatuto Digital da Criança e do Adolescente (Lei nº 15.211/2025) reforçou deveres de proteção contra publicidade abusiva, coleta predatória de dados e conteúdos nocivos no ambiente virtual.

TEXTO III
Educadores destacam que a regulamentação legal precisa caminhar junto com letramento digital crítico nas escolas, diálogo ativo das famílias sobre limites de tempo de tela e oferta de espaços públicos de lazer, esporte e cultura fora do ambiente on-line.`,
  },
  {
    id: 'theme_inedito_desinformacao_ia',
    title: 'Os desafios do combate à desinformação na era da inteligência artificial',
    axis: 'Tecnologia',
    difficulty: 'Difícil',
    year: 2027,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Os desafios do combate à desinformação na era da inteligência artificial", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
O avanço acelerado de modelos generativos de texto, voz e imagem reduziu drasticamente o custo técnico de produzir conteúdos sintéticos altamente realistas, como deepfakes e notícias fabricadas em massa. Esse cenário desafia a capacidade do cidadão comum de distinguir fatos jornalísticos apurados de manipulações automatizadas.

TEXTO II
Filósofos e pesquisadores da comunicação associam a circulação viral de desinformação ao conceito de pós-verdade, em que apelos emocionais e crenças prévias prevalecem sobre evidências objetivas. Em contextos eleitorais e de saúde pública, narrativas falsas amplificadas por algoritmos corroem a confiança nas instituições democráticas e na ciência.

TEXTO III
Especialistas apontam que enfrentar o problema sem comprometer a liberdade de expressão demanda transparência algorítmica das plataformas digitais, rotulagem obrigatória de conteúdos gerados por IA, responsabilização civil pelo impulsionamento de fraudes e fortalecimento da educação midiática nas escolas.`,
  },
  {
    id: 'theme_inedito_eventos_climaticos',
    title: 'Desafios para a adaptação das cidades brasileiras aos eventos climáticos extremos',
    axis: 'Meio Ambiente',
    difficulty: 'Difícil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a adaptação das cidades brasileiras aos eventos climáticos extremos", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
O Brasil tem enfrentado intensificação de eventos climáticos extremos, como enchentes severas no Sul, ondas de calor recorde no Sudeste e secas prolongadas na Amazônia e no Nordeste. Especialistas do Painel Intergovernamental sobre Mudanças Climáticas (IPCC) alertam que áreas urbanas altamente impermeabilizadas amplificam alagamentos e ilhas de calor.

TEXTO II
Os impactos dessas catástrofes não se distribuem de maneira uniforme: populações de baixa renda frequentemente residem em encostas instáveis ou várzeas sem infraestrutura de drenagem e saneamento, fenômeno descrito por sociólogos e geógrafos como racismo ambiental.

TEXTO III
Urbanistas defendem que planos diretores municipais priorizem infraestrutura verde, parques lineares, desassoreamento preventivo, sistemas de alerta precoce via defesa civil e reassentamento digno de moradias em áreas de alto risco geológico.`,
  },
  {
    id: 'theme_inedito_transicao_energetica',
    title: 'Caminhos para conciliar a transição energética e a preservação ambiental no Brasil',
    axis: 'Meio Ambiente',
    difficulty: 'Difícil',
    year: 2027,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para conciliar a transição energética e a preservação ambiental no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Com matriz elétrica majoritariamente renovável baseada em hidrelétricas, energia eólica e solar, o Brasil ocupa posição estratégica no debate global sobre descarbonização e produção de hidrogênio verde. No entanto, grandes empreendimentos energéticos e linhas de transmissão exigem planejamento socioambiental rigoroso para não degradar biomas sensíveis.

TEXTO II
Comunidades rurais e tradicionais de regiões com alto potencial eólico e solar relatam conflitos por uso da terra, ruído próximo a residências e impactos sobre fauna local quando projetos são instalados sem ordenamento territorial nem repartição justa de benefícios.

TEXTO III
Economistas ecológicos destacam que uma transição energética verdadeiramente sustentável exige licenciamento ambiental técnico transparente, estímulo à geração solar distribuída em áreas já antropizadas, pesquisa científica nacional e participação ativa das comunidades afetadas.`,
  },
  {
    id: 'theme_inedito_bibliotecas_leitura',
    title: 'A democratização do acesso às bibliotecas públicas e ao livro no Brasil contemporâneo',
    axis: 'Cultura',
    difficulty: 'Fácil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "A democratização do acesso às bibliotecas públicas e ao livro no Brasil contemporâneo", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A pesquisa Retratos da Leitura no Brasil evidencia que o brasileiro lê, em média, poucos livros inteiros por ano, sendo o preço elevado das obras literárias e a escassez de bibliotecas acessíveis nos bairros periféricos alguns dos principais entraves à formação de leitores habituais.

TEXTO II
Embora a Lei nº 12.244/2010 preveja a universalização de bibliotecas nas instituições de ensino públicas e privadas do país, milhares de escolas brasileiras ainda não contam com acervos atualizados nem com bibliotecários ou mediadores de leitura dedicados ao atendimento estudantil.

TEXTO III
Para o sociólogo Antonio Candido, a literatura é um direito humano indispensável à humanização e à organização do pensamento crítico. Revitalizar bibliotecas comunitárias, integrar clubes de leitura e ampliar a aquisição pública de acervos são medidas centrais para democratizar o acesso ao livro.`,
  },
  {
    id: 'theme_inedito_mobilidade_urbana',
    title: 'Desafios para a democratização da mobilidade urbana e do direito à cidade no Brasil',
    axis: 'Sociedade e Cidadania',
    difficulty: 'Média',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a democratização da mobilidade urbana e do direito à cidade no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Nas regiões metropolitanas brasileiras, trabalhadores residentes nas periferias chegam a gastar mais de duas horas diárias em deslocamentos precários de ônibus, trens e metrôs superlotados. O tempo perdido no trânsito reduz horas de sono, convívio familiar, qualificação profissional e acesso a lazer.

TEXTO II
Historicamente, o modelo rodoviarista priorizou investimentos para o automóvel individual em detrimento do transporte coletivo de massa e da infraestrutura cicloviária e peatonal. A Política Nacional de Mobilidade Urbana (Lei nº 12.587/2012) determina a prioridade dos modos não motorizados e coletivos, mas sua implementação é desigual entre os municípios.

TEXTO III
Especialistas em direito à cidade ressaltam que tarifas elevadas e falta de integração metropolitana reproduzem a segregação socioespacial. Faixas exclusivas de ônibus, expansão metroferroviária, financiamento transparente do transporte público e calçadas acessíveis ampliam a justiça urbana.`,
  },
  {
    id: 'theme_inedito_seguranca_alimentar',
    title: 'Caminhos para garantir a segurança alimentar e combater o desperdício de alimentos no Brasil',
    axis: 'Sociedade e Cidadania',
    difficulty: 'Fácil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para garantir a segurança alimentar e combater o desperdício de alimentos no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Embora o Brasil seja um dos maiores produtores mundiais de grãos e proteínas, milhões de famílias ainda convivem com algum grau de insegurança alimentar, seja pela insuficiência quantitativa de refeições, seja pela substituição de alimentos in natura por ultraprocessados de baixo valor nutricional e custo menor.

TEXTO II
Ao mesmo tempo, estimativas da ONU e da Embrapa indicam que cerca de um terço dos alimentos produzidos sofre perdas ou desperdício ao longo da cadeia logística — do armazenamento agrícola precário ao descarte em centrais de abastecimento, supermercados e residências.

TEXTO III
Na obra "Geografia da Fome", Josué de Castro demonstrou que a fome é um fenômeno social e político, não meramente natural. Garantir o direito humano à alimentação adequada (Art. 6º da Constituição) exige apoio à agricultura familiar, bancos de alimentos, compras públicas escolares e logística refrigerada eficiente.`,
  },
  {
    id: 'theme_inedito_trabalho_aplicativos',
    title: 'Desafios para a garantia de direitos e proteção social aos trabalhadores por aplicativos no Brasil',
    axis: 'Trabalho e Economia',
    difficulty: 'Média',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a garantia de direitos e proteção social aos trabalhadores por aplicativos no Brasil", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Milhões de brasileiros atuam hoje como entregadores e motoristas intermediados por plataformas digitais. Embora o discurso empresarial enfatize a flexibilidade de horários, pesquisas apontam jornadas exaustivas que superam dez horas diárias para compensar tarifas dinâmicas variáveis e custos de combustível, manutenção e seguro.

TEXTO II
Sem cobertura previdenciária regular, acidentes de trânsito ou adoecimentos frequentemente deixam esses trabalhadores desamparados, sem auxílio-doença ou proteção contra desativação súbita de contas por decisões algorítmicas opacas — fenômeno descrito por sociólogos do trabalho como "uberização".

TEXTO III
O debate jurídico e legislativo busca equilibrar inovação tecnológica e trabalho decente por meio de transparência algorítmica na remuneração, contribuição previdenciária compartilhada, seguro obrigatório contra acidentes e pontos de apoio urbano com sanitários e descanso.`,
  },
  {
    id: 'theme_inedito_inclusao_pcd_trabalho',
    title: 'Desafios para a efetiva inclusão de pessoas com deficiência no mercado de trabalho brasileiro',
    axis: 'Direitos Humanos',
    difficulty: 'Média',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para a efetiva inclusão de pessoas com deficiência no mercado de trabalho brasileiro", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A Lei de Cotas (Lei nº 8.213/1991) e a Lei Brasileira de Inclusão (Lei nº 13.146/2015) determinam a reserva de vagas e garantias de acessibilidade para pessoas com deficiência no mercado formal. Apesar do marco legal avançado, dados do IBGE mostram que a taxa de ocupação desse grupo segue significativamente inferior à média nacional.

TEXTO II
Muitas empresas cumprem a legislação apenas em funções operacionais de baixa complexidade, enquanto barreiras arquitetônicas, comunicacionais (ausência de intérpretes de Libras e leitores de tela) e o capacitismo dificultam o acesso a cargos qualificados e planos de carreira.

TEXTO III
Promover inclusão real envolve adaptar ambientes físicos e softwares corporativos, qualificar equipes de recrutamento para combate ao capacitismo, fortalecer o ensino profissionalizante inclusivo e fiscalizar o cumprimento substantivo das políticas afirmativas.`,
  },
  {
    id: 'theme_inedito_violencia_mulher_digital',
    title: 'Caminhos para enfrentar a violência contra a mulher no ambiente digital brasileiro',
    axis: 'Segurança',
    difficulty: 'Média',
    year: 2027,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para enfrentar a violência contra a mulher no ambiente digital brasileiro", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
A violência de gênero estendeu-se às redes sociais e aplicativos de mensagens sob formas como divulgação não consensual de imagens íntimas, perseguição virtual (cyberstalking), criação de montagens manipuladas por inteligência artificial e campanhas coordenadas de assédio contra mulheres em espaços públicos digitais.

TEXTO II
Embora a legislação brasileira tenha avançado com o Marco Civil da Internet (Lei nº 12.965/2014), a tipificação da importunação e divulgação de cenas íntimas sem consentimento (Lei nº 13.718/2018) e o crime de perseguição (Lei nº 14.132/2021), muitas vítimas enfrentam revitimização, lentidão na remoção de conteúdos e dificuldade de identificação dos agressores.

TEXTO III
Organizações de direitos humanos defendem delegacias especializadas capacitadas para coleta rápida de provas digitais, resposta célere das plataformas para retirada de material ilícito, educação sobre consentimento e respeito nas escolas e acolhimento psicológico às vítimas.`,
  },
  {
    id: 'theme_inedito_crimes_ciberneticos',
    title: 'Desafios para prevenir crimes cibernéticos e golpes financeiros na sociedade brasileira',
    axis: 'Segurança',
    difficulty: 'Fácil',
    year: 2026,
    source: 'inedito',
    prompt:
      'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Desafios para prevenir crimes cibernéticos e golpes financeiros na sociedade brasileira", apresentando proposta de intervenção que respeite os direitos humanos.',
    motivatingTexts: `TEXTO I
Com a rápida digitalização de serviços bancários, compras on-line e transações instantâneas via Pix, o Brasil registrou crescimento expressivo de fraudes eletrônicas, clonagem de aplicativos de mensagens, páginas falsas (phishing) e engenharia social direcionada especialmente a pessoas idosas e cidadãos recém-bancarizados.

TEXTO II
Vazamentos recorrentes de dados cadastrais alimentam redes criminosas capazes de personalizar abordagens enganosas com informações reais das vítimas. A sensação de impunidade e a baixa educação financeira e digital dificultam a prevenção e a recuperação de valores desviados.

TEXTO III
Especialistas em segurança da informação e direito do consumidor apontam a necessidade de aplicar rigorosamente a Lei Geral de Proteção de Dados (LGPD), aprimorar mecanismos bancários de rastreio e bloqueio cautelar de transações suspeitas, equipar polícias civis para investigação cibernética e promover campanhas educativas permanentes.`,
  },
];

function chooseCanonicalDoc(docs, referencedIds) {
  const scored = docs.map((d) => {
    const isRef = referencedIds.has(d.id) ? 1 : 0;
    const isActive = d.data.active !== false ? 1 : 0;
    const motLen = String(d.data.motivatingTexts || '').length;
    const hasYear = typeof d.data.year === 'number' ? 1 : 0;
    return {
      doc: d,
      score: isRef * 1_000_000 + isActive * 10_000 + hasYear * 1_000 + Math.min(motLen, 999),
    };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].doc;
}

async function main() {
  const serviceAccount = await resolveProductionServiceAccount();
  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id,
        });

  const db = getFirestore(app, DATABASE_ID);
  const nowIso = new Date().toISOString();

  // 1. Map all referenced themeIds in essays so none is ever removed
  const essaysSnap = await db.collection('essays').select('themeId').get();
  const referencedIds = new Set();
  for (const doc of essaysSnap.docs) {
    const tid = doc.data()?.themeId;
    if (typeof tid === 'string' && tid.trim()) {
      referencedIds.add(tid.trim());
    }
  }

  // 2. Load existing themes and group by normalized title
  const existingSnap = await db.collection('themes').get();
  const groups = new Map();
  for (const doc of existingSnap.docs) {
    const data = doc.data() || {};
    const key = normalizeTitle(data.title);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ id: doc.id, data });
  }

  const batch = db.batch();
  let deactivatedDuplicatesCount = 0;

  // 3. Deduplicate every existing normalized-title group and enrich canonical existing themes
  const canonicalByTitle = new Map();
  const existingEnrichmentByKey = new Map(
    EXISTING_CANONICAL_UPDATES.map((item) => [normalizeTitle(item.title), item])
  );

  for (const [key, docs] of groups.entries()) {
    const canonical = chooseCanonicalDoc(docs, referencedIds);
    canonicalByTitle.set(key, canonical);

    const enrichment = existingEnrichmentByKey.get(key);
    const canonicalPatch = {
      active: true,
      ...(enrichment
        ? {
            title: enrichment.title,
            axis: enrichment.axis,
            difficulty: enrichment.difficulty,
            year: enrichment.year,
            source: enrichment.source,
            prompt:
              String(canonical.data.prompt || '').trim().length >= 80
                ? canonical.data.prompt
                : enrichment.prompt,
            motivatingTexts:
              String(canonical.data.motivatingTexts || '').trim().length >= 300
                ? canonical.data.motivatingTexts
                : enrichment.motivatingTexts,
          }
        : {}),
      createdAt:
        typeof canonical.data.createdAt === 'string' && canonical.data.createdAt
          ? canonical.data.createdAt
          : nowIso,
    };

    batch.set(db.collection('themes').doc(canonical.id), canonicalPatch, { merge: true });

    for (const copy of docs) {
      if (copy.id === canonical.id) continue;
      if (copy.data.active !== false) {
        deactivatedDuplicatesCount += 1;
      }
      batch.set(db.collection('themes').doc(copy.id), { active: false }, { merge: true });
    }
  }

  // 4. Upsert the 20 curated themes (updating canonical doc if title already existed)
  let upsertedCuratedCount = 0;
  for (const item of CURATED_THEMES) {
    const key = normalizeTitle(item.title);
    const existingCanonical = canonicalByTitle.get(key);
    const targetId = existingCanonical ? existingCanonical.id : item.id;
    const existingCreatedAt =
      typeof existingCanonical?.data?.createdAt === 'string' && existingCanonical.data.createdAt
        ? existingCanonical.data.createdAt
        : nowIso;

    batch.set(
      db.collection('themes').doc(targetId),
      {
        title: item.title,
        prompt: item.prompt,
        motivatingTexts: item.motivatingTexts,
        axis: item.axis,
        difficulty: item.difficulty,
        year: item.year,
        source: item.source,
        active: true,
        createdAt: existingCreatedAt,
      },
      { merge: true }
    );
    upsertedCuratedCount += 1;
  }

  await batch.commit();

  // 5. Re-read to verify invariants
  const afterSnap = await db.collection('themes').get();
  const afterAllIds = new Set(afterSnap.docs.map((d) => d.id));
  const missingReferenced = [...referencedIds].filter((id) => !afterAllIds.has(id));
  const activeDocs = afterSnap.docs.filter((d) => d.data()?.active === true);
  const uniqueActiveTitles = new Set(activeDocs.map((d) => normalizeTitle(d.data()?.title)));
  const inactiveDocsCount = afterSnap.size - activeDocs.length;

  const result = {
    projectId: serviceAccount.project_id,
    databaseId: DATABASE_ID,
    totalThemeDocs: afterSnap.size,
    activeThemesCount: activeDocs.length,
    uniqueActiveTitlesCount: uniqueActiveTitles.size,
    inactiveDocsCount,
    deactivatedDuplicatesCount,
    upsertedCuratedCount,
    preservedReferencedIdsCount: referencedIds.size,
    missingReferencedIdsCount: missingReferenced.length,
  };

  console.log(JSON.stringify(result, null, 2));

  if (missingReferenced.length > 0) {
    throw new Error(`Referências perdidas: ${missingReferenced.join(', ')}`);
  }
  if (activeDocs.length !== uniqueActiveTitles.size) {
    throw new Error(
      `Existem títulos duplicados ativos: active=${activeDocs.length}, unique=${uniqueActiveTitles.size}`
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
