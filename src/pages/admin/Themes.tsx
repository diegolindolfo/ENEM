import React, { useEffect, useState } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where } from 'firebase/firestore';
import { db, logOut } from '../../firebase';
import { useAuth } from '../../AuthContext';
import { sendEmailNotification } from '../../services/email';
import { LogOut, Plus, Edit2, Trash2, ArrowLeft, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Theme {
  id: string;
  title: string;
  prompt: string;
  difficulty: string;
  active: boolean;
  createdAt?: string;
}

export default function AdminThemes() {
  const { userProfile } = useAuth();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    title: '',
    prompt: '',
    difficulty: 'Média',
    active: true
  });

  const fetchThemes = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'themes'));
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Theme));
      // Sort by creation date descending (newest first)
      data.sort((a, b) => {
        if (!a.createdAt) return 1;
        if (!b.createdAt) return -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      setThemes(data);
    } catch (error) {
      console.error("Erro ao buscar temas", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThemes();
  }, []);

  const openModal = (theme?: Theme) => {
    if (theme) {
      setEditingId(theme.id);
      setFormData({
        title: theme.title || '',
        prompt: theme.prompt || '',
        difficulty: theme.difficulty || 'Média',
        active: theme.active !== false // default to true if undefined
      });
    } else {
      setEditingId(null);
      setFormData({
        title: '',
        prompt: '',
        difficulty: 'Média',
        active: true
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  const notifyStudentsAboutTheme = async (themeTitle: string) => {
    try {
      const studentsSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')));
      const emails = studentsSnap.docs.map(d => d.data().email).filter(Boolean);
      
      if (emails.length > 0) {
        await sendEmailNotification({
          bcc: emails,
          subject: `Novo Tema de Redação Disponível: ${themeTitle}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #4f46e5;">Novo Tema Disponível!</h2>
              <p>Um novo tema de redação acabou de ser liberado na plataforma:</p>
              <p><strong style="font-size: 18px;">"${themeTitle}"</strong></p>
              <p>Acesse a plataforma para ler os textos motivadores e enviar sua redação.</p>
              <a href="${window.location.origin}/student" style="display: inline-block; background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 10px;">Escrever Redação</a>
            </div>
          `
        });
      }
    } catch (error) {
      console.error("Failed to notify students", error);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        // Update
        await updateDoc(doc(db, 'themes', editingId), {
          ...formData,
          updatedAt: new Date().toISOString()
        });
        // We could check if it changed from inactive to active, but for simplicity we won't notify on edit unless we track previous state.
      } else {
        // Create
        await addDoc(collection(db, 'themes'), {
          ...formData,
          createdAt: new Date().toISOString()
        });
        if (formData.active) {
          await notifyStudentsAboutTheme(formData.title);
        }
      }
      await fetchThemes();
      closeModal();
    } catch (error) {
      console.error("Erro ao salvar tema", error);
      alert("Erro ao salvar o tema.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Tem certeza que deseja excluir este tema? Esta ação não pode ser desfeita.")) return;
    
    try {
      await deleteDoc(doc(db, 'themes', id));
      setThemes(themes.filter(t => t.id !== id));
    } catch (error) {
      console.error("Erro ao excluir tema", error);
      alert("Erro ao excluir o tema.");
    }
  };

  const toggleActive = async (theme: Theme) => {
    try {
      const newActiveStatus = !theme.active;
      await updateDoc(doc(db, 'themes', theme.id), { active: newActiveStatus });
      setThemes(themes.map(t => t.id === theme.id ? { ...t, active: newActiveStatus } : t));
      
      if (newActiveStatus) {
        await notifyStudentsAboutTheme(theme.title);
      }
    } catch (error) {
      console.error("Erro ao alterar status", error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link to="/admin" className="text-gray-500 hover:text-indigo-600 transition">
                <ArrowLeft size={20} />
              </Link>
              <h1 className="text-xl font-bold text-indigo-600">Gerenciamento de Temas</h1>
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

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 sm:px-0 mb-6 flex justify-between items-center">
          <h2 className="text-2xl font-semibold text-gray-900">Banco de Temas</h2>
          <button
            onClick={() => openModal()}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" />
            Novo Tema
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {themes.length === 0 ? (
                <li className="px-6 py-12 text-center text-gray-500">
                  Nenhum tema cadastrado. Clique em "Novo Tema" para começar.
                </li>
              ) : (
                themes.map((theme) => (
                  <li key={theme.id}>
                    <div className="px-4 py-4 sm:px-6 flex items-center justify-between hover:bg-gray-50 transition">
                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-indigo-600 truncate">{theme.title}</p>
                          <div className="ml-2 flex-shrink-0 flex">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              theme.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {theme.active ? 'Ativo' : 'Inativo'}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 sm:flex sm:justify-between">
                          <div className="sm:flex">
                            <p className="flex items-center text-sm text-gray-500">
                              Dificuldade: <span className="ml-1 font-medium text-gray-700">{theme.difficulty || 'Média'}</span>
                            </p>
                          </div>
                          <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                            <p>
                              Criado em: {theme.createdAt ? new Date(theme.createdAt).toLocaleDateString('pt-BR') : 'N/A'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 shrink-0 ml-4">
                        <button
                          onClick={() => toggleActive(theme)}
                          className={`p-2 rounded-full ${theme.active ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'}`}
                          title={theme.active ? "Desativar Tema" : "Ativar Tema"}
                        >
                          {theme.active ? <CheckCircle size={18} /> : <XCircle size={18} />}
                        </button>
                        <button
                          onClick={() => openModal(theme)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-full"
                          title="Editar Tema"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(theme.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                          title="Excluir Tema"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        )}
      </main>

      {/* Modal CRUD */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            {/* Background overlay */}
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={closeModal}></div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
              <form onSubmit={handleSave}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="sm:flex sm:items-start">
                    <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                      <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                        {editingId ? 'Editar Tema' : 'Novo Tema'}
                      </h3>
                      <div className="mt-4 space-y-4">
                        <div>
                          <label htmlFor="title" className="block text-sm font-medium text-gray-700">Título do Tema</label>
                          <input
                            type="text"
                            id="title"
                            required
                            value={formData.title}
                            onChange={(e) => setFormData({...formData, title: e.target.value})}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                            placeholder="Ex: Os desafios da saúde pública no Brasil"
                          />
                        </div>

                        <div>
                          <label htmlFor="prompt" className="block text-sm font-medium text-gray-700">Proposta / Textos Motivadores</label>
                          <textarea
                            id="prompt"
                            required
                            rows={6}
                            value={formData.prompt}
                            onChange={(e) => setFormData({...formData, prompt: e.target.value})}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                            placeholder="Insira a proposta completa e os textos motivadores aqui..."
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="difficulty" className="block text-sm font-medium text-gray-700">Dificuldade</label>
                            <select
                              id="difficulty"
                              value={formData.difficulty}
                              onChange={(e) => setFormData({...formData, difficulty: e.target.value})}
                              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                            >
                              <option value="Fácil">Fácil</option>
                              <option value="Média">Média</option>
                              <option value="Difícil">Difícil</option>
                            </select>
                          </div>
                          
                          <div className="flex items-center mt-6">
                            <input
                              id="active"
                              type="checkbox"
                              checked={formData.active}
                              onChange={(e) => setFormData({...formData, active: e.target.checked})}
                              className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                            />
                            <label htmlFor="active" className="ml-2 block text-sm text-gray-900">
                              Tema Ativo (Visível para alunos)
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="animate-spin h-5 w-5" /> : 'Salvar Tema'}
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
