import React, { useState, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db, logOut } from '../firebase';
import { useAuth } from '../AuthContext';
import { getSessionApiKey, setSessionApiKey } from '../services/ai';
import {
  Target,
  Book,
  LogOut,
  GraduationCap,
  Save,
  Loader2,
  CheckCircle,
  Key,
  ExternalLink,
  Shield,
} from 'lucide-react';
import { useToast } from '../components/Toast';

export default function Profile() {
  const { userProfile, currentUser } = useAuth();
  const { showToast } = useToast();
  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const canConfigureByok =
    userProfile?.role === 'corrector' || userProfile?.role === 'admin';
  const [customKey, setCustomKey] = useState(() => getSessionApiKey());
  const [hasSavedSessionKey, setHasSavedSessionKey] = useState(() => Boolean(getSessionApiKey()));
  const [showKeyInput, setShowKeyInput] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setDreamCourse(userProfile.dreamCourse || '');
    setGoalScore(userProfile.goalScore || '');
  }, [userProfile]);

  const handleSaveCustomKey = () => {
    setSessionApiKey(customKey);
    const active = Boolean(customKey.trim());
    setHasSavedSessionKey(active);
    setShowKeyInput(false);
    showToast(
      active
        ? 'Chave de API salva nesta sessão (sessionStorage).'
        : 'Chave de sessão removida.',
      active ? 'success' : 'info'
    );
  };

  const handleSave = async () => {
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        dreamCourse: dreamCourse.trim(),
        goalScore: goalScore.trim(),
        updatedAt: new Date().toISOString(),
      });
      setSaved(true);
      setEditing(false);
      showToast('Metas acadêmicas atualizadas!', 'success');
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Error saving profile:', err);
      showToast('Erro ao salvar perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const roleBadgeLabel =
    userProfile?.role === 'admin'
      ? 'Coordenação'
      : userProfile?.role === 'corrector'
      ? 'Corretor'
      : 'Aluno';

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Meu Perfil</h1>
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Info Card */}
          <div className="lg:col-span-1 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col items-center text-center space-y-4">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={userProfile?.name}
                className="w-24 h-24 rounded-full object-cover border-4 border-indigo-100"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="bg-indigo-100 w-24 h-24 rounded-full flex items-center justify-center shrink-0">
                <span className="text-4xl font-black text-indigo-600">
                  {userProfile?.name?.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0 w-full">
              <h2 className="text-xl font-bold text-gray-900 truncate">{userProfile?.name}</h2>
              <p className="text-sm text-gray-500 truncate">{currentUser?.email}</p>
              <div className="mt-3 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 uppercase tracking-wider">
                <GraduationCap className="w-3.5 h-3.5 mr-1" />
                {roleBadgeLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={logOut}
              className="w-full bg-red-50 text-red-600 rounded-2xl p-3 font-bold flex items-center justify-center space-x-2 hover:bg-red-100 transition"
            >
              <LogOut className="w-5 h-5" />
              <span>Sair</span>
            </button>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {/* Academic Goals (Students & Admins) */}
            {(userProfile?.role === 'student' || userProfile?.role === 'admin') && (
              <div>
                <div className="flex justify-between items-center mb-3 px-1">
                  <h3 className="text-sm font-bold text-gray-900">Metas Acadêmicas</h3>
                  {!editing ? (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Editar
                    </button>
                  ) : (
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false);
                          setDreamCourse(userProfile?.dreamCourse || '');
                          setGoalScore(userProfile?.goalScore || '');
                        }}
                        className="text-xs font-bold text-gray-500 hover:text-gray-700"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="inline-flex items-center px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {saving ? (
                          <Loader2 className="w-3 h-3 animate-spin mr-1" />
                        ) : (
                          <Save className="w-3 h-3 mr-1" />
                        )}
                        Salvar
                      </button>
                    </div>
                  )}
                </div>

                {saved && (
                  <div className="mb-3 flex items-center text-sm text-green-600 bg-green-50 rounded-xl px-4 py-2 border border-green-100">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Perfil salvo com sucesso!
                  </div>
                )}

                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                    <div className="flex items-center space-x-3 flex-1">
                      <div className="bg-blue-50 p-2 rounded-xl text-blue-600 shrink-0">
                        <Target className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-gray-900">Curso dos Sonhos</p>
                        {editing ? (
                          <input
                            type="text"
                            value={dreamCourse}
                            onChange={(e) => setDreamCourse(e.target.value)}
                            placeholder="Ex: Medicina, Engenharia..."
                            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:ring-indigo-500 focus:border-indigo-500"
                          />
                        ) : (
                          <p className="text-xs text-gray-500">{dreamCourse || 'Não definido'}</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex items-center space-x-3 flex-1">
                      <div className="bg-purple-50 p-2 rounded-xl text-purple-600 shrink-0">
                        <Book className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-gray-900">Nota Meta no ENEM</p>
                        {editing ? (
                          <input
                            type="text"
                            value={goalScore}
                            onChange={(e) => setGoalScore(e.target.value)}
                            placeholder="Ex: 900+"
                            className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:ring-indigo-500 focus:border-indigo-500"
                          />
                        ) : (
                          <p className="text-xs text-gray-500">{goalScore || 'Não definido'}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BYOK AI Key — Exclusivo para Corretores e Coordenação (sessionStorage) */}
            {canConfigureByok && (
              <div>
                <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">
                  Configurações de IA (Docente / Coordenação)
                </h3>
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden p-6 space-y-4">
                  <div className="flex items-start space-x-4">
                    <div className="bg-amber-50 p-3 rounded-2xl text-amber-600 shrink-0">
                      <Key className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-base font-bold text-gray-900">
                        Chave Gemini Opcional da Sessão (BYOK)
                      </h4>
                      <p className="text-sm text-gray-500 mt-1">
                        A plataforma já utiliza a chave institucional do servidor por padrão. Como{' '}
                        {roleBadgeLabel.toLowerCase()}, você pode informar opcionalmente sua própria
                        chave para correções intensivas. Ela fica apenas na memória desta aba (
                        <code>sessionStorage</code>) e é apagada ao fechar o navegador.
                      </p>

                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setShowKeyInput(!showKeyInput)}
                          className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
                        >
                          <Shield className="w-4 h-4 mr-2" />
                          {showKeyInput
                            ? 'Ocultar Campo'
                            : hasSavedSessionKey
                            ? 'Alterar Chave da Sessão'
                            : 'Configurar Chave da Sessão'}
                        </button>

                        <a
                          href="https://aistudio.google.com/app/apikey"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 transition"
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Google AI Studio
                        </a>
                      </div>

                      {showKeyInput && (
                        <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
                          <input
                            type="password"
                            value={customKey}
                            onChange={(e) => setCustomKey(e.target.value)}
                            placeholder="Cole sua chave AIza..."
                            className="flex-1 text-sm border border-gray-200 rounded-xl px-4 py-2 focus:ring-indigo-500 focus:border-indigo-500"
                          />
                          <button
                            type="button"
                            onClick={handleSaveCustomKey}
                            className="bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-800 transition"
                          >
                            Salvar
                          </button>
                        </div>
                      )}

                      {hasSavedSessionKey && !showKeyInput && (
                        <div className="mt-4 flex items-center justify-between bg-indigo-50 p-3 rounded-xl border border-indigo-100">
                          <div className="flex items-center text-xs text-indigo-700 font-semibold">
                            <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                            Chave pessoal ativa nesta sessão
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomKey('');
                              setSessionApiKey('');
                              setHasSavedSessionKey(false);
                              showToast('Chave removida da sessão.', 'info');
                            }}
                            className="text-xs text-red-600 font-bold hover:underline"
                          >
                            Remover
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Account Info */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">Informações da Conta</h3>
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 border-b border-gray-50">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Email
                  </p>
                  <p className="text-sm text-gray-900">{currentUser?.email}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Conta criada em
                  </p>
                  <p className="text-sm text-gray-900">
                    {currentUser?.metadata?.creationTime
                      ? new Date(currentUser.metadata.creationTime).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
