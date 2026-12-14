import React, { useState, useEffect, useId } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db, logOut } from '../firebase';
import { useAuth } from '../AuthContext';
import { getSessionApiKey, setSessionApiKey } from '../services/ai';
import {
  Target,
  BookOpen,
  LogOut,
  GraduationCap,
  Save,
  CheckCircle2,
  Key,
  ExternalLink,
  Shield,
  Pencil,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { ROLE_META } from '../lib/design/tokens';
import { buttonStyles, inputClassName } from '../lib/design/styles';
import { PageHeader, PageContainer } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/FormField';

export default function Profile() {
  const { userProfile, currentUser } = useAuth();
  const { showToast } = useToast();
  const courseInputId = useId();
  const scoreInputId = useId();
  const byokInputId = useId();

  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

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

  const handleSaveCustomKey = (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        dreamCourse: dreamCourse.trim(),
        goalScore: goalScore.trim(),
        updatedAt: new Date().toISOString(),
      });
      setEditing(false);
      showToast('Metas acadêmicas atualizadas!', 'success');
    } catch (err) {
      console.error('Error saving profile:', err);
      showToast('Erro ao salvar perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const roleMeta = ROLE_META[userProfile?.role || 'student'];

  return (
    <div>
      <PageHeader
        title="Meu Perfil"
        subtitle="Gerencie suas metas acadêmicas, preferências de sessão e informações da conta."
      />

      <PageContainer>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* User Info Card */}
          <Card padding="md" className="lg:col-span-1 flex flex-col items-center text-center">
            <Avatar
              src={currentUser?.photoURL || userProfile?.avatarUrl}
              name={userProfile?.name}
              size="lg"
              className="mb-4"
            />
            <h2 className="text-lg font-bold text-slate-900 truncate max-w-full">
              {userProfile?.name || 'Usuário'}
            </h2>
            <div className="mt-2.5">
              <Badge
                tone={roleMeta.badgeTone}
                size="md"
                icon={<GraduationCap className="w-3.5 h-3.5" />}
              >
                {roleMeta.label}
              </Badge>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 w-full">
              <Button
                variant="secondary"
                fullWidth
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                iconLeft={<LogOut className="w-4 h-4" />}
                onClick={logOut}
              >
                Sair da conta
              </Button>
            </div>
          </Card>

          <div className="lg:col-span-2 space-y-6">
            {/* Academic Goals (Students & Admins) */}
            {(userProfile?.role === 'student' || userProfile?.role === 'admin') && (
              <section aria-labelledby="goals-heading">
                <Card padding="none" className="overflow-hidden">
                  <form onSubmit={handleSave}>
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                      <h2 id="goals-heading" className="text-base font-bold text-slate-900">
                        Metas Acadêmicas
                      </h2>
                      {!editing ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          iconLeft={<Pencil className="w-3.5 h-3.5" />}
                          onClick={() => setEditing(true)}
                        >
                          Editar
                        </Button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(false);
                              setDreamCourse(userProfile?.dreamCourse || '');
                              setGoalScore(userProfile?.goalScore || '');
                            }}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            loading={saving}
                            iconLeft={<Save className="w-3.5 h-3.5" />}
                          >
                            Salvar
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100">
                      <div className="p-5 flex items-start gap-3.5">
                        <div
                          className="bg-sky-50 text-sky-600 p-2.5 rounded-xl shrink-0"
                          aria-hidden="true"
                        >
                          <Target className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {editing ? (
                            <Field label="Curso dos Sonhos" htmlFor={courseInputId}>
                              <input
                                id={courseInputId}
                                type="text"
                                value={dreamCourse}
                                onChange={(e) => setDreamCourse(e.target.value)}
                                placeholder="Ex: Medicina, Engenharia de Computação..."
                                className={inputClassName}
                              />
                            </Field>
                          ) : (
                            <>
                              <p className="text-sm font-semibold text-slate-900">Curso dos Sonhos</p>
                              <p className="text-sm text-slate-600 mt-0.5">
                                {dreamCourse || 'Não definido'}
                              </p>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="p-5 flex items-start gap-3.5">
                        <div
                          className="bg-indigo-50 text-indigo-600 p-2.5 rounded-xl shrink-0"
                          aria-hidden="true"
                        >
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {editing ? (
                            <Field label="Nota Meta no ENEM" htmlFor={scoreInputId}>
                              <input
                                id={scoreInputId}
                                type="text"
                                value={goalScore}
                                onChange={(e) => setGoalScore(e.target.value)}
                                placeholder="Ex: 920+"
                                className={inputClassName}
                              />
                            </Field>
                          ) : (
                            <>
                              <p className="text-sm font-semibold text-slate-900">Nota Meta no ENEM</p>
                              <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
                                {goalScore || 'Não definido'}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </form>
                </Card>
              </section>
            )}

            {/* BYOK AI Key — Exclusivo para Corretores e Coordenação (sessionStorage) */}
            {canConfigureByok && (
              <section aria-labelledby="byok-heading">
                <Card padding="md" className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className="bg-amber-50 text-amber-600 p-2.5 rounded-xl shrink-0"
                      aria-hidden="true"
                    >
                      <Key className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 id="byok-heading" className="text-base font-bold text-slate-900">
                        Chave Gemini Opcional da Sessão (BYOK)
                      </h2>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        A plataforma já utiliza a chave institucional do servidor por padrão. Como{' '}
                        {roleMeta.label.toLowerCase()}, você pode informar opcionalmente sua própria
                        chave para correções intensivas. Ela permanece apenas na memória desta aba (
                        <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono">
                          sessionStorage
                        </code>
                        ) e é apagada ao fechar o navegador.
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <Button
                          variant="primary"
                          size="sm"
                          iconLeft={<Shield className="w-4 h-4" />}
                          onClick={() => setShowKeyInput((v) => !v)}
                        >
                          {showKeyInput
                            ? 'Ocultar campo'
                            : hasSavedSessionKey
                            ? 'Alterar chave da sessão'
                            : 'Configurar chave da sessão'}
                        </Button>

                        <a
                          href="https://aistudio.google.com/app/apikey"
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                        >
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                          Google AI Studio
                        </a>
                      </div>

                      {showKeyInput && (
                        <form
                          onSubmit={handleSaveCustomKey}
                          className="mt-4 pt-4 border-t border-slate-100 space-y-2.5"
                        >
                          <Field label="Sua chave Gemini API (AIza...)" htmlFor={byokInputId}>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                id={byokInputId}
                                type="password"
                                value={customKey}
                                onChange={(e) => setCustomKey(e.target.value)}
                                placeholder="Cole sua chave AIza..."
                                className={`${inputClassName} min-w-0 flex-1`}
                              />
                              <Button type="submit" variant="primary" size="md">
                                Salvar
                              </Button>
                            </div>
                          </Field>
                        </form>
                      )}

                      {hasSavedSessionKey && !showKeyInput && (
                        <div className="mt-4 flex items-center justify-between gap-3 bg-indigo-50 px-3.5 py-2.5 rounded-xl border border-indigo-200/80">
                          <div className="flex items-center gap-2 text-xs text-indigo-800 font-semibold">
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-indigo-600" aria-hidden="true" />
                            <span>Chave pessoal ativa nesta sessão</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomKey('');
                              setSessionApiKey('');
                              setHasSavedSessionKey(false);
                              showToast('Chave removida da sessão.', 'info');
                            }}
                            className="text-xs text-rose-600 font-semibold hover:text-rose-700 hover:underline rounded-md px-1.5 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          >
                            Remover
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </section>
            )}

            {/* Account Info */}
            <section aria-labelledby="account-heading">
              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h2 id="account-heading" className="text-base font-bold text-slate-900">
                    Informações da Conta
                  </h2>
                </div>
                <dl className="divide-y divide-slate-100">
                  <div className="px-5 py-4">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      E-mail da conta
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-slate-900 break-all">
                      {currentUser?.email || '—'}
                    </dd>
                  </div>
                  <div className="px-5 py-4">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Conta criada em
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-slate-900">
                      {currentUser?.metadata?.creationTime
                        ? new Date(currentUser.metadata.creationTime).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                          })
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </Card>
            </section>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
