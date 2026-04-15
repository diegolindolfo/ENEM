export const SHEET_W = 596;
export const LINE_H = 24;
export const N_LINES = 30;
export const FONT_SZ = 16;
export const NUM_W = 34;
export const ML_W = 2;
export const ML_GAP = 4;
export const MR = 16;
export const TEXT_W = SHEET_W - NUM_W - ML_W - ML_GAP - MR;
export const HDR_H = 92;
export const TTL_H = 26;
export const LINES_H = N_LINES * LINE_H;
export const FTR_H = 24;
export const SHEET_H = HDR_H + TTL_H + LINES_H + FTR_H;

export const ENEM_RED = '#c8003c';
export const ENEM_BLUE = '#0055A5';
export const TA_LH = 1.75;
export const TA_P = 10;

export const TAB_ORDER = ['texto', 'revisar', 'folha', 'analise'];

export const EXEMPLOS = [
  {
    id: 'wellington',
    nome: 'Wellington Ribeiro',
    cidade: 'Recife (PE)',
    titulo: 'A invisibilidade dos idosos na sociedade brasileira',
    corpo: `Na obra "Feliz Aniversário", a escritora Clarice Lispector aborda, dentre outros aspectos, a realidade de exclusão vivenciada por grande parte dos idosos brasileiros, os quais, de acordo com a autora, só são lembrados por seus familiares em datas comemorativas. Ao transpor o viés literário, percebe-se a acentuação dessa problemática, a qual aborda a falta de perspectiva social perante ao envelhecimento existente no Brasil contemporâneo. À vista desse conceito, é ideal analisar o passado nacional e o descaso governamental como desafios para a plena longevidade da sociedade.
Diante desse cenário, nota-se que a dificultosa promoção de um futuro digno à terceira idade advém de um processo de desenvolvimento nacional pautado na exclusão socioespacial. Isso pode ser constatado, de forma evidente, pois o país, desde o período do Brasil Colônia, foi construído por práticas violentas (como a promulgação da Lei dos Sexagenários), as quais visavam à marginalização de escravizados com mais de 60 anos em detrimento da inserção respeitosa dessa parcela da população no cotidiano brasileiro. Nesse sentido, essa atitude segregacionista mascara, há gerações, a necessidade de reverter esse revés e naturaliza, nos dias atuais, o silenciamento desenfreado dos idosos, produzindo culturalmente a ideia de inferioridade desse grupo. Assim, torna-se inegável o contínuo retrocesso da nação a cerca do reconhecimento da velhice como importante e inevitável, à medida que a manutenção de raízes históricas degradantes existe.
Ademais, é fundamental ressaltar que a negligência estatal perpetua a aversão social ao inerente envelhecimento populacional. Essa questão se intensifica, na atualidade, ao passo que o Brasil não possui uma campanha nacional concreta e eficaz de estímulo à qualidade de vida da terceira idade. Tal panorama foi estudado pelo pesquisador Ruy Braga, o qual, a partir de uma perspectiva crítica voltada à realidade latino-americana, verbaliza que a ausência de um modelo assistencial inclusivo e socialmente comprometido permite o não reconhecimento dos idosos como integrantes ativos da sociedade. Sob essa ótica, o posicionamento do estudioso é válido, visto que políticas públicas ineficientes possibilitam a precarização do bem-estar da terceira idade, de modo a qualificar essa faixa etária como pouco importante para a edificação da nação — suprimindo o seu futuro salutar. Por isso, essa situação hostil precisa ser revertida.
É premente, portanto, uma medida que perpetue perspectivas positivas ao envelhecimento populacional. Logo, cabe ao poder Executivo Federal — mais especificamente ao Ministério dos Direitos Humanos e da Cidadania — fomentar o respeito à terceira idade. Tal ação ocorrerá por meio da criação do "Projeto Nacional Vida Feliz", o qual engajará debates públicos — ministrados por idosos —, nos 5570 municípios brasileiros, a fim de desmistificar ideais advindos da colonização do Brasil e de protagonizar a atuação de pessoas idosas no combate direto e frontal à marginalização sofrida por elas, culminando na promoção da dignidade a essa parte da sociedade. Afinal, não é aceitável que, em um país democrático, a população envelhecida seja, como denunciado por Clarice, invisibilizada.`,
  },
  {
    id: 'caio',
    nome: 'Caio Silva Braga',
    cidade: 'Recife (PE)',
    titulo: 'Envelhecer no Brasil: entre o privilégio e o direito',
    corpo: `Em "O Karaíba", o autor indígena Daniel Munduruku traz narrativas dos povos originários no Brasil pré-cabralino. Nessa obra, ele retrata elementos característicos das culturas e dos costumes das comunidades tradicionais, como o respeito aos mais velhos e à sua sabedoria. Nesse contexto, é nítido que a perspectiva dos personagens do livro não reflete a forma como a sociedade brasileira enxergou o envelhecimento ao longo do tempo, tampouco as tendências mais modernas disso.
Historicamente, no Brasil, envelhecer é um privilégio, não um direito. Isso é evidenciado por estratégias de manutenção da ordem social implementadas pelas elites, como a promulgação da Lei do Sexagenário — uma das leis pré-abolicionistas, que libertava escravizados maiores de sessenta anos. Ao contrário do senso comum, que vê essa medida como uma conquista para eles, a historiografia entende que essa medida não tinha intenções reais de oferecer liberdade a essas pessoas, pois suas expectativas de vida eram baixíssimas. Nesse cenário, portanto, envelhecer não era uma oportunidade para todos os brasileiros, mas um privilégio de alguns.
Por outro lado, correntes contemporâneas de pensamento colocam os idosos e o envelhecimento em outras posições: de enfrentamento ao etarismo, de atividade física e econômica e de engajamento político e social. Um exemplo disso é o filme estrelado por Fernanda Montenegro, em 2025, "Vitória", em que a atriz interpreta uma senhora em uma comunidade periférica no Rio de Janeiro e expõe suas denúncias contra a violência e o tráfico onde vive. Sob essa óptica, a figura do idoso deixa um espaço de fragilidade e impotência e passa a assumir protagonismo de sua própria vida.
Dessa forma, tendo em vista as múltiplas perspectivas acerca do envelhecimento na sociedade brasileira, é necessário que o Ministério da Educação, por meio de iniciativas de capacitação e autonomia para idosos — como o "projeto envelhecer" do CIn-UFPE, que os ensina a conviver no ambiente digital — atue na formação dessas pessoas para que resgatem sua independência.`,
  },
  {
    id: 'carlos',
    nome: 'Carlos Eduardo Gomes dos Santos',
    cidade: 'Mombaça (CE)',
    titulo: 'A sociologia das ausências e o silêncio sobre a velhice',
    corpo: `O sociólogo e professor Boaventura de Sousa Santos afirma que a sociedade vive uma "sociologia das ausências", uma vez que os saberes e o modo de vida de determinados grupos tendem a ser invisibilizados por não se encaixarem na lógica da racionalidade ocidental. Nesse sentido, ao analisar o hodierno contexto brasileiro, é perceptível que a população idosa é marcada pela sociologia defendida pelo professor, já que o envelhecimento desses indivíduos testemunha um descaso social de desassistência e preconceito, marcado por perspectivas que dificultam a qualidade de vida e a inclusão social. Por isso, urge uma discussão sobre essa problemática, a qual é sustentada não só pela negligência estatal, mas também pela omissão midiática.
Diante desse cenário, faz-se mister mencionar a ausência de políticas públicas de saúde para a população idosa como um dos fatores dessa estigmatização. Nessa ideia, verifica-se que esse panorama é facilmente encaixado no conceito de "necropolítica", descrito pelo filósofo Achille Mbembe para explicar o poder do Estado de decidir quem pode viver e quem deve morrer. Partindo dessa lógica, o "deixar morrer" é visível quando se observa a realidade de milhares de idosos na comunidade brasileira, haja vista que a omissão dos órgãos estatais afeta a qualidade de vida, evidenciada pelo não destino de verbas que garantam o desenvolvimento de atividades físicas e interativas nos CREAS. Consequentemente, perpetua-se uma sociedade que marginaliza o envelhecimento. Logo, fica clara a necessidade de reformular essa postura do Estado urgentemente.
Outrossim, é válido destacar, também, que a inexistência de abordagens midiáticas sobre a importância do envelhecimento configura-se como uma das causas desse imbróglio. Segundo o filósofo estadunidense Noam Chomsky, em sua obra "A fabricação do consentimento", afirma que a maneira mais inteligente de manter as pessoas passivas é limitar o seu espectro de opinião e criticidade. Nessa acepção, conclui-se que esse comportamento intencional é visualizado na agenda dos aparelhos midiáticos que envolve o envelhecimento devido à mentalidade etarista, que se expressa, principalmente, pela não abordagem da importância da inclusão profissional e da representatividade desses indivíduos. Por conseguinte, cria-se uma malha social que distancia a população idosa do convívio social.
Portanto, cabe ao Poder Executivo, por meio do Ministério da Saúde — órgão responsável pelas diretrizes nacionais do sistema de saúde — em parceria com os CREAS, desenvolver atividades físicas de grupo e movimentos interativos, como dança e pintura, que despertem a população idosa para o cuidado físico, bem como campanhas de prevenção nas UBS às doenças da terceira idade, com a finalidade de garantir uma qualidade de vida saudável. A partir dessas execuções, as perspectivas do envelhecimento no Brasil serão outras, agora não mais a da "sociologia das ausências".`,
  },
  {
    id: 'lucas',
    nome: 'Lucas Rodrigues',
    cidade: 'Lauro de Freitas (BA)',
    titulo: 'Necropolítica e o envelhecimento precário no Brasil',
    corpo: `O livro "A casa dos budas ditosos", escrito pelo baiano João Ubaldo Ribeiro, conta a história de CLB, uma idosa que, enfrentando estereótipos associados à velhice, mantém-se ativa e se recusa a encarar a senescência como fim. Para além da literatura, contudo, são outras as perspectivas acerca do envelhecimento na sociedade brasileira: cada vez mais há idosos doentes, invisibilizados e inativos. Nesse sentido, estabelece-se um cenário hostil, sustentado pelo Estado e pelas empresas, que prejudica a qualidade de vida e acelera a morte. À vista disso, tanto o descaso estatal quanto a má conduta do setor privado impulsionam esse problema.
Sob essa lógica, convém destacar a negligência do Estado como agravante dessa problemática. Isso ocorre, porque tal instituição não oferece políticas públicas em quantidade e eficiência suficientes para os idosos, comprometendo a sua qualidade de vida. Acerca disso, Achille Mbembe, filósofo camaronês, afirma, a partir de seu conceito de "Necropolítica", que o Estado decide quem vive e quem é destinado a um projeto de morte. Nesse rumo, percebe-se que a ideia do filósofo é autêntica e aplicável ao contexto do envelhecimento na sociedade brasileira, uma vez que, devido à composição hegemônica do corpo político, são escassas as políticas públicas, como a garantia de equipes especializadas em geriatria nas UBS. Em efeito, sem enfermeiros e médicos em quantidade e capacitação adequados, os idosos sobrevivem sem condições dignas de vida.
Outrossim, cabe analisar a má conduta das empresas como fortalecedora dessa questão. Afirma-se isso, pois grande parte do setor privado não se preocupa com a senescência dos funcionários, acelerando a sua morte. Sob tal contexto, Jim Collins, empresário norte-americano, afirma que a mentalidade empresarial é egoísta e gananciosa. Nesse viés, a afirmação de Collins é verdadeira, já que, pela motivação gananciosa de maximizar seus lucros, muitas empresas não garantem uma vida ativa aos seus colaboradores idosos. Por conseguinte, esses cidadãos acumulam comorbidades, o que pode acelerar a sua morte.
Portanto, devem ser resolvidas a negligência estatal e a má conduta do setor privado enquanto obstáculos para o envelhecimento de qualidade no Brasil. Com essa finalidade, é preciso que o Estado, por meio de parceria com o setor privado, crie políticas públicas mais assertivas e direcionadas à terceira idade, com foco em saúde e atividade física, a fim de garantir um envelhecimento ativo e, consequentemente, mitigar esse problema. Assim, a perspectiva acerca da resistência na sociedade brasileira se aproximará da perspectiva de CLB.`,
  },
];

