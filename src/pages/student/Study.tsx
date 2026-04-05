import React, { useState } from 'react';
import { BookOpen, PenTool, Lightbulb, Link as LinkIcon, PlayCircle, FileText, ChevronRight, ExternalLink } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';

const categories = [
  { id: 'estrutura', name: 'Estrutura', icon: PenTool, color: 'bg-blue-500' },
  { id: 'competencias', name: 'Competências', icon: BookOpen, color: 'bg-purple-500' },
  { id: 'conectivos', name: 'Conectivos', icon: LinkIcon, color: 'bg-emerald-500' },
  { id: 'repertorio', name: 'Repertório', icon: Lightbulb, color: 'bg-amber-500' },
];

const lessons = [
  { id: 1, categoryId: 'estrutura', title: 'A Introdução Perfeita', desc: 'Aprenda a apresentar o tema e sua tese em 3 passos infalíveis.', type: 'article' },
  { id: 2, categoryId: 'estrutura', title: 'Desenvolvimento e Tópico Frasal', desc: 'Como estruturar seus argumentos de forma lógica e coesa.', type: 'article' },
  { id: 3, categoryId: 'estrutura', title: 'Conclusão: Os 5 Elementos', desc: 'Ação, Agente, Modo/Meio, Efeito e Detalhamento para os 200 pontos.', type: 'article' },
  { id: 4, categoryId: 'competencias', title: 'C1: Principais erros de vírgula', desc: 'Não perca pontos bobos na norma culta. Regras essenciais.', type: 'article' },
  { id: 5, categoryId: 'competencias', title: 'C2: Evitando o tangenciamento', desc: 'Como interpretar os textos motivadores corretamente.', type: 'article' },
  { id: 6, categoryId: 'competencias', title: 'C3: Projeto de texto', desc: 'Como organizar suas ideias com autoria e estratégia argumentativa.', type: 'article' },
  { id: 7, categoryId: 'competencias', title: 'C4: Coesão além dos conectivos', desc: 'Referenciação, substituição lexical e coesão sequencial.', type: 'article' },
  { id: 8, categoryId: 'competencias', title: 'C5: Proposta de Intervenção completa', desc: 'Os 5 elementos obrigatórios e como garantir 200 pontos.', type: 'article' },
  { id: 9, categoryId: 'conectivos', title: 'Tabela de Conectivos Coringas', desc: 'Conectivos organizados por função: adição, oposição, conclusão, explicação e mais.', type: 'article' },
  { id: 10, categoryId: 'conectivos', title: 'Conectivos de cada parágrafo', desc: 'Quais conectivos funcionam melhor na introdução, desenvolvimento e conclusão.', type: 'article' },
  { id: 11, categoryId: 'repertorio', title: 'Citações Filosóficas Universais', desc: 'Repertórios socioculturais que se encaixam em vários eixos temáticos.', type: 'article' },
  { id: 12, categoryId: 'repertorio', title: 'Repertórios por Eixo Temático', desc: 'Meio ambiente, tecnologia, saúde, educação, cidadania e mais.', type: 'article' },
];

