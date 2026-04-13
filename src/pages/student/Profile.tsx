import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { logOut } from '../../firebase';
import { User, Target, Book, LogOut, GraduationCap, Save, Loader2, CheckCircle, Key, ExternalLink, Sparkles } from 'lucide-react';
import { useToast } from '../../components/Toast';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function Profile() {
  const { userProfile, currentUser } = useAuth();
  const { showToast } = useToast();
  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasAiKey, setHasAiKey] = useState(false);
  const [customKey, setCustomKey] = useState(localStorage.getItem('custom_gemini_api_key') || '');
  const [showKeyInput, setShowKeyInput] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setDreamCourse(userProfile.dreamCourse || '');
    setGoalScore(userProfile.goalScore || '');
    
    const checkAiKey = async () => {
      if (window.aistudio?.hasSelectedApiKey) {
        try {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          setHasAiKey(hasKey);
        } catch (e) {
          console.error("Error checking AI key:", e);
        }
      }
    };
    checkAiKey();
  }, [userProfile]);

  const handleSelectAiKey = async () => {
    if (window.aistudio?.openSelectKey) {
      try {
        await window.aistudio.openSelectKey();
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasAiKey(hasKey);
        showToast('Configuração de chave de IA atualizada!', 'success');
      } catch (e) {
        console.error("Error opening AI key selector:", e);
        showToast('Erro ao abrir seletor de chaves.', 'error');
      }
    } else {
      showToast('Seletor de chaves não disponível neste ambiente.', 'info');
    }
  };

  const handleSaveCustomKey = () => {
    if (customKey.trim()) {
      localStorage.setItem('custom_gemini_api_key', customKey.trim());
      showToast('Chave de API salva localmente!', 'success');
      setShowKeyInput(false);
    } else {
      localStorage.removeItem('custom_gemini_api_key');
      showToast('Chave de API removida.', 'info');
      setShowKeyInput(false);
    }
  };

  const handleSave = async () => {
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        dreamCourse,
        goalScore,
      });
      setSaved(true);
      setEditing(false);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Error saving profile:', err);
      showToast('Erro ao salvar perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Meu Perfil</h1>
      </div>

      <div className="p-4 space-y-6">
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
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-gray-900 truncate">{userProfile?.name}</h2>
              <p className="text-sm text-gray-500 truncate">{currentUser?.email}</p>
              <div className="mt-3 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 uppercase tracking-wider">
                <GraduationCap className="w-3.5 h-3.5 mr-1" />
                {userProfile?.role === 'admin' ? 'Coordenação' : userProfile?.role === 'corrector' ? 'Corretor' : 'Aluno'}
              </div>
            </div>
            <button 
              onClick={logOut}
              className="w-full bg-red-50 text-red-600 rounded-2xl p-3 font-bold flex items-center justify-center space-x-2 hover:bg-red-100 transition"
            >
              <LogOut className="w-5 h-5" />
              <span>Sair</span>
            </button>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {/* Academic Goals - Editable */}
            <div>
              <div className="flex justify-between items-center mb-3 px-1">
                <h3 className="text-sm font-bold text-gray-900">Metas Acadêmicas</h3>
                {!editing ? (
                  <button
                    onClick={() => setEditing(true)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    Editar
                  </button>
                ) : (
                  <div className="flex items-center space-x-2">
                    <button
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
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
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
                          onChange={e => setDreamCourse(e.target.value)}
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
                          onChange={e => setGoalScore(e.target.value)}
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

            {/* AI Configuration Section */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">Configurações de IA</h3>
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden p-6 space-y-4">
                <div className="flex items-start space-x-4">
                  <div className="bg-amber-50 p-3 rounded-2xl text-amber-600 shrink-0">
                    <Key className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-gray-900">Chave de API do Gemini</h4>
                    <p className="text-sm text-gray-500 mt-1">
                      Para garantir o funcionamento das correções e tutorias, você pode usar sua própria chave de API gratuita do Google.
                    </p>
                    
                    <div className="mt-4 flex flex-col sm:flex-row gap-3">
                      <button
                        onClick={handleSelectAiKey}
                        className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition shadow-sm"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {hasAiKey ? 'Alterar Chave de IA' : 'Configurar Minha Chave'}
                      </button>
                      
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm hover:bg-gray-200 transition"
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Obter Chave Grátis
                      </a>
                    </div>
                    
                    {hasAiKey && (
                      <div className="mt-3 flex items-center text-xs text-green-600 font-medium">
                        <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                        Chave da conta Google ativa
                      </div>
                    )}

                    <div className="mt-6 pt-6 border-t border-gray-100">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="text-sm font-bold text-gray-700">Entrada Manual (Opcional)</h5>
                        <button 
                          onClick={() => setShowKeyInput(!showKeyInput)}
                          className="text-xs text-indigo-600 font-bold hover:underline"
                        >
                          {showKeyInput ? 'Ocultar' : 'Inserir Manualmente'}
                        </button>
                      </div>
                      
                      {showKeyInput && (
                        <div className="space-y-3">
                          <p className="text-xs text-gray-500">
                            Se preferir, você pode colar sua chave diretamente aqui. Ela será salva apenas no seu navegador.
                          </p>
                          <div className="flex gap-2">
                            <input
                              type="password"
                              value={customKey}
                              onChange={e => setCustomKey(e.target.value)}
                              placeholder="Cole sua chave AI_..."
                              className="flex-1 text-sm border border-gray-200 rounded-xl px-4 py-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                            <button
                              onClick={handleSaveCustomKey}
                              className="bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-800 transition"
                            >
                              Salvar
                            </button>
                          </div>
                        </div>
                      )}
                      
                      {localStorage.getItem('custom_gemini_api_key') && !showKeyInput && (
                        <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-100">
                          <div className="flex items-center text-xs text-indigo-600 font-medium">
                            <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                            Chave manual configurada
                          </div>
                          <button 
                            onClick={() => {
                              localStorage.removeItem('custom_gemini_api_key');
                              setCustomKey('');
                              showToast('Chave removida.', 'info');
                            }}
                            className="text-[10px] text-red-500 font-bold hover:underline"
                          >
                            Remover
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="bg-blue-50 rounded-2xl p-4 border border-blue-100">
                  <p className="text-xs text-blue-800 leading-relaxed">
                    <strong>Dica:</strong> Ao usar sua própria chave, você garante que nunca ficará sem créditos para correções. O Google oferece uma cota gratuita generosa para estudantes e professores.
                  </p>
                </div>
              </div>
            </div>

            {/* Account Info (read-only) */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">Informações</h3>
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 border-b border-gray-50">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Email</p>
                  <p className="text-sm text-gray-900">{currentUser?.email}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Conta criada em</p>
                  <p className="text-sm text-gray-900">
                    {currentUser?.metadata?.creationTime
                      ? new Date(currentUser.metadata.creationTime).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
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
