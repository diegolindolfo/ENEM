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
  Settings,
  Users
} from 'lucide-react';
import { logOut } from '../firebase';
import { useAuth } from '../AuthContext';

export default function AppLayout() {
  const location = useLocation();
  const { userProfile } = useAuth();
  
  const getNavItems = () => {
    if (!userProfile) return [];

    switch (userProfile.role) {
      case 'student':
        return [
          { path: '/student', icon: Home, label: 'Início', exact: true },
          { path: '/student/essays', icon: FileText, label: 'Redações', exact: false },
          { path: '/student/study', icon: BookOpen, label: 'Estudar', exact: false },
          { path: '/student/evolution', icon: TrendingUp, label: 'Evolução', exact: false },
          { path: '/student/profile', icon: User, label: 'Perfil', exact: false },
        ];
      case 'corrector':
        return [
          { path: '/corrector', icon: ClipboardList, label: 'Fila', exact: true },
          { path: '/corrector/history', icon: FileText, label: 'Histórico', exact: false },
          { path: '/student/profile', icon: User, label: 'Perfil', exact: false },
        ];
      case 'admin':
        return [
          { path: '/admin', icon: LayoutDashboard, label: 'Painel', exact: true },
          { path: '/admin/themes', icon: BookOpen, label: 'Temas', exact: false },
          { path: '/admin/users', icon: Users, label: 'Usuários', exact: false },
          { path: '/student/profile', icon: User, label: 'Perfil', exact: false },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();

  const isActive = (item: any) => {
    if (item.exact) return location.pathname === item.path;
    // Special case for essays and corrections
    if (item.path === '/student/essays' && location.pathname.includes('/student/essay/')) return true;
    if (item.path === '/corrector' && location.pathname.includes('/corrector/grade/')) return true;
    return location.pathname.startsWith(item.path);
  };

  const getRoleLabel = () => {
    switch (userProfile?.role) {
      case 'student': return 'Aluno Pro';
      case 'corrector': return 'Corretor';
      case 'admin': return 'Coordenação';
      default: return '';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 bg-white border-r border-gray-200 flex-col sticky top-0 h-screen z-50">
        <div className="p-6 border-b border-gray-100">
          <Link to="/" className="flex items-center space-x-2 group">
            <div className="bg-indigo-600 p-1.5 rounded-lg group-hover:scale-110 transition-transform">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-black text-gray-900 tracking-tight">Enem AI</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-bold transition-all ${
                  active 
                    ? 'bg-indigo-50 text-indigo-600 shadow-sm' 
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'fill-indigo-50' : ''}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="bg-gray-50 rounded-2xl p-4 mb-4 flex items-center space-x-3">
            <div className="bg-indigo-100 w-10 h-10 rounded-full flex items-center justify-center shrink-0">
              <span className="text-sm font-black text-indigo-600">
                {userProfile?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{userProfile?.name}</p>
              <p className="text-[10px] text-gray-400 uppercase font-black tracking-widest">{getRoleLabel()}</p>
            </div>
          </div>
          <button 
            onClick={logOut}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-2xl font-bold text-red-500 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        <div className="flex-1 pb-20 md:pb-0">
          <div className="max-w-6xl mx-auto w-full">
            <Outlet />
          </div>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 px-2 pb-safe">
          <div className="flex justify-around items-center h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
                    active ? 'text-indigo-600' : 'text-gray-400'
                  }`}
                >
                  <Icon className={`h-6 w-6 ${active ? 'fill-indigo-50' : ''}`} />
                  <span className="text-[10px] font-bold">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </main>
    </div>
  );
}
