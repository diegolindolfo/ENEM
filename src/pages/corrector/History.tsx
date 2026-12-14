import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { Essay } from '../../types';
import { Clock, FileText, CheckCircle, Search, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR');
  }
  const maybeTimestamp = value as { toDate?: () => Date };
  if (typeof maybeTimestamp.toDate === 'function') {
    return maybeTimestamp.toDate().toLocaleDateString('pt-BR');
  }
  return '—';
}

export default function CorrectorHistory() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    const fetchHistory = async () => {
      try {
        const q = query(
          collection(db, 'essays'),
          where('correctorId', '==', currentUser.uid),
          where('status', '==', 'graded'),
          orderBy('gradedAt', 'desc')
        );
        const snapshot = await getDocs(q);
        setEssays(
          snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Essay, 'id'>) }))
        );
      } catch (err) {
        console.error('Error fetching history:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [currentUser]);

  const filtered = essays.filter(
    (e) =>
      (e.studentName || '').toLowerCase().includes(search.toLowerCase()) ||
      (e.themeTitle || '').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Histórico de Correções</h1>
          <p className="text-gray-500 mt-1">{essays.length} redações corrigidas</p>
        </div>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar por aluno ou tema..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-2xl">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 font-medium">
            {essays.length === 0 ? 'Nenhuma redação corrigida ainda' : 'Nenhum resultado encontrado'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((essay) => (
            <div
              key={essay.id}
              className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-all cursor-pointer group"
              onClick={() => navigate(`/corrector/grade/${essay.id}`)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-2.5 rounded-xl">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{essay.themeTitle || 'Sem tema'}</h3>
                    <p className="text-sm text-gray-500">
                      {essay.studentName || 'Aluno'} • Nota {essay.totalScore || 0}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="text-right hidden sm:block">
                    <div className="flex items-center text-xs text-gray-400">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      {formatFirestoreDate(essay.gradedAt)}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-indigo-500 transition-colors" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
