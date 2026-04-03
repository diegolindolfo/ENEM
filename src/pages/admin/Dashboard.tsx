import React, { useEffect, useState } from 'react';
import { collection, getDocs, addDoc } from 'firebase/firestore';
import { db, logOut } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { LogOut, Users, FileText, CheckCircle, TrendingUp, Settings, Loader2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';

import { Link } from 'react-router-dom';

export default function AdminDashboard() {
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  
  // Stats
  const [stats, setStats] = useState({
    students: 0,
    totalEssays: 0,
    gradedEssays: 0,
    avgScore: 0,
  });

  // Charts Data
  const [volumeData, setVolumeData] = useState<any[]>([]);
  const [competencyData, setCompetencyData] = useState<any[]>([]);
  const [correctorStats, setCorrectorStats] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersSnap, essaysSnap, correctionsSnap] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'essays')),
          getDocs(collection(db, 'corrections'))
        ]);

        // 1. Users Stats
        let studentCount = 0;
        usersSnap.forEach(doc => {
          if (doc.data().role === 'student') studentCount++;
        });

        // 2. Essays Stats & Volume Data
        let gradedCount = 0;
        const volumeMap: Record<string, { date: string; enviadas: number; corrigidas: number }> = {};
        
        essaysSnap.forEach(doc => {
          const data = doc.data();
          if (data.status === 'graded') gradedCount++;
          
          // Group by date for volume chart
          if (data.submittedAt) {
            const dateStr = new Date(data.submittedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
            if (!volumeMap[dateStr]) volumeMap[dateStr] = { date: dateStr, enviadas: 0, corrigidas: 0 };
            volumeMap[dateStr].enviadas++;
          }
        });

        // 3. Corrections Stats (Averages & Corrector Productivity)
        let totalScoreSum = 0;
        const compSum = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
        const correctorMap: Record<string, { name: string; count: number; totalScoreGiven: number }> = {};

        correctionsSnap.forEach(doc => {
          const data = doc.data();
          totalScoreSum += data.totalScore || 0;
          
          if (data.scores) {
            compSum.c1 += data.scores.c1 || 0;
            compSum.c2 += data.scores.c2 || 0;
            compSum.c3 += data.scores.c3 || 0;
            compSum.c4 += data.scores.c4 || 0;
            compSum.c5 += data.scores.c5 || 0;
          }

          // Volume by date (corrigidas)
          if (data.createdAt) {
            const dateStr = new Date(data.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
            if (!volumeMap[dateStr]) volumeMap[dateStr] = { date: dateStr, enviadas: 0, corrigidas: 0 };
            volumeMap[dateStr].corrigidas++;
          }

          // Corrector productivity
          const cId = data.correctorId;
          if (cId) {
            if (!correctorMap[cId]) {
              correctorMap[cId] = { name: data.correctorName || 'Desconhecido', count: 0, totalScoreGiven: 0 };
            }
            correctorMap[cId].count++;
            correctorMap[cId].totalScoreGiven += data.totalScore || 0;
          }
        });

        const correctionsCount = correctionsSnap.size;
        const avgScore = correctionsCount > 0 ? Math.round(totalScoreSum / correctionsCount) : 0;

        // Finalize Volume Data
        const sortedVolumeData = Object.values(volumeMap).sort((a, b) => {
          // Simple sort, assuming 'dd de MMM' format might be tricky, but works for MVP if dates are close
          return a.date.localeCompare(b.date); 
        });

        // Finalize Competency Data
        const compData = [
          { subject: 'C1 (Norma)', media: correctionsCount > 0 ? Math.round(compSum.c1 / correctionsCount) : 0, fullMark: 200 },
          { subject: 'C2 (Tema)', media: correctionsCount > 0 ? Math.round(compSum.c2 / correctionsCount) : 0, fullMark: 200 },
          { subject: 'C3 (Argum.)', media: correctionsCount > 0 ? Math.round(compSum.c3 / correctionsCount) : 0, fullMark: 200 },
          { subject: 'C4 (Coesão)', media: correctionsCount > 0 ? Math.round(compSum.c4 / correctionsCount) : 0, fullMark: 200 },
          { subject: 'C5 (Prop.)', media: correctionsCount > 0 ? Math.round(compSum.c5 / correctionsCount) : 0, fullMark: 200 },
        ];

        // Finalize Corrector Data
        const cStats = Object.values(correctorMap).map(c => ({
          name: c.name,
          count: c.count,
          avgScore: Math.round(c.totalScoreGiven / c.count)
        })).sort((a, b) => b.count - a.count);

        setStats({
          students: studentCount,
          totalEssays: essaysSnap.size,
          gradedEssays: gradedCount,
          avgScore
        });
        setVolumeData(sortedVolumeData);
        setCompetencyData(compData);
        setCorrectorStats(cStats);

      } catch (error) {
        console.error("Error fetching admin stats", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSeedThemes = async () => {
    try {
      await addDoc(collection(db, 'themes'), {
        title: 'Caminhos para combater a intolerância religiosa no Brasil',
        prompt: 'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "Caminhos para combater a intolerância religiosa no Brasil", apresentando proposta de intervenção que respeite os direitos humanos. Selecione, organize e relacione, de forma coerente e coesa, argumentos e fatos para defesa de seu ponto de vista.',
        active: true,
        createdAt: new Date().toISOString()
      });
      await addDoc(collection(db, 'themes'), {
        title: 'O estigma associado às doenças mentais na sociedade brasileira',
        prompt: 'A partir da leitura dos textos motivadores e com base nos conhecimentos construídos ao longo de sua formação, redija texto dissertativo-argumentativo em modalidade escrita formal da língua portuguesa sobre o tema "O estigma associado às doenças mentais na sociedade brasileira", apresentando proposta de intervenção que respeite os direitos humanos.',
        active: true,
        createdAt: new Date().toISOString()
      });
      alert("Temas adicionados com sucesso!");
    } catch (error) {
      console.error(error);
      alert("Erro ao adicionar temas.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-indigo-600">Enem AI - Coordenação</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">Olá, {userProfile?.name}</span>
              <button onClick={logOut} className="text-gray-500 hover:text-gray-700" title="Sair">
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8 space-y-6">
        
        {/* Overview Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white overflow-hidden shadow rounded-lg p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dt className="text-sm font-medium text-gray-500 truncate">Total de Alunos</dt>
                <dd className="text-2xl font-semibold text-gray-900">{stats.students}</dd>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-indigo-100 rounded-md p-3">
                <FileText className="h-6 w-6 text-indigo-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dt className="text-sm font-medium text-gray-500 truncate">Redações Enviadas</dt>
                <dd className="text-2xl font-semibold text-gray-900">{stats.totalEssays}</dd>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dt className="text-sm font-medium text-gray-500 truncate">Redações Corrigidas</dt>
                <dd className="text-2xl font-semibold text-gray-900">{stats.gradedEssays}</dd>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-md p-3">
                <TrendingUp className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dt className="text-sm font-medium text-gray-500 truncate">Média Geral</dt>
                <dd className="text-2xl font-semibold text-gray-900">{stats.avgScore}</dd>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Volume Chart */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Volume Operacional (Enviadas vs Corrigidas)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={volumeData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <Tooltip cursor={{ fill: '#f9fafb' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="enviadas" name="Enviadas" fill="#818cf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="corrigidas" name="Corrigidas" fill="#34d399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Competency Radar */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Desempenho Pedagógico (Média por Competência)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={competencyData}>
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#4b5563', fontSize: 12, fontWeight: 500 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 200]} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                  <Radar name="Média Geral" dataKey="media" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.5} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Tables Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Corrector Productivity Table */}
          <div className="bg-white shadow rounded-lg lg:col-span-2 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Produtividade dos Corretores</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Corretor</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Redações Corrigidas</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nota Média Atribuída</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {correctorStats.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-6 py-4 text-center text-sm text-gray-500">Nenhuma correção registrada ainda.</td>
                    </tr>
                  ) : (
                    correctorStats.map((c, idx) => (
                      <tr key={idx}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{c.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            {c.count}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{c.avgScore}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Settings / Actions */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-5 border-b border-gray-200 flex items-center">
              <Settings className="h-5 w-5 text-gray-400 mr-2" />
              <h3 className="text-lg font-medium text-gray-900">Configurações</h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-500 mb-4">
                Ações administrativas para gerenciar a plataforma.
              </p>
              <Link
                to="/admin/themes"
                className="w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 mb-3"
              >
                Gerenciar Temas
              </Link>
              <button
                onClick={handleSeedThemes}
                className="w-full inline-flex justify-center items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50"
              >
                Injetar Temas de Exemplo
              </button>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
