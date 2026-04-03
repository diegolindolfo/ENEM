import React, { useState } from 'react';
import { Search, Filter, BookOpen, Quote, Film, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

const repertoires = [
  {
    id: 1,
    title: 'Zygmunt Bauman - Modernidade Líquida',
    type: 'Citação Filosófica',
    axis: 'Sociedade',
    content: 'As relações sociais se tornaram fluidas e voláteis, assim como os líquidos, não mantendo a mesma forma por muito tempo.',
    application: 'Pode ser usado em temas sobre relações virtuais, consumismo, superficialidade das relações e falta de empatia.',
    icon: Quote,
    color: 'bg-blue-50 text-blue-600'
  },
  {
    id: 2,
    title: 'Constituição Federal de 1988',
    type: 'Alusão Histórica/Legal',
    axis: 'Cidadania',
    content: 'Art. 5º: Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade.',
    application: 'Coringa absoluto. Serve para qualquer tema que envolva violação de direitos, desigualdade, falta de acesso à saúde, educação ou segurança.',
    icon: BookOpen,
    color: 'bg-green-50 text-green-600'
  },
  {
    id: 3,
    title: 'Black Mirror (Série)',
    type: 'Cultura Pop',
    axis: 'Tecnologia',
    content: 'A série explora um futuro distópico onde a tecnologia afeta profundamente a sociedade e o comportamento humano.',
    application: 'Excelente para temas sobre inteligência artificial, dependência tecnológica, superexposição nas redes sociais e controle de dados.',
    icon: Film,
    color: 'bg-purple-50 text-purple-600'
  },
  {
    id: 4,
    title: 'Revolução Industrial',
    type: 'Alusão Histórica',
    axis: 'Trabalho e Meio Ambiente',
    content: 'Transição para novos processos de manufatura, que trouxe avanços tecnológicos, mas também exploração do trabalho e início da degradação ambiental em larga escala.',
    application: 'Temas sobre direitos trabalhistas, precarização do trabalho (uberização), impactos ambientais e consumismo.',
    icon: BookOpen,
    color: 'bg-amber-50 text-amber-600'
  }
];

const axes = ['Todos', 'Sociedade', 'Cidadania', 'Tecnologia', 'Trabalho e Meio Ambiente', 'Saúde'];

export default function Repertoire() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAxis, setSelectedAxis] = useState('Todos');

  const filteredRepertoires = repertoires.filter(rep => {
    const matchesSearch = rep.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          rep.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAxis = selectedAxis === 'Todos' || rep.axis === selectedAxis;
    return matchesSearch && matchesAxis;
  });

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-4 py-4 sticky top-0 z-10">
        <div className="flex items-center mb-4">
          <Link to="/student/study" className="mr-4 text-gray-500 hover:text-gray-900">
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Banco de Repertórios</h1>
        </div>
        
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-xl leading-5 bg-gray-50 placeholder-gray-500 focus:outline-none focus:bg-white focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            placeholder="Buscar citações, filmes, fatos históricos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="p-4">
        {/* Axes Filter */}
        <div className="flex space-x-2 overflow-x-auto hide-scrollbar mb-6 pb-2">
          {axes.map(axis => (
            <button
              key={axis}
              onClick={() => setSelectedAxis(axis)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                selectedAxis === axis 
                  ? 'bg-indigo-600 text-white' 
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {axis}
            </button>
          ))}
        </div>

        {/* Repertoire List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRepertoires.length === 0 ? (
            <div className="col-span-full text-center py-10 text-gray-500">
              Nenhum repertório encontrado para esta busca.
            </div>
          ) : (
            filteredRepertoires.map(rep => {
              const Icon = rep.icon;
              return (
                <div key={rep.id} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-start mb-3">
                    <div className={`p-2 rounded-xl mr-3 shrink-0 ${rep.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 leading-tight">{rep.title}</h3>
                      <div className="flex items-center mt-1 space-x-2">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">{rep.type}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                        <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-500">{rep.axis}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-2xl p-4 mb-3 border border-gray-100">
                    <p className="text-sm text-gray-700 italic">"{rep.content}"</p>
                  </div>
                  
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 mb-1 uppercase tracking-wider">Como usar na redação:</h4>
                    <p className="text-sm text-gray-600">{rep.application}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
