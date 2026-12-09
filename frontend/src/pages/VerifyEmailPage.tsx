import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Mail, CheckCircle2, AlertCircle, RefreshCw, ArrowRight, Sparkles } from 'lucide-react';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [status, setStatus] = useState<'verifying' | 'success' | 'already_verified' | 'error' | 'notice'>(
    user?.is_email_verified ? 'already_verified' : token ? 'verifying' : 'notice'
  );
  const [message, setMessage] = useState('');
  const [isResending, setIsResending] = useState(false);
  const verifiedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (user?.is_email_verified) {
      setStatus('already_verified');
      return;
    }

    if (token) {
      if (verifiedTokenRef.current === token) return;
      verifiedTokenRef.current = token;

      fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, { credentials: 'same-origin' })
        .then(async res => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            setStatus('error');
            setMessage(data.error || 'Failed to verify email token.');
            return;
          }
          if (data.already_verified) {
            await refreshUser();
            setStatus('already_verified');
            setMessage(data.message);
          } else {
            await refreshUser();
            setStatus('success');
            setMessage(data.message);
          }
        })
        .catch(() => {
          setStatus('error');
          setMessage('Failed to verify email token. Please try again.');
        });
    } else if (user && !user.is_email_verified) {
      refreshUser();
    }
  }, [token, user?.id]);

  const handleResend = async () => {
    if (!user) {
      showToast('Please log in to resend verification email.', 'error');
      navigate('/login');
      return;
    }

    setIsResending(true);
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, 'success');
      } else {
        showToast(data.error || 'Failed to resend verification email', 'error');
      }
    } catch (e) {
      showToast('Error sending verification email', 'error');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div style={{ minHeight: '90vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div className="nook-panel" style={{ maxWidth: '520px', width: '100%', textAlign: 'center', padding: '2.5rem 1.5rem' }}>
        {status === 'verifying' && (
          <div>
            <Sparkles size={40} className="animate-spin" color="var(--accent-color)" style={{ margin: '0 auto 1rem' }} />
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.5rem' }}>Verifying Email Address</h2>
            <p style={{ opacity: 0.7, fontSize: '0.9rem' }}>Please wait while we confirm your email token...</p>
          </div>
        )}

        {status === 'already_verified' && (
          <div>
            <div style={{ width: '70px', height: '70px', borderRadius: '50%', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
              <CheckCircle2 size={40} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Already Verified! ✨</h2>
            <p style={{ opacity: 0.8, fontSize: '0.95rem', marginBottom: '1.75rem', lineHeight: 1.5 }}>
              {message || 'Your account email address is already verified and confirmed active.'}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {user ? (
                <Link to={user.onboarding_completed ? `/nook/${user.username}` : '/onboarding'} className="btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>{user.onboarding_completed ? `Go to My Nook (@${user.username})` : 'Start Nook Onboarding Wizard'}</span>
                  <ArrowRight size={18} />
                </Link>
              ) : (
                <Link to="/login" className="btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>Sign In to Account</span>
                  <ArrowRight size={18} />
                </Link>
              )}
            </div>
          </div>
        )}

        {status === 'success' && (
          <div>
            <div style={{ width: '70px', height: '70px', borderRadius: '50%', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
              <CheckCircle2 size={40} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Email Verified! 🎉</h2>
            <p style={{ opacity: 0.8, fontSize: '0.95rem', marginBottom: '1.75rem', lineHeight: 1.5 }}>
              {message || 'Your email address has been successfully verified.'}
            </p>
            {user ? (
              <button
                onClick={async () => {
                  await refreshUser();
                  navigate(user.onboarding_completed ? `/nook/${user.username}` : '/onboarding');
                }}
                className="btn-primary"
                style={{ margin: '0 auto', fontSize: '1rem', padding: '0.75rem 1.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <span>{user.onboarding_completed ? 'Go to My Nook' : 'Start Nook Onboarding Wizard'}</span>
                <ArrowRight size={18} />
              </button>
            ) : (
              <Link to="/login" className="btn-primary" style={{ margin: '0 auto', fontSize: '1rem', padding: '0.75rem 1.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>Sign In to Account</span>
                <ArrowRight size={18} />
              </Link>
            )}
          </div>
        )}

        {(status === 'notice' || status === 'error') && (
          <div>
            <div style={{ width: '70px', height: '70px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
              <Mail size={38} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Email Verification Required</h2>
            <p style={{ opacity: 0.8, fontSize: '0.95rem', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              {status === 'error' ? message : `Please check your email inbox${user ? ` (${user.email})` : ''} and click the verification button or link to unlock full Nook features.`}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.5rem' }}>
              <button onClick={handleResend} className="btn-primary" disabled={isResending}>
                <RefreshCw size={16} />
                <span>{isResending ? 'Sending...' : 'Resend Verification Email'}</span>
              </button>
              <Link to="/" className="btn-secondary">Return Home</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
