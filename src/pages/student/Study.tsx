import React, { useState, useEffect } from 'react';
import { BookOpen, PenTool, Lightbulb, Link as LinkIcon, PlayCircle, FileText, ChevronRight, Star } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';

const categories = [
  { id: 'estrutura', name: 'Estrutura', icon: PenTool, progress: 65, time: '2h 15m', color: 'bg-blue-500' },
  { id: 'competencias', name: 'Competências', icon: BookOpen, progress: 30, time: '45m', color: 'bg-purple-500' },
  { id: 'conectivos', name: 'Conectivos', icon: LinkIcon, progress: 80, time: '1h 30m', color: 'bg-emerald-500' },
  { id: 'repertorio', name: 'Repertório', icon: Lightbulb, progress: 15, time: '20m', color: 'bg-amber-500' },
];

const lessons = [
  { id: 1, categoryId: 'estrutura', title: 'A Introdução Perfeita', desc: 'Aprenda a apresentar o tema e sua tese em 3 passos infalíveis.', type: 'video', duration: '5 min' },
  { id: 2, categoryId: 'estrutura', title: 'Desenvolvimento e Tópico Frasal', desc: 'Como estruturar seus argumentos de forma lógica e coesa.', type: 'article', duration: '3 min ler' },
  { id: 3, categoryId: 'estrutura', title: 'Conclusão: Os 5 Elementos', desc: 'Ação, Agente, Modo/Meio, Efeito e Detalhamento para os 200 pontos.', type: 'video', duration: '8 min' },
  { id: 4, categoryId: 'competencias', title: 'C1: Principais erros de vírgula', desc: 'Não perca pontos bobos na norma culta. Regras essenciais.', type: 'article', duration: '4 min ler' },
  { id: 5, categoryId: 'competencias', title: 'C2: Evitando o tangenciamento', desc: 'Como interpretar os textos motivadores corretamente.', type: 'video', duration: '6 min' },
  { id: 6, categoryId: 'conectivos', title: 'Tabela de Conectivos Coringas', desc: 'Use essas palavras para garantir os 200 pontos na C4.', type: 'article', duration: '2 min ler' },
  { id: 7, categoryId: 'repertorio', title: 'Citações Filosóficas Universais', desc: 'Repertórios socioculturais que se encaixam em vários eixos temáticos.', type: 'article', duration: '5 min ler' },
];

export default function Study() {
  const location = useLocation();
  const [activeCategory, setActiveCategory] = useState('estrutura');

  useEffect(() => {
    if (location.state?.categoryId) {
      setActiveCategory(location.state.categoryId);
    }
  }, [location.state]);

  const filteredLessons = lessons.filter(l => l.categoryId === activeCategory);
  const activeCategoryData = categories.find(c => c.id === activeCategory);

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Módulo de Estudos</h1>
      </div>

      <div className="p-4 space-y-6">
        {/* Recommended Track */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-5 text-white shadow-md relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center space-x-2 mb-2">
              <Star className="w-4 h-4 text-yellow-300 fill-yellow-300" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-100">Trilha Recomendada</span>
            </div>
            <h2 className="text-lg font-bold mb-1">Dominando a Competência 3</h2>
            <p className="text-indigo-100 text-sm mb-4 line-clamp-2">
              Com base nas suas últimas redações, notamos que você pode melhorar seu projeto de texto.
            </p>
            <button className="bg-white text-indigo-600 px-4 py-2 rounded-xl text-sm font-bold shadow-sm hover:bg-indigo-50 transition active:scale-95">
              Começar Trilha
            </button>
          </div>
          <BookOpen className="absolute -bottom-4 -right-4 w-32 h-32 text-white opacity-10" />
        </div>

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
                  onClick={() => setActiveCategory(cat.id)}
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

        {/* Active Category Progress */}
        {activeCategoryData && (
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-gray-900 flex items-center">
                <activeCategoryData.icon className="w-5 h-5 mr-2 text-gray-400" />
                Progresso em {activeCategoryData.name}
              </h3>
              <span className="text-sm font-bold text-gray-500">{activeCategoryData.time} estudados</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5 mb-2">
              <div className={`${activeCategoryData.color} h-2.5 rounded-full`} style={{ width: `${activeCategoryData.progress}%` }}></div>
            </div>
            <div className="flex justify-between items-center text-xs font-medium text-gray-500">
              <span>0%</span>
              <span>{activeCategoryData.progress}% concluído</span>
              <span>100%</span>
            </div>
          </div>
        )}

        {/* Lessons List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLessons.map(lesson => (
            <div 
              key={lesson.id} 
              className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-start space-x-4 hover:border-indigo-200 transition cursor-pointer active:scale-[0.98]"
            >
              <div className={`p-3 rounded-xl shrink-0 ${lesson.type === 'video' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                {lesson.type === 'video' ? <PlayCircle className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
              </div>
              
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-gray-900 mb-1 truncate">{lesson.title}</h4>
                <p className="text-xs text-gray-500 line-clamp-2 mb-2">{lesson.desc}</p>
                <div className="flex items-center text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                  <span>{lesson.type === 'video' ? 'Vídeoaula' : 'Artigo'}</span>
                  <span className="mx-2">•</span>
                  <span>{lesson.duration}</span>
                </div>
              </div>

              <div className="shrink-0 self-center text-gray-300">
                <ChevronRight className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
