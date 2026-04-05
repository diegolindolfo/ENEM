import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { logOut } from '../../firebase';
import { User, Target, Book, LogOut, GraduationCap, Save, Loader2, CheckCircle } from 'lucide-react';
import { useToast } from '../../components/Toast';

export default function Profile() {
  const { userProfile, currentUser } = useAuth();
  const { showToast } = useToast();
  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setDreamCourse(userProfile.dreamCourse || '');
    setGoalScore(userProfile.goalScore || '');
  }, [userProfile]);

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
