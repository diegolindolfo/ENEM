import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  Lightbulb,
  Link as LinkIcon,
  ClipboardCheck,
  ChevronDown,
  Award,
  Compass,
  Clock,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import Markdown from 'react-markdown';
import { useAuth } from '../../AuthContext';
import { isDevStudentPreview } from '../../lib/devPreview';
import { pushStudyLessons, syncLearningState } from '../../lib/learningSync';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Mascot } from '../../components/ui/Mascot';

const categories = [
  { id: 'estrutura', name: 'Estrutura', icon: Layers },
  { id: 'competencias', name: 'Competências', icon: Award },
  { id: 'conectivos', name: 'Conectivos', icon: LinkIcon },
  { id: 'repertorio', name: 'Repertório', icon: Lightbulb },
  { id: 'criterios', name: 'Critérios INEP', icon: ClipboardCheck },
  { id: 'engenharia', name: 'Projeto de Texto', icon: Compass },
];

const lessons = [
  { id: 1, categoryId: 'estrutura', title: 'A Introdução Perfeita', desc: 'Apresente repertório, recorte temático e tese em 3 passos claros.' },
  { id: 2, categoryId: 'estrutura', title: 'Desenvolvimento e Tópico Frasal', desc: 'Como estruturar argumentos com causa, consequência e fundamentação.' },
  { id: 3, categoryId: 'estrutura', title: 'Conclusão: Os 5 Elementos', desc: 'Ação, Agente, Meio/Modo, Efeito e Detalhamento para 200 pontos.' },
  { id: 4, categoryId: 'competencias', title: 'C1: Norma Culta e Sintaxe', desc: 'Evite desvios recorrentes, truncamentos e períodos justapostos.' },
  { id: 5, categoryId: 'competencias', title: 'C2: Tema & Repertório sem Tangenciar', desc: 'Como cobrir todas as palavras-chave da frase temática.' },
  { id: 6, categoryId: 'competencias', title: 'C3: Argumentação Estratégica', desc: 'Seleção, organização e defesa articulada de um ponto de vista.' },
  { id: 7, categoryId: 'competencias', title: 'C4: Coesão Intra e Interparágrafos', desc: 'Articulação semântica, operadores argumentativos e referenciação.' },
  { id: 8, categoryId: 'competencias', title: 'C5: Intervenção Completa e Travas', desc: 'Agentes válidos, detalhamento real e respeito aos direitos humanos.' },
  { id: 9, categoryId: 'conectivos', title: 'Tabela de Conectivos Coringas', desc: 'Conectivos organizados por função lógica e relação argumentativa.' },
  { id: 10, categoryId: 'conectivos', title: 'Conectivos por Parágrafo', desc: 'Quais operadores funcionam melhor na abertura de D1, D2 e Conclusão.' },
  { id: 11, categoryId: 'repertorio', title: 'Repertórios Legitimados na Prática', desc: 'O que a banca do ENEM reconhece como área do saber legítima.' },
  { id: 12, categoryId: 'repertorio', title: 'Repertórios por Eixo Temático', desc: 'Estratégia para conectar cultura, legislação e história ao tema.' },
  { id: 13, categoryId: 'criterios', title: 'Como o INEP Calcula sua Nota (Dupla Correção)', desc: 'Média entre avaliadores, discrepância e coerência entre competências.' },
  { id: 14, categoryId: 'criterios', title: 'Estratégia de Prova: Tempo e Rascunho', desc: 'Gerencie os 90 minutos para rascunhar, revisar C1 e passar a limpo.' },
  { id: 15, categoryId: 'engenharia', title: 'Engenharia de Projeto de Texto', desc: 'Planeje cada parágrafo antes de escrever a primeira linha.' },
  { id: 16, categoryId: 'engenharia', title: 'Uso Produtivo vs. Repertório de Bolso', desc: 'Como transformar citações genéricas em argumentos produtivos na C2/C3.' },
  { id: 17, categoryId: 'engenharia', title: 'Hierarquia de Nulidade (Nota Zero)', desc: 'Os 22 critérios eliminatórios da banca e como proteger sua redação.' },
];

