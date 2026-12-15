import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import type { UserRole } from '../types';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Settings, User, Edit3, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from './Toast';
import { ROLE_META } from '../lib/design/tokens';

const ROLE_OPTIONS: Array<{ role: UserRole; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { role: 'student', label: ROLE_META.student.label, icon: User },
  { role: 'corrector', label: ROLE_META.corrector.label, icon: Edit3 },
  { role: 'admin', label: 'Admin', icon: ShieldAlert },
];

function isDevAdminEligible(email: string | null | undefined, role: UserRole | undefined): boolean {
  if (role === 'admin') {
    try {
      window.sessionStorage.setItem('enem_dev_role_switcher', '1');
    } catch {
      // Ignore storage error
    }
    return true;
  }
  const normalized = (email || '').trim().toLowerCase();
  const configured = ((import.meta.env.VITE_ADMIN_EMAILS as string | undefined) || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (normalized && configured.includes(normalized)) return true;
  try {
    return window.sessionStorage.getItem('enem_dev_role_switcher') === '1';
  } catch {
    return false;
  }
}

export default function RoleSwitcher() {
  const { userProfile, currentUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  if (!import.meta.env.DEV || !currentUser || !isDevAdminEligible(currentUser.email, userProfile?.role)) {
    return null;
  }

  const handleRoleChange = async (newRole: UserRole) => {
    if (!userProfile || userProfile.role === newRole) return;

    setIsUpdating(true);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        role: newRole,
      });

      if (newRole === 'student') navigate('/student');
      if (newRole === 'corrector') navigate('/corrector');
      if (newRole === 'admin') navigate('/admin');

      setIsOpen(false);
    } catch (error) {
      console.error('Error updating role:', error);
      showToast('Erro ao atualizar papel de teste.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-5 z-40 print:hidden"
    >
      {isOpen && (
        <div
          role="menu"
          aria-label="Alternar papel de teste"
          className="absolute bottom-14 right-0 bg-white rounded-2xl shadow-xl border border-slate-200 p-2.5 w-48 mb-2"
        >
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2.5 pt-1">
            Testar como
          </p>
          <div className="space-y-1">
            {ROLE_OPTIONS.map(({ role, label, icon: Icon }) => {
              const active = userProfile?.role === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="menuitem"
                  onClick={() => handleRoleChange(role)}
                  disabled={isUpdating}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Alternar papel de teste"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title="Mudar papel de teste"
        className={`flex items-center justify-center w-11 h-11 rounded-full shadow-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
          isOpen
            ? 'bg-indigo-600 text-white border border-indigo-600'
            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
        }`}
      >
        <Settings className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
}