export const PARA_ROLES = [
  { key: 'intro', label: 'Introdução', color: '#60a5fa', bg: 'rgba(96,165,250,.13)' },
  { key: 'dev1', label: 'Desenvolvimento I', color: '#fb923c', bg: 'rgba(251,146,60,.13)' },
  { key: 'dev2', label: 'Desenvolvimento II', color: '#c084fc', bg: 'rgba(192,132,252,.13)' },
  { key: 'concl', label: 'Conclusão', color: '#4ade80', bg: 'rgba(74,222,128,.13)' },
];

export const REPERTORIO = [
  { obra: 'Feliz Aniversário', autor: 'Clarice Lispector', tipo: 'Literatura', desc: 'Exclusão de idosos, invisibilidade familiar' },
  { obra: 'O Karaíba', autor: 'Daniel Munduruku', tipo: 'Literatura', desc: 'Sabedoria dos mais velhos, povos originários' },
  { obra: 'A casa dos budas ditosos', autor: 'João Ubaldo Ribeiro', tipo: 'Literatura', desc: 'Envelhecimento ativo, resistência a estereótipos' },
  { obra: 'Sociologia das Ausências', autor: 'Boaventura de Sousa Santos', tipo: 'Sociologia', desc: 'Saberes invisibilizados, grupos marginalizados' },
  { obra: 'Necropolítica', autor: 'Achille Mbembe', tipo: 'Filosofia', desc: 'Estado decide quem vive e quem deve morrer' },
  { obra: 'A Fabricação do Consentimento', autor: 'Noam Chomsky', tipo: 'Filosofia', desc: 'Mídia limita espectro de opinião e criticidade' },
  { obra: 'Bons para Grandes', autor: 'Jim Collins', tipo: 'Administração', desc: 'Mentalidade empresarial egoísta e gananciosa' },
  { obra: 'Vitória (filme, 2025)', autor: 'Fernanda Montenegro', tipo: 'Cinema', desc: 'Idosa protagonista denunciando violência periférica' },
  { obra: 'Projeto Envelhecer – CIn-UFPE', autor: 'UFPE', tipo: 'Iniciativa', desc: 'Inclusão digital de idosos, autonomia tecnológica' },
  { obra: 'Lei dos Sexagenários (1885)', autor: 'História do Brasil', tipo: 'História', desc: 'Exclusão disfarçada de escravizados idosos' },
];

