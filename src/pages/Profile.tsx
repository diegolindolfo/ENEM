import React, { useState, useEffect, useId, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { db, logOut } from '../firebase';
import { useAuth } from '../AuthContext';
import { getSessionApiKey, setSessionApiKey } from '../services/ai';
import {
  cancelPendingOrder,
  createCheckout,
  exportMyAccountData,
  fetchBillingMe,
  resolveClientBilling,
  submitSupportRequest,
  type SupportCategory,
} from '../services/billing';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '../lib/support';
import { formatBrl, getCatalogItem, getPlanLabel } from '../lib/billing/catalog';
import { formatDatePtBr, ROLE_META } from '../lib/design/tokens';
import { getFriendlyGreeting, pluralize } from '../lib/text/pluralize';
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
  User as UserIcon,
  CreditCard,
  XCircle,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { buttonStyles, inputClassName, selectClassName, textareaClassName } from '../lib/design/styles';
import { PageHeader, PageContainer } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Avatar } from '../components/ui/Avatar';
import { BirdAvatar } from '../components/ui/BirdAvatar';
import {
  BIRD_AVATARS,
  getDefaultBirdAvatarId,
  parseBirdAvatarId,
  toBirdAvatarSrc,
} from '../lib/avatars';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/FormField';
import { ConfirmModal } from '../components/ConfirmModal';

type ProfileTab = 'plano' | 'conta' | 'privacidade';

const PENDING_EXPIRATION_MS = 24 * 60 * 60 * 1000;

interface DisplayOrder extends BillingOrderSummary {
  isExpired: boolean;
  duplicateIds: string[];
  duplicateCount: number;
}

