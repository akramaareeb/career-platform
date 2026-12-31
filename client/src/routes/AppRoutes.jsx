import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import { Landing, About, HowItWorks } from '../pages/public';
import { Login, Register, ForgotPassword, ResetPassword, VerifyEmail } from '../pages/auth/AuthPages';
import Dashboard from '../pages/dashboard/Dashboard';
import Profile from '../pages/dashboard/Profile';
import ResumeStudio from '../pages/resume/ResumeStudio';
import Jobs from '../pages/jobs/Jobs';
import Roadmap from '../pages/roadmap/Roadmap';
import Interview from '../pages/interview/Interview';
import Mentor from '../pages/mentor/Mentor';
import Challenge from '../pages/challenge/Challenge';
import Assessment from '../pages/assessment/Assessment';
import Employer from '../pages/employer/Employer';
import Admin from '../pages/admin/Admin';
import Notifications from '../pages/notifications/Notifications';
import Settings from '../pages/settings/Settings';
import { useAuth } from '../context/AuthContext';

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="px-4 py-16 text-center text-slate2">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Landing />} />
        <Route path="about" element={<About />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password/:token" element={<ResetPassword />} />
        <Route path="verify-email/:token" element={<VerifyEmail />} />
        <Route path="dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="profile" element={<Protected><Profile /></Protected>} />
        <Route path="resume" element={<Protected><ResumeStudio /></Protected>} />
        <Route path="jobs" element={<Protected><Jobs /></Protected>} />
        <Route path="roadmap" element={<Protected><Roadmap /></Protected>} />
        <Route path="interview" element={<Protected><Interview /></Protected>} />
        <Route path="mentor" element={<Protected><Mentor /></Protected>} />
        <Route path="challenge" element={<Protected><Challenge /></Protected>} />
        <Route path="assessment" element={<Protected><Assessment /></Protected>} />
        <Route path="employer" element={<Protected><Employer /></Protected>} />
        <Route path="admin" element={<Protected><Admin /></Protected>} />
        <Route path="notifications" element={<Protected><Notifications /></Protected>} />
        <Route path="settings" element={<Protected><Settings /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
