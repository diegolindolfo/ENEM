import React, { useCallback, useEffect, useState, useMemo, useId } from 'react';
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
import { Plus, Edit2, Trash2, BookOpen, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  DIFFICULTY_META,
  THEME_AXES,
  formatDatePtBr,
} from '../../lib/design/tokens';
import {
  inputClassName,
  selectClassName,
  textareaClassName,
} from '../../lib/design/styles';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SearchInput, Field } from '../../components/ui/FormField';
import { EmptyState, LoadingState } from '../../components/ui/States';

function normalizeThemeTitle(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export default function AdminThemes() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const modalTitleId = useId();
  const titleId = useId();
  const promptId = useId();
  const motivatorsId = useId();
  const axisId = useId();
  const difficultyId = useId();
  const yearId = useId();
  const sourceId = useId();

  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [axisFilter, setAxisFilter] = useState('Todos');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Theme | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    prompt: '',
    motivatingTexts: '',
    axis: THEME_AXES[5] as string,
    difficulty: 'Média',
    year: '2026',
    source: 'inedito' as 'oficial' | 'inedito',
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
        axis: theme.axis || THEME_AXES[5],
        difficulty: theme.difficulty || 'Média',
        year: theme.year ? String(theme.year) : '',
        source: theme.source || 'inedito',
        active: theme.active !== false,
      });
    } else {
      setEditingId(null);
      setFormData({
        title: '',
        prompt: '',
        motivatingTexts: '',
        axis: THEME_AXES[5],
        difficulty: 'Média',
        year: '2026',
        source: 'inedito',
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

  useEffect(() => {
    if (!isModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) closeModal();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isModalOpen, saving]);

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
    const trimmedTitle = formData.title.trim();
    const normalizedNewTitle = normalizeThemeTitle(trimmedTitle);
    const duplicate = themes.find(
      (t) => t.id !== editingId && normalizeThemeTitle(t.title || '') === normalizedNewTitle
    );
    if (duplicate) {
      showToast('Já existe um tema cadastrado com este título.', 'error');
      return;
    }

    const parsedYear = Number(formData.year);
    const validYear =
      formData.year.trim() && Number.isFinite(parsedYear) && parsedYear >= 1998 && parsedYear <= 2035
        ? Math.trunc(parsedYear)
        : null;

    setSaving(true);
    try {
      const payload = {
        title: trimmedTitle,
        prompt: formData.prompt.trim(),
        motivatingTexts: formData.motivatingTexts.trim(),
        axis: formData.axis,
        difficulty: formData.difficulty,
        year: validYear,
        source: formData.source,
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

  const availableAxes = useMemo(() => {
    const existing = Array.from(new Set(themes.map((t) => t.axis).filter(Boolean) as string[]));
    const merged = Array.from(new Set([...THEME_AXES, ...existing]));
    return ['Todos', ...merged];
  }, [themes]);

  const filteredThemes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return themes.filter((theme) => {
      const matchesAxis = axisFilter === 'Todos' || theme.axis === axisFilter;
      const matchesSearch =
        !q ||
        (theme.title || '').toLowerCase().includes(q) ||
        (theme.axis || '').toLowerCase().includes(q);
      return matchesAxis && matchesSearch;
    });
  }, [themes, searchTerm, axisFilter]);

  return (
    <div>
      <PageHeader
        title="Banco de Temas"
        subtitle="Gerencie propostas, eixos temáticos e textos motivadores para detecção de cópia."
        backTo="/admin"
        backLabel="Voltar ao painel de gestão"
        actions={
          <Button
            variant="primary"
            size="sm"
            iconLeft={<Plus className="w-4 h-4" />}
            onClick={() => openModal()}
          >
            Novo Tema
          </Button>
        }
      >
        <div className="space-y-3">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar tema por título ou eixo..."
            ariaLabel="Buscar temas"
          />

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {availableAxes.map((ax) => {
              const active = axisFilter === ax;
              return (
                <button
                  key={ax}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAxisFilter(ax)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    active
                      ? 'bg-[#1d4ed8] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-slate-900'
                  }`}
                >
                  {ax}
                </button>
              );
            })}
          </div>
        </div>
      </PageHeader>

      <PageContainer>
        {loading ? (
          <LoadingState label="Carregando banco de temas..." />
        ) : filteredThemes.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title={
              themes.length === 0 ? 'Nenhum tema cadastrado ainda' : 'Nenhum tema encontrado'
            }
            description={
              themes.length === 0
                ? 'Cadastre o primeiro tema para liberar propostas com textos motivadores aos alunos.'
                : 'Ajuste o termo buscado ou selecione outro eixo temático.'
            }
            action={
              themes.length === 0 ? (
                <Button
                  variant="primary"
                  iconLeft={<Plus className="w-4 h-4" />}
                  onClick={() => openModal()}
                >
                  Criar primeiro tema
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchTerm('');
                    setAxisFilter('Todos');
                  }}
                >
                  Limpar filtros
                </Button>
              )
            }
          />
        ) : (
          <Card padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-left">
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Tema
                    </th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">
                      Eixo
                    </th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden sm:table-cell">
                      Dificuldade
                    </th>
                    <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 sm:px-6 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredThemes.map((theme) => {
                    const diffMeta =
                      DIFFICULTY_META[theme.difficulty || 'Média'] || DIFFICULTY_META['Média'];
                    return (
                      <tr key={theme.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 sm:px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="bg-[#eff6ff] text-[#1d4ed8] w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                              aria-hidden="true"
                            >
                              <BookOpen className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 line-clamp-2 max-w-md">
                                {theme.title}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                Criado em {formatDatePtBr(theme.createdAt)}
                                {theme.motivatingTexts ? ' · Com motivadores' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 sm:px-6 py-4 text-xs font-medium text-slate-700 hidden md:table-cell">
                          {theme.axis || 'Geral'}
                        </td>
                        <td className="px-4 sm:px-6 py-4 hidden sm:table-cell">
                          <Badge tone={diffMeta.tone}>{diffMeta.label}</Badge>
                        </td>
                        <td className="px-4 sm:px-6 py-4">
                          <button
                            type="button"
                            onClick={() => toggleActive(theme)}
                            aria-label={`Alternar status de ${theme.title}`}
                            className="cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                          >
                            <Badge tone={theme.active ? 'emerald' : 'slate'} dot>
                              {theme.active ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </button>
                        </td>
                        <td className="px-4 sm:px-6 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              aria-label={`Editar tema ${theme.title}`}
                              onClick={() => openModal(theme)}
                              className="p-2 text-slate-500 hover:text-[#1d4ed8] hover:bg-[#eff6ff] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                            >
                              <Edit2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Excluir tema ${theme.title}`}
                              onClick={() => setDeleteTarget(theme)}
                              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </PageContainer>

      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto bg-slate-900/50 backdrop-blur-xs"
          onClick={() => !saving && closeModal()}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <h2 id={modalTitleId} className="font-serif text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-slate-900">
                {editingId ? 'Editar Tema' : 'Novo Tema'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Fechar modal"
                className="p-2 -mr-2 -mt-1 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <Field label="Título / Frase Temática" htmlFor={titleId}>
                <input
                  id={titleId}
                  type="text"
                  required
                  maxLength={250}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className={inputClassName}
                  placeholder="Ex: Perspectivas acerca do envelhecimento na sociedade brasileira"
                />
              </Field>

              <Field label="Comando da Proposta" htmlFor={promptId}>
                <textarea
                  id={promptId}
                  required
                  rows={3}
                  maxLength={5000}
                  value={formData.prompt}
                  onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
                  className={`${textareaClassName} resize-y`}
                  placeholder="A partir da leitura dos textos motivadores..."
                />
              </Field>

              <Field
                label="Textos Motivadores"
                htmlFor={motivatorsId}
                hint="Exibido ao aluno na preparação e usado para detecção de cópia 5-gram."
              >
                <textarea
                  id={motivatorsId}
                  rows={5}
                  maxLength={15000}
                  value={formData.motivatingTexts}
                  onChange={(e) => setFormData({ ...formData, motivatingTexts: e.target.value })}
                  className={`${textareaClassName} resize-y`}
                  placeholder="Cole os Textos I, II, III e IV da proposta..."
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Ano (opcional)" htmlFor={yearId}>
                  <input
                    id={yearId}
                    type="number"
                    min={1998}
                    max={2035}
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                    className={inputClassName}
                    placeholder="Ex.: 2026"
                  />
                </Field>

                <Field label="Origem da Proposta" htmlFor={sourceId}>
                  <select
                    id={sourceId}
                    value={formData.source}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        source: e.target.value as 'oficial' | 'inedito',
                      })
                    }
                    className={selectClassName}
                  >
                    <option value="inedito">Inédito (Preparatório)</option>
                    <option value="oficial">Oficial (ENEM / INEP)</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <Field label="Eixo Temático" htmlFor={axisId}>
                  <select
                    id={axisId}
                    value={formData.axis}
                    onChange={(e) => setFormData({ ...formData, axis: e.target.value })}
                    className={selectClassName}
                  >
                    {Array.from(new Set([...THEME_AXES, formData.axis].filter(Boolean))).map(
                      (ax) => (
                        <option key={ax} value={ax}>
                          {ax}
                        </option>
                      )
                    )}
                  </select>
                </Field>

                <Field label="Dificuldade" htmlFor={difficultyId}>
                  <select
                    id={difficultyId}
                    value={formData.difficulty}
                    onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                    className={selectClassName}
                  >
                    <option value="Fácil">Fácil</option>
                    <option value="Média">Média</option>
                    <option value="Difícil">Difícil</option>
                  </select>
                </Field>

                <div className="pb-1.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={formData.active}
                    onClick={() => setFormData({ ...formData, active: !formData.active })}
                    className="inline-flex items-center gap-3 cursor-pointer rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                  >
                    <span
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                        formData.active ? 'bg-[#1d4ed8]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                          formData.active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </span>
                    <span className="text-sm font-semibold text-slate-700">
                      {formData.active ? 'Tema ativo' : 'Tema inativo'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-slate-100">
                <Button variant="secondary" onClick={closeModal} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  {saving ? 'Salvando...' : 'Salvar Tema'}
                </Button>
              </div>
            </form>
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
