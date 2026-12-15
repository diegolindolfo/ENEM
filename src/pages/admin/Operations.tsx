import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  LifeBuoy,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import type { Coupon, SupportRequestTicket } from '../../types';
import {
  deleteAdminCoupon,
  fetchAdminCoupons,
  fetchAdminSupportRequests,
  updateAdminSupportRequest,
  upsertAdminCoupon,
} from '../../services/billing';
import { BILLING_CATALOG, type BillingSku } from '../../lib/billing/catalog';
import { formatDatePtBr, type BadgeTone } from '../../lib/design/tokens';
import { inputClassName, selectClassName, textareaClassName } from '../../lib/design/styles';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/FormField';
import { EmptyState, LoadingState } from '../../components/ui/States';

const CATEGORY_META: Record<
  SupportRequestTicket['category'],
  { label: string; tone: BadgeTone }
> = {
  reembolso: { label: 'Reembolso (CDC Art. 49)', tone: 'amber' },
  exclusao_conta: { label: 'Exclusão de conta (LGPD)', tone: 'rose' },
  duvida_correcao: { label: 'Dúvida na correção', tone: 'sky' },
  suporte: { label: 'Suporte técnico', tone: 'indigo' },
};

const TICKET_STATUS_META: Record<
  SupportRequestTicket['status'],
  { label: string; tone: BadgeTone }
> = {
  open: { label: 'Aberto', tone: 'rose' },
  in_progress: { label: 'Em andamento', tone: 'amber' },
  resolved: { label: 'Resolvido', tone: 'emerald' },
};