const lessonContent: Record<number, string> = {
  1: `A introdução da redação do ENEM tem **3 objetivos**:

1. **Contextualizar o tema** com um repertório sociocultural legitimado.
2. **Apresentar o recorte temático completo** usando todas as palavras-chave da proposta.
3. **Expor sua tese** — os dois eixos causais que serão defendidos em D1 e D2.

> **Modelo prático:** "[Repertório sociocultural]. Sob essa ótica, observa-se [recorte do tema]. Nesse cenário, é necessário analisar não apenas [causa 1], mas também [causa 2]."`,

  2: `Cada parágrafo de desenvolvimento (D1 e D2) deve funcionar como um **bloco argumentativo fechado**:

1. **Tópico frasal:** retome um dos eixos da sua tese na primeira frase (com conectivo interparágrafo).
2. **Fundamentação:** apresente um repertório legitimado, dado histórico, lei ou conceito filosófico.
3. **Análise crítica:** explique *por que* ou *como* aquele fator gera ou agrava o problema no Brasil atual.
4. **Fechamento:** conclua o raciocínio reforçando a gravidade daquela causa.`,

  3: `A proposta de intervenção (C5) exige **5 elementos válidos** para alcançar 200 pontos:

1. **Agente** — Quem executa (nunca use "nós", "todos", "a gente" ou sujeito oculto).
2. **Ação** — O que será feito concretamente (verbo de ação claro; sem ação, a C5 trava em 80 pontos).
3. **Meio/Modo** — Como será executado (*"por meio de..."*, *"mediante..."*).
4. **Efeito/Finalidade** — Para quê (*"a fim de..."*, *"com o objetivo de..."*).
5. **Detalhamento** — Informação extra que especifica ou exemplifica agente, ação, meio ou efeito.`,

  4: `Na Competência 1, a banca avalia **estrutura sintática** e **desvios gramaticais**. Para alcançar 200 pontos:

- **Estrutura excelente:** no máximo **1 falha sintática** (truncamento ou justaposição de períodos) e no máximo **2 desvios**.
- **Atenção à vírgula:** nunca separe sujeito e verbo com vírgula; use vírgulas em orações intercaladas e após conectivos deslocados.
- **Próclise obrigatória:** após conjunções subordinativas e pronomes relativos (*"uma vez que se observa"*, *"o qual se destaca"*).
- **Convenções da escrita:** evite maiúsculas indevidas em substantivos comuns no meio da frase.`,

  5: `**Tangenciar o tema** é abordar apenas o assunto amplo e deixar de fora o recorte específico da proposta — isso trava C2, C3 e C5 em **40 pontos** (nível 1).

**Como evitar:**
1. Sublinhe **cada núcleo semântico** da frase temática antes de planejar.
2. Garanta que todos esses conceitos apareçam explicitamente na introdução e sejam retomados nos desenvolvimentos.
3. Não copie sequências literais dos textos motivadores: parafraseie dados somente se complementados por repertório externo próprio.`,

  6: `A Competência 3 mede se existe um **projeto de texto estratégico** visível do começo ao fim:

- **Coerência tese → desenvolvimento:** se sua tese apontou dois problemas (ex.: omissão estatal e desinformação), D1 deve aprofundar o primeiro e D2 o segundo.
- **Sem lacunas:** não basta afirmar que algo "é ruim"; demonstre causas, agentes responsáveis e consequências sociais.
- **Sem contradições graves:** sua conclusão deve dialogar diretamente com os problemas discutidos em D1 e D2.`,

  7: `Na Competência 4 (200 pontos), a banca exige presença **expressiva** de coesão intra e interparágrafos, raras repetições e zero inadequações:

- **Operadores interparágrafos:** utilize conectivos explícitos na abertura de pelo menos **2 parágrafos** após a introdução (D1, D2 e Conclusão).
- **Coesão intraparágrafo:** conecte cada período ao anterior usando conjunções, advérbios ou pronomes referenciais (*"esse cenário"*, *"tal medida"*).
- **Evite inadequações:** não use *"onde"* para ideias abstratas (prefira *"em que"* ou *"no qual"*).`,

  8: `A Competência 5 possui **travas eliminatórias** importantes na matriz INEP 2025:

- **Agente nulo ("nós", "a sociedade como um todo", "temos que"):** conta como elemento inválido! Prefira agentes específicos (*Ministério da Educação*, *Poder Legislativo*, *ONGs*).
- **Ausência de Ação:** mesmo com agente, meio e efeito, sem ação válida a C5 fica travada em **80 pontos**.
- **Estrutura condicional ("Se o governo investisse..."):** com 2 ou mais elementos, trava a C5 em **80 pontos**.
- **Desrespeito aos direitos humanos:** zera exclusivamente a **Competência 5** (não zera a prova inteira).`,

  9: `### Conectivos organizados por função lógica

- **Adição:** *Além disso, ademais, outrossim, somado a isso*
- **Oposição / Contraste:** *Contudo, entretanto, todavia, no entanto, em contrapartida*
- **Causa:** *Visto que, uma vez que, posto que, haja vista que*
- **Consequência:** *De modo que, por conseguinte, em decorrência disso*
- **Conclusão:** *Portanto, dessa forma, diante do exposto, infere-se que*
- **Explicação:** *Isso porque, ou seja, isto é, vale ressaltar que*`,

  10: `### Conectivos ideais por posição no texto

- **Abertura do D1:** *Sob essa ótica, Em primeira análise, Nesse contexto, De início*
- **Abertura do D2 (adição):** *Ademais, Outrossim, Além disso, Paralelamente a isso*
- **Abertura do D2 (oposição):** *Por outro lado, Em contrapartida, Entretanto*
- **Abertura da Conclusão:** *Portanto, Dessa forma, Diante dos fatos supracitados, Infere-se, portanto*

> Dica: conectivos intercalados logo na primeira oração (*"É premente, portanto, que..."*) também contam como articulação interparágrafos!`,

  11: `Para ser **legitimado** na Competência 2, o repertório deve pertencer a uma área do saber reconhecida:

- **Filosofia e Sociologia:** autores reais e conceitos precisos (Bauman, Bourdieu, Hannah Arendt, Habermas, Foucault, Milton Santos).
- **Legislação:** Constituição Federal de 1988 (ex.: Art. 5º, Art. 6º, Art. 225), ECA, Estatuto da Pessoa Idosa, Lei de Diretrizes e Bases.
- **História, Literatura e Cultura:** fatos históricos documentados, obras literárias, filmes, séries ou pesquisas de órgãos oficiais (IBGE, OMS, IPEA).

> Nunca invente autores, pesquisas ou citações — o corretor (e nossa checagem de fatos) valida fontes duvidosas.`,

  12: `### Repertórios de alta versatilidade por eixo

- **Cidadania e Estado:** Constituição de 1988 + conceito de "Cidadania de Papel" (Gilberto Dimenstein).
- **Educação e Cultura:** Paulo Freire (*educação transformadora*) ou Pierre Bourdieu (*capital cultural*).
- **Tecnologia e Redes:** Byung-Chul Han (*Sociedade do Cansaço / Transparência*) ou Shoshana Zuboff (*capitalismo de vigilância*).
- **Saúde e Trabalho:** SUS (Lei 8.080/1990) e Revolução Industrial.
- **Meio Ambiente:** Art. 225 da CF/88 e Conferência de Estocolmo / Acordo de Paris.`,

  13: `**Importante:** A redação do ENEM **NÃO utiliza TRI** (a Teoria de Resposta ao Item vale apenas para as provas objetivas).

Na redação, o cálculo oficial do INEP segue regras claras:
1. **Dupla correção independente:** dois avaliadores atribuem notas de 0 a 200 (em múltiplos de 40) para cada uma das 5 competências.
2. **Nota final:** é a **média aritmética** das notas totais dos dois corretores (de 0 a 1000).
3. **Terceiro corretor:** acionado quando há diferença superior a **100 pontos no total** ou superior a **80 pontos em qualquer competência** isolada.
4. **Coerência entre competências:** existem travas pedagógicas oficiais (ex.: tangenciamento limita C2, C3 e C5 a 40; texto monobloco limita C2 a 120 e C4 a 80).`,

  14: `### Gestão dos 90 minutos de redação

- **0–10 min:** Leitura da frase temática, seleção de argumentos e rascunho em tópicos (tese + D1 + D2 + 5 elementos da C5).
- **10–50 min:** Escrita do rascunho completo respeitando as 4 partes (máx. ~28–30 linhas).
- **50–65 min:** Revisão cirúrgica de **C1** (acentos, vírgulas, crase, concordância) e **C4** (repetições e conectivos entre parágrafos).
- **65–90 min:** Passar a limpo na folha definitiva com letra legível (se errar, faça um **traço simples** — rasura regulamentar — e escreva a palavra correta ao lado).`,

  15: `Engenharia de Projeto de Texto significa **definir a arquitetura do texto antes da primeira frase**:

1. **Tese dupla explícita:** anuncie no final da introdução os dois pilares argumentativos.
2. **Espelhamento em D1 e D2:** parágrafo 2 prova o pilar 1; parágrafo 3 prova o pilar 2.
3. **Conclusão simétrica:** a proposta de intervenção deve responder diretamente às causas apresentadas em D1 e D2.

Quando cada frase cumpre uma função planejada, sua nota em C3 sobe naturalmente para 160 ou 200 pontos.`,

  16: `**Repertório de bolso** ocorre quando o candidato joga uma citação decorada sem explicar como ela prova o seu argumento (isso impede C2/C3 de chegarem a 200).

**Fórmula do Uso Produtivo em 3 passos:**
1. **Apresente** a fonte legitimada (*"Segundo Zygmunt Bauman..."*).
2. **Conecte** ao problema brasileiro (*"Sob essa ótica, observa-se que..."*).
3. **Aplique** com consequência concreta no tema (*"Isso explica por que..."*).`,

  17: `A **Hierarquia de Nulidade do INEP** define situações que levam à nota zero geral (em ordem oficial de prioridade):

1. **Formas Elementares:** prova assinada no corpo do texto, desenho/emoji, número ou sinal gráfico isolado, anulação proposital, texto ilegível, língua estrangeira ou **menos de 8 linhas manuscritas**.
2. **Cópia integral:** 70% ou mais de cópia direta dos textos motivadores.
3. **Fuga total ao tema:** texto não aborda sequer o assunto amplo da proposta.
4. **Não atendimento ao tipo textual:** poema, narrativa pura ou carta no lugar de dissertação-argumentativa.
5. **Parte desconectada:** bilhetes ao corretor, orações religiosas, impropérios, ofensas ou zombaria em qualquer trecho do texto.`,
};

