import React from 'react';
import { useAuth } from '../../AuthContext';
import { logOut } from '../../firebase';
import { User, Settings, Bell, Book, Target, LogOut, ChevronRight } from 'lucide-react';

export default function Profile() {
  const { userProfile, currentUser } = useAuth();

  return (
    <div className="bg-gray-50 min-h-screen pb-20">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">Meu Perfil</h1>
      </div>

      <div className="p-4 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Info Card */}
          <div className="lg:col-span-1 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col items-center text-center space-y-4">
            <div className="bg-indigo-100 w-24 h-24 rounded-full flex items-center justify-center shrink-0">
              <span className="text-4xl font-black text-indigo-600">
                {userProfile?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-gray-900 truncate">{userProfile?.name}</h2>
              <p className="text-sm text-gray-500 truncate">{currentUser?.email}</p>
              <div className="mt-3 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 uppercase tracking-wider">
                Plano Pro
              </div>
            </div>
            <button 
              onClick={logOut}
              className="w-full bg-red-50 text-red-600 rounded-2xl p-3 font-bold flex items-center justify-center space-x-2 hover:bg-red-100 transition"
            >
              <LogOut className="w-5 h-5" />
              <span>Sair</span>
            </button>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {/* Academic Goals */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">Metas Acadêmicas</h3>
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 border-b border-gray-50 flex items-center justify-between hover:bg-gray-50 transition cursor-pointer">
                  <div className="flex items-center space-x-3">
                    <div className="bg-blue-50 p-2 rounded-xl text-blue-600">
                      <Target className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900">Curso dos Sonhos</p>
                      <p className="text-xs text-gray-500">Medicina</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300" />
                </div>
                <div className="p-4 flex items-center justify-between hover:bg-gray-50 transition cursor-pointer">
                  <div className="flex items-center space-x-3">
                    <div className="bg-purple-50 p-2 rounded-xl text-purple-600">
                      <Book className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900">Nota Meta no ENEM</p>
                      <p className="text-xs text-gray-500">900+ pontos</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300" />
                </div>
              </div>
            </div>

            {/* Preferences */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3 px-1">Configurações</h3>
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-4 border-b border-gray-50 flex items-center justify-between hover:bg-gray-50 transition cursor-pointer">
                  <div className="flex items-center space-x-3">
                    <div className="bg-gray-50 p-2 rounded-xl text-gray-600">
                      <Bell className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-gray-900">Notificações</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300" />
                </div>
                <div className="p-4 flex items-center justify-between hover:bg-gray-50 transition cursor-pointer">
                  <div className="flex items-center space-x-3">
                    <div className="bg-gray-50 p-2 rounded-xl text-gray-600">
                      <Settings className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-gray-900">Preferências da Conta</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
