import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, orderBy, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../AuthContext';
import type { UserProfile, UserRole } from '../../types';
import { Users, Search, Shield, PenTool, GraduationCap } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { ConfirmModal } from '../../components/ConfirmModal';

const roleLabels: Record<UserRole, { label: string; icon: React.ReactNode; color: string }> = {
  admin: {
    label: 'Admin',
    icon: <Shield className="w-4 h-4" />,
    color: 'bg-red-100 text-red-700',
  },
  corrector: {
    label: 'Corretor',
    icon: <PenTool className="w-4 h-4" />,
    color: 'bg-blue-100 text-blue-700',
  },
  student: {
    label: 'Aluno',
    icon: <GraduationCap className="w-4 h-4" />,
    color: 'bg-green-100 text-green-700',
  },
};

function formatUserDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR');
  }
  const maybeTs = value as { toDate?: () => Date };
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toLocaleDateString('pt-BR');
  }
  return '—';
}

export default function AdminUsers() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<Array<UserProfile & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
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
        `Papel de ${user.name} atualizado para ${roleLabels[nextRole].label}.`,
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

  const filtered = users.filter(
    (u) =>
      (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(search.toLowerCase())
  );

  const roleCounts = users.reduce((acc, u) => {
    const role = u.role || 'student';
    acc[role] = (acc[role] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestão de Usuários e Papéis</h1>
          <p className="text-gray-500 mt-1">{users.length} usuários cadastrados</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {(Object.entries(roleLabels) as Array<[UserRole, typeof roleLabels[UserRole]]>).map(
          ([role, { label, icon, color }]) => (
            <div key={role} className="bg-white border border-gray-200 rounded-xl p-4 text-center">
              <div
                className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${color.split(' ')[0]} mb-2`}
              >
                {icon}
              </div>
              <p className="text-2xl font-bold text-gray-900">{roleCounts[role] || 0}</p>
              <p className="text-sm text-gray-500">{label}s</p>
            </div>
          )
        )}
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar por nome ou email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-2xl">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 font-medium">Nenhum usuário encontrado</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">
                  Usuário
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden sm:table-cell">
                  Email
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">
                  Papel
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden sm:table-cell">
                  Cadastro
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((user) => {
                const role: UserRole = user.role || 'student';
                const roleInfo = roleLabels[role] || roleLabels.student;
                const avatar = user.avatarUrl || user.photoURL;
                const isSelf = user.uid === currentUser?.uid;

                return (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center space-x-3">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center">
                            <span className="text-sm font-bold text-indigo-600">
                              {(user.name || '?')[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-medium text-gray-900 truncate block max-w-[160px]">
                            {user.name || 'Sem nome'}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-bold text-indigo-600 uppercase">
                              Você
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 hidden sm:table-cell">
                      {user.email || '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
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
                        className={`text-xs font-bold rounded-full px-3 py-1.5 border border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 ${roleInfo.color}`}
                      >
                        <option value="student">Aluno</option>
                        <option value="corrector">Corretor</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-400 text-right hidden sm:table-cell">
                      {formatUserDate(user.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingRoleChange)}
        title="Alterar papel do usuário?"
        description={
          pendingRoleChange
            ? `Deseja alterar o acesso de ${pendingRoleChange.user.name} (${pendingRoleChange.user.email}) para ${roleLabels[pendingRoleChange.nextRole].label}?`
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
