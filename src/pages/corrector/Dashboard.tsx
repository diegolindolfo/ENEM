import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db, logOut } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { Link } from 'react-router-dom';
import { FileText, LogOut, Clock, CheckCircle } from 'lucide-react';

export default function CorrectorDashboard() {
  const { userProfile } = useAuth();
  const [pendingEssays, setPendingEssays] = useState<any[]>([]);
  const [gradedEssays, setGradedEssays] = useState<any[]>([]);

  useEffect(() => {
    if (!userProfile) return;

    // Fetch pending essays
    const qPending = query(
      collection(db, 'essays'),
      where('status', 'in', ['pending', 'grading', 'review_requested']),
      orderBy('submittedAt', 'asc')
    );

    const unsubPending = onSnapshot(qPending, (snapshot) => {
      const essaysData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPendingEssays(essaysData);
    });

    // Fetch graded essays (just to show history, normally we'd filter by correctorId)
    // For MVP, we'll just show all graded or we can fetch corrections. Let's just fetch essays graded by this corrector.
    // Actually, it's easier to just fetch all graded essays for now, or skip it.
    
    return () => {
      unsubPending();
    };
  }, [userProfile]);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-indigo-600">Enem AI - Corretor</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">Olá, {userProfile?.name}</span>
              <button onClick={logOut} className="text-gray-500 hover:text-gray-700">
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">Fila de Correção</h2>

          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {pendingEssays.length === 0 ? (
                <li className="px-6 py-12 text-center text-gray-500">
                  Nenhuma redação na fila no momento.
                </li>
              ) : (
                pendingEssays.map((essay) => (
                  <li key={essay.id}>
                    <Link to={`/corrector/grade/${essay.id}`} className="block hover:bg-gray-50">
                      <div className="px-4 py-4 sm:px-6">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-indigo-600 truncate">
                            {essay.themeTitle}
                          </p>
                          <div className="ml-2 flex-shrink-0 flex">
                            {essay.status === 'review_requested' ? (
                              <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                                Em Revisão
                              </p>
                            ) : essay.status === 'grading' ? (
                              <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                Em Correção (Rascunho)
                              </p>
                            ) : (
                              <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                                Aguardando Correção
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 sm:flex sm:justify-between">
                          <div className="sm:flex">
                            <p className="flex items-center text-sm text-gray-500">
                              <FileText className="flex-shrink-0 mr-1.5 h-4 w-4 text-gray-400" />
                              Aluno: {essay.studentName}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                            <Clock className="flex-shrink-0 mr-1.5 h-4 w-4 text-gray-400" />
                            <p>
                              Enviada em {new Date(essay.submittedAt).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
