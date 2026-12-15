import React, { useEffect, useState } from 'react';
import { BookOpen, Bookmark, Copy, Film, Quote } from 'lucide-react';
import { buttonStyles } from '../../lib/design/styles';
import { THEME_AXES } from '../../lib/design/tokens';
import { useToast } from '../../components/Toast';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { SearchInput } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/States';

const FAVORITES_STORAGE_KEY = 'enem_favorite_repertoires';

const repertoires = [
  {
    id: 1,
    title: 'Zygmunt Bauman — Modernidade Líquida',
    type: 'Citação Filosófica',
    axis: 'Sociedade e Cidadania',
    content:
      'As relações sociais se tornaram fluidas e voláteis, assim como os líquidos, não mantendo a mesma forma por muito tempo.',
    application:
      'Pode ser usado em temas sobre relações virtuais, consumismo, superficialidade das relações e falta de empatia.',
    icon: Quote,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 2,
    title: 'Constituição Federal de 1988',
    type: 'Alusão Histórica/Legal',
    axis: 'Direitos Humanos',
    content:
      'Art. 5º e Art. 6º: asseguram a inviolabilidade da dignidade humana e os direitos sociais à educação, saúde, alimentação, trabalho, moradia e segurança.',
    application:
      'Coringa absoluto. Serve para qualquer tema que envolva violação de direitos, desigualdade, falta de acesso à saúde, educação ou segurança.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 3,
    title: 'Black Mirror (Série)',
    type: 'Cultura Pop',
    axis: 'Tecnologia',
    content:
      'A série explora cenários contemporâneos em que o uso acrítico de tecnologias e algoritmos molda comportamentos, expõe dados e acentua desigualdades.',
    application:
      'Excelente para temas sobre inteligência artificial, dependência tecnológica, superexposição nas redes sociais e desinformação.',
    icon: Film,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 4,
    title: 'Revolução Industrial',
    type: 'Alusão Histórica',
    axis: 'Trabalho e Economia',
    content:
      'Transição para novos processos produtivos que impulsionou a economia, mas também trouxe jornadas exaustivas, precarização e degradação ambiental em larga escala.',
    application:
      'Temas sobre direitos trabalhistas, precarização do trabalho por aplicativos (uberização), impactos ambientais e consumismo.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 5,
    title: 'Hannah Arendt — A banalidade do mal',
    type: 'Citação Filosófica',
    axis: 'Direitos Humanos',
    content:
      'A ausência de reflexão crítica transforma violações de direitos em práticas cotidianas aceitas sem resistência social.',
    application:
      'Temas sobre intolerância, violência, cyberbullying, omissão social, discurso de ódio e preconceito estrutural.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 6,
    title: 'Paulo Freire — Pedagogia do Oprimido',
    type: 'Citação Filosófica',
    axis: 'Educação',
    content:
      'A educação não transforma o mundo. A educação muda as pessoas. As pessoas transformam o mundo.',
    application:
      'Temas sobre educação, desigualdade social, evasão escolar, alfabetização e letramento digital.',
    icon: Quote,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 7,
    title: 'SUS — Sistema Único de Saúde (Lei nº 8.080/1990)',
    type: 'Alusão Histórica/Legal',
    axis: 'Saúde',
    content:
      'O SUS consagra a saúde como direito de todos e dever do Estado sob os princípios de universalidade, integralidade e equidade.',
    application:
      'Temas sobre saúde pública, vacinação, saúde mental, prevenção de dependências e desigualdade regional no atendimento.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 8,
    title: 'O Cortiço — Aluísio Azevedo',
    type: 'Referência Literária',
    axis: 'Sociedade e Cidadania',
    content:
      'O romance naturalista retrata a luta pela sobrevivência e como a precariedade urbana e socioeconômica condiciona a vida dos trabalhadores.',
    application:
      'Temas sobre moradia, mobilidade urbana, favelização, saneamento básico e desigualdade nas cidades.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 9,
    title: 'Byung-Chul Han — Sociedade do Cansaço',
    type: 'Citação Filosófica',
    axis: 'Saúde',
    content:
      'A sociedade do hiperdesempenho produz sujeitos exaustos e adoecidos, submetidos à cobrança incessante e à hiperconexão.',
    application:
      'Temas sobre saúde mental, uso excessivo de telas, burnout, apostas compulsivas e pressão nas redes sociais.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 10,
    title: 'Declaração Universal dos Direitos Humanos (1948)',
    type: 'Alusão Histórica/Legal',
    axis: 'Direitos Humanos',
    content:
      'Art. 1º: Todos os seres humanos nascem livres e iguais em dignidade e direitos, devendo agir com espírito de fraternidade.',
    application:
      'Coringa para temas que envolvam direitos fundamentais, discriminação, intolerância religiosa, registro civil e inclusão.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 11,
    title: 'Milton Santos — Cidadania Mutilada e Globalização Perversa',
    type: 'Geografia/Sociologia',
    axis: 'Sociedade e Cidadania',
    content:
      'Quando o acesso aos bens públicos e ao território depende da renda, consolida-se uma cidadania incompleta que exclui periferias.',
    application:
      'Temas sobre direito à cidade, mobilidade urbana, exclusão digital, desigualdade regional e precarização do trabalho.',
    icon: Quote,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 12,
    title: 'Sérgio Buarque de Holanda — O Homem Cordial',
    type: 'Sociologia/História',
    axis: 'Sociedade e Cidadania',
    content:
      'A confusão histórica entre o domínio privado (afetos/interesses pessoais) e o espaço público dificulta a efetivação impessoal das leis.',
    application:
      'Temas sobre ética pública, impunidade, fiscalização estatal e consolidação de políticas democráticas.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 13,
    title: 'Pierre Bourdieu — Capital Cultural',
    type: 'Sociologia',
    axis: 'Educação',
    content:
      'O desempenho educacional reflete também o acesso desigual a livros, referências culturais e condições materiais acumuladas fora da escola.',
    application:
      'Temas sobre desigualdade educacional, acesso a bibliotecas, recomposição das aprendizagens e evasão escolar.',
    icon: Quote,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 14,
    title: 'Immanuel Kant — Imperativo Categórico',
    type: 'Filosofia',
    axis: 'Direitos Humanos',
    content:
      'Age apenas segundo uma máxima tal que possas querer ao mesmo tempo que ela se torne lei universal, tratando a humanidade sempre como fim e nunca só como meio.',
    application:
      'Temas sobre ética, dignidade humana, exploração do trabalho, respeito às diferenças e responsabilidade coletiva.',
    icon: Quote,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 15,
    title: 'Aristóteles — Eudaimonia e Papel da Pólis',
    type: 'Filosofia',
    axis: 'Sociedade e Cidadania',
    content:
      'A política existe para assegurar o bem comum e permitir que os cidadãos alcancem vida digna e plena na comunidade.',
    application:
      'Temas sobre responsabilidade do Estado, bem-estar social, políticas públicas para idosos e justiça social.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 16,
    title: 'Ailton Krenak — Ideias para adiar o fim do mundo',
    type: 'Literatura/Pensamento Contemporâneo',
    axis: 'Meio Ambiente',
    content:
      'A desconexão entre humanidade e natureza alimenta um modelo predatório que ameaça o futuro comum de todos os povos.',
    application:
      'Temas sobre emergência climática, preservação de biomas, povos originários e sustentabilidade.',
    icon: Quote,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 17,
    title: 'Acordo de Paris (2015) & COP30 em Belém',
    type: 'Marco Ambiental/Político',
    axis: 'Meio Ambiente',
    content:
      'Compromissos internacionais assumidos pelo Brasil para limitar o aquecimento global, conter o desmatamento e financiar a transição energética justa.',
    application:
      'Temas sobre eventos climáticos extremos, matriz renovável, descarbonização e responsabilidade socioambiental.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 18,
    title: 'Robert Bullard — Conceito de Racismo Ambiental',
    type: 'Sociologia Ambiental',
    axis: 'Meio Ambiente',
    content:
      'Os danos ambientais e desastres climáticos recaem desproporcionalmente sobre populações periféricas, negras, indígenas e de baixa renda.',
    application:
      'Temas sobre adaptação das cidades a enchentes e secas, saneamento, justiça climática e ocupação urbana.',
    icon: Quote,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 19,
    title: 'Antonio Candido — O Direito à Literatura',
    type: 'Crítica Literária/Sociologia',
    axis: 'Cultura',
    content:
      'A literatura e a arte são bens incompressíveis — tão indispensáveis quanto moradia e alimentação — pois organizam o pensamento e humanizam.',
    application:
      'Temas sobre democratização de bibliotecas públicas, incentivo à leitura, acesso à cultura e formação crítica.',
    icon: Quote,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 20,
    title: 'Lei nº 10.639/2003 — Ensino da História e Cultura Afro-Brasileira',
    type: 'Legislação Brasileira',
    axis: 'Cultura',
    content:
      'Torna obrigatório o ensino sobre história e cultura afro-brasileira na educação básica, combatendo apagamentos e estereótipos históricos.',
    application:
      'Temas sobre valorização da herança africana, intolerância religiosa, racismo estrutural e diversidade cultural.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 21,
    title: 'Conceição Evaristo — Conceito de Escrevivência',
    type: 'Literatura Brasileira Contemporânea',
    axis: 'Cultura',
    content:
      'A escrita que nasce das vivências cotidianas dá voz e memória a grupos historicamente marginalizados na narrativa oficial.',
    application:
      'Temas sobre representatividade cultural, valorização de comunidades tradicionais, mulheres e memória social.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 22,
    title: 'Lei Maria da Penha (11.340/2006) & Lei do Stalking (14.132/2021)',
    type: 'Legislação Penal/Protetiva',
    axis: 'Segurança',
    content:
      'Estabelecem mecanismos de prevenção e punição à violência contra a mulher e tipificam a perseguição física ou digital reiterada.',
    application:
      'Temas sobre violência de gênero no ambiente digital, assédio virtual, proteção às vítimas e segurança pública.',
    icon: BookOpen,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 23,
    title: 'Marco Civil da Internet (Lei nº 12.965/2014)',
    type: 'Legislação Digital',
    axis: 'Segurança',
    content:
      'Define princípios, garantias, direitos e deveres para o uso da internet no Brasil, conciliando liberdade de expressão e responsabilização por ilícitos.',
    application:
      'Temas sobre crimes cibernéticos, retirada de conteúdos violentos, deepfakes e governança das plataformas digitais.',
    icon: BookOpen,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 24,
    title: 'LGPD — Lei Geral de Proteção de Dados (Lei nº 13.709/2018)',
    type: 'Legislação Digital',
    axis: 'Segurança',
    content:
      'Protege a privacidade e o controle do cidadão sobre seus dados pessoais, prevendo sanções contra vazamentos e uso abusivo por empresas e golpistas.',
    application:
      'Temas sobre golpes financeiros digitais, segurança da informação, proteção de crianças on-line e algoritmos.',
    icon: BookOpen,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 25,
    title: 'Lei nº 15.100/2025 & ECA Digital (Lei nº 15.211/2025)',
    type: 'Legislação Educacional/Digital',
    axis: 'Tecnologia',
    content:
      'Restringem o uso de celulares nas escolas e instituem deveres de prevenção contra vícios algorítmicos, coleta abusiva e riscos a menores na internet.',
    application:
      'Temas sobre uso saudável de telas por jovens, ambiente escolar, desinformação e cidadania digital.',
    icon: BookOpen,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 26,
    title: 'Josué de Castro — Geografia da Fome',
    type: 'Sociologia/Geografia Brasileira',
    axis: 'Sociedade e Cidadania',
    content:
      'A fome no Brasil não decorre da escassez natural de recursos, mas de escolhas econômicas, distribuição desigual e desperdício logístico.',
    application:
      'Temas sobre segurança alimentar, desperdício de alimentos, agricultura familiar e desigualdades regionais.',
    icon: Quote,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 27,
    title: 'Lei Brasileira de Inclusão (Estatuto da Pessoa com Deficiência · 13.146/2015)',
    type: 'Legislação Brasileira',
    axis: 'Direitos Humanos',
    content:
      'Determina adaptações arquitetônicas, comunicacionais e atitudinais para garantir plena participação social, escolar e laboral sem capacitismo.',
    application:
      'Temas sobre inclusão de pessoas com deficiência no mercado de trabalho, acessibilidade urbana, Libras e cidadania.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
];

export default function Repertoire() {
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAxis, setSelectedAxis] = useState('Todos');
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage failures
    }
  }, [favorites]);

  const axes = ['Todos', 'Favoritos', ...THEME_AXES];

  const toggleFavorite = (id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopy = async (title: string, content: string) => {
    const snippet = `${title}: ${content}`;
    try {
      await navigator.clipboard.writeText(snippet);
      showToast('Repertório copiado para sua área de transferência!', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente neste navegador.', 'info');
    }
  };

  const filteredRepertoires = repertoires.filter((rep) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      rep.title.toLowerCase().includes(q) ||
      rep.content.toLowerCase().includes(q) ||
      rep.application.toLowerCase().includes(q) ||
      rep.axis.toLowerCase().includes(q);
    const matchesAxis =
      selectedAxis === 'Todos'
        ? true
        : selectedAxis === 'Favoritos'
        ? favorites.includes(rep.id)
        : rep.axis === selectedAxis;
    return matchesSearch && matchesAxis;
  });

  return (
    <div>
      <PageHeader
        title="Banco de Repertórios"
        subtitle={`${repertoires.length} citações, legislações e alusões nos 9 eixos do ENEM para a Competência 2.`}
        backTo="/student/study"
        backLabel="Voltar ao módulo de estudos"
      >
        <div className="space-y-3">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar citações, autores, leis, filmes ou eixos..."
            ariaLabel="Buscar repertórios"
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {axes.map((axis) => {
              const active = selectedAxis === axis;
              const label =
                axis === 'Favoritos' ? `Favoritos (${favorites.length})` : axis;
              return (
                <button
                  key={axis}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedAxis(axis)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </PageHeader>

      <PageContainer>
        {filteredRepertoires.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="Nenhum repertório encontrado"
            description={
              selectedAxis === 'Favoritos'
                ? 'Você ainda não favoritou nenhum repertório. Clique no marcador ao lado do título para salvar seus coringas.'
                : 'Ajuste o termo buscado ou limpe o filtro de eixo temático.'
            }
            action={
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedAxis('Todos');
                }}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Limpar filtros
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRepertoires.map((rep) => {
              const Icon = rep.icon;
              const isFav = favorites.includes(rep.id);
              return (
                <Card key={rep.id} padding="md" className="h-full flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-2.5 rounded-xl shrink-0 ${rep.iconStyle}`} aria-hidden="true">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-base font-bold text-slate-900 leading-snug">
                            {rep.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <Badge tone="slate">{rep.type}</Badge>
                            <Badge tone="indigo">{rep.axis}</Badge>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(rep.id)}
                          aria-label={isFav ? `Remover ${rep.title} dos favoritos` : `Favoritar ${rep.title}`}
                          aria-pressed={isFav}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isFav
                              ? 'text-amber-500 bg-amber-50 hover:bg-amber-100'
                              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Bookmark className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(rep.title, rep.content)}
                          aria-label={`Copiar repertório ${rep.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <blockquote className="pl-3.5 border-l-2 border-indigo-200 font-serif italic text-sm text-slate-700 leading-relaxed">
                      “{rep.content}”
                    </blockquote>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Como usar na redação
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {rep.application}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
