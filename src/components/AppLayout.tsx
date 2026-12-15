import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  Home,
  FileText,
  BookOpen,
  User,
  TrendingUp,
  LogOut,
  LayoutDashboard,
  ClipboardList,
  Users,
  Sparkles,
} from 'lucide-react';
import { logOut } from '../firebase';
import { useAuth } from '../AuthContext';
import { ROLE_META } from '../lib/design/tokens';
import { getPlanLabel } from '../lib/billing/catalog';
import { resolveClientBilling } from '../services/billing';
import { BrandLogo } from './ui/BrandLogo';
import { Avatar } from './ui/Avatar';

export default function AppLayout() {
  const location = useLocation();
  const { currentUser, userProfile } = useAuth();

  const getNavItems = () => {
    if (!userProfile) return [];

    switch (userProfile.role) {
      case 'student':
        return [
          { path: '/student', icon: Home, label: 'Início', exact: true },
          { path: '/student/essays', icon: FileText, label: 'Redações', exact: false },
          { path: '/student/study', icon: BookOpen, label: 'Estudar', exact: false },
          { path: '/student/evolution', icon: TrendingUp, label: 'Evolução', exact: false },
          { path: '/profile', icon: User, label: 'Perfil', exact: false },
        ];
      case 'corrector':
        return [
          { path: '/corrector', icon: ClipboardList, label: 'Fila', exact: true },
          { path: '/corrector/history', icon: FileText, label: 'Histórico', exact: false },
          { path: '/profile', icon: User, label: 'Perfil', exact: false },
        ];
      case 'admin':
        return [
          { path: '/admin', icon: LayoutDashboard, label: 'Painel', exact: true },
          { path: '/corrector', icon: ClipboardList, label: 'Fila', exact: false },
          { path: '/admin/themes', icon: BookOpen, label: 'Temas', exact: false },
          { path: '/admin/users', icon: Users, label: 'Usuários', exact: false },
          { path: '/profile', icon: User, label: 'Perfil', exact: false },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();

  const isActive = (item: { path: string; exact: boolean }) => {
    if (item.path === '/student/essays' && location.pathname.includes('/student/essay/')) return true;
    if (item.path === '/corrector' && location.pathname.includes('/corrector/grade/')) return true;
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const roleMeta = userProfile?.role ? ROLE_META[userProfile.role] : null;
  const studentBilling =
    userProfile?.role === 'student' ? resolveClientBilling(userProfile.billing) : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 bg-white border-r border-slate-200/90 flex-col sticky top-0 h-screen z-30 shrink-0 print:hidden">
        <div className="px-6 py-5 border-b border-slate-200/80">
          <BrandLogo to="/" />
        </div>

        <nav aria-label="Navegação principal" className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 space-y-3">
          {studentBilling && (
            <Link
              to="/planos"
              className="block rounded-xl bg-indigo-50/80 border border-indigo-200/80 p-3 hover:border-indigo-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  {getPlanLabel(studentBilling.plan)}
                </span>
                <span className="text-[11px] font-bold text-indigo-700 underline">Planos</span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 tabular-nums">
                <span>IA: {studentBilling.aiCreditsRemaining} créd.</span>
                <span>Prof.: {studentBilling.humanCreditsRemaining} créd.</span>
              </div>
            </Link>
          )}

          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 hover:border-indigo-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Avatar
              src={currentUser?.photoURL || userProfile?.avatarUrl}
              name={userProfile?.name}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {userProfile?.name || 'Usuário'}
              </p>
              <p className="text-xs font-medium text-slate-500 truncate">
                {roleMeta?.label || ''}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={logOut}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {studentBilling && (
          <div className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/90 px-4 py-2 flex items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <span className="font-bold text-indigo-700 truncate inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {getPlanLabel(studentBilling.plan)}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                IA {studentBilling.aiCreditsRemaining} · Prof. {studentBilling.humanCreditsRemaining}
              </span>
            </div>
            <Link
              to="/planos"
              className="shrink-0 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Planos
            </Link>
          </div>
        )}
        <div className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-8">
          <Outlet />
        </div>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Navegação mobile"
          className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xs border-t border-slate-200/90 z-40 px-1 pb-safe print:hidden"
        >
          <div className="flex justify-around items-center h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center flex-1 min-w-0 h-full px-1 gap-1 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active ? 'text-indigo-600' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-semibold truncate max-w-full">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </main>
    </div>
  );
}
