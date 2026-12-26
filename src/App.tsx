import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { AuthProvider, useAuth } from './AuthContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingState } from './components/ui/States';
import { Card } from './components/ui/Card';
import { BrandLogo } from './components/ui/BrandLogo';
import { buttonStyles } from './lib/design/styles';

const AppLayout = lazy(() => import('./components/AppLayout'));
const RoleSwitcher = lazy(() => import('./components/RoleSwitcher'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const Login = lazy(() => import('./pages/Login'));
const Profile = lazy(() => import('./pages/Profile'));
const Terms = lazy(() => import('./pages/Terms'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Pricing = lazy(() => import('./pages/Pricing'));
const PublicEvolution = lazy(() => import('./pages/PublicEvolution'));
const PublicThemes = lazy(() => import('./pages/PublicThemes'));
const PublicThemeDetail = lazy(() => import('./pages/PublicThemeDetail'));
const StudentDashboard = lazy(() => import('./pages/student/Dashboard'));
const EssaysHistory = lazy(() => import('./pages/student/EssaysHistory'));
const NewEssay = lazy(() => import('./pages/student/NewEssay'));
const ViewEssay = lazy(() => import('./pages/student/ViewEssay'));
const Study = lazy(() => import('./pages/student/Study'));
const Evolution = lazy(() => import('./pages/student/Evolution'));
const Repertoire = lazy(() => import('./pages/student/Repertoire'));
const Trails = lazy(() => import('./pages/student/Trails'));
const CorrectorDashboard = lazy(() => import('./pages/corrector/Dashboard'));
const GradeEssay = lazy(() => import('./pages/corrector/GradeEssay'));
const CorrectorHistory = lazy(() => import('./pages/corrector/History'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminThemes = lazy(() => import('./pages/admin/Themes'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminOperations = lazy(() => import('./pages/admin/Operations'));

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
    <main className="min-h-screen bg-[#f7f8fa] flex flex-col items-center justify-center p-6">
      <div className="mb-8">
        <BrandLogo to="/" />
      </div>
      <Card padding="lg" className="max-w-md w-full text-center">
        <p className="text-5xl font-black tracking-tight text-[#1d4ed8] tabular-nums mb-2">404</p>
        <h1 className="font-serif text-2xl font-semibold tracking-[-0.025em] text-slate-900 mb-2">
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
        <Router>
          <AuthProvider>
            {import.meta.env.DEV && (
              <Suspense fallback={null}>
                <RoleSwitcher />
              </Suspense>
            )}
            <Suspense fallback={<LoadingState fullScreen label="Carregando página..." />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/planos" element={<Pricing />} />
                <Route path="/temas" element={<PublicThemes />} />
                <Route path="/temas/:slug" element={<PublicThemeDetail />} />
                <Route path="/termos" element={<Terms />} />
                <Route path="/privacidade" element={<Privacy />} />
                <Route path="/evolucao/:token" element={<PublicEvolution />} />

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
                  <Route path="trilhas" element={<Trails />} />
                  <Route path="trilhas/:trailId" element={<Trails />} />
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
                  <Route path="operations" element={<AdminOperations />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </Router>
      </ToastProvider>
    </ErrorBoundary>
  );
}