export default function AdminOperations() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'coupons' ? 'coupons' : 'support';
  const [activeTab, setActiveTab] = useState<'support' | 'coupons'>(initialTab);

  // Suporte / LGPD / Reembolso
  const [tickets, setTickets] = useState<SupportRequestTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | SupportRequestTicket['status']>('all');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);

  // Cupons
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const [deletingCoupon, setDeletingCoupon] = useState(false);

  const codeId = useId();
  const percentId = useId();
  const maxUsesId = useId();
  const expiresId = useId();
  const descId = useId();

  const [couponCode, setCouponCode] = useState('');
  const [percentOff, setPercentOff] = useState(20);
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');
  const [selectedSkus, setSelectedSkus] = useState<BillingSku[]>([]);
  const [couponActive, setCouponActive] = useState(true);

  const loadAll = useCallback(async () => {
    setLoadingTickets(true);
    setLoadingCoupons(true);
    try {
      const [ticketsRes, couponsRes] = await Promise.all([
        fetchAdminSupportRequests(),
        fetchAdminCoupons(),
      ]);
      setTickets(ticketsRes);
      const initialDrafts: Record<string, string> = {};
      for (const t of ticketsRes) {
        initialDrafts[t.id] = t.adminNotes || '';
      }
      setNotesDraft(initialDrafts);
      setCoupons(couponsRes);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Erro ao carregar dados operacionais.',
        'error'
      );
    } finally {
      setLoadingTickets(false);
      setLoadingCoupons(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSelectTab = (tab: 'support' | 'coupons') => {
    setActiveTab(tab);
    setSearchParams(tab === 'coupons' ? { tab: 'coupons' } : {}, { replace: true });
  };

  const openCount = useMemo(
    () => tickets.filter((t) => t.status === 'open').length,
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const handleUpdateTicket = async (
    ticket: SupportRequestTicket,
    nextStatus: SupportRequestTicket['status']
  ) => {
    setUpdatingTicketId(ticket.id);
    try {
      const updated = await updateAdminSupportRequest(ticket.id, {
        status: nextStatus,
        adminNotes: notesDraft[ticket.id] ?? ticket.adminNotes ?? '',
      });
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? updated : t)));
      showToast('Solicitação atualizada com sucesso!', 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Falha ao atualizar solicitação.',
        'error'
      );
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(cleanCode)) {
      showToast('Use 3 a 24 caracteres (A-Z, 0-9, _ ou -).', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      const parsedMax = maxUses.trim() ? Number(maxUses) : null;
      const saved = await upsertAdminCoupon({
        code: cleanCode,
        percentOff: Math.min(90, Math.max(5, Math.round(percentOff))),
        active: couponActive,
        maxUses: parsedMax && Number.isFinite(parsedMax) && parsedMax > 0 ? Math.trunc(parsedMax) : null,
        applicableSkus: selectedSkus.length > 0 ? selectedSkus : null,
        expiresAt: expiresAt.trim() ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
        description: description.trim(),
      });
      setCoupons((prev) => {
        const exists = prev.some((c) => c.code === saved.code);
        return exists
          ? prev.map((c) => (c.code === saved.code ? saved : c))
          : [saved, ...prev];
      });
      setCouponCode('');
      setMaxUses('');
      setExpiresAt('');
      setDescription('');
      setSelectedSkus([]);
      showToast(`Cupom ${saved.code} (-${saved.percentOff}%) salvo!`, 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Não foi possível salvar o cupom.',
        'error'
      );
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (coupon: Coupon) => {
    try {
      const updated = await upsertAdminCoupon({
        code: coupon.code,
        percentOff: coupon.percentOff,
        active: !coupon.active,
        maxUses: coupon.maxUses ?? null,
        applicableSkus: coupon.applicableSkus ?? null,
        expiresAt: coupon.expiresAt ?? null,
        description: coupon.description || '',
      });
      setCoupons((prev) => prev.map((c) => (c.code === coupon.code ? updated : c)));
      showToast(
        updated.active ? `Cupom ${updated.code} ativado.` : `Cupom ${updated.code} desativado.`,
        'info'
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Erro ao atualizar cupom.', 'error');
    }
  };

  const handleConfirmDeleteCoupon = async () => {
    if (!deleteTarget) return;
    setDeletingCoupon(true);
    try {
      await deleteAdminCoupon(deleteTarget.code);
      setCoupons((prev) => prev.filter((c) => c.code !== deleteTarget.code));
      showToast(`Cupom ${deleteTarget.code} removido.`, 'success');
      setDeleteTarget(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Erro ao excluir cupom.', 'error');
    } finally {
      setDeletingCoupon(false);
    }
  };

  const handleCopyPromoLink = async (code: string) => {
    const url = `${window.location.origin}/planos?cupom=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Link com cupom ${code} copiado!`, 'success');
    } catch {
      showToast(`Use o link: /planos?cupom=${code}`, 'info');
    }
  };

  const toggleSkuSelection = (sku: BillingSku) => {
    setSelectedSkus((prev) =>
      prev.includes(sku) ? prev.filter((s) => s !== sku) : [...prev, sku]
    );
  };

  return (
    <div>
      <PageHeader
        title="Cupons & Atendimento"
        subtitle="Gerencie solicitações de suporte/reembolso/LGPD e crie cupons promocionais."
        sticky={false}
        backTo="/admin"
        backLabel="Voltar ao Painel"
      >
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleSelectTab('support')}
            aria-pressed={activeTab === 'support'}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'support'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <LifeBuoy className="w-4 h-4" aria-hidden="true" />
            Atendimento & LGPD
            {openCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] tabular-nums">
                {openCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('coupons')}
            aria-pressed={activeTab === 'coupons'}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'coupons'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Tag className="w-4 h-4" aria-hidden="true" />
            Cupons Promocionais ({coupons.length})
          </button>
        </div>
      </PageHeader>

      <PageContainer className="space-y-6">
        {activeTab === 'support' ? (
          <section aria-label="Solicitações de atendimento" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: `Todos (${tickets.length})` },
                  { id: 'open' as const, label: 'Abertos' },
                  { id: 'in_progress' as const, label: 'Em andamento' },
                  { id: 'resolved' as const, label: 'Resolvidos' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      statusFilter === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={loadAll}>
                Atualizar
              </Button>
            </div>

            {loadingTickets ? (
              <LoadingState label="Carregando solicitações..." />
            ) : filteredTickets.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
                title="Nenhuma solicitação encontrada"
                description="Quando um aluno enviar pedido de suporte, reembolso CDC ou exclusão LGPD, ele aparecerá aqui."
              />
            ) : (
              <div className="space-y-4">
                {filteredTickets.map((ticket) => {
                  const catMeta = CATEGORY_META[ticket.category] || CATEGORY_META.suporte;
                  const statusMeta = TICKET_STATUS_META[ticket.status] || TICKET_STATUS_META.open;
                  const isBusy = updatingTicketId === ticket.id;

                  return (
                    <Card key={ticket.id} padding="md" className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={catMeta.tone}>{catMeta.label}</Badge>
                            <Badge tone={statusMeta.tone} dot>
                              {statusMeta.label}
                            </Badge>
                            <span className="text-xs font-mono text-slate-400">
                              #{ticket.id.slice(0, 12)}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 pt-1">
                            {ticket.studentName} ·{' '}
                            <span className="font-medium text-slate-600">{ticket.studentEmail}</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            UID: <code className="text-slate-700">{ticket.uid}</code> · Aberto em{' '}
                            {formatDatePtBr(ticket.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {ticket.message}
                      </div>

                      <div className="space-y-2">
                        <label
                          htmlFor={`notes-${ticket.id}`}
                          className="block text-xs font-semibold text-slate-600"
                        >
                          Observações internas do atendimento
                        </label>
                        <textarea
                          id={`notes-${ticket.id}`}
                          rows={2}
                          value={notesDraft[ticket.id] ?? ''}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                          }
                          placeholder="Anote decisão, número de estorno ou retorno enviado ao aluno..."
                          className={`${textareaClassName} text-sm`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleUpdateTicket(ticket, ticket.status)}
                        >
                          Salvar nota
                        </Button>
                        {ticket.status === 'open' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            loading={isBusy}
                            iconLeft={<Clock className="w-3.5 h-3.5" />}
                            onClick={() => handleUpdateTicket(ticket, 'in_progress')}
                          >
                            Iniciar atendimento
                          </Button>
                        )}
                        {ticket.status !== 'resolved' ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            loading={isBusy}
                            iconLeft={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => handleUpdateTicket(ticket, 'resolved')}
                          >
                            Marcar resolvido
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            loading={isBusy}
                            onClick={() => handleUpdateTicket(ticket, 'open')}
                          >
                            Reabrir
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section aria-label="Cupons promocionais" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card padding="md" className="lg:col-span-5">
              <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                Criar ou Atualizar Cupom
              </h2>
              <form onSubmit={handleSaveCoupon} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Código" htmlFor={codeId} hint="Ex: ENEM20, TURMA15">
                    <input
                      id={codeId}
                      type="text"
                      required
                      maxLength={24}
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="ENEM20"
                      className={`${inputClassName} uppercase`}
                    />
                  </Field>
                  <Field label="% Desconto" htmlFor={percentId} hint="Entre 5% e 90%">
                    <input
                      id={percentId}
                      type="number"
                      min={5}
                      max={90}
                      required
                      value={percentOff}
                      onChange={(e) => setPercentOff(Number(e.target.value) || 5)}
                      className={inputClassName}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Limite de usos" htmlFor={maxUsesId} hint="Vazio = ilimitado">
                    <input
                      id={maxUsesId}
                      type="number"
                      min={1}
                      max={100000}
                      value={maxUses}
                      onChange={(e) => setMaxUses(e.target.value)}
                      placeholder="Ex: 50"
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="Validade" htmlFor={expiresId} hint="Opcional">
                    <input
                      id={expiresId}
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className={inputClassName}
                    />
                  </Field>
                </div>

                <div>
                  <p className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Planos aplicáveis (vazio = todos)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(BILLING_CATALOG) as BillingSku[]).map((sku) => {
                      const active = selectedSkus.includes(sku);
                      return (
                        <button
                          key={sku}
                          type="button"
                          onClick={() => toggleSkuSelection(sku)}
                          aria-pressed={active}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {BILLING_CATALOG[sku].name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Field label="Descrição curta (opcional)" htmlFor={descId}>
                  <input
                    id={descId}
                    type="text"
                    maxLength={160}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ex: Campanha semana do ENEM"
                    className={inputClassName}
                  />
                </Field>

                <Field label="Status inicial" htmlFor="coupon-active-select">
                  <select
                    id="coupon-active-select"
                    value={couponActive ? 'active' : 'inactive'}
                    onChange={(e) => setCouponActive(e.target.value === 'active')}
                    className={selectClassName}
                  >
                    <option value="active">Ativo imediatamente</option>
                    <option value="inactive">Inativo (rascunho)</option>
                  </select>
                </Field>

                <Button type="submit" variant="primary" fullWidth loading={savingCoupon}>
                  Salvar Cupom
                </Button>
              </form>
            </Card>

            <div className="lg:col-span-7 space-y-3">
              {loadingCoupons ? (
                <LoadingState label="Carregando cupons..." />
              ) : coupons.length === 0 ? (
                <EmptyState
                  icon={<Tag className="w-6 h-6 text-indigo-600" />}
                  title="Nenhum cupom criado"
                  description="Crie cupons ao lado para campanhas no WhatsApp, Instagram ou parceiros."
                />
              ) : (
                coupons.map((coupon) => (
                  <Card key={coupon.code} padding="md" className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-black text-slate-900">
                            {coupon.code}
                          </span>
                          <Badge tone="indigo">-{coupon.percentOff}%</Badge>
                          <Badge tone={coupon.active ? 'emerald' : 'slate'} dot>
                            {coupon.active ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </div>
                        {coupon.description && (
                          <p className="text-xs text-slate-600 mt-1">{coupon.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          iconLeft={<Copy className="w-3.5 h-3.5" />}
                          onClick={() => handleCopyPromoLink(coupon.code)}
                        >
                          Copiar link
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleToggleCouponActive(coupon)}
                        >
                          {coupon.active ? 'Pausar' : 'Ativar'}
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(coupon)}
                          aria-label={`Excluir cupom ${coupon.code}`}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                      <span>
                        Usos: <strong className="text-slate-800">{coupon.usedCount}</strong>
                        {coupon.maxUses ? ` / ${coupon.maxUses}` : ' (ilimitado)'}
                      </span>
                      <span>
                        Validade:{' '}
                        <strong className="text-slate-800">
                          {coupon.expiresAt ? formatDatePtBr(coupon.expiresAt) : 'Sem vencimento'}
                        </strong>
                      </span>
                      <span>
                        Escopo:{' '}
                        <strong className="text-slate-800">
                          {coupon.applicableSkus?.length
                            ? coupon.applicableSkus
                                .map((s) => BILLING_CATALOG[s]?.name || s)
                                .join(', ')
                            : 'Todos os planos'}
                        </strong>
                      </span>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </section>
        )}
      </PageContainer>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Excluir cupom ${deleteTarget?.code || ''}?`}
        description="Esta ação remove o cupom permanentemente e links antigos pararão de aplicar desconto."
        confirmLabel="Excluir cupom"
        variant="danger"
        loading={deletingCoupon}
        onConfirm={handleConfirmDeleteCoupon}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