export const TIPO_COLOR: Record<string, string> = {
  Literatura: '#c084fc',
  Sociologia: '#60a5fa',
  Filosofia: '#f87171',
  Administração: '#fbbf24',
  Cinema: '#34d399',
  Iniciativa: '#4ade80',
  História: '#fb923c'
};

export const CONECTIVOS = [
  'ademais', 'além disso', 'outrossim', 'também', 'ainda', 'bem como',
  'entretanto', 'no entanto', 'contudo', 'todavia', 'porém', 'por outro lado',
  'em contrapartida', 'não obstante', 'apesar de', 'embora', 'ainda que',
  'portanto', 'logo', 'assim sendo', 'dessa forma', 'por conseguinte', 'desse modo',
  'por isso', 'em efeito', 'consequentemente', 'em vista disso',
  'visto que', 'tendo em vista', 'haja vista', 'de modo que', 'à medida que',
  'nesse sentido', 'sob essa ótica', 'sob essa lógica', 'nesse viés', 'nesse rumo',
  'nesse contexto', 'nesse cenário', 'diante disso', 'à vista disso', 'com efeito',
  'sob essa perspectiva', 'dessa maneira', 'nessa acepção', 'nessa ideia', 'com isso',
];

export const PROPOSTA_RE: Record<string, RegExp> = {
  acao: /\b(deve|é preciso|é premente|é mister|é necessário|propõe-se|sugere-se|cabe|urge|faz-se mister|implementar|criar|desenvolver|promover|garantir|elaborar|adotar|investir|fomentar|retratar|combater|atenuar|mitigar|reverter)\b/i,
  agente: /\b(governo|estado|poder executivo|poder legislativo|ministério|poder público|escola|família|sociedade|mídia|empresa|prefeitura|congresso|legislativo|universidade|ong|secretaria|creas|ubs|sus|inep|mec)\b/i,
  meio: /(por meio d[aoe]|através d[ae]|mediante|por intermédio|com a criação|em parceria|em conjunto com)/i,
  finalidade: /(a fim de|para que|com o objetivo|visando|com a finalidade|para reduzir|para combater|para promover|para garantir|com vistas a|culminando na|com intuito de)/i,
  detalhe: /\b(em todo|no brasil|nas escolas|na sociedade|em âmbito|especialmente|principalmente|sobretudo|de forma|em especial|nos municípios|nas unidades|nos centros|na comunidade|entre os idosos|à terceira idade)\b/i,
};

export const PROP_LABELS: Record<string, string> = {
  acao: 'Ação',
  agente: 'Agente',
  meio: 'Modo/Meio',
  finalidade: 'Finalidade',
  detalhe: 'Detalhamento'
};

export const CAT_META: Record<string, {label: string, color: string, bg: string}> = {
  TYPOS: { label: 'Ortografia', color: '#f87171', bg: 'rgba(248,113,113,.13)' },
  GRAMMAR: { label: 'Gramática', color: '#fb923c', bg: 'rgba(251,146,60,.13)' },
  STYLE: { label: 'Estilo', color: '#c084fc', bg: 'rgba(192,132,252,.13)' },
  PUNCTUATION: { label: 'Pontuação', color: '#60a5fa', bg: 'rgba(96,165,250,.13)' },
  CASING: { label: 'Maiúsculas', color: '#34d399', bg: 'rgba(52,211,153,.13)' },
  REDUNDANCY: { label: 'Redundância', color: '#fbbf24', bg: 'rgba(251,191,36,.13)' },
  default: { label: 'Aviso', color: '#94a3b8', bg: 'rgba(148,163,184,.13)' },
};