// Content for each lesson (simple markdown-like text)
const lessonContent: Record<number, string[]> = {
  1: [
    'A introdução da redação do ENEM tem 3 objetivos:',
    '1. **Contextualizar** o tema (usar repertório sociocultural)',
    '2. **Apresentar o tema** com clareza',
    '3. **Expor sua tese** — o posicionamento que será defendido nos desenvolvimentos',
    '',
    '💡 Dica: Comece com uma citação, dado ou alusão histórica que se conecte ao tema. Em seguida, apresente a problemática e feche com sua tese.',
    '',
    'Exemplo de estrutura:',
    '"[Repertório sociocultural]. Nesse sentido, [conexão com o tema]. Contudo, [apresentação do problema e tese do candidato]."',
  ],
  2: [
    'Cada parágrafo de desenvolvimento deve seguir esta estrutura:',
    '',
    '1. **Tópico frasal** — A ideia central do parágrafo em 1-2 frases',
    '2. **Argumentação** — Desenvolva o argumento com dados, exemplos ou raciocínio lógico',
    '3. **Repertório** — Traga uma referência externa (filósofo, dado, lei, obra)',
    '4. **Fechamento** — Conecte o argumento à tese apresentada na introdução',
    '',
    '⚠️ Cuidado: Não coloque repertório solto. Sempre explique como ele se relaciona com seu argumento.',
  ],
  3: [
    'A proposta de intervenção (C5) precisa de 5 elementos para nota máxima:',
    '',
    '1. **Ação** — O que deve ser feito? (criar, promover, implementar)',
    '2. **Agente** — Quem vai executar? (Governo, MEC, sociedade, ONGs)',
    '3. **Modo/Meio** — Como será feito? (por meio de campanhas, leis, investimentos)',
    '4. **Efeito/Finalidade** — Para quê? (a fim de, com o objetivo de)',
    '5. **Detalhamento** — Detalhe um dos elementos acima',
    '',
    '💡 Dica: Detalhe o MEIO — é o mais fácil e natural de aprofundar.',
  ],
  4: [
    'Erros de vírgula mais comuns que derrubam a nota da C1:',
    '',
    '❌ Vírgula entre sujeito e verbo: "Os alunos, estudam muito"',
    '✅ Correto: "Os alunos estudam muito"',
    '',
    '❌ Sem vírgula após conjunção adversativa no meio da frase',
    '✅ "O governo investe em educação. Contudo, os resultados são insuficientes."',
    '',
    '❌ Sem vírgula em oração intercalada',
    '✅ "A educação, conforme prevê a Constituição, é direito de todos."',
    '',
    '💡 Regra de ouro: na dúvida se coloca vírgula, NÃO COLOQUE e reestruture a frase.',
  ],
  9: [
    '## Conectivos por função:',
    '',
    '**Adição:** Além disso, ademais, outrossim, somado a isso',
    '**Oposição:** Contudo, entretanto, todavia, no entanto, em contrapartida',
    '**Causa:** Visto que, uma vez que, posto que, haja vista que',
    '**Consequência:** De modo que, de forma que, por conseguinte',
    '**Conclusão:** Portanto, dessa forma, diante do exposto, em suma',
    '**Explicação:** Isso porque, ou seja, isto é, vale ressaltar que',
    '**Exemplificação:** A título de exemplo, como prova disso, nesse viés',
    '',
    '💡 Use 2-3 conectivos diferentes por parágrafo. Variedade = nota alta na C4.',
  ],
};

export default function Study() {
  const location = useLocation();
  const [activeCategory, setActiveCategory] = useState('estrutura');
  const [openLessonId, setOpenLessonId] = useState<number | null>(null);

  React.useEffect(() => {
    if (location.state?.categoryId) {
      setActiveCategory(location.state.categoryId);
    }
  }, [location.state]);

  const filteredLessons = lessons.filter(l => l.categoryId === activeCategory);

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Módulo de Estudos</h1>
      </div>

      <div className="p-4 space-y-6">
        {/* Categories */}
        <div>
          <div className="flex justify-between items-center mb-3 px-1">
            <h3 className="text-sm font-bold text-gray-900">Categorias</h3>
            <Link to="/student/repertoire" className="text-xs font-bold text-indigo-600 hover:underline flex items-center">
              Banco de Repertórios
              <ChevronRight className="w-3 h-3 ml-1" />
            </Link>
          </div>
          <div className="flex space-x-3 overflow-x-auto hide-scrollbar pb-2 px-1">
            {categories.map(cat => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setOpenLessonId(null); }}
                  className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive 
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200' 
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-100' : 'text-gray-400'}`} />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lessons List */}
        <div className="space-y-3">
          {filteredLessons.map(lesson => {
            const isOpen = openLessonId === lesson.id;
            const content = lessonContent[lesson.id];

            return (
              <div key={lesson.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <button
                  onClick={() => setOpenLessonId(isOpen ? null : lesson.id)}
                  className="w-full p-4 flex items-start space-x-4 hover:bg-gray-50 transition text-left"
                >
                  <div className="p-3 rounded-xl shrink-0 bg-blue-50 text-blue-500">
                    <FileText className="w-5 h-5" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-gray-900 mb-1">{lesson.title}</h4>
                    <p className="text-xs text-gray-500 line-clamp-2">{lesson.desc}</p>
                  </div>

                  <div className="shrink-0 self-center text-gray-300">
                    <ChevronRight className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 border-t border-gray-100">
                    <div className="pt-4 space-y-2">
                      {content ? (
                        content.map((line, i) => (
                          <p key={i} className={`text-sm ${line === '' ? 'h-2' : line.startsWith('#') ? 'font-bold text-gray-900 text-base' : line.startsWith('💡') || line.startsWith('⚠️') ? 'bg-indigo-50 rounded-xl p-3 text-indigo-700 font-medium' : line.match(/^\d\./) ? 'text-gray-700 pl-2' : line.startsWith('❌') ? 'text-red-600' : line.startsWith('✅') ? 'text-green-600' : line.startsWith('**') ? 'text-gray-700 font-medium' : 'text-gray-600'}`}>
                            {line}
                          </p>
                        ))
                      ) : (
                        <div className="text-center py-6">
                          <p className="text-sm text-gray-500">Conteúdo em fase de produção.</p>
                          <p className="text-xs text-gray-400 mt-1">Enquanto isso, explore o Banco de Repertórios e pratique com as redações.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