export default function Profile() {
  const { userProfile, currentUser } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const nameInputId = useId();
  const courseInputId = useId();
  const scoreInputId = useId();
  const byokInputId = useId();
  const supportCategoryId = useId();
  const supportMessageId = useId();

  const isCorrectorOnly = userProfile?.role === 'corrector';
  const [activeTab, setActiveTab] = useState<ProfileTab>(() => {
    if (location.hash === '#suporte') return 'privacidade';
    return isCorrectorOnly ? 'conta' : 'plano';
  });

  const [displayNameInput, setDisplayNameInput] = useState('');
  const [dreamCourse, setDreamCourse] = useState('');
  const [goalScore, setGoalScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const [billing, setBilling] = useState<UserBilling>(() =>
    resolveClientBilling(userProfile?.billing)
  );
  const [recentOrders, setRecentOrders] = useState<BillingOrderSummary[]>([]);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [exportingData, setExportingData] = useState(false);
  const [supportCategory, setSupportCategory] = useState<SupportCategory>('suporte');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const canConfigureByok =
    userProfile?.role === 'corrector' || userProfile?.role === 'admin';
  const [customKey, setCustomKey] = useState(() => getSessionApiKey());
  const [hasSavedSessionKey, setHasSavedSessionKey] = useState(() => Boolean(getSessionApiKey()));
  const [showKeyInput, setShowKeyInput] = useState(false);

  useEffect(() => {
    if (location.hash === '#suporte') {
      setActiveTab('privacidade');
      requestAnimationFrame(() => {
        document.getElementById('suporte')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [location.hash]);

  useEffect(() => {
    if (isCorrectorOnly && activeTab === 'plano') {
      setActiveTab('conta');
    }
  }, [isCorrectorOnly, activeTab]);

  useEffect(() => {
    if (!userProfile) return;
    setDisplayNameInput(userProfile.name || '');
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

  const displayOrders = useMemo<DisplayOrder[]>(() => {
    const nowMs = Date.now();
    const visible = recentOrders.filter((o) => o.status !== 'canceled');
    const groupedPending = new Map<string, DisplayOrder>();
    const results: DisplayOrder[] = [];

    for (const ord of visible) {
      if (ord.status !== 'pending') {
        results.push({
          ...ord,
          isExpired: false,
          duplicateIds: [ord.id],
          duplicateCount: 1,
        });
        continue;
      }

      const createdMs = new Date(ord.createdAt).getTime();
      const isExpired = !Number.isNaN(createdMs) && nowMs - createdMs >= PENDING_EXPIRATION_MS;
      const groupKey = `${ord.sku}::${ord.amountCents}::${isExpired ? 'exp' : 'active'}`;
      const existing = groupedPending.get(groupKey);
      if (existing) {
        existing.duplicateIds.push(ord.id);
        existing.duplicateCount += 1;
      } else {
        const entry: DisplayOrder = {
          ...ord,
          isExpired,
          duplicateIds: [ord.id],
          duplicateCount: 1,
        };
        groupedPending.set(groupKey, entry);
        results.push(entry);
      }
    }

    return results.slice(0, 6);
  }, [recentOrders]);

  const handlePayOrder = async (ord: DisplayOrder) => {
    setBusyOrderId(ord.id);
    try {
      if (ord.checkoutUrl && !ord.isExpired) {
        window.open(ord.checkoutUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const res = await createCheckout(ord.sku, ord.couponCode || undefined);
      setRecentOrders((prev) => [
        {
          id: res.orderId,
          uid: ord.uid,
          sku: ord.sku,
          amountCents: ord.amountCents,
          status: 'pending',
          provider: 'mercadopago',
          checkoutUrl: res.checkoutUrl,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Não foi possível abrir o pagamento.',
        'error'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancelOrder = async (ord: DisplayOrder) => {
    setBusyOrderId(ord.id);
    try {
      await Promise.all(ord.duplicateIds.map((id) => cancelPendingOrder(id)));
      const canceledSet = new Set(ord.duplicateIds);
      setRecentOrders((prev) =>
        prev.map((o) => (canceledSet.has(o.id) ? { ...o, status: 'canceled' } : o))
      );
      showToast(
        ord.duplicateCount > 1
          ? `${ord.duplicateCount} pedidos pendentes cancelados.`
          : 'Pedido pendente cancelado.',
        'success'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Não foi possível cancelar o pedido.',
        'error'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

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

  const handleSelectAvatar = async (nextAvatarUrl: string) => {
    setSavingAvatar(true);
    try {
      if (import.meta.env.DEV && isDevStudentPreview()) {
        try {
          window.sessionStorage.setItem('enem_dev_preview_avatar', nextAvatarUrl);
        } catch {
          // Ignore storage restrictions
        }
        window.dispatchEvent(
          new CustomEvent('disserte:preview-avatar-change', { detail: nextAvatarUrl })
        );
        showToast('Avatar atualizado.', 'success');
        return;
      }
      if (!currentUser) return;
      await updateDoc(doc(db, 'users', currentUser.uid), {
        avatarUrl: nextAvatarUrl,
        updatedAt: new Date().toISOString(),
      });
      showToast('Avatar atualizado.', 'success');
    } catch (err) {
      console.error('Error updating avatar:', err);
      showToast('Não foi possível atualizar o avatar.', 'error');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const cleanName = displayNameInput.trim();
    if (cleanName.length < 2) {
      showToast('Informe um nome ou apelido com pelo menos 2 caracteres.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        name: cleanName.slice(0, 120),
        dreamCourse: dreamCourse.trim(),
        goalScore: goalScore.trim(),
        updatedAt: new Date().toISOString(),
      });
      setEditing(false);
      showToast('Dados da conta e metas atualizados!', 'success');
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
      anchor.download = 'disserte-meus-dados.json';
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
  const planLabel =
    (billing.plan as string) === 'combo_30d' ||
    (billing.plan === 'ai_30d' && billing.humanCreditsRemaining > 0)
      ? 'Com Professor (30 dias)'
      : getPlanLabel(billing.plan);
  const greeting = getFriendlyGreeting(
    userProfile?.name,
    currentUser?.displayName,
    currentUser?.email
  );
  const memberSince = currentUser?.metadata?.creationTime
    ? new Date(currentUser.metadata.creationTime).toLocaleDateString('pt-BR', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  const activeAvatarSrc = userProfile?.avatarUrl || currentUser?.photoURL || '';
  const selectedBirdId =
    parseBirdAvatarId(activeAvatarSrc) ||
    (!activeAvatarSrc ? getDefaultBirdAvatarId(greeting.displayName) : null);
  const hasGooglePhoto = Boolean(currentUser?.photoURL);

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    ...(!isCorrectorOnly ? [{ id: 'plano' as const, label: 'Plano' }] : []),
    { id: 'conta', label: 'Metas' },
    { id: 'privacidade', label: 'Suporte' },
  ];

  return (
    <div>
      <PageHeader
        title="Perfil"
        tabs={
          <div
            role="tablist"
            aria-label="Seções do perfil"
            className="flex items-center gap-6 overflow-x-auto no-scrollbar"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 min-h-[44px] py-2 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                    active
                      ? 'border-[#1d4ed8] text-[#1d4ed8] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
      />

      <PageContainer className="space-y-6">
        {/* Compact Horizontal Identity Summary Card */}
        <Card padding="md" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setAvatarPickerOpen((prev) => !prev)}
                aria-expanded={avatarPickerOpen}
                aria-label="Trocar avatar"
                className="relative group shrink-0 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
              >
                <Avatar
                  src={activeAvatarSrc}
                  name={greeting.displayName}
                  size="lg"
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white border border-slate-200 shadow-xs text-slate-600 group-hover:text-[#1d4ed8] group-hover:border-blue-200 flex items-center justify-center transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </span>
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 truncate">
                    {greeting.isImpersonalHandle ? 'Estudante' : greeting.displayName}
                  </h2>
                  <Badge
                    tone={roleMeta.badgeTone}
                    size="sm"
                    icon={<GraduationCap className="w-3 h-3" />}
                  >
                    {roleMeta.label}
                  </Badge>
                </div>
                <p className="text-sm text-slate-600 truncate mt-0.5">
                  {currentUser?.email || '—'}
                  {memberSince ? ` · Membro desde ${memberSince}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  <button
                    type="button"
                    onClick={() => setAvatarPickerOpen((prev) => !prev)}
                    className="text-xs font-semibold text-[#1d4ed8] hover:underline cursor-pointer"
                  >
                    {avatarPickerOpen ? 'Fechar avatares' : 'Trocar avatar'}
                  </button>
                  {greeting.isImpersonalHandle && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('conta');
                        setEditing(true);
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                    >
                      Definir nome ou apelido →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {avatarPickerOpen && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Escolha um avatar
                </p>
                {hasGooglePhoto && (
                  <button
                    type="button"
                    disabled={savingAvatar}
                    onClick={() => handleSelectAvatar(currentUser?.photoURL || '')}
                    className="text-xs font-semibold text-[#1d4ed8] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    Usar foto do Google
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                {BIRD_AVATARS.map((preset) => {
                  const selected = selectedBirdId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={savingAvatar}
                      aria-pressed={selected}
                      onClick={() => handleSelectAvatar(toBirdAvatarSrc(preset.id))}
                      className="group flex flex-col items-center gap-1.5 rounded-xl p-1.5 hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                    >
                      <span
                        className={`w-12 h-12 rounded-full overflow-hidden border transition-all ${
                          selected
                            ? 'border-[#1d4ed8] ring-2 ring-[#1d4ed8] ring-offset-2'
                            : 'border-slate-200/90 group-hover:border-slate-300'
                        }`}
                      >
                        <BirdAvatar id={preset.id} />
                      </span>
                      <span
                        className={`text-[11px] leading-tight text-center ${
                          selected ? 'font-semibold text-[#1d4ed8]' : 'font-medium text-slate-600'
                        }`}
                      >
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {/* Tab 1: Plano & Créditos */}
        {activeTab === 'plano' && !isCorrectorOnly && (
          <div className="space-y-6">
            <section aria-labelledby="billing-heading">
              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#1d4ed8]" aria-hidden="true" />
                    <h2 id="billing-heading" className="text-base font-bold text-slate-900">
                      Meu Plano e Créditos
                    </h2>
                  </div>
                  <Link
                    to="/planos"
                    className={`${buttonStyles({ variant: 'primary', size: 'sm' })} min-h-[44px]`}
                  >
                    Adquirir créditos
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                      <p className="text-xs font-medium text-slate-600">
                        Plano atual
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {planLabel}
                      </p>
                      {billing.passExpiresAt && (
                        <p className="text-xs text-slate-600 mt-1">
                          Válido até {formatDatePtBr(billing.passExpiresAt)}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-[#eff6ff]/80 border border-blue-200/80 p-3.5">
                      <p className="text-xs font-medium text-[#1d4ed8]">
                        Correções IA
                      </p>
                      <p className="text-2xl font-bold text-[#1d4ed8] tabular-nums mt-0.5">
                        {billing.aiCreditsRemaining}
                      </p>
                      <p className="text-xs text-blue-950/80">
                        {billing.aiCreditsRemaining === 1 ? 'crédito disponível' : 'créditos disponíveis'}
                      </p>
                    </div>

                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3.5">
                      <p className="text-xs font-medium text-emerald-700">
                        Prof. Diego
                      </p>
                      <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-0.5">
                        {billing.humanCreditsRemaining}
                      </p>
                      <p className="text-xs text-emerald-900/80">
                        {billing.humanCreditsRemaining === 1 ? 'crédito disponível' : 'créditos disponíveis'}
                      </p>
                    </div>
                  </div>

                  {userProfile?.uid && (
                    <div className="rounded-xl border border-slate-200/80 bg-[#f1f4f9] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
                          <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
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
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copiar link de convite
                      </button>
                    </div>
                  )}

                  {displayOrders.length > 0 && (
                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                        Pedidos recentes
                      </p>
                      <div className="space-y-2.5">
                        {displayOrders.map((ord) => {
                          const item = getCatalogItem(ord.sku);
                          const isBusy = busyOrderId === ord.id;
                          const isPending = ord.status === 'pending';

                          return (
                            <div
                              key={ord.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {item?.name || ord.sku} · {formatBrl(ord.amountCents)}
                                  </span>
                                  <Badge
                                    tone={
                                      ord.status === 'approved'
                                        ? 'emerald'
                                        : ord.status === 'refunded'
                                        ? 'rose'
                                        : ord.isExpired
                                        ? 'slate'
                                        : 'amber'
                                    }
                                  >
                                    {ord.status === 'approved'
                                      ? 'Aprovado'
                                      : ord.status === 'refunded'
                                      ? 'Reembolsado'
                                      : ord.isExpired
                                      ? 'Expirado'
                                      : 'Pendente'}
                                  </Badge>
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                  Criado em {formatDatePtBr(ord.createdAt)}
                                  {ord.duplicateCount > 1 && (
                                    <span className="text-slate-500">
                                      {' '}
                                      · Agrupado ({pluralize(ord.duplicateCount, 'tentativa', 'tentativas')})
                                    </span>
                                  )}
                                </p>
                              </div>

                              {isPending && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {!ord.isExpired ? (
                                    <Button
                                      type="button"
                                      variant="primary"
                                      size="sm"
                                      loading={isBusy}
                                      iconLeft={<CreditCard className="w-3.5 h-3.5" />}
                                      onClick={() => handlePayOrder(ord)}
                                    >
                                      Pagar
                                    </Button>
                                  ) : (
                                    <Link
                                      to="/planos"
                                      className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                                    >
                                      Novo pedido
                                    </Link>
                                  )}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={isBusy}
                                    iconLeft={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                                    className="text-rose-700 hover:bg-rose-50"
                                    onClick={() => handleCancelOrder(ord)}
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            </section>
          </div>
        )}

        {/* Tab 2: Conta & Metas */}
        {activeTab === 'conta' && (
          <div className="space-y-6">
            <section aria-labelledby="goals-heading">
              <Card padding="none" className="overflow-hidden">
                <form onSubmit={handleSave}>
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <h2 id="goals-heading" className="text-base font-bold text-slate-900">
                      Identidade e Metas Acadêmicas
                    </h2>
                    {!editing ? (
                      <Button
                        type="button"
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
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(false);
                            setDisplayNameInput(userProfile?.name || '');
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
                        className="bg-slate-100 text-slate-600 p-2.5 rounded-xl shrink-0"
                        aria-hidden="true"
                      >
                        <UserIcon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        {editing ? (
                          <Field
                            label="Nome ou apelido"
                            htmlFor={nameInputId}
                            hint="Como prefere aparecer na saudação e no painel."
                          >
                            <input
                              id={nameInputId}
                              type="text"
                              value={displayNameInput}
                              onChange={(e) => setDisplayNameInput(e.target.value)}
                              placeholder="Ex: Marina Oliveira"
                              maxLength={120}
                              className={inputClassName}
                            />
                          </Field>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-slate-900">Nome ou apelido</p>
                            <p className="text-sm text-slate-700 mt-0.5">
                              {userProfile?.name || 'Não definido'}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    {(userProfile?.role === 'student' || userProfile?.role === 'admin') && (
                      <>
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
                                <p className="text-sm text-slate-700 mt-0.5">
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
                                <p className="text-sm text-slate-700 mt-0.5 tabular-nums">
                                  {goalScore || 'Não definido'}
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </form>
              </Card>
            </section>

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
                      <p className="text-sm text-slate-700 mt-1 leading-relaxed">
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
                    <dt className="text-[13px] font-semibold uppercase tracking-wider text-slate-600">
                      E-mail da conta
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-slate-900 break-all">
                      {currentUser?.email || '—'}
                    </dd>
                  </div>
                  <div className="px-5 py-4">
                    <dt className="text-[13px] font-semibold uppercase tracking-wider text-slate-600">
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

            <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Sessão</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Encerre sua sessão com segurança neste dispositivo.
                </p>
              </div>
              <Button
                variant="secondary"
                className="min-h-[44px] text-rose-700 border-rose-200 hover:bg-rose-50 hover:border-rose-300"
                iconLeft={<LogOut className="w-4 h-4" />}
                onClick={() => setConfirmLogoutOpen(true)}
              >
                Sair da conta
              </Button>
            </Card>
          </div>
        )}

        <ConfirmModal
          open={confirmLogoutOpen}
          title="Sair da conta?"
          description="Você precisará entrar novamente com sua conta Google para acessar suas redações."
          confirmLabel="Sair da conta"
          variant="danger"
          onCancel={() => setConfirmLogoutOpen(false)}
          onConfirm={() => {
            setConfirmLogoutOpen(false);
            void logOut();
          }}
        />

        {/* Tab 3: Privacidade (LGPD) & Suporte */}
        {activeTab === 'privacidade' && (
          <section id="suporte" aria-labelledby="support-heading" className="scroll-mt-24">
            <div className="flex items-center gap-2 mb-3">
              <LifeBuoy className="w-4 h-4 text-slate-700" aria-hidden="true" />
              <h2
                id="support-heading"
                className="text-[13px] font-semibold uppercase tracking-wider text-slate-700"
              >
                Privacidade (LGPD) & Suporte
              </h2>
            </div>

            <Card padding="md" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Exportar meus dados (LGPD)
                  </h3>
                  <p className="text-sm text-slate-700 mt-1 max-w-xl leading-relaxed">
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
                  <span className="text-[13px] font-semibold text-slate-700">Canais diretos:</span>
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
                  <h3 className="text-base font-semibold text-slate-900">
                    Abrir solicitação de suporte, reembolso (CDC Art. 49) ou exclusão
                  </h3>
                  <p className="text-sm text-slate-700 mt-1 leading-relaxed">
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
        )}
      </PageContainer>
    </div>
  );
}
