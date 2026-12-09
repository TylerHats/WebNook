import React, { Component, Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandingProvider, useBranding } from './context/BrandingContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { ToastProvider } from './context/ToastContext';
import { PWAProvider } from './context/PWAContext';
import { Navbar } from './components/ui/Navbar';
import { TermsAcceptanceGate } from './components/ui/TermsAcceptanceGate';
import { Sparkles } from 'lucide-react';

const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const NookViewPage = lazy(() => import('./pages/NookViewPage').then(m => ({ default: m.NookViewPage })));
const NookCustomizerPage = lazy(() => import('./pages/NookCustomizerPage').then(m => ({ default: m.NookCustomizerPage })));
const LoginPage = lazy(() => import('./pages/AuthPages').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then(m => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then(m => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then(m => ({ default: m.ResetPasswordPage })));
const AccountSettingsPage = lazy(() => import('./pages/AccountSettingsPage').then(m => ({ default: m.AccountSettingsPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const SetupWizardPage = lazy(() => import('./pages/SetupWizardPage').then(m => ({ default: m.SetupWizardPage })));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then(m => ({ default: m.VerifyEmailPage })));
const UserOnboardingPage = lazy(() => import('./pages/UserOnboardingPage').then(m => ({ default: m.UserOnboardingPage })));
const FriendsPage = lazy(() => import('./pages/FriendsPage').then(m => ({ default: m.FriendsPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then(m => ({ default: m.MessagesPage })));
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })));
const BulletinsPage = lazy(() => import('./pages/BulletinsPage').then(m => ({ default: m.BulletinsPage })));
const MediaLibraryPage = lazy(() => import('./pages/MediaLibraryPage').then(m => ({ default: m.MediaLibraryPage })));

class ErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error) {
    console.error('Unhandled UI ErrorBoundary:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card" style={{ maxWidth: '480px', margin: '5rem auto', padding: '2.5rem', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '0.75rem' }}>Something went wrong</h2>
          <p style={{ opacity: 0.78, marginBottom: '1.5rem' }}>
            An unexpected rendering error occurred. Refreshing the page usually fixes this.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const DocumentTitleHandler: React.FC = () => {
  const location = useLocation();
  const { appName } = useBranding();

  useEffect(() => {
    const p = location.pathname;
    if (p === '/') {
      document.title = `${appName} - Social Platform`;
    } else if (p === '/messages') {
      document.title = `Messages | ${appName}`;
    } else if (p === '/friends') {
      document.title = `Friends | ${appName}`;
    } else if (p === '/bulletins') {
      document.title = `Bulletins | ${appName}`;
    } else if (p === '/media') {
      document.title = `Media Library | ${appName}`;
    } else if (p === '/customize') {
      document.title = `Customizer | ${appName}`;
    } else if (p === '/settings') {
      document.title = `Settings | ${appName}`;
    } else if (p === '/admin') {
      document.title = `Admin | ${appName}`;
    } else if (p === '/login') {
      document.title = `Login | ${appName}`;
    } else if (p === '/register') {
      document.title = `Sign Up | ${appName}`;
    } else if (p === '/forgot-password') {
      document.title = `Forgot Password | ${appName}`;
    } else if (p === '/reset-password') {
      document.title = `Reset Password | ${appName}`;
    } else if (p === '/terms') {
      document.title = `Terms & Conditions | ${appName}`;
    } else if (p === '/privacy') {
      document.title = `Privacy Policy | ${appName}`;
    } else if (p === '/verify-email') {
      document.title = `Verify Email | ${appName}`;
    } else if (p === '/onboarding') {
      document.title = `Onboarding | ${appName}`;
    } else if (p === '/setup') {
      document.title = `Setup | ${appName}`;
    }
  }, [location.pathname, appName]);

  return null;
};

const AppRoutes: React.FC = () => {
  const [setupCompleted, setSetupCompleted] = useState<boolean | null>(null);
  const location = useLocation();
  const { user, isLoading: authLoading } = useAuth();

  useEffect(() => {
    if (setupCompleted === true) return;
    fetch('/api/setup/status')
      .then(res => res.json())
      .then(data => {
        setSetupCompleted(Boolean(data.setup_completed));
      })
      .catch(() => setSetupCompleted(true));
  }, [location.pathname, setupCompleted]);

  if (setupCompleted === null || authLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem', opacity: 0.7 }}>
        <Sparkles size={36} className="animate-spin" style={{ margin: '0 auto 1rem' }} />
        <p>Initializing...</p>
      </div>
    );
  }

  // If initial setup wizard has not been completed, redirect to /setup
  if (!setupCompleted && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />;
  }

  const blockedByTerms = Boolean(user && user.requires_terms_acceptance);

  // If user is logged in but email is not verified, restrict customizer & onboarding access
  if (!blockedByTerms && user && !user.is_email_verified && (location.pathname === '/customize' || location.pathname === '/onboarding')) {
    return <Navigate to="/verify-email" replace />;
  }

  // If user is logged in and email verified but hasn't completed onboarding wizard
  if (!blockedByTerms && user && user.is_email_verified && !user.onboarding_completed && (location.pathname === '/customize' || location.pathname === `/nook/${user.username}`)) {
    return <Navigate to="/onboarding" replace />;
  }

  const showFooter = location.pathname !== '/setup' && location.pathname !== '/messages' && !blockedByTerms;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <DocumentTitleHandler />
      {location.pathname !== '/setup' && <Navbar />}
      {blockedByTerms ? (
        <main style={{ flex: 1 }}>
          <TermsAcceptanceGate />
        </main>
      ) : (
        <main style={{ flex: 1 }}>
          <Suspense
            fallback={
              <div style={{ textAlign: 'center', padding: '4rem', opacity: 0.7 }}>
                <Sparkles size={28} className="animate-spin" style={{ margin: '0 auto 0.75rem' }} />
                <p>Loading page...</p>
              </div>
            }
          >
            <Routes>
              <Route path="/setup" element={<SetupWizardPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/onboarding" element={<UserOnboardingPage />} />
              <Route path="/" element={<HomePage />} />
              <Route path="/nook/:username" element={<NookViewPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/friends" element={<FriendsPage />} />
              <Route path="/bulletins" element={<BulletinsPage />} />
              <Route path="/media" element={<MediaLibraryPage />} />
              <Route path="/customize" element={<NookCustomizerPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/terms" element={<LegalPage defaultTab="terms" />} />
              <Route path="/privacy" element={<LegalPage defaultTab="privacy" />} />
              <Route path="/settings" element={<AccountSettingsPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route
                path="*"
                element={
                  <div className="glass-card" style={{ maxWidth: '500px', margin: '5rem auto', padding: '2.5rem', textAlign: 'center' }}>
                    <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>404</h1>
                    <p style={{ opacity: 0.8, marginBottom: '1.5rem' }}>The page you are looking for does not exist.</p>
                    <Link to="/" className="btn-primary" style={{ textDecoration: 'none' }}>Return Home</Link>
                  </div>
                }
              />
            </Routes>
          </Suspense>
        </main>
      )}
      {showFooter && (
        <footer
          style={{
            padding: '1rem 1.5rem',
            textAlign: 'center',
            fontSize: '0.82rem',
            opacity: 0.68,
            borderTop: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            justifyContent: 'center',
            gap: '1rem',
            flexWrap: 'wrap'
          }}
        >
          <Link to="/terms" style={{ color: 'inherit', textDecoration: 'none' }}>Terms & Conditions</Link>
          <span>•</span>
          <Link to="/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>Privacy Policy</Link>
        </footer>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrandingProvider>
      <AuthProvider>
        <RealtimeProvider>
          <PWAProvider>
            <ToastProvider>
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <ErrorBoundary>
                  <AppRoutes />
                </ErrorBoundary>
              </BrowserRouter>
            </ToastProvider>
          </PWAProvider>
        </RealtimeProvider>
      </AuthProvider>
    </BrandingProvider>
  );
};
