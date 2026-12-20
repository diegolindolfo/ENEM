import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, orderBy, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { UserProfile, UserRole } from '../../types';
import { Users, Shield, PenTool, GraduationCap, Gift, X } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import { ROLE_META, formatDatePtBr } from '../../lib/design/tokens';
import { adminGrantCredits, resolveClientBilling } from '../../services/billing';
import { BILLING_CATALOG, getPlanLabel, type BillingSku } from '../../lib/billing/catalog';
import { inputClassName, selectClassName } from '../../lib/design/styles';
import { pluralize } from '../../lib/text/pluralize';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { SearchInput, Field } from '../../components/ui/FormField';
import { EmptyState, LoadingState } from '../../components/ui/States';

const ROLE_ICON: Record<UserRole, React.ReactNode> = {
  student: <GraduationCap className="w-5 h-5" />,
  corrector: <PenTool className="w-5 h-5" />,
  admin: <Shield className="w-5 h-5" />,
};

const ROLE_SELECT_TONES: Record<UserRole, string> = {
  student: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  corrector: 'bg-sky-50 text-sky-700 border-sky-200',
  admin: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function AdminUsers() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<Array<UserProfile & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    user: UserProfile & { id: string };
    nextRole: UserRole;
  } | null>(null);
  const [updatingRole, setUpdatingRole] = useState(false);

  const [grantTarget, setGrantTarget] = useState<(UserProfile & { id: string }) | null>(null);
  const [grantAiDelta, setGrantAiDelta] = useState(0);
  const [grantHumanDelta, setGrantHumanDelta] = useState(0);
  const [grantSku, setGrantSku] = useState<'' | BillingSku>('');
  const [grantReason, setGrantReason] = useState('');
  const [grantSubmitting, setGrantSubmitting] = useState(false);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        setUsers(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserProfile, 'uid'>),
            uid: (d.data() as UserProfile).uid || d.id,
          }))
        );
      } catch (err) {
        console.error('Error fetching users:', err);
        showToast('Erro ao carregar lista de usuários.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, [showToast]);

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    const { user, nextRole } = pendingRoleChange;
    setUpdatingRole(true);
    try {
      await updateDoc(doc(db, 'users', user.id), {
        role: nextRole,
        updatedAt: new Date().toISOString(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: nextRole } : u))
      );
      showToast(
        `Papel de ${user.name} atualizado para ${ROLE_META[nextRole].label}.`,
        'success'
      );
      setPendingRoleChange(null);
    } catch (err) {
      console.error('Error updating role:', err);
      showToast('Não foi possível alterar o papel do usuário.', 'error');
    } finally {
      setUpdatingRole(false);
    }
  };

  const handleConfirmGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTarget) return;
    if (grantAiDelta === 0 && grantHumanDelta === 0 && !grantSku) {
      showToast('Informe créditos para ajustar ou selecione um passe cortesia.', 'error');
      return;
    }
    if (grantReason.trim().length < 3) {
      showToast('Informe um motivo com pelo menos 3 caracteres.', 'error');
      return;
    }
    setGrantSubmitting(true);
    try {
      const { billing } = await adminGrantCredits({
        uid: grantTarget.id,
        aiCreditsDelta: grantAiDelta || undefined,
        humanCreditsDelta: grantHumanDelta || undefined,
        activateSku: grantSku || undefined,
        reason: grantReason.trim(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === grantTarget.id ? { ...u, billing } : u))
      );
      showToast(`Saldo de ${grantTarget.name} atualizado com sucesso!`, 'success');
      setGrantTarget(null);
      setGrantAiDelta(0);
      setGrantHumanDelta(0);
      setGrantSku('');
      setGrantReason('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao conceder créditos.', 'error');
    } finally {
      setGrantSubmitting(false);
    }
  };

  const filtered = users.filter((u) => {
    const matchesRole = roleFilter === 'all' || (u.role || 'student') === roleFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const roleCounts = users.reduce(
    (acc, u) => {
      const role = u.role || 'student';
      acc[role] = (acc[role] || 0) + 1;
      return acc;
    },
    {} as Record<UserRole, number>
  );

  return (
    <div>
      <PageHeader
        title="Gestão de Usuários e Papéis"
        subtitle={pluralize(users.length, 'usuário cadastrado na plataforma', 'usuários cadastrados na plataforma')}
        backTo="/admin"
        backLabel="Voltar ao painel de gestão"
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar por nome ou email..."
          ariaLabel="Buscar usuários por nome ou e-mail"
        />
      </PageHeader>

      <PageContainer className="space-y-6">
        {loading ? (
          <LoadingState label="Carregando usuários..." />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(['student', 'corrector', 'admin'] as UserRole[]).map((role) => {
                const meta = ROLE_META[role];
                const isSelected = roleFilter === role;
                return (
                  <StatCard
                    key={role}
                    label={meta.pluralLabel}
                    value={roleCounts[role] || 0}
                    tone={meta.badgeTone}
                    icon={ROLE_ICON[role]}
                    active={isSelected}
                    sublabel={isSelected ? 'Clique para mostrar todos' : 'Filtrar por este papel'}
                    onClick={() => setRoleFilter((prev) => (prev === role ? 'all' : role))}
                  />
                );
              })}
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<Users className="w-6 h-6" />}
                title="Nenhum usuário encontrado"
                description="Ajuste o termo buscado ou limpe o filtro de papel selecionado."
              />
            ) : (
              <Card padding="none" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/80 text-left">
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Usuário
                        </th>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden sm:table-cell">
                          E-mail
                        </th>
                        <th className="px-4 sm:px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">
                          Plano &amp; Créditos
                        </th>
                        <th className="px-4 sm:px-6 py-3.5 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Papel
                        </th>
                        <th className="px-4 sm:px-6 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((user) => {
                        const role: UserRole = user.role || 'student';
                        const avatar = user.avatarUrl || user.photoURL;
                        const isSelf = user.uid === currentUser?.uid;
                        const billing = resolveClientBilling(user.billing);

                        return (
                          <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 sm:px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                <Avatar src={avatar} name={user.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-slate-900 truncate max-w-[180px]">
                                      {user.name || 'Sem nome'}
                                    </span>
                                    {isSelf && <Badge tone="indigo">Você</Badge>}
                                  </div>
                                  <p className="text-xs text-slate-500 truncate max-w-[200px] sm:hidden">
                                    {user.email || '—'}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5 lg:hidden tabular-nums">
                                    IA: {billing.aiCreditsRemaining} · Prof: {billing.humanCreditsRemaining}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-sm text-slate-600 hidden sm:table-cell">
                              {user.email || '—'}
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-xs hidden lg:table-cell">
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold text-slate-800">
                                  {getPlanLabel(billing.plan)}
                                </span>
                                <span className="text-slate-500 tabular-nums">
                                  IA: {billing.aiCreditsRemaining} · Prof: {billing.humanCreditsRemaining} ·{' '}
                                  {formatDatePtBr(user.createdAt)}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-center">
                              <select
                                aria-label={`Alterar papel de ${user.name}`}
                                disabled={isSelf}
                                value={role}
                                onChange={(e) => {
                                  const nextRole = e.target.value as UserRole;
                                  if (nextRole !== role) {
                                    setPendingRoleChange({ user, nextRole });
                                  }
                                }}
                                className={`text-xs font-semibold rounded-full px-3 py-1.5 border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] disabled:opacity-60 cursor-pointer ${ROLE_SELECT_TONES[role]}`}
                              >
                                <option value="student">{ROLE_META.student.label}</option>
                                <option value="corrector">{ROLE_META.corrector.label}</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-right">
                              <Button
                                variant="secondary"
                                size="sm"
                                iconLeft={<Gift className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  setGrantTarget(user);
                                  setGrantAiDelta(0);
                                  setGrantHumanDelta(0);
                                  setGrantSku('');
                                  setGrantReason('');
                                }}
                              >
                                Créditos
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </PageContainer>

      <ConfirmModal
        open={Boolean(pendingRoleChange)}
        title="Alterar papel do usuário?"
        description={
          pendingRoleChange
            ? `Deseja alterar o acesso de ${pendingRoleChange.user.name} (${pendingRoleChange.user.email}) para ${ROLE_META[pendingRoleChange.nextRole].label}?`
            : ''
        }
        confirmLabel="Confirmar alteração"
        loading={updatingRole}
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setPendingRoleChange(null)}
      />

      {grantTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Conceder créditos ou cortesia"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => !grantSubmitting && setGrantTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="font-serif text-lg font-semibold tracking-[-0.025em] text-slate-900">Conceder Créditos / Cortesia</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {grantTarget.name} ({grantTarget.email})
                </p>
              </div>
              <button
                type="button"
                disabled={grantSubmitting}
                onClick={() => setGrantTarget(null)}
                aria-label="Fechar modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmGrant} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ajustar Créditos IA" htmlFor="grant-ai-delta">
                  <input
                    id="grant-ai-delta"
                    type="number"
                    min={-50}
                    max={200}
                    value={grantAiDelta}
                    onChange={(e) => setGrantAiDelta(Number(e.target.value) || 0)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="Ajustar Prof. Humano" htmlFor="grant-human-delta">
                  <input
                    id="grant-human-delta"
                    type="number"
                    min={-50}
                    max={100}
                    value={grantHumanDelta}
                    onChange={(e) => setGrantHumanDelta(Number(e.target.value) || 0)}
                    className={inputClassName}
                  />
                </Field>
              </div>

              <Field label="Ativar Plano / Pacote Cortesia (opcional)" htmlFor="grant-sku">
                <select
                  id="grant-sku"
                  value={grantSku}
                  onChange={(e) => setGrantSku(e.target.value as '' | BillingSku)}
                  className={selectClassName}
                >
                  <option value="">Nenhum pacote adicional</option>
                  {Object.values(BILLING_CATALOG).map((item) => (
                    <option key={item.sku} value={item.sku}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Motivo do ajuste (auditoria)" htmlFor="grant-reason">
                <input
                  id="grant-reason"
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  placeholder="Ex: Cortesia aluno beta / Bônus indicação"
                  className={inputClassName}
                />
              </Field>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="secondary"
                  onClick={() => setGrantTarget(null)}
                  disabled={grantSubmitting}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" loading={grantSubmitting}>
                  Aplicar Créditos
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
