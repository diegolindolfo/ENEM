import React, { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { Users, FileText, CheckCircle, TrendingUp, Loader2, BookOpen, Plus } from 'lucide-react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/Toast';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    students: 0,
    totalEssays: 0,
    gradedEssays: 0,
    avgScore: 0,
  });

  const [volumeData, setVolumeData] = useState<Array<{ date: string; enviadas: number; corrigidas: number }>>([]);
  const [competencyData, setCompetencyData] = useState<Array<{ subject: string; media: number }>>([]);
  const [correctorStats, setCorrectorStats] = useState<
    Array<{ name: string; count: number; avgScore: number }>
  >([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersSnap, essaysSnap, correctionsSnap] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'essays')),
          getDocs(collection(db, 'corrections')),
        ]);

        let studentCount = 0;
        usersSnap.forEach((docSnap) => {
          if (docSnap.data().role === 'student') studentCount++;
        });

        let gradedCount = 0;
        const volumeMap: Record<
          string,
          { isoKey: string; date: string; enviadas: number; corrigidas: number }
        > = {};

        const toDayBucket = (iso?: string) => {
          if (!iso) return null;
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return null;
          const isoKey = d.toISOString().slice(0, 10);
          const label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
          return { isoKey, label };
        };

        essaysSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.status === 'graded') gradedCount++;

          const bucket = toDayBucket(data.submittedAt);
          if (bucket) {
            if (!volumeMap[bucket.isoKey]) {
              volumeMap[bucket.isoKey] = {
                isoKey: bucket.isoKey,
                date: bucket.label,
                enviadas: 0,
                corrigidas: 0,
              };
            }
            volumeMap[bucket.isoKey].enviadas++;
          }
        });

        let totalScoreSum = 0;
        const compSum = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
        const correctorMap: Record<string, { name: string; count: number; totalScoreGiven: number }> = {};

        correctionsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          totalScoreSum += data.totalScore || 0;

          if (data.scores) {
            compSum.c1 += data.scores.c1 || 0;
            compSum.c2 += data.scores.c2 || 0;
            compSum.c3 += data.scores.c3 || 0;
            compSum.c4 += data.scores.c4 || 0;
            compSum.c5 += data.scores.c5 || 0;
          }

          const bucket = toDayBucket(data.createdAt);
          if (bucket) {
            if (!volumeMap[bucket.isoKey]) {
              volumeMap[bucket.isoKey] = {
                isoKey: bucket.isoKey,
                date: bucket.label,
                enviadas: 0,
                corrigidas: 0,
              };
            }
            volumeMap[bucket.isoKey].corrigidas++;
          }

          const cId = data.correctorId;
          if (cId) {
            if (!correctorMap[cId]) {
              correctorMap[cId] = {
                name: data.correctorName || 'Desconhecido',
                count: 0,
                totalScoreGiven: 0,
              };
            }
            correctorMap[cId].count++;
            correctorMap[cId].totalScoreGiven += data.totalScore || 0;
          }
        });

        const correctionsCount = correctionsSnap.size;
        const avgScore = correctionsCount > 0 ? Math.round(totalScoreSum / correctionsCount) : 0;

        const sortedVolumeData = Object.values(volumeMap)
          .sort((a, b) => a.isoKey.localeCompare(b.isoKey))
          .slice(-14)
          .map(({ date, enviadas, corrigidas }) => ({ date, enviadas, corrigidas }));

        const compData = [
          { subject: 'C1', media: correctionsCount > 0 ? Math.round(compSum.c1 / correctionsCount) : 0 },
          { subject: 'C2', media: correctionsCount > 0 ? Math.round(compSum.c2 / correctionsCount) : 0 },
          { subject: 'C3', media: correctionsCount > 0 ? Math.round(compSum.c3 / correctionsCount) : 0 },
          { subject: 'C4', media: correctionsCount > 0 ? Math.round(compSum.c4 / correctionsCount) : 0 },
          { subject: 'C5', media: correctionsCount > 0 ? Math.round(compSum.c5 / correctionsCount) : 0 },
        ];

        const cStats = Object.values(correctorMap)
          .map((c) => ({
            name: c.name,
            count: c.count,
            avgScore: Math.round(c.totalScoreGiven / c.count),
          }))
          .sort((a, b) => b.count - a.count);

        setStats({
          students: studentCount,
          totalEssays: essaysSnap.size,
          gradedEssays: gradedCount,
          avgScore,
        });
        setVolumeData(sortedVolumeData);
        setCompetencyData(compData);
        setCorrectorStats(cStats);
      } catch (error) {
        console.error('Error fetching admin stats:', error);
        showToast('Erro ao carregar estatísticas da coordenação.', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [showToast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="pb-12">
      <div className="relative bg-indigo-900 pt-12 pb-24 px-6 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-500 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -right-24 w-64 h-64 bg-purple-500 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white mb-2 tracking-tight">
              Painel de Gestão
            </h1>
            <p className="text-indigo-100 font-medium max-w-md">
              Visão geral da operação pedagógica e desempenho da plataforma.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/admin/themes"
              className="bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 rounded-2xl font-black text-sm transition-all backdrop-blur-md flex items-center"
            >
              <BookOpen className="w-4 h-4 mr-2" />
              Gerenciar Temas
            </Link>
            <Link
              to="/admin/themes?new=1"
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-2xl font-black text-sm transition-all shadow-lg shadow-indigo-900/20 flex items-center"
            >
              <Plus className="w-4 h-4 mr-2" />
              Novo Tema
            </Link>
          </div>
        </div>
      </div>

      <div className="px-6 -mt-12 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-blue-100 p-3 rounded-2xl">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.students}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Alunos</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-indigo-100 p-3 rounded-2xl">
              <FileText className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.totalEssays}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Enviadas</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-green-100 p-3 rounded-2xl">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.gradedEssays}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Corrigidas</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xl shadow-indigo-900/5 border border-indigo-50 flex items-center space-x-4">
            <div className="bg-yellow-100 p-3 rounded-2xl">
              <TrendingUp className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{stats.avgScore}</p>
              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Média Geral</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100">
          <h3 className="text-lg font-black text-gray-900 mb-6 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-indigo-600" />
            Volume Operacional
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 700 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 700 }}
                />
                <Tooltip
                  cursor={{ fill: '#f9fafb' }}
                  contentStyle={{
                    borderRadius: '16px',
                    border: 'none',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Bar dataKey="enviadas" name="Enviadas" fill="#818cf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="corrigidas" name="Corrigidas" fill="#34d399" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100">
          <h3 className="text-lg font-black text-gray-900 mb-6 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-indigo-600" />
            Desempenho por Competência
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={competencyData}>
                <PolarGrid stroke="#e5e7eb" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fill: '#4b5563', fontSize: 10, fontWeight: 700 }}
                />
                <Radar name="Média" dataKey="media" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.5} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    border: 'none',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="px-6 mt-6">
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-8 py-6 border-b border-gray-50 flex items-center justify-between">
            <h3 className="text-lg font-black text-gray-900">Produtividade dos Corretores</h3>
            <Link to="/admin/users" className="text-xs font-bold text-indigo-600 hover:underline">
              Gerenciar equipe
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50/50">
                  <th className="px-8 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Corretor
                  </th>
                  <th className="px-8 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Corrigidas
                  </th>
                  <th className="px-8 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Média Atribuída
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {correctorStats.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-8 py-8 text-center text-sm text-gray-500">
                      Nenhuma correção humana registrada ainda.
                    </td>
                  </tr>
                ) : (
                  correctorStats.map((c, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-8 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="bg-indigo-100 w-8 h-8 rounded-full flex items-center justify-center">
                            <span className="text-xs font-black text-indigo-600">
                              {c.name.charAt(0)}
                            </span>
                          </div>
                          <span className="text-sm font-bold text-gray-900">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-8 py-4">
                        <span className="bg-green-100 text-green-700 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">
                          {c.count}
                        </span>
                      </td>
                      <td className="px-8 py-4 text-sm font-bold text-gray-500">{c.avgScore}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
