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
  Compass,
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
          { path: '/student/trilhas', icon: Compass, label: 'Trilhas', exact: false },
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
  const bottomNavItems =
    userProfile?.role === 'student'
      ? navItems.filter((item) => item.path !== '/profile')
      : navItems;

  const isActive = (item: { path: string; exact: boolean }) => {
    if (item.path === '/student/essays' && location.pathname.includes('/student/essay/')) return true;
    if (item.path === '/student/study' && location.pathname.startsWith('/student/repertoire')) return true;
    if (item.path === '/corrector' && location.pathname.includes('/corrector/grade/')) return true;
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const roleMeta = userProfile?.role ? ROLE_META[userProfile.role] : null;
  const studentBilling =
    userProfile?.role === 'student' ? resolveClientBilling(userProfile.billing) : null;
  const studentPlanLabel = studentBilling
    ? (studentBilling.plan as string) === 'combo_30d' ||
      (studentBilling.plan === 'ai_30d' && studentBilling.humanCreditsRemaining > 0)
      ? 'Com Professor (30 dias)'
      : getPlanLabel(studentBilling.plan)
    : '';
  const mobilePlanLabel = studentBilling
    ? (studentBilling.plan as string) === 'combo_30d' ||
      (studentBilling.plan === 'ai_30d' && studentBilling.humanCreditsRemaining > 0)
      ? 'Com Prof.'
      : studentBilling.plan === 'ai_annual'
      ? 'Anual'
      : studentBilling.plan === 'ai_30d'
      ? 'Prática'
      : 'Grátis'
    : '';
  const roleHomePath =
    userProfile?.role === 'admin'
      ? '/admin'
      : userProfile?.role === 'corrector'
      ? '/corrector'
      : userProfile?.role === 'student'
      ? '/student'
      : '/';

  const isImmersiveMobile =
    location.pathname.startsWith('/student/new-essay') ||
    /^\/student\/trilhas\/[^/]+/.test(location.pathname);

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-white border-r border-slate-200/80 flex-col sticky top-0 h-screen z-30 shrink-0 print:hidden">
        <div className="px-6 py-5 border-b border-slate-200/80">
          <BrandLogo to={roleHomePath} />
        </div>

        <nav aria-label="Navegação principal" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-r-xl border-l-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                  active
                    ? 'border-[#1d4ed8] bg-[#eff6ff]/80 text-[#1d4ed8] font-semibold'
                    : 'border-transparent text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#1d4ed8]' : 'text-slate-500'}`}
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
              className="block rounded-xl bg-[#f1f4f9] p-3.5 hover:bg-blue-50/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              <div className="flex items-center gap-1.5 min-w-0 mb-1.5 text-[13px] font-semibold text-[#1d4ed8]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{studentPlanLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-slate-700 tabular-nums">
                <span>
                  IA {studentBilling.aiCreditsRemaining} · Prof. {studentBilling.humanCreditsRemaining}
                </span>
                <span className="font-semibold text-[#1d4ed8] shrink-0">Planos →</span>
              </div>
            </Link>
          )}

          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-100/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
          >
            <Avatar
              src={userProfile?.avatarUrl || currentUser?.photoURL}
              name={userProfile?.name}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {userProfile?.name || 'Usuário'}
              </p>
              <p className="text-[13px] text-slate-600 truncate">
                {roleMeta?.label || ''}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={logOut}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[14px] font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {studentBilling && !isImmersiveMobile && (
          <div className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-3 py-1.5 flex items-center justify-between gap-2 print:hidden">
            <Link
              to={roleHomePath}
              aria-label="Disserte · Página inicial"
              className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
            >
              <BrandLogo size="sm" showWordmark={false} />
            </Link>
            <div className="flex items-center gap-2">
              <Link
                to="/planos"
                aria-label={`Plano ${mobilePlanLabel}: ${studentBilling.aiCreditsRemaining} créditos de IA e ${studentBilling.humanCreditsRemaining} com professor. Ver planos`}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-full bg-[#eff6ff] border border-blue-200/80 px-3.5 text-[13px] font-semibold text-[#1d4ed8] tabular-nums hover:bg-blue-100/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  IA {studentBilling.aiCreditsRemaining} · Prof. {studentBilling.humanCreditsRemaining}
                </span>
              </Link>
              <Link
                to="/profile"
                aria-label="Perfil e sair"
                title="Perfil e sair"
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
              >
                <Avatar
                  src={userProfile?.avatarUrl || currentUser?.photoURL}
                  name={userProfile?.name}
                  size="sm"
                />
              </Link>
            </div>
          </div>
        )}
        <div
          className={`flex-1 ${
            isImmersiveMobile
              ? 'pb-6'
              : 'pb-[calc(5rem+env(safe-area-inset-bottom,0px))]'
          } md:pb-8`}
        >
          <Outlet />
        </div>

        {/* Mobile Bottom Navigation */}
        {!isImmersiveMobile && (
          <nav
            aria-label="Navegação mobile"
            className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xs border-t border-slate-200/80 z-40 px-1 pb-safe print:hidden"
          >
            <div className="flex justify-around items-center h-16">
              {bottomNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center flex-1 min-w-0 h-full px-1 gap-1 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                      active ? 'text-[#1d4ed8] font-semibold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="text-[12px] font-medium truncate max-w-full">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}
