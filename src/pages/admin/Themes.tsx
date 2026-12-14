import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { sendEmailNotification } from '../../services/email';
import type { Theme } from '../../types';
import { Plus, Edit2, Trash2, ArrowLeft, Loader2, BookOpen } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';

const AXES = [
  'Sociedade',
  'Cidadania',
  'Tecnologia',
  'Educação',
  'Saúde',
  'Meio Ambiente',
  'Trabalho',
  'Cultura',
];

export default function AdminThemes() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Theme | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    prompt: '',
    motivatingTexts: '',
    axis: 'Sociedade',
    difficulty: 'Média',
    active: true,
  });

  const fetchThemes = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'themes'));
      const data = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Theme, 'id'>) }));
      data.sort((a, b) => {
        if (!a.createdAt) return 1;
        if (!b.createdAt) return -1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      setThemes(data);
    } catch (error) {
      console.error('Erro ao buscar temas:', error);
      showToast('Erro ao carregar banco de temas.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchThemes();
  }, [fetchThemes]);

  const openModal = useCallback((theme?: Theme) => {
    if (theme) {
      setEditingId(theme.id);
      setFormData({
        title: theme.title || '',
        prompt: theme.prompt || '',
        motivatingTexts: theme.motivatingTexts || '',
        axis: theme.axis || 'Sociedade',
        difficulty: theme.difficulty || 'Média',
        active: theme.active !== false,
      });
    } else {
      setEditingId(null);
      setFormData({
        title: '',
        prompt: '',
        motivatingTexts: '',
        axis: 'Sociedade',
        difficulty: 'Média',
        active: true,
      });
    }
    setIsModalOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openModal]);

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  const notifyStudentsAboutTheme = async (themeTitle: string) => {
    try {
      const studentsSnap = await getDocs(
        query(collection(db, 'users'), where('role', '==', 'student'))
      );
      const emails = studentsSnap.docs
        .map((d) => (d.data() as { email?: string }).email)
        .filter((e): e is string => Boolean(e));

      if (emails.length > 0) {
        await sendEmailNotification({
          type: 'new_theme',
          bcc: emails,
          themeTitle,
        });
      }
    } catch (error) {
      console.error('Failed to notify students:', error);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: formData.title.trim(),
        prompt: formData.prompt.trim(),
        motivatingTexts: formData.motivatingTexts.trim(),
        axis: formData.axis,
        difficulty: formData.difficulty,
        active: formData.active,
      };

      if (editingId) {
        await updateDoc(doc(db, 'themes', editingId), {
          ...payload,
          updatedAt: new Date().toISOString(),
        });
        showToast('Tema atualizado com sucesso!', 'success');
      } else {
        await addDoc(collection(db, 'themes'), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
        if (payload.active) {
          await notifyStudentsAboutTheme(payload.title);
        }
        showToast('Novo tema criado com sucesso!', 'success');
      }
      await fetchThemes();
      closeModal();
    } catch (error) {
      console.error('Erro ao salvar tema:', error);
      showToast('Erro ao salvar tema. Verifique os campos e permissões.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'themes', deleteTarget.id));
      setThemes((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Tema excluído com sucesso.', 'success');
    } catch (error) {
      console.error('Erro ao excluir tema:', error);
      showToast('Erro ao excluir tema.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const toggleActive = async (theme: Theme) => {
    try {
      const newActiveStatus = !theme.active;
      await updateDoc(doc(db, 'themes', theme.id), {
        active: newActiveStatus,
        updatedAt: new Date().toISOString(),
      });
      setThemes((prev) =>
        prev.map((t) => (t.id === theme.id ? { ...t, active: newActiveStatus } : t))
      );
      if (newActiveStatus) await notifyStudentsAboutTheme(theme.title);
      showToast(
        newActiveStatus ? 'Tema ativado e alunos notificados!' : 'Tema desativado.',
        'info'
      );
    } catch (error) {
      console.error('Erro ao alterar status:', error);
      showToast('Erro ao alterar status do tema.', 'error');
    }
  };

  return (
    <div className="pb-12">
      <div className="relative bg-indigo-900 pt-12 pb-24 px-6 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-500 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -right-24 w-64 h-64 bg-purple-500 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center space-x-4">
            <Link
              to="/admin"
              aria-label="Voltar ao painel"
              className="bg-white/10 p-2 rounded-xl text-white hover:bg-white/20 transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-3xl md:text-4xl font-black text-white mb-2 tracking-tight">
                Banco de Temas
              </h1>
              <p className="text-indigo-100 font-medium max-w-md">
                Gerencie propostas, eixos temáticos e textos motivadores para detecção de cópia.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-2xl font-black text-sm transition-all shadow-lg shadow-indigo-900/20 flex items-center"
          >
            <Plus className="w-5 h-5 mr-2" />
            Novo Tema
          </button>
        </div>
      </div>

      <div className="px-6 -mt-12 relative z-20">
        {loading ? (
          <div className="bg-white rounded-3xl p-12 flex justify-center shadow-sm border border-gray-100">
            <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50/50 text-left">
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Tema
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Eixo
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Dificuldade
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Status
                    </th>
                    <th className="px-8 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {themes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-8 py-12 text-center text-gray-500 font-medium">
                        Nenhum tema cadastrado ainda.
                      </td>
                    </tr>
                  ) : (
                    themes.map((theme) => (
                      <tr key={theme.id} className="hover:bg-gray-50/50 transition-colors group">
                        <td className="px-8 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="bg-indigo-50 w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                              <BookOpen className="w-5 h-5 text-indigo-600" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-gray-900 truncate max-w-md">
                                {theme.title}
                              </p>
                              <p className="text-[10px] text-gray-400 font-bold">
                                Criado em{' '}
                                {theme.createdAt
                                  ? new Date(theme.createdAt).toLocaleDateString('pt-BR')
                                  : 'N/A'}
                                {theme.motivatingTexts ? ' · Com motivadores' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs font-bold text-gray-600">
                          {theme.axis || 'Geral'}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase ${
                              theme.difficulty === 'Fácil'
                                ? 'bg-green-100 text-green-700'
                                : theme.difficulty === 'Média'
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {theme.difficulty || 'Média'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => toggleActive(theme)}
                            className={`flex items-center space-x-2 text-[10px] font-black uppercase tracking-widest ${
                              theme.active ? 'text-green-600' : 'text-gray-400'
                            }`}
                          >
                            <div
                              className={`w-2 h-2 rounded-full ${
                                theme.active ? 'bg-green-600 animate-pulse' : 'bg-gray-300'
                              }`}
                            />
                            <span>{theme.active ? 'Ativo' : 'Inativo'}</span>
                          </button>
                        </td>
                        <td className="px-8 py-4 text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              type="button"
                              aria-label="Editar tema"
                              onClick={() => openModal(theme)}
                              className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                            >
                              <Edit2 size={18} />
                            </button>
                            <button
                              type="button"
                              aria-label="Excluir tema"
                              onClick={() => setDeleteTarget(theme)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            <div
              className="fixed inset-0 bg-indigo-900/40 backdrop-blur-xs transition-opacity"
              onClick={closeModal}
            />

            <div className="relative inline-block align-bottom bg-white rounded-[32px] text-left overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full p-6 sm:p-8">
              <h3 className="text-2xl font-black text-gray-900 mb-6 tracking-tight">
                {editingId ? 'Editar Tema' : 'Novo Tema'}
              </h3>

              <form onSubmit={handleSave} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                    Título / Frase Temática
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={250}
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-3.5 px-4 text-sm font-bold focus:ring-2 focus:ring-indigo-500"
                    placeholder="Ex: Perspectivas acerca do envelhecimento na sociedade brasileira"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                    Comando da Proposta
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={5000}
                    value={formData.prompt}
                    onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-3.5 px-4 text-sm font-medium focus:ring-2 focus:ring-indigo-500 resize-y"
                    placeholder="A partir da leitura dos textos motivadores..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                    Textos Motivadores (usado para o aluno e detecção de cópia 5-gram)
                  </label>
                  <textarea
                    rows={5}
                    maxLength={15000}
                    value={formData.motivatingTexts}
                    onChange={(e) => setFormData({ ...formData, motivatingTexts: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-3.5 px-4 text-sm font-medium focus:ring-2 focus:ring-indigo-500 resize-y"
                    placeholder="Cole os Textos I, II, III e IV da proposta..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                      Eixo Temático
                    </label>
                    <select
                      value={formData.axis}
                      onChange={(e) => setFormData({ ...formData, axis: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-3.5 px-4 text-sm font-bold focus:ring-2 focus:ring-indigo-500"
                    >
                      {AXES.map((ax) => (
                        <option key={ax} value={ax}>
                          {ax}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                      Dificuldade
                    </label>
                    <select
                      value={formData.difficulty}
                      onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-3.5 px-4 text-sm font-bold focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Fácil">Fácil</option>
                      <option value="Média">Média</option>
                      <option value="Difícil">Difícil</option>
                    </select>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={formData.active}
                          onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                        />
                        <div
                          className={`block w-14 h-8 rounded-full transition-colors ${
                            formData.active ? 'bg-indigo-600' : 'bg-gray-200'
                          }`}
                        />
                        <div
                          className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${
                            formData.active ? 'translate-x-6' : ''
                          }`}
                        />
                      </div>
                      <span className="ml-3 text-xs font-black text-gray-500 uppercase tracking-widest">
                        Ativo
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 py-3.5 rounded-2xl font-black text-sm transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-[2] bg-indigo-600 hover:bg-indigo-500 text-white py-3.5 rounded-2xl font-black text-sm transition-all shadow-lg disabled:opacity-50 flex items-center justify-center"
                  >
                    {saving ? <Loader2 className="animate-spin h-5 w-5" /> : 'Salvar Tema'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Excluir tema?"
        description={`Tem certeza que deseja excluir "${deleteTarget?.title || ''}"? Redações já enviadas permanecerão no histórico.`}
        confirmLabel="Excluir tema"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
