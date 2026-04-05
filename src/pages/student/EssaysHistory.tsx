import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { Link } from 'react-router-dom';
import { FileText, CheckCircle, Clock, AlertCircle, Search, Filter, RefreshCw } from 'lucide-react';

type EssayStatus = 'all' | 'pending' | 'grading' | 'graded';

export default function EssaysHistory() {
  const { userProfile } = useAuth();
  const [essays, setEssays] = useState<any[]>([]);
  const [filter, setFilter] = useState<EssayStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!userProfile) return;

    const q = query(
      collection(db, 'essays'),
      where('studentId', '==', userProfile.uid),
      orderBy('submittedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const essaysData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setEssays(essaysData);
    });

    return () => unsubscribe();
  }, [userProfile]);

  const filteredEssays = essays.filter(essay => {
    const matchesFilter = filter === 'all' || essay.status === filter;
    const matchesSearch = essay.themeTitle.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="bg-gray-50 min-h-screen pb-24">
      <div className="bg-white border-b border-gray-200 px-6 py-6 sticky top-0 z-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Minhas Redações</h1>
        
        {/* Search and Filter */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por tema..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-100 border-transparent focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-xl text-sm transition-all"
            />
          </div>
          
          <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar">
            {(['all', 'pending', 'grading', 'graded'] as EssayStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  filter === s 
                    ? 'bg-indigo-600 text-white shadow-sm' 
                    : 'bg-white text-gray-500 border border-gray-200 hover:border-indigo-200'
                }`}
              >
                {s === 'all' ? 'Todas' : 
                 s === 'pending' ? 'Aguardando' : 
                 s === 'grading' ? 'Em correção' : 'Corrigidas'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEssays.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
              <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-gray-300" />
              </div>
              <h3 className="text-gray-900 font-medium mb-1">Nenhuma redação encontrada</h3>
              <p className="text-gray-500 text-sm">Tente mudar o filtro ou buscar por outro tema.</p>
            </div>
          ) : (
            filteredEssays.map((essay) => (
              <Link key={essay.id} to={`/student/essay/${essay.id}`} className="block">
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 hover:border-indigo-200 transition active:scale-[0.98]">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-medium text-gray-900 line-clamp-2 leading-tight pr-4">
                      {essay.rewriteOf && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 mr-2 align-middle mb-1">
                          <RefreshCw className="w-3 h-3 mr-1" />
                          Reescrita
                        </span>
                      )}
                      {essay.themeTitle}
                    </h3>
                    {essay.status === 'graded' ? (
                      <div className="bg-green-50 text-green-700 px-2 py-1 rounded-lg flex flex-col items-center justify-center min-w-[3rem]">
                        <span className="text-[10px] uppercase font-bold opacity-80">Nota</span>
                        <span className="font-bold text-lg leading-none">{essay.totalScore || 0}</span>
                      </div>
                    ) : essay.status === 'grading' ? (
                      <div className="bg-blue-50 text-blue-600 p-2 rounded-full">
                        <AlertCircle className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="bg-yellow-50 text-yellow-600 p-2 rounded-full">
                        <Clock className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center text-xs text-gray-500">
                    <span className="flex items-center">
                      <FileText className="w-3 h-3 mr-1" />
                      {new Date(essay.submittedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="mx-2">•</span>
                    <span className={
                      essay.status === 'graded' ? 'text-green-600 font-medium' :
                      essay.status === 'grading' ? 'text-blue-600 font-medium' :
                      'text-yellow-600 font-medium'
                    }>
                      {essay.status === 'graded' ? 'Corrigida' :
                       essay.status === 'grading' ? 'Em correção' : 'Aguardando'}
                    </span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
