import React, { useEffect, useMemo, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay, Theme } from '../../types';
import { Link } from 'react-router-dom';
import {
  Plus,
  FileText,
  Clock,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Sparkles,
  BookOpen,
  PenTool,
  Link as LinkIcon,
  Lightbulb,
  ChevronRight,
  Target,
  Trophy,
} from 'lucide-react';

export default function StudentDashboard() {
  const { userProfile } = useAuth();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [suggestedThemes, setSuggestedThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userProfile) return;

    const qAll = query(
      collection(db, 'essays'),
      where('studentId', '==', userProfile.uid),
      orderBy('submittedAt', 'desc')
    );

    const unsubscribeAll = onSnapshot(qAll, (snapshot) => {
      const essaysData = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Essay, 'id'>),
      }));
      setEssays(essaysData);
      setLoading(false);
    });

    const fetchThemes = async () => {
      const qThemes = query(collection(db, 'themes'), where('active', '==', true), limit(4));
      const themesSnapshot = await getDocs(qThemes);
      setSuggestedThemes(
        themesSnapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) }))
      );
    };

    fetchThemes();

    return () => unsubscribeAll();
  }, [userProfile]);

  const gradedEssays = useMemo(() => essays.filter((e) => e.status === 'graded'), [essays]);
  const recentEssays = useMemo(() => essays.slice(0, 4), [essays]);

  const averageScore = useMemo(() => {
    if (gradedEssays.length === 0) return 0;
    return Math.round(
      gradedEssays.reduce((acc, curr) => acc + (curr.totalScore || 0), 0) / gradedEssays.length
    );
  }, [gradedEssays]);

  const { categories: learningCategories, weakestId } = useMemo(() => {
    if (gradedEssays.length === 0) {
      return {
        weakestId: null as string | null,
        categories: [
          { id: 'c1', name: 'Norma Culta', icon: PenTool, progress: 0, avgLabel: '—', color: 'bg-blue-500', lightColor: 'bg-blue-50', textColor: 'text-blue-600' },
          { id: 'c2', name: 'Compreensão', icon: BookOpen, progress: 0, avgLabel: '—', color: 'bg-purple-500', lightColor: 'bg-purple-50', textColor: 'text-purple-600' },
          { id: 'c3', name: 'Projeto de Texto', icon: LinkIcon, progress: 0, avgLabel: '—', color: 'bg-emerald-500', lightColor: 'bg-emerald-50', textColor: 'text-emerald-600' },
          { id: 'c4', name: 'Conectivos', icon: Lightbulb, progress: 0, avgLabel: '—', color: 'bg-amber-500', lightColor: 'bg-amber-50', textColor: 'text-amber-600' },
          { id: 'c5', name: 'Intervenção', icon: Target, progress: 0, avgLabel: '—', color: 'bg-red-500', lightColor: 'bg-red-50', textColor: 'text-red-600' },
        ],
      };
    }

    const sums = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
    gradedEssays.forEach((e) => {
      sums.c1 += e.scores?.c1 || 0;
      sums.c2 += e.scores?.c2 || 0;
      sums.c3 += e.scores?.c3 || 0;
      sums.c4 += e.scores?.c4 || 0;
      sums.c5 += e.scores?.c5 || 0;
    });
    const n = gradedEssays.length;
    const avg = (k: keyof typeof sums) => Math.round(sums[k] / n);
    const pct = (k: keyof typeof sums) => Math.round((sums[k] / n / 200) * 100);

    const list = [
      { id: 'c1', name: 'Norma Culta', icon: PenTool, progress: pct('c1'), avgLabel: `${avg('c1')}/200`, color: 'bg-blue-500', lightColor: 'bg-blue-50', textColor: 'text-blue-600' },
      { id: 'c2', name: 'Compreensão', icon: BookOpen, progress: pct('c2'), avgLabel: `${avg('c2')}/200`, color: 'bg-purple-500', lightColor: 'bg-purple-50', textColor: 'text-purple-600' },
      { id: 'c3', name: 'Projeto de Texto', icon: LinkIcon, progress: pct('c3'), avgLabel: `${avg('c3')}/200`, color: 'bg-emerald-500', lightColor: 'bg-emerald-50', textColor: 'text-emerald-600' },
      { id: 'c4', name: 'Conectivos', icon: Lightbulb, progress: pct('c4'), avgLabel: `${avg('c4')}/200`, color: 'bg-amber-500', lightColor: 'bg-amber-50', textColor: 'text-amber-600' },
      { id: 'c5', name: 'Intervenção', icon: Target, progress: pct('c5'), avgLabel: `${avg('c5')}/200`, color: 'bg-red-500', lightColor: 'bg-red-50', textColor: 'text-red-600' },
    ];
    const sorted = [...list].sort((a, b) => a.progress - b.progress);
    return { categories: list, weakestId: sorted[0].id };
  }, [gradedEssays]);

  return (
    <div className="bg-gray-50 min-h-screen pb-24 md:pb-12">
      <div className="bg-indigo-600 px-6 pt-12 pb-20 md:pt-16 md:pb-24 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -mr-24 -mt-24 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-400/20 rounded-full -ml-12 -mb-12 blur-2xl" />

        <div className="max-w-5xl mx-auto relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-center space-x-6">
              <div className="hidden md:block shrink-0">
                <div className="bg-white/10 p-2 rounded-3xl backdrop-blur-md border border-white/20 shadow-2xl">
                  <img
                    src="/assets/escritor.png"
                    alt="Mascote Escritor"
                    className="w-24 h-24 object-contain drop-shadow-2xl"
                  />
                </div>
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
                  Olá, {userProfile?.name?.split(' ')[0]}!
                </h1>
                <p className="text-indigo-100 text-lg mt-2 font-medium">
                  Sua jornada rumo à nota 1000 continua hoje.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Link
                to="/student/new-essay"
                className="bg-white text-indigo-600 px-6 py-3 rounded-2xl font-black text-sm shadow-xl shadow-indigo-900/20 hover:bg-indigo-50 transition-all active:scale-95 flex items-center"
              >
                <Plus className="w-5 h-5 mr-2" />
                Nova Redação
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-10 -mb-32">
            <div className="bg-white rounded-3xl p-5 shadow-xl shadow-gray-200/50 border border-gray-100">
              <div className="bg-indigo-50 w-10 h-10 rounded-xl flex items-center justify-center mb-3">
                <FileText className="w-5 h-5 text-indigo-600" />
              </div>
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Redações</p>
              <p className="text-2xl font-black text-gray-900 mt-1">{essays.length}</p>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-xl shadow-gray-200/50 border border-gray-100">
              <div className="bg-green-50 w-10 h-10 rounded-xl flex items-center justify-center mb-3">
                <Target className="w-5 h-5 text-green-600" />
              </div>
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Média Geral</p>
              <p className="text-2xl font-black text-gray-900 mt-1">{averageScore || '-'}</p>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-xl shadow-gray-200/50 border border-gray-100">
              <div className="bg-amber-50 w-10 h-10 rounded-xl flex items-center justify-center mb-3">
                <Trophy className="w-5 h-5 text-amber-600" />
              </div>
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Maior Nota</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                {gradedEssays.length > 0
                  ? Math.max(...gradedEssays.map((e) => e.totalScore || 0))
                  : '-'}
              </p>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-xl shadow-gray-200/50 border border-gray-100">
              <div className="bg-blue-50 w-10 h-10 rounded-xl flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Corrigidas</p>
              <p className="text-2xl font-black text-gray-900 mt-1">{gradedEssays.length}</p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-6 pt-20 md:pt-24 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-12">
            <section>
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                    Desempenho por Competência
                  </h2>
                  <p className="text-gray-500 text-sm mt-1">Média das suas redações corrigidas.</p>
                </div>
                <Link
                  to="/student/study"
                  className="text-sm text-indigo-600 font-black hover:text-indigo-700 flex items-center group"
                >
                  Estudar
                  <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {learningCategories.map((cat) => {
                  const Icon = cat.icon;
                  const isWeakest = weakestId === cat.id;

                  return (
                    <Link
                      key={cat.id}
                      to="/student/evolution"
                      className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 hover:border-indigo-200 hover:shadow-md transition-all active:scale-[0.98] flex items-center group relative overflow-hidden"
                    >
                      {isWeakest && (
                        <div className="absolute top-0 right-0">
                          <div className="bg-amber-500 text-white text-[8px] font-black uppercase tracking-widest px-3 py-1 rounded-bl-xl shadow-xs">
                            Atenção
                          </div>
                        </div>
                      )}
                      <div
                        className={`${cat.lightColor} w-14 h-14 rounded-2xl flex items-center justify-center mr-4 shrink-0 group-hover:scale-110 transition-transform`}
                      >
                        <Icon className={`w-7 h-7 ${cat.textColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-2">
                          <h3 className="font-black text-gray-900 text-sm truncate">{cat.name}</h3>
                          <span className="text-[10px] font-black text-gray-400 uppercase">
                            {cat.avgLabel}
                          </span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div
                            className={`${cat.color} h-2 rounded-full transition-all duration-1000`}
                            style={{ width: `${cat.progress}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section>
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 tracking-tight">Temas em Alta</h2>
                  <p className="text-gray-500 text-sm mt-1">
                    Pratique com propostas no padrão oficial ENEM.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {suggestedThemes.map((theme) => (
                  <Link
                    key={theme.id}
                    to="/student/new-essay"
                    state={{ themeId: theme.id }}
                    className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 hover:border-indigo-200 hover:shadow-md transition-all active:scale-[0.98] flex flex-col justify-between group"
                  >
                    <div>
                      <div className="bg-indigo-50 w-10 h-10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-indigo-100 transition-colors">
                        <BookOpen className="w-5 h-5 text-indigo-600" />
                      </div>
                      <h3 className="font-bold text-gray-900 text-base line-clamp-2 mb-4 leading-tight">
                        {theme.title}
                      </h3>
                    </div>
                    <div className="flex items-center text-indigo-600 text-xs font-black uppercase tracking-widest">
                      Escrever agora
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <div className="lg:col-span-4">
            <section className="sticky top-24">
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 tracking-tight">Atividade</h2>
                  <p className="text-gray-500 text-sm mt-1">Suas últimas redações.</p>
                </div>
                <Link
                  to="/student/essays"
                  className="text-sm text-indigo-600 font-black hover:text-indigo-700 flex items-center group"
                >
                  Histórico
                  <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>

              <div className="space-y-4">
                {loading ? (
                  <div className="animate-pulse space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-32 bg-gray-200 rounded-3xl" />
                    ))}
                  </div>
                ) : recentEssays.length === 0 ? (
                  <div className="bg-white rounded-3xl p-8 text-center shadow-sm border border-gray-100">
                    <div className="bg-indigo-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                      <FileText className="w-8 h-8 text-indigo-300" />
                    </div>
                    <h3 className="text-gray-900 font-black mb-2">Comece agora</h3>
                    <p className="text-gray-500 text-sm mb-6 leading-relaxed">
                      Envie sua primeira redação para correção instantânea com IA ou revisão humana.
                    </p>
                    <Link
                      to="/student/new-essay"
                      className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white rounded-2xl font-black text-sm shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Nova Redação
                    </Link>
                  </div>
                ) : (
                  recentEssays.map((essay) => (
                    <Link key={essay.id} to={`/student/essay/${essay.id}`} className="block group">
                      <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 group-hover:border-indigo-200 group-hover:shadow-md transition-all active:scale-[0.98]">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center mb-1 space-x-2 flex-wrap">
                              {essay.rewriteOf && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-black bg-blue-100 text-blue-700 uppercase">
                                  <RefreshCw className="w-2.5 h-2.5 mr-1" />
                                  Reescrita
                                </span>
                              )}
                              {essay.gradedBy === 'ai' && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-black bg-indigo-100 text-indigo-700 uppercase">
                                  IA 2025
                                </span>
                              )}
                              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                {new Date(essay.submittedAt).toLocaleDateString('pt-BR', {
                                  day: '2-digit',
                                  month: 'short',
                                })}
                              </span>
                            </div>
                            <h3 className="font-bold text-gray-900 text-sm line-clamp-1 leading-tight group-hover:text-indigo-600 transition-colors">
                              {essay.themeTitle}
                            </h3>
                          </div>

                          {essay.status === 'graded' ? (
                            <div className="bg-green-50 text-green-700 w-12 h-12 rounded-2xl flex flex-col items-center justify-center border border-green-100 shrink-0">
                              <span className="text-[8px] uppercase font-black opacity-60">Nota</span>
                              <span className="font-black text-base leading-none">
                                {essay.totalScore || 0}
                              </span>
                            </div>
                          ) : (
                            <div
                              className={`p-3 rounded-2xl shrink-0 ${
                                essay.status === 'review_requested'
                                  ? 'bg-purple-50 text-purple-600'
                                  : essay.status === 'grading'
                                  ? 'bg-blue-50 text-blue-600'
                                  : 'bg-yellow-50 text-yellow-600'
                              }`}
                            >
                              {essay.status === 'grading' || essay.status === 'review_requested' ? (
                                <AlertCircle className="w-5 h-5" />
                              ) : (
                                <Clock className="w-5 h-5" />
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                          <span
                            className={`text-[10px] font-black uppercase tracking-widest ${
                              essay.status === 'graded'
                                ? 'text-green-600'
                                : essay.status === 'review_requested'
                                ? 'text-purple-600'
                                : essay.status === 'grading'
                                ? 'text-blue-600'
                                : 'text-yellow-600'
                            }`}
                          >
                            {essay.status === 'graded'
                              ? 'Corrigida'
                              : essay.status === 'review_requested'
                              ? 'Em revisão'
                              : essay.status === 'grading'
                              ? 'Em correção'
                              : 'Aguardando'}
                          </span>
                          <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      <Link
        to="/student/new-essay"
        aria-label="Escrever nova redação"
        className="md:hidden fixed bottom-24 right-6 bg-indigo-600 text-white w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-900/40 hover:bg-indigo-700 hover:scale-105 transition-all z-40"
      >
        <Plus className="w-6 h-6" />
      </Link>
    </div>
  );
}
