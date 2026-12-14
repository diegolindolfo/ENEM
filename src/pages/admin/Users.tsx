import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, orderBy, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { UserProfile, UserRole } from '../../types';
import { Users, Shield, PenTool, GraduationCap } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';
import { ROLE_META, formatDatePtBr } from '../../lib/design/tokens';
import { PageHeader, PageContainer } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { SearchInput } from '../../components/ui/FormField';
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
        subtitle={`${users.length} usuário(s) cadastrado(s) na plataforma`}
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
                        <th className="px-4 sm:px-6 py-3.5 text-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Papel
                        </th>
                        <th className="px-4 sm:px-6 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">
                          Cadastro
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((user) => {
                        const role: UserRole = user.role || 'student';
                        const avatar = user.avatarUrl || user.photoURL;
                        const isSelf = user.uid === currentUser?.uid;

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
                                </div>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-sm text-slate-600 hidden sm:table-cell">
                              {user.email || '—'}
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
                                className={`text-xs font-semibold rounded-full px-3 py-1.5 border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 cursor-pointer ${ROLE_SELECT_TONES[role]}`}
                              >
                                <option value="student">{ROLE_META.student.label}</option>
                                <option value="corrector">{ROLE_META.corrector.label}</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-sm text-slate-500 text-right hidden md:table-cell tabular-nums">
                              {formatDatePtBr(user.createdAt)}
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
    </div>
  );
}
