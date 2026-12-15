import React, { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { db, logOut } from '../firebase';
import { useAuth } from '../AuthContext';
import { getSessionApiKey, setSessionApiKey } from '../services/ai';
import {
  exportMyAccountData,
  fetchBillingMe,
  resolveClientBilling,
  submitSupportRequest,
  type SupportCategory,
} from '../services/billing';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '../lib/support';
import { formatBrl, getCatalogItem, getPlanLabel } from '../lib/billing/catalog';
import { formatDatePtBr, ROLE_META } from '../lib/design/tokens';
import type { BillingOrderSummary, UserBilling } from '../types';
import { isDevStudentPreview } from '../lib/devPreview';
import {
  Target,
  BookOpen,
  LogOut,
  GraduationCap,
  Save,
  CheckCircle2,
  Key,
  Copy,
  Gift,
  ExternalLink,
  Shield,
  Pencil,
  Sparkles,
  ArrowRight,
  Receipt,
  Download,
  LifeBuoy,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { buttonStyles, inputClassName, selectClassName, textareaClassName } from '../lib/design/styles';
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
  const supportCategoryId = useId();
  const supportMessageId = useId();

  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [recentOrders, setRecentOrders] = useState<BillingOrderSummary[]>([]);
  const [exportingData, setExportingData] = useState(false);
  const [supportCategory, setSupportCategory] = useState<SupportCategory>('suporte');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  const canConfigureByok =
    userProfile?.role === 'corrector' || userProfile?.role === 'admin';
  const [customKey, setCustomKey] = useState(() => getSessionApiKey());
  const [hasSavedSessionKey, setHasSavedSessionKey] = useState(() => Boolean(getSessionApiKey()));
  const [showKeyInput, setShowKeyInput] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setDreamCourse(userProfile.dreamCourse || '');
    setGoalScore(userProfile.goalScore || '');
    setBilling(resolveClientBilling(userProfile.billing));
  }, [userProfile]);

  useEffect(() => {
    if (
      !currentUser ||
      userProfile?.role === 'corrector' ||
      (import.meta.env.DEV && isDevStudentPreview())
    ) {
      return;
    }
    let active = true;
    fetchBillingMe()
      .then((res) => {
        if (!active) return;
        setBilling(res.billing);
        setRecentOrders(res.recentOrders);
      })
      .catch(() => {
        // Fallback silencioso para dados do AuthContext
      });
    return () => {
      active = false;
    };
  }, [currentUser, userProfile?.role]);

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

  const handleExportData = async () => {
    setExportingData(true);
    try {
      const payload = await exportMyAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'enem-ai-meus-dados.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast('Seus dados foram exportados em JSON (LGPD).', 'success');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Não foi possível exportar seus dados.';
      showToast(message, 'error');
    } finally {
      setExportingData(false);
    }
  };

  const handleSendSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = supportMessage.trim();
    if (trimmed.length < 10) {
      showToast('Descreva sua solicitação com pelo menos 10 caracteres.', 'error');
      return;
    }
    setSendingSupport(true);
    try {
      const res = await submitSupportRequest({
        category: supportCategory,
        message: trimmed,
      });
      setSupportMessage('');
      showToast(
        `Solicitação registrada (#${res.ticketId.slice(0, 8)}). Responderemos em breve.`,
        'success'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Não foi possível enviar sua solicitação.';
      showToast(message, 'error');
    } finally {
      setSendingSupport(false);
    }
  };

  const roleMeta = ROLE_META[userProfile?.role || 'student'];

  return (
    <div>
      <PageHeader
        title="Meu Perfil"
        subtitle="Gerencie suas metas acadêmicas, plano, créditos e informações da conta."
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
            {/* Plan & Credits (Students & Admins) */}
            {(userProfile?.role === 'student' || userProfile?.role === 'admin') && (
              <section aria-labelledby="billing-heading">
                <Card padding="none" className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      <h2 id="billing-heading" className="text-base font-bold text-slate-900">
                        Meu Plano e Créditos
                      </h2>
                    </div>
                    <Link
                      to="/planos"
                      className={buttonStyles({ variant: 'primary', size: 'sm' })}
                    >
                      Adquirir créditos
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Plano atual
                        </p>
                        <p className="text-sm font-bold text-slate-900 mt-1">
                          {getPlanLabel(billing.plan)}
                        </p>
                        {billing.passExpiresAt && (
                          <p className="text-xs text-slate-500 mt-1">
                            Válido até {formatDatePtBr(billing.passExpiresAt)}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-3.5">
                        <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">
                          Correções IA
                        </p>
                        <p className="text-2xl font-black text-indigo-700 tabular-nums mt-0.5">
                          {billing.aiCreditsRemaining}
                        </p>
                        <p className="text-xs text-indigo-900/70">créditos disponíveis</p>
                      </div>

                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3.5">
                        <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                          Professor Humano
                        </p>
                        <p className="text-2xl font-black text-emerald-700 tabular-nums mt-0.5">
                          {billing.humanCreditsRemaining}
                        </p>
                        <p className="text-xs text-emerald-900/70">créditos disponíveis</p>
                      </div>
                    </div>

                    {userProfile?.uid && (
                      <div className="rounded-xl border border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-white to-indigo-50/50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <Gift className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-slate-900">
                                Indique amigos e ganhe créditos IA
                              </p>
                              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 tabular-nums">
                                {userProfile?.referralBonusCount || 0} / 10 indicações
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Cada colega que entrar pelo seu link ganha +1 crédito IA e você recebe +1 bônus.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const referralUrl = `${window.location.origin}/login?ref=${encodeURIComponent(userProfile.uid)}`;
                            try {
                              await navigator.clipboard.writeText(referralUrl);
                              showToast('Link de convite copiado!', 'success');
                            } catch {
                              showToast('Não foi possível copiar o link.', 'error');
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copiar link de convite
                        </button>
                      </div>
                    )}

                    {recentOrders.length > 0 && (
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          Pedidos recentes
                        </p>
                        <div className="space-y-2">
                          {recentOrders.slice(0, 4).map((ord) => {
                            const item = getCatalogItem(ord.sku);
                            return (
                              <div
                                key={ord.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2"
                              >
                                <span className="font-semibold text-slate-800">
                                  {item?.name || ord.sku} · {formatBrl(ord.amountCents)}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-slate-500">
                                    {formatDatePtBr(ord.createdAt)}
                                  </span>
                                  <Badge
                                    tone={
                                      ord.status === 'approved'
                                        ? 'emerald'
                                        : ord.status === 'refunded'
                                        ? 'rose'
                                        : 'amber'
                                    }
                                  >
                                    {ord.status === 'approved'
                                      ? 'Aprovado'
                                      : ord.status === 'refunded'
                                      ? 'Reembolsado'
                                      : 'Pendente'}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              </section>
            )}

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

            {/* Privacidade (LGPD), Exportação e Suporte */}
            <section id="suporte" aria-labelledby="support-heading" className="scroll-mt-24">
              <div className="flex items-center gap-2 mb-3">
                <LifeBuoy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <h2
                  id="support-heading"
                  className="text-sm font-semibold uppercase tracking-wider text-slate-500"
                >
                  Privacidade (LGPD) & Suporte
                </h2>
              </div>

              <Card padding="md" className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Exportar meus dados (LGPD)
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-xl">
                      Baixe um arquivo JSON com seu perfil, redações enviadas, histórico de pedidos e
                      movimentações de créditos vinculados à sua conta.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleExportData}
                    disabled={exportingData}
                    className="shrink-0"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    {exportingData ? 'Exportando...' : 'Baixar meus dados (JSON)'}
                  </Button>
                </div>

                {(SUPPORT_EMAIL || SUPPORT_WHATSAPP_URL) && (
                  <div className="flex flex-wrap items-center gap-3 pb-5 border-b border-slate-100">
                    <span className="text-xs font-medium text-slate-500">Canais diretos:</span>
                    {SUPPORT_EMAIL && (
                      <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                      >
                        {SUPPORT_EMAIL}
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {SUPPORT_WHATSAPP_URL && (
                      <a
                        href={SUPPORT_WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                      >
                        Atendimento via WhatsApp
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                <form onSubmit={handleSendSupport} className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Abrir solicitação de suporte, reembolso (CDC Art. 49) ou exclusão
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Pedidos enviados por aqui são registrados com protocolo e encaminhados ao
                      responsável pela plataforma.
                    </p>
                  </div>

                  <Field label="Assunto" htmlFor={supportCategoryId}>
                    <select
                      id={supportCategoryId}
                      value={supportCategory}
                      onChange={(e) => setSupportCategory(e.target.value as SupportCategory)}
                      className={selectClassName}
                    >
                      <option value="suporte">Suporte técnico / Conta</option>
                      <option value="duvida_correcao">Dúvida sobre correção ou prazo (48h)</option>
                      <option value="reembolso">Direito de arrependimento / Reembolso (7 dias)</option>
                      <option value="exclusao_conta">Exclusão de conta e dados (LGPD)</option>
                    </select>
                  </Field>

                  <Field
                    label="Detalhes da solicitação"
                    htmlFor={supportMessageId}
                    hint="Informe o máximo de contexto possível (ex.: data da compra ou ID da redação). Mínimo de 10 caracteres."
                  >
                    <textarea
                      id={supportMessageId}
                      rows={4}
                      minLength={10}
                      maxLength={2000}
                      required
                      value={supportMessage}
                      onChange={(e) => setSupportMessage(e.target.value)}
                      placeholder="Descreva sua dúvida ou solicitação..."
                      className={`${textareaClassName} resize-y`}
                    />
                  </Field>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={sendingSupport || supportMessage.trim().length < 10}
                    >
                      <LifeBuoy className="w-4 h-4" aria-hidden="true" />
                      {sendingSupport ? 'Enviando...' : 'Enviar solicitação'}
                    </Button>
                  </div>
                </form>
              </Card>
            </section>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
