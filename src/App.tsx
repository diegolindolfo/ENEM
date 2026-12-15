import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { AuthProvider, useAuth } from './AuthContext';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Profile from './pages/Profile';
import StudentDashboard from './pages/student/Dashboard';
import EssaysHistory from './pages/student/EssaysHistory';
import NewEssay from './pages/student/NewEssay';
import ViewEssay from './pages/student/ViewEssay';
import Study from './pages/student/Study';
import Evolution from './pages/student/Evolution';
import Repertoire from './pages/student/Repertoire';
import CorrectorDashboard from './pages/corrector/Dashboard';
import GradeEssay from './pages/corrector/GradeEssay';
import CorrectorHistory from './pages/corrector/History';
import AdminDashboard from './pages/admin/Dashboard';
import AdminThemes from './pages/admin/Themes';
import AdminUsers from './pages/admin/Users';
import AppLayout from './components/AppLayout';
import RoleSwitcher from './components/RoleSwitcher';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingState } from './components/ui/States';
import { Card } from './components/ui/Card';
import { BrandLogo } from './components/ui/BrandLogo';
import { buttonStyles } from './lib/design/styles';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Pricing from './pages/Pricing';

const ProtectedRoute = ({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles: string[];
}) => {
  const { currentUser, userProfile, loading } = useAuth();

  if (loading) {
    return <LoadingState fullScreen label="Carregando sessão..." />;
  }

  if (!currentUser || !userProfile) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(userProfile.role)) {
    if (userProfile.role === 'student') return <Navigate to="/student" replace />;
    if (userProfile.role === 'corrector') return <Navigate to="/corrector" replace />;
    if (userProfile.role === 'admin') return <Navigate to="/admin" replace />;
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

function NotFoundPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
      <div className="mb-8">
        <BrandLogo to="/" />
      </div>
      <Card padding="lg" className="max-w-md w-full text-center">
        <p className="text-5xl font-black tracking-tight text-indigo-600 tabular-nums mb-2">404</p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
          Página não encontrada
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          O endereço acessado não existe ou foi movido para outro local.
        </p>
        <Link to="/" className={buttonStyles({ variant: 'primary', fullWidth: true })}>
          <Home className="w-4 h-4" aria-hidden="true" />
          Voltar ao início
        </Link>
      </Card>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <Router>
            <RoleSwitcher />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/planos" element={<Pricing />} />
              <Route path="/termos" element={<Terms />} />
              <Route path="/privacidade" element={<Privacy />} />

              {/* Shared Profile Route */}
              <Route
                path="/profile"
                element={
                  <ProtectedRoute allowedRoles={['student', 'corrector', 'admin']}>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Profile />} />
              </Route>

              {/* Student Routes */}
              <Route
                path="/student"
                element={
                  <ProtectedRoute allowedRoles={['student', 'admin']}>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentDashboard />} />
                <Route path="essays" element={<EssaysHistory />} />
                <Route path="new-essay" element={<NewEssay />} />
                <Route path="essay/:id" element={<ViewEssay />} />
                <Route path="study" element={<Study />} />
                <Route path="evolution" element={<Evolution />} />
                <Route path="repertoire" element={<Repertoire />} />
                <Route path="profile" element={<Navigate to="/profile" replace />} />
              </Route>

              {/* Corrector Routes */}
              <Route
                path="/corrector"
                element={
                  <ProtectedRoute allowedRoles={['corrector', 'admin']}>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<CorrectorDashboard />} />
                <Route path="grade/:id" element={<GradeEssay />} />
                <Route path="history" element={<CorrectorHistory />} />
              </Route>

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="themes" element={<AdminThemes />} />
                <Route path="users" element={<AdminUsers />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Router>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
