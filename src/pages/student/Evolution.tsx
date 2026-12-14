import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { TrendingUp, AlertTriangle, Target, Trophy, FileText } from 'lucide-react';

export default function Evolution() {
  const { userProfile } = useAuth();
  const [essays, setEssays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEssays = async () => {
      if (!userProfile) return;
      const q = query(
        collection(db, 'essays'),
        where('studentId', '==', userProfile.uid),
        where('status', '==', 'graded'),
        orderBy('submittedAt', 'asc')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setEssays(data);
      setLoading(false);
    };
    fetchEssays();
  }, [userProfile]);

  const totalEssays = essays.length;
  const highestScore = totalEssays > 0 ? Math.max(...essays.map(e => e.totalScore || 0)) : 0;
  const averageScore = totalEssays > 0 
    ? Math.round(essays.reduce((acc, curr) => acc + (curr.totalScore || 0), 0) / totalEssays) 
    : 0;

  const chartData = essays.map((essay, index) => ({
    name: `R${index + 1}`,
    nota: essay.totalScore || 0,
    c1: essay.scores?.c1 || 0,
    c2: essay.scores?.c2 || 0,
    c3: essay.scores?.c3 || 0,
    c4: essay.scores?.c4 || 0,
    c5: essay.scores?.c5 || 0,
  }));

  const getWeakness = () => {
    if (essays.length === 0) return null;
    const sums = { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 };
    essays.forEach(e => {
      sums.c1 += e.scores?.c1 || 0;
      sums.c2 += e.scores?.c2 || 0;
      sums.c3 += e.scores?.c3 || 0;
      sums.c4 += e.scores?.c4 || 0;
      sums.c5 += e.scores?.c5 || 0;
    });
    const averages = [
      { comp: 'Competência 1 (Norma Culta)', avg: sums.c1 / essays.length, key: 'C1' },
      { comp: 'Competência 2 (Tema/Estrutura)', avg: sums.c2 / essays.length, key: 'C2' },
      { comp: 'Competência 3 (Argumentação)', avg: sums.c3 / essays.length, key: 'C3' },
      { comp: 'Competência 4 (Coesão)', avg: sums.c4 / essays.length, key: 'C4' },
      { comp: 'Competência 5 (Proposta)', avg: sums.c5 / essays.length, key: 'C5' },
    ];
    averages.sort((a, b) => a.avg - b.avg);
    return { weakness: averages[0], allAverages: averages };
  };

  const stats = getWeakness();
  const weakness = stats?.weakness;
  const allAverages = stats?.allAverages;

  const radarData = allAverages ? [
    { subject: 'C1 (Norma)', A: Math.round(allAverages.find(a => a.key === 'C1')?.avg || 0), fullMark: 200 },
    { subject: 'C2 (Tema)', A: Math.round(allAverages.find(a => a.key === 'C2')?.avg || 0), fullMark: 200 },
    { subject: 'C3 (Argum.)', A: Math.round(allAverages.find(a => a.key === 'C3')?.avg || 0), fullMark: 200 },
    { subject: 'C4 (Coesão)', A: Math.round(allAverages.find(a => a.key === 'C4')?.avg || 0), fullMark: 200 },
    { subject: 'C5 (Prop.)', A: Math.round(allAverages.find(a => a.key === 'C5')?.avg || 0), fullMark: 200 },
  ] : [];

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Sua Evolução</h1>
      </div>

      {loading ? (
        <div className="p-6 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : essays.length === 0 ? (
        <div className="p-6 text-center text-gray-500">
          <TrendingUp className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>Você ainda não tem redações corrigidas.</p>
          <p className="text-sm mt-2">Envie sua primeira redação para começar a ver seu progresso!</p>
        </div>
      ) : (
        <div className="p-4 space-y-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-3 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
              <div className="bg-indigo-50 p-3 rounded-full mb-2">
                <FileText className="w-6 h-6 text-indigo-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Redações</span>
              <span className="text-2xl font-black text-gray-900">{totalEssays}</span>
            </div>
            
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
              <div className="bg-green-50 p-3 rounded-full mb-2">
                <Trophy className="w-6 h-6 text-green-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Maior Nota</span>
              <span className="text-2xl font-black text-gray-900">{highestScore}</span>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
              <div className="bg-blue-50 p-3 rounded-full mb-2">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Média</span>
              <span className="text-2xl font-black text-gray-900">{averageScore}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Main Chart */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 h-full">
              <h2 className="text-sm font-bold text-gray-900 mb-6 flex items-center">
                <TrendingUp className="w-4 h-4 text-indigo-500 mr-2" />
                Histórico de Notas
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                    <YAxis domain={[0, 1000]} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#374151' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="nota" 
                      stroke="#4f46e5" 
                      strokeWidth={3}
                      dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                      activeDot={{ r: 6, strokeWidth: 0, fill: '#4f46e5' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Radar Chart */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 h-full">
              <h3 className="text-sm font-bold text-gray-900 mb-1 flex items-center">
                <Target className="w-4 h-4 text-indigo-500 mr-2" />
                Equilíbrio das Competências
              </h3>
              <p className="text-xs text-gray-500 mb-6 ml-6">Visão geral da sua média em cada área.</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                    <PolarGrid stroke="#e5e7eb" />
                    <PolarAngleAxis 
                      dataKey="subject" 
                      tick={{ fill: '#4b5563', fontSize: 10, fontWeight: 600 }} 
                    />
                    <PolarRadiusAxis 
                      angle={30} 
                      domain={[0, 200]} 
                      tick={{ fontSize: 10, fill: '#9ca3af' }}
                      tickCount={6}
                    />
                    <Radar 
                      name="Média" 
                      dataKey="A" 
                      stroke="#4f46e5" 
                      fill="#4f46e5" 
                      fillOpacity={0.4} 
                    />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Weakness Highlight */}
            {weakness && (
              <div className="bg-red-50 rounded-3xl p-6 shadow-sm border border-red-100 flex items-center">
                <div className="flex items-start">
                  <div className="bg-red-100 p-3 rounded-2xl mr-4">
                    <AlertTriangle className="w-8 h-8 text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-red-900 font-bold text-base mb-1">Maior Fragilidade</h3>
                    <p className="text-red-700 font-medium">{weakness.comp}</p>
                    <p className="text-red-600 text-sm mt-2">
                      Sua média nesta competência é de {Math.round(weakness.avg)} pontos. 
                      Recomendamos focar seus estudos nesta área.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Competency Breakdown */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <h2 className="text-sm font-bold text-gray-900 mb-6 flex items-center">
                <Target className="w-4 h-4 text-indigo-500 mr-2" />
                Detalhamento por Competência
              </h2>
              <div className="space-y-5">
                {[1, 2, 3, 4, 5].map((num) => {
                  const compKey = `c${num}` as keyof typeof chartData[0];
                  const avg = Math.round(chartData.reduce((acc, curr) => acc + (curr[compKey] as number), 0) / chartData.length);
                  const percentage = (avg / 200) * 100;
                  
                  return (
                    <div key={num}>
                      <div className="flex justify-between text-xs font-bold mb-2">
                        <span className="text-gray-700">Competência {num}</span>
                        <span className="text-indigo-600">{avg}/200</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2.5">
                        <div 
                          className={`h-2.5 rounded-full ${percentage >= 80 ? 'bg-green-500' : percentage >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`} 
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
