import React, { useState } from 'react';
import { useAuth } from '../AuthContext';
import type { UserRole } from '../types';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Settings, User, Edit3, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from './Toast';

export default function RoleSwitcher() {
  const { userProfile, currentUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  if (!import.meta.env.DEV || !currentUser || currentUser.email !== 'diegolindolfo100@gmail.com') {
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
    <div className="fixed bottom-20 md:bottom-6 left-4 z-50 print:hidden">
      {isOpen && (
        <div className="absolute bottom-14 left-0 bg-white rounded-xl shadow-2xl border border-gray-200 p-3 w-48 mb-2">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-2">
            Testar como:
          </div>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleRoleChange('student')}
              disabled={isUpdating}
              className={`w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                userProfile?.role === 'student'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <User className="w-4 h-4 mr-2" />
              Aluno
            </button>
            <button
              type="button"
              onClick={() => handleRoleChange('corrector')}
              disabled={isUpdating}
              className={`w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                userProfile?.role === 'corrector'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <Edit3 className="w-4 h-4 mr-2" />
              Corretor
            </button>
            <button
              type="button"
              onClick={() => handleRoleChange('admin')}
              disabled={isUpdating}
              className={`w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                userProfile?.role === 'admin'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <ShieldAlert className="w-4 h-4 mr-2" />
              Admin
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Alternar papel de teste"
        className={`flex items-center justify-center w-12 h-12 rounded-full shadow-lg transition-colors ${
          isOpen
            ? 'bg-gray-800 text-white'
            : 'bg-white text-gray-800 border border-gray-200 hover:bg-gray-50'
        }`}
        title="Mudar papel de teste"
      >
        <Settings className="w-6 h-6" />
      </button>
    </div>
  );
}
