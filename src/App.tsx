import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import StudentDashboard from './pages/student/Dashboard';
import EssaysHistory from './pages/student/EssaysHistory';
import NewEssay from './pages/student/NewEssay';
import ViewEssay from './pages/student/ViewEssay';
import Profile from './pages/student/Profile';
import Study from './pages/student/Study';
import Evolution from './pages/student/Evolution';
import Repertoire from './pages/student/Repertoire';
import CorrectorDashboard from './pages/corrector/Dashboard';
import GradeEssay from './pages/corrector/GradeEssay';
import AdminDashboard from './pages/admin/Dashboard';
import AdminThemes from './pages/admin/Themes';
import StudentLayout from './components/StudentLayout';
import RoleSwitcher from './components/RoleSwitcher';

const ProtectedRoute = ({ children, allowedRoles }: { children: React.ReactNode, allowedRoles: string[] }) => {
  const { currentUser, userProfile, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  }

  if (!currentUser || !userProfile) {
    return <Navigate to="/login" />;
  }

  if (!allowedRoles.includes(userProfile.role)) {
    // Redirect based on role
    if (userProfile.role === 'student') return <Navigate to="/student" />;
    if (userProfile.role === 'corrector') return <Navigate to="/corrector" />;
    if (userProfile.role === 'admin') return <Navigate to="/admin" />;
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <RoleSwitcher />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          
          {/* Student Routes with Mobile-First Layout */}
          <Route path="/student" element={
            <ProtectedRoute allowedRoles={['student', 'admin']}>
              <StudentLayout />
            </ProtectedRoute>
          }>
            <Route index element={<StudentDashboard />} />
            <Route path="essays" element={<EssaysHistory />} />
            <Route path="new-essay" element={<NewEssay />} />
            <Route path="essay/:id" element={<ViewEssay />} />
            <Route path="study" element={<Study />} />
            <Route path="evolution" element={<Evolution />} />
            <Route path="repertoire" element={<Repertoire />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          {/* Corrector Routes */}
          <Route path="/corrector" element={
            <ProtectedRoute allowedRoles={['corrector', 'admin']}>
              <CorrectorDashboard />
            </ProtectedRoute>
          } />
          <Route path="/corrector/grade/:id" element={
            <ProtectedRoute allowedRoles={['corrector', 'admin']}>
              <GradeEssay />
            </ProtectedRoute>
          } />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin/themes" element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminThemes />
            </ProtectedRoute>
          } />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
