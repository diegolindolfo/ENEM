import React, { useState } from 'react';
import { BookOpen, Quote, Film } from 'lucide-react';
import { buttonStyles } from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { SearchInput } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/States';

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
      'Art. 5º: Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade.',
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
      'A série explora um futuro distópico onde a tecnologia afeta profundamente a sociedade e o comportamento humano.',
    application:
      'Excelente para temas sobre inteligência artificial, dependência tecnológica, superexposição nas redes sociais e controle de dados.',
    icon: Film,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 4,
    title: 'Revolução Industrial',
    type: 'Alusão Histórica',
    axis: 'Trabalho e Economia',
    content:
      'Transição para novos processos de manufatura, que trouxe avanços tecnológicos, mas também exploração do trabalho e início da degradação ambiental em larga escala.',
    application:
      'Temas sobre direitos trabalhistas, precarização do trabalho (uberização), impactos ambientais e consumismo.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 5,
    title: 'Hannah Arendt — A banalidade do mal',
    type: 'Citação Filosófica',
    axis: 'Direitos Humanos',
    content:
      'O mal pode ser cometido por pessoas comuns que simplesmente seguem ordens e deixam de pensar criticamente sobre suas ações.',
    application:
      'Temas sobre intolerância, violência, cyberbullying, omissão social, discurso de ódio e polarização política.',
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
      'Temas sobre educação, desigualdade social, acesso ao conhecimento, analfabetismo funcional e inclusão digital.',
    icon: Quote,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 7,
    title: 'SUS — Sistema Único de Saúde (1990)',
    type: 'Alusão Histórica/Legal',
    axis: 'Saúde',
    content:
      'O SUS é um dos maiores sistemas de saúde pública do mundo, garantindo acesso universal, integral e gratuito à saúde como direito de todos e dever do Estado.',
    application:
      'Temas sobre saúde pública, vacinação, saúde mental, pandemia, acesso a medicamentos e desigualdade no atendimento.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 8,
    title: 'O Cortiço — Aluísio Azevedo',
    type: 'Referência Literária',
    axis: 'Sociedade e Cidadania',
    content:
      'O romance retrata a vida em cortiços cariocas no século XIX, mostrando a luta pela sobrevivência, a exploração e o determinismo social.',
    application:
      'Temas sobre moradia, favelização, desigualdade social, saneamento básico e condições de trabalho.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 9,
    title: 'Byung-Chul Han — Sociedade do Cansaço',
    type: 'Citação Filosófica',
    axis: 'Saúde',
    content:
      'A sociedade do desempenho produz depressivos e fracassados, pois o sujeito é ao mesmo tempo agressor e vítima de si mesmo.',
    application:
      'Temas sobre saúde mental, burnout, excesso de trabalho, cultura da produtividade e pressão nas redes sociais.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
  {
    id: 10,
    title: 'Declaração Universal dos Direitos Humanos (1948)',
    type: 'Alusão Histórica/Legal',
    axis: 'Direitos Humanos',
    content:
      'Art. 1º: Todos os seres humanos nascem livres e iguais em dignidade e direitos. São dotados de razão e consciência e devem agir em relação uns aos outros com espírito de fraternidade.',
    application:
      'Coringa para qualquer tema que envolva direitos fundamentais, discriminação, xenofobia, racismo ou dignidade humana.',
    icon: BookOpen,
    iconStyle: 'bg-emerald-50 text-emerald-600',
  },
  {
    id: 11,
    title: 'Milton Santos — Globalização Perversa',
    type: 'Geografia/Sociologia',
    axis: 'Sociedade e Cidadania',
    content:
      'A globalização atual é perversa, pois privilegia o mercado em detrimento das necessidades humanas, gerando novas formas de exclusão.',
    application:
      'Temas sobre desigualdade econômica, exclusão digital, precarização do trabalho e impactos da globalização na cultura local.',
    icon: Quote,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 12,
    title: 'Sérgio Buarque de Holanda — O Homem Cordial',
    type: 'Sociologia/História',
    axis: 'Sociedade e Cidadania',
    content:
      'O brasileiro tende a agir pelo coração (emoção) em vez da razão, o que dificulta a separação entre o interesse público e o privado.',
    application:
      'Temas sobre corrupção, jeitinho brasileiro, nepotismo, falta de civismo e dificuldades na consolidação da democracia.',
    icon: BookOpen,
    iconStyle: 'bg-amber-50 text-amber-600',
  },
  {
    id: 13,
    title: 'Pierre Bourdieu — Capital Cultural',
    type: 'Sociologia',
    axis: 'Educação',
    content:
      'O sucesso escolar não depende apenas do esforço individual, mas do "capital cultural" (conhecimentos, hábitos e bens) herdado da família.',
    application:
      'Temas sobre desigualdade educacional, democratização do acesso à cultura, meritocracia e evasão escolar.',
    icon: Quote,
    iconStyle: 'bg-indigo-50 text-indigo-600',
  },
  {
    id: 14,
    title: 'Immanuel Kant — Imperativo Categórico',
    type: 'Filosofia',
    axis: 'Direitos Humanos',
    content:
      'Age apenas segundo uma máxima tal que possas querer ao mesmo tempo que se torne lei universal.',
    application:
      'Temas sobre ética, moralidade pública, responsabilidade individual, combate ao crime e comportamento social.',
    icon: Quote,
    iconStyle: 'bg-sky-50 text-sky-600',
  },
  {
    id: 15,
    title: 'Aristóteles — Eudaimonia',
    type: 'Filosofia',
    axis: 'Sociedade e Cidadania',
    content:
      'A política deve ter como fim último a felicidade (eudaimonia) dos cidadãos através da prática da virtude e da justiça.',
    application:
      'Temas sobre o papel do Estado, bem-estar social, políticas públicas, justiça social e participação política.',
    icon: Quote,
    iconStyle: 'bg-rose-50 text-rose-600',
  },
];

const axes = [
  'Todos',
  'Sociedade e Cidadania',
  'Direitos Humanos',
  'Educação',
  'Saúde',
  'Tecnologia',
  'Trabalho e Economia',
];

export default function Repertoire() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAxis, setSelectedAxis] = useState('Todos');

  const filteredRepertoires = repertoires.filter((rep) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      rep.title.toLowerCase().includes(q) ||
      rep.content.toLowerCase().includes(q) ||
      rep.application.toLowerCase().includes(q);
    const matchesAxis = selectedAxis === 'Todos' || rep.axis === selectedAxis;
    return matchesSearch && matchesAxis;
  });

  return (
    <div>
      <PageHeader
        title="Banco de Repertórios"
        subtitle="Citações, legislações e alusões históricas legitimadas para a Competência 2."
        backTo="/student/study"
        backLabel="Voltar ao módulo de estudos"
      >
        <div className="space-y-3">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar citações, autores, filmes ou fatos históricos..."
            ariaLabel="Buscar repertórios"
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {axes.map((axis) => {
              const active = selectedAxis === axis;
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
                  {axis}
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
            description="Ajuste o termo buscado ou limpe o filtro de eixo temático."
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
              return (
                <Card key={rep.id} padding="md" className="h-full flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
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