function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.ceil(words / 60));
}

export default function Study() {
  const location = useLocation();
  const { currentUser, userProfile } = useAuth();
  const canSyncRemote = Boolean(
    currentUser?.uid && !(import.meta.env.DEV && isDevStudentPreview())
  );
  const storageKey = `enem_study_completed_${userProfile?.uid || currentUser?.uid || 'guest'}`;

  const [activeCategory, setActiveCategory] = useState('estrutura');
  const [openLessonId, setOpenLessonId] = useState<number | null>(null);
  const [completedIds, setCompletedIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCompletedIds(parsed.filter((n): n is number => typeof n === 'number'));
          return;
        }
      }
      setCompletedIds([]);
    } catch {
      setCompletedIds([]);
    }
  }, [storageKey]);

  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid || !canSyncRemote) return;
    let active = true;
    syncLearningState(uid)
      .then((remote) => {
        if (!active || !remote?.studyLessons) return;
        const remoteIds = remote.studyLessons
          .map((id) => Number(id))
          .filter((n) => Number.isInteger(n) && n > 0);
        if (remoteIds.length === 0) return;
        setCompletedIds((prev) => {
          const merged = Array.from(new Set([...prev, ...remoteIds]));
          if (merged.length === prev.length) return prev;
          try {
            localStorage.setItem(storageKey, JSON.stringify(merged));
          } catch {
            // Ignore storage error
          }
          return merged;
        });
      })
      .catch(() => {
        // Mantém estado local se houver falha de rede
      });
    return () => {
      active = false;
    };
  }, [currentUser?.uid, canSyncRemote, storageKey]);

  useEffect(() => {
    const state = location.state as { categoryId?: string } | null;
    if (state?.categoryId) {
      setActiveCategory(state.categoryId);
    }
  }, [location.state]);

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const toggleLessonComplete = (lessonId: number) => {
    const next = completedIds.includes(lessonId)
      ? completedIds.filter((id) => id !== lessonId)
      : [...completedIds, lessonId];
    setCompletedIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    if (currentUser?.uid && canSyncRemote) {
      void pushStudyLessons(currentUser.uid, next.map(String)).catch(() => {
        // Mantém atualização instantânea em localStorage
      });
    }
  };

  const filteredLessons = lessons.filter((l) => l.categoryId === activeCategory);
  const totalDoneCount = lessons.filter((l) => completedSet.has(l.id)).length;
  const totalPct = Math.round((totalDoneCount / lessons.length) * 100);

  return (
    <div>
      <PageHeader
        title="Estudar"
        tabs={
          <div className="relative">
            <div
              role="tablist"
              aria-label="Categorias de estudo"
              className="flex items-center gap-5 overflow-x-auto no-scrollbar pr-8"
            >
              {categories.map((cat) => {
                const isActive = activeCategory === cat.id;
                const catLessons = lessons.filter((l) => l.categoryId === cat.id);
                const catDone = catLessons.filter((l) => completedSet.has(l.id)).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setOpenLessonId(null);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1.5 min-h-[44px] py-2 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      isActive
                        ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                        : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isActive ? 'bg-[#eff6ff] text-[#1d4ed8]' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {catDone}/{catLessons.length}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#f7f8fa] to-transparent sm:hidden"
            />
          </div>
        }
      >
        <nav
          aria-label="Alternar entre lições e repertórios"
          className="inline-flex w-full sm:w-auto items-center rounded-xl bg-slate-200/70 p-1 gap-1"
        >
          <Link
            to="/student/study"
            aria-current="page"
            className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[44px] text-center rounded-lg px-4 py-1.5 text-[13px] font-semibold bg-white text-slate-900 shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Lições
          </Link>
          <Link
            to="/student/repertoire"
            className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[44px] text-center rounded-lg px-4 py-1.5 text-[13px] font-medium text-slate-600 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            Repertórios
          </Link>
        </nav>
      </PageHeader>

      <PageContainer className="space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200/90 px-4 sm:px-5 py-3.5 flex items-center gap-3.5">
          <Mascot size="xs" mood="writing" className="w-11 h-11 shrink-0" />
          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
            <p className="text-sm font-semibold text-slate-900 tabular-nums">
              {totalDoneCount} de {lessons.length} lições concluídas ({totalPct}%)
            </p>
            <div className="w-full sm:w-56 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-[width] duration-300"
                style={{ width: `${totalPct}%` }}
              />
            </div>
          </div>
        </div>

        <section aria-label="Lições da categoria selecionada">
          <div className="space-y-3">
            {filteredLessons.map((lesson) => {
              const isOpen = openLessonId === lesson.id;
              const isDone = completedSet.has(lesson.id);
              const content = lessonContent[lesson.id];
              const readMinutes = estimateReadingMinutes(content);
              const panelId = `study-lesson-panel-${lesson.id}`;

              return (
                <div
                  key={lesson.id}
                  className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenLessonId(isOpen ? null : lesson.id)}
                    className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/90 transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d4ed8]"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="mt-0.5 shrink-0" aria-hidden="true">
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-serif text-[16px] sm:text-[17px] font-semibold text-slate-900 leading-snug">
                          {lesson.title}
                        </h2>
                        <p className="text-[13px] sm:text-[14px] text-slate-600 mt-0.5 line-clamp-2">{lesson.desc}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {isDone && (
                        <span className="hidden sm:inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Concluída
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
                        <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                        {readMinutes} min
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#1d4ed8]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div id={panelId} className="px-4 sm:px-6 pb-5 border-t border-slate-200/70 pt-4 bg-[#fcfbf8] space-y-4">
                      <div className="prose prose-slate max-w-[70ch] text-[15px] leading-relaxed text-slate-700">
                        <Markdown>{content}</Markdown>
                      </div>
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70">
                        <span className="text-xs text-slate-500">
                          Leitura estimada: {readMinutes} minutos
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={isDone ? 'success' : 'secondary'}
                          iconLeft={<CheckCircle2 className="w-4 h-4" />}
                          onClick={() => toggleLessonComplete(lesson.id)}
                        >
                          {isDone ? 'Concluída' : 'Marcar como concluída'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </PageContainer>
    </div>
  );
}
