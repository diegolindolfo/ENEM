import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay } from '../../types';
import { Link } from 'react-router-dom';
import { FileText, Clock, ClipboardList, CheckCircle, AlertCircle, ChevronRight, User } from 'lucide-react';

export default function CorrectorDashboard() {
  const { userProfile } = useAuth();
  const [pendingEssays, setPendingEssays] = useState<Essay[]>([]);
  const [stats, setStats] = useState({
    pending: 0,
    review: 0,
    totalToday: 0,
  });

  useEffect(() => {
    if (!userProfile) return;

    const qPending = query(
      collection(db, 'essays'),
      where('status', 'in', ['pending', 'grading', 'review_requested']),
      orderBy('submittedAt', 'asc')
    );

    const fetchTodayCount = async () => {
      try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const startIso = startOfDay.toISOString();
        const qCorr = query(
          collection(db, 'corrections'),
          where('correctorId', '==', userProfile.uid)
        );
        const snap = await getDocs(qCorr);
        const todayCount = snap.docs.filter((d) => {
          const created = d.data()?.createdAt;
          return typeof created === 'string' && created >= startIso;
        }).length;
        setStats((prev) => ({ ...prev, totalToday: todayCount }));
      } catch (err) {
        console.error('Failed to count today corrections:', err);
      }
    };

    fetchTodayCount();

    const unsubPending = onSnapshot(qPending, (snapshot) => {
      const essaysData = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Essay, 'id'>) }))
        // Exclui redações de treino instantâneo da IA da fila humana
        .filter((e) => e.gradingMode !== 'ai_instant');

      setPendingEssays(essaysData);

      setStats((prev) => ({
        ...prev,
        pending: essaysData.filter((e) => e.status === 'pending' || e.status === 'grading').length,
        review: essaysData.filter((e) => e.status === 'review_requested').length,
      }));
    });

    return () => unsubPending();
  }, [userProfile]);

  return (
    <div className="pb-12">
      <div className="relative bg-indigo-900 pt-12 pb-24 px-6 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-500 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -right-24 w-64 h-64 bg-purple-500 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10">
          <h1 className="text-3xl md:text-4xl font-black text-white mb-2 tracking-tight">
            Painel do Corretor
          </h1>
          <p className="text-indigo-100 font-medium max-w-md">
            Bem-vindo de volta, {userProfile?.name?.split(' ')[0]}. Vamos garantir feedbacks
            pedagógicos de excelência hoje?
          </p>
        </div>
      </div>

      <div className="px-6 -mt-12 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-yellow-100 p-3 rounded-2xl">
              <ClipboardList className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.pending}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">
                Aguardando
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-red-100 p-3 rounded-2xl">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.review}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">
                Em Revisão
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-green-100 p-3 rounded-2xl">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.totalToday}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Hoje</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 mt-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-black text-gray-900 tracking-tight flex items-center">
            <ClipboardList className="w-6 h-6 mr-2 text-indigo-600" />
            Fila de Correção Humana
          </h2>
          <span className="bg-indigo-100 text-indigo-600 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
            {pendingEssays.length} Redações
          </span>
        </div>

        <div className="space-y-4">
          {pendingEssays.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-gray-100">
              <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8 text-gray-300" />
              </div>
              <h3 className="text-lg font-black text-gray-900 mb-1">Tudo em dia!</h3>
              <p className="text-gray-500 text-sm">
                Não há redações aguardando correção humana no momento.
              </p>
            </div>
          ) : (
            pendingEssays.map((essay) => (
              <Link
                key={essay.id}
                to={`/corrector/grade/${essay.id}`}
                className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 hover:border-indigo-200 hover:shadow-md transition-all active:scale-[0.99] flex items-center group"
              >
                <div className="bg-indigo-50 w-14 h-14 rounded-2xl flex items-center justify-center mr-4 shrink-0 group-hover:scale-110 transition-transform">
                  <FileText className="w-7 h-7 text-indigo-600" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-black text-gray-900 text-sm truncate pr-2">
                      {essay.themeTitle}
                    </h3>
                    {essay.status === 'review_requested' ? (
                      <span className="bg-red-100 text-red-700 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest shrink-0">
                        Revisão
                      </span>
                    ) : essay.status === 'grading' ? (
                      <span className="bg-blue-100 text-blue-700 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest shrink-0">
                        Rascunho
                      </span>
                    ) : (
                      <span className="bg-yellow-100 text-yellow-700 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest shrink-0">
                        Pendente
                      </span>
                    )}
                  </div>

                  <div className="flex items-center text-[11px] text-gray-400 font-bold space-x-3">
                    <span className="flex items-center">
                      <User className="w-3 h-3 mr-1" />
                      {essay.studentName}
                    </span>
                    <span className="flex items-center">
                      <Clock className="w-3 h-3 mr-1" />
                      {new Date(essay.submittedAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>

                <div className="ml-4 text-gray-300 group-hover:text-indigo-600 transition-colors">
                  <ChevronRight className="w-6 h-6" />
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
