import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePWA } from '../context/PWAContext';
import { useBranding } from '../context/BrandingContext';
import { formatSmartNotificationTime } from '../utils/dateUtils';
import { copyToClipboard } from '../utils/clipboard';
import { startRegistration } from '@simplewebauthn/browser';
import { ShieldCheck, KeyRound, QrCode, User, Save, Trash2, CheckCircle2, Mail, Smile, Upload, Smartphone, Download, AlertTriangle, X, Crop, Info, ExternalLink, GitBranch, Sparkles, Globe, Lock, Monitor, LogOut, HardDrive, Copy } from 'lucide-react';
import { ImageCropModal } from '../components/ui/ImageCropModal';

export const AccountSettingsPage: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const { isInstallable, isStandalone, promptInstall } = usePWA();
  const { appName: brandAppName, logoUrl: brandLogoUrl } = useBranding();
  const navigate = useNavigate();

  const [deleteModalStep, setDeleteModalStep] = useState<0 | 1 | 2>(0);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteTotpCode, setDeleteTotpCode] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [bannerUrl, setBannerUrl] = useState(user?.banner_url || '');
  const [avatarFileName, setAvatarFileName] = useState('');
  const [bannerFileName, setBannerFileName] = useState('');
  const [statusMessage, setStatusMessage] = useState(user?.status_message || '');
  const [statusEmoji, setStatusEmoji] = useState(user?.status_emoji || '');

  // Nook Privacy State
  const [nookVisibility, setNookVisibility] = useState<'public' | 'private' | 'friends'>('private');

  const fetchNookPrivacy = () => {
    if (!user) return;
    fetch('/api/nook/settings/mine', {
      credentials: 'same-origin',
      cache: 'no-store'
    })
      .then(res => res.json())
      .then(data => {
        if (data.nookSettings?.visibility_nook) {
          setNookVisibility(data.nookSettings.visibility_nook as any);
        }
      })
      .catch(err => console.error('Error fetching nook privacy:', err));
  };

  const handleUpdateNookPrivacy = async (newVal: 'public' | 'private') => {
    if (!user) return;
    try {
      const res = await fetch('/api/nook/customization', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ visibility_nook: newVal })
      });
      if (res.ok) {
        setNookVisibility(newVal);
        showToast(`Nook privacy set to ${newVal === 'public' ? 'Public 🌐' : 'Private (Friends Only) 🔒'}!`, 'success');
      } else {
        showToast('Failed to update Nook privacy', 'error');
      }
    } catch (e) {
      showToast('Error updating Nook privacy', 'error');
    }
  };

  // Message reaction preferences
  const [reactionEmojis, setReactionEmojis] = useState<string[]>(['👍', '❤️', '😂', '🔥', '😮', '🎉']);
  const [reactionEmojisText, setReactionEmojisText] = useState<string>('👍, ❤️, 😂, 🔥, 😮, 🎉');
  const [defaultReaction, setDefaultReaction] = useState<string>('❤️');

  // Crop Modal state
  const [cropModal, setCropModal] = useState<{
    isOpen: boolean;
    file: File | string | null;
    title: string;
    aspectRatio: number;
    target: 'avatar' | 'banner';
    isRecrop?: boolean;
  }>({
    isOpen: false,
    file: null,
    title: '',
    aspectRatio: 1,
    target: 'avatar',
    isRecrop: false
  });

  // Email Notifications Preferences state
  const [notifyEmailGuestbook, setNotifyEmailGuestbook] = useState((user as any)?.notify_email_guestbook !== 0);
  const [notifyEmailFriends, setNotifyEmailFriends] = useState((user as any)?.notify_email_friends !== 0);
  const [notifyEmailSystem, setNotifyEmailSystem] = useState((user as any)?.notify_email_system !== 0);
  const [notifyEmailMessages, setNotifyEmailMessages] = useState((user as any)?.notify_email_messages !== 0);

  // TOTP setup state
  const [totpQr, setTotpQr] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpCodeInput, setTotpCodeInput] = useState('');
  const [totpSetupPassword, setTotpSetupPassword] = useState('');
  const [totpSetupCode, setTotpSetupCode] = useState('');
  const [showRotateTotp, setShowRotateTotp] = useState(false);
  const [isSettingUpTotp, setIsSettingUpTotp] = useState(false);
  const [isDisableTotpModalOpen, setIsDisableTotpModalOpen] = useState(false);
  const [disableTotpPassword, setDisableTotpPassword] = useState('');
  const [disableTotpCode, setDisableTotpCode] = useState('');
  const [isDisablingTotp, setIsDisablingTotp] = useState(false);

  // Active sessions state
  const [sessions, setSessions] = useState<any[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // Passkeys list & re-auth state
  const [passkeys, setPasskeys] = useState<any[]>([]);
  const [passkeyPassword, setPasskeyPassword] = useState('');
  const [passkeyTotpCode, setPasskeyTotpCode] = useState('');
  const [pendingDeletePasskeyId, setPendingDeletePasskeyId] = useState<string | null>(null);
  const [deletePasskeyPassword, setDeletePasskeyPassword] = useState('');
  const [deletePasskeyTotpCode, setDeletePasskeyTotpCode] = useState('');

  // About WebNook Modal State
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [aboutInfo, setAboutInfo] = useState<any>(null);
  const [isAboutLoading, setIsAboutLoading] = useState(false);

  const fetchAboutInfo = () => {
    setIsAboutLoading(true);
    fetch('/api/nook/about')
      .then(res => res.json())
      .then(data => {
        setAboutInfo(data);
        setIsAboutLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsAboutLoading(false);
      });
  };

  useEffect(() => {
    if (user) {
      fetchPasskeys();
      fetchNookPrivacy();
      fetchSessions();
    }
    if ((user as any)?.reaction_picker_json) {
      try {
        const parsed = typeof (user as any).reaction_picker_json === 'string'
          ? JSON.parse((user as any).reaction_picker_json)
          : (user as any).reaction_picker_json;
        if (Array.isArray(parsed) && parsed.length > 0) {
          setReactionEmojis(parsed);
          setReactionEmojisText(parsed.join(', '));
        }
      } catch (e) {}
    }
    if ((user as any)?.default_reaction) {
      setDefaultReaction((user as any).default_reaction);
    }
  }, [user?.id]);

  const fetchSessions = async () => {
    if (!user) return;
    setIsLoadingSessions(true);
    try {
      const res = await fetch('/api/auth/sessions', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(Array.isArray(data.sessions) ? data.sessions : []);
      }
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const handleRevokeSession = async (jti: string, isCurrent?: boolean) => {
    try {
      const res = await fetch(`/api/auth/sessions/${encodeURIComponent(jti)}`, {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data.revoked_current || isCurrent) {
          showToast('Current session signed out.', 'info');
          await logout();
          navigate('/login');
          return;
        }
        showToast(data.message || 'Session revoked.', 'success');
        fetchSessions();
      } else {
        showToast(data.error || 'Failed to revoke session', 'error');
      }
    } catch {
      showToast('Error revoking session', 'error');
    }
  };

  const handleRevokeAllSessions = async (includeCurrent: boolean) => {
    try {
      const res = await fetch('/api/auth/sessions/revoke-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ include_current: includeCurrent })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data.signed_out_current || includeCurrent) {
          showToast('All sessions signed out.', 'info');
          await logout();
          navigate('/login');
          return;
        }
        showToast(data.message || 'Other sessions signed out.', 'success');
        fetchSessions();
      } else {
        showToast(data.error || 'Failed to revoke sessions', 'error');
      }
    } catch {
      showToast('Error revoking sessions', 'error');
    }
  };

  const handleSaveReactionPreferences = async () => {
    if (!user) return;
    const parsedFromText = reactionEmojisText.split(',').map(s => s.trim()).filter(Boolean);
    const finalEmojis = parsedFromText.length > 0 ? parsedFromText : reactionEmojis;
    try {
      const res = await fetch('/api/messages/reaction-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          reaction_picker_json: finalEmojis,
          default_reaction: defaultReaction
        })
      });
      if (res.ok) {
        setReactionEmojis(finalEmojis);
        setReactionEmojisText(finalEmojis.join(', '));
        showToast('Reaction preferences saved!', 'success');
        refreshUser();
      } else {
        showToast('Failed to save reaction preferences', 'error');
      }
    } catch (e) {
      showToast('Error saving reaction preferences', 'error');
    }
  };

  const handleSaveNotificationPreferences = async () => {
    if (!user) return;
    try {
      const res = await fetch('/api/nook/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          notify_email_guestbook: notifyEmailGuestbook,
          notify_email_friends: notifyEmailFriends,
          notify_email_system: notifyEmailSystem,
          notify_email_messages: notifyEmailMessages
        })
      });
      if (res.ok) {
        showToast('Email notification preferences saved!', 'success');
        refreshUser();
      } else {
        showToast('Failed to save email preferences', 'error');
      }
    } catch (e) {
      showToast('Error updating notification preferences', 'error');
    }
  };

  const fetchPasskeys = () => {
    fetch('/api/mfa/passkeys', {
      credentials: 'same-origin',
      cache: 'no-store'
    })
      .then(res => res.json())
      .then(data => {
        if (data.passkeys) setPasskeys(data.passkeys);
      })
      .catch(err => console.error(err));
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Preserve existing uploaded avatar/banner if inputs are left blank
    const finalAvatar = avatarUrl.trim() !== '' ? avatarUrl.trim() : (user?.avatar_url || '');
    const finalBanner = bannerUrl.trim() !== '' ? bannerUrl.trim() : (user?.banner_url || '');

    try {
      const res = await fetch('/api/nook/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          display_name: displayName,
          bio,
          avatar_url: finalAvatar,
          banner_url: finalBanner,
          status_message: statusMessage,
          status_emoji: statusEmoji
        })
      });

      if (res.ok) {
        showToast('Profile info updated!', 'success');
        refreshUser();
      } else {
        showToast('Failed to update profile', 'error');
      }
    } catch (e) {
      showToast('Error updating profile', 'error');
    }
  };

  // Setup TOTP
  const handleSetupTotp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;
    if (!totpSetupPassword) {
      showToast('Enter your current account password to set up TOTP 2FA.', 'error');
      return;
    }
    if (user?.is_totp_enabled && !totpSetupCode.trim()) {
      showToast('Enter your current 6-digit authenticator code to rotate your TOTP secret.', 'error');
      return;
    }
    setIsSettingUpTotp(true);
    try {
      const res = await fetch('/api/mfa/totp/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          password: totpSetupPassword,
          totp_code: totpSetupCode.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok) {
        setTotpQr(data.qrDataUrl);
        setTotpSecret(data.secret);
        setTotpSetupPassword('');
        setTotpSetupCode('');
      } else {
        showToast(data.error || 'Failed to initialize TOTP', 'error');
      }
    } catch (e) {
      showToast('Failed to initialize TOTP', 'error');
    } finally {
      setIsSettingUpTotp(false);
    }
  };

  const handleVerifyTotp = async () => {
    if (!user || !totpCodeInput) return;
    try {
      const res = await fetch('/api/mfa/totp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ token: totpCodeInput })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast('TOTP 2FA enabled!', 'success');
        setTotpQr(null);
        setTotpSecret(null);
        setTotpCodeInput('');
        setShowRotateTotp(false);
        refreshUser();
      } else {
        showToast(data.error || 'Invalid TOTP token', 'error');
      }
    } catch (e) {
      showToast('Error verifying TOTP token', 'error');
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!disableTotpPassword || !disableTotpCode.trim()) {
      showToast('Enter BOTH your password and your current 6-digit authenticator code to disable 2FA.', 'error');
      return;
    }
    setIsDisablingTotp(true);
    try {
      const res = await fetch('/api/mfa/totp/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          password: disableTotpPassword,
          totp_code: disableTotpCode.trim()
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'TOTP 2FA disabled', 'info');
        setIsDisableTotpModalOpen(false);
        setDisableTotpPassword('');
        setDisableTotpCode('');
        await refreshUser();
      } else {
        showToast(data.error || 'Failed to disable TOTP 2FA', 'error');
      }
    } catch {
      showToast('Error disabling TOTP 2FA', 'error');
    } finally {
      setIsDisablingTotp(false);
    }
  };

  // Register Passkey WebAuthn
  const handleRegisterPasskey = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user) return;
    if (!passkeyPassword) {
      showToast('Enter your current password to register a passkey.', 'error');
      return;
    }
    if (user.is_totp_enabled && !passkeyTotpCode.trim()) {
      showToast('Enter your current 6-digit authenticator code.', 'error');
      return;
    }
    try {
      const optRes = await fetch('/api/mfa/passkey/register-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          password: passkeyPassword,
          totp_code: passkeyTotpCode.trim() || undefined
        })
      });
      const options = await optRes.json().catch(() => ({}));
      if (!optRes.ok) {
        showToast(options.error || 'Passkey verification failed', 'error');
        return;
      }

      const attResp = await startRegistration({ optionsJSON: options });

      const verifyRes = await fetch('/api/mfa/passkey/register-verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify(attResp)
      });

      const verifyData = await verifyRes.json();
      if (verifyRes.ok && verifyData.verified) {
        showToast('Passkey registered successfully!', 'success');
        setPasskeyPassword('');
        setPasskeyTotpCode('');
        fetchPasskeys();
      } else {
        showToast(verifyData.error || 'Passkey registration failed', 'error');
      }
    } catch (e: any) {
      showToast('Passkey registration cancelled or failed', 'error');
    }
  };

  const handleDeletePasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !pendingDeletePasskeyId) return;
    if (!deletePasskeyPassword) {
      showToast('Enter your current password to remove this passkey.', 'error');
      return;
    }
    if (user.is_totp_enabled && !deletePasskeyTotpCode.trim()) {
      showToast('Enter your current 6-digit authenticator code.', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/mfa/passkeys/${encodeURIComponent(pendingDeletePasskeyId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          password: deletePasskeyPassword,
          totp_code: deletePasskeyTotpCode.trim() || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast('Passkey removed', 'info');
        setPendingDeletePasskeyId(null);
        setDeletePasskeyPassword('');
        setDeletePasskeyTotpCode('');
        fetchPasskeys();
      } else {
        showToast(data.error || 'Failed to remove passkey', 'error');
      }
    } catch (e) {
      showToast('Failed to remove passkey', 'error');
    }
  };

  const [rawAvatarFile, setRawAvatarFile] = useState<File | null>(null);
  const [rawBannerFile, setRawBannerFile] = useState<File | null>(null);

  const handleAvatarFileUpload = async (croppedFile: File | null, originalFile: File | null = null, isRecrop = false) => {
    if (!croppedFile || !user) return;
    const formData = new FormData();
    formData.append('avatar', croppedFile);
    if (originalFile) {
      formData.append('avatar_original', originalFile);
    }
    try {
      const res = await fetch(`/api/nook/upload/avatar?is_recrop=${isRecrop}`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setAvatarUrl(data.avatar_url);
        showToast('Avatar updated successfully!', 'success');
        refreshUser();
      } else {
        showToast(data.error || 'Failed to upload avatar', 'error');
      }
    } catch (e) {
      showToast('Error uploading avatar file', 'error');
    }
  };

  const handleBannerFileUpload = async (croppedFile: File | null, originalFile: File | null = null, isRecrop = false) => {
    if (!croppedFile || !user) return;
    const formData = new FormData();
    formData.append('banner', croppedFile);
    if (originalFile) {
      formData.append('banner_original', originalFile);
    }
    try {
      const res = await fetch(`/api/nook/upload/banner?is_recrop=${isRecrop}`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setBannerUrl(data.banner_url);
        showToast('Banner updated successfully!', 'success');
        refreshUser();
      } else {
        showToast(data.error || 'Failed to upload banner', 'error');
      }
    } catch (e) {
      showToast('Error uploading banner file', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    if (!deletePassword) {
      showToast('Enter your current account password to confirm deletion.', 'error');
      return;
    }
    if (user.is_totp_enabled && !deleteTotpCode.trim()) {
      showToast('Enter your current 6-digit authenticator code to confirm deletion.', 'error');
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch('/api/nook/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          password: deletePassword,
          totp_code: deleteTotpCode.trim() || undefined
        })
      });
      if (res.ok) {
        showToast('Account permanently deleted', 'info');
        setDeleteModalStep(0);
        setDeletePassword('');
        setDeleteTotpCode('');
        await logout();
        navigate('/login');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Failed to delete account', 'error');
      }
    } catch (e) {
      showToast('Error deleting account', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div style={{ maxWidth: '850px', margin: '0 auto', padding: '2rem 1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={28} color="var(--accent-color)" />
          <span>Account & Security Settings</span>
        </h1>
        <button
          type="button"
          onClick={() => {
            setIsAboutModalOpen(true);
            fetchAboutInfo();
          }}
          className="btn-secondary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 0.9rem', fontSize: '0.85rem', fontWeight: 700 }}
        >
          <Info size={17} color="var(--accent-color)" />
          <span>About WebNook</span>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Profile Information Form */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <User size={20} style={{ flexShrink: 0 }} />
            <span>Profile Information</span>
          </div>
          <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Status Message</label>
                <input
                  type="text"
                  placeholder="Vibing & listening to music..."
                  value={statusMessage}
                  onChange={e => setStatusMessage(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Profile Avatar Image</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}>
                    <Upload size={15} />
                    <span>{avatarFileName || (avatarUrl.startsWith('/uploads/') ? 'Upload New Avatar...' : 'Choose Avatar Image...')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setRawAvatarFile(f);
                          setAvatarFileName(f.name);
                          setCropModal({ isOpen: true, file: f, title: 'Crop Profile Avatar Image', aspectRatio: 1, target: 'avatar', isRecrop: false });
                        }
                        e.target.value = '';
                      }}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {(rawAvatarFile || user?.avatar_original_url || user?.avatar_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        const src = rawAvatarFile || user?.avatar_original_url || user?.avatar_url;
                        if (src) {
                          setCropModal({ isOpen: true, file: src, title: 'Adjust Avatar Position & Crop', aspectRatio: 1, target: 'avatar', isRecrop: true });
                        }
                      }}
                      className="btn-secondary"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}
                    >
                      <Crop size={15} />
                      <span>Adjust Crop</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Header Banner Image</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}>
                    <Upload size={15} />
                    <span>{bannerFileName || (bannerUrl.startsWith('/uploads/') ? 'Upload New Banner...' : 'Choose Banner Image...')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setRawBannerFile(f);
                          setBannerFileName(f.name);
                          setCropModal({ isOpen: true, file: f, title: 'Crop Header Banner Image', aspectRatio: 3, target: 'banner', isRecrop: false });
                        }
                        e.target.value = '';
                      }}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {(rawBannerFile || user?.banner_original_url || user?.banner_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        const src = rawBannerFile || user?.banner_original_url || user?.banner_url;
                        if (src) {
                          setCropModal({ isOpen: true, file: src, title: 'Adjust Banner Position & Crop', aspectRatio: 3, target: 'banner', isRecrop: true });
                        }
                      }}
                      className="btn-secondary"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.8rem', fontSize: '0.82rem' }}
                    >
                      <Crop size={15} />
                      <span>Adjust Crop</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={e => setBio(e.target.value)}
                style={{ width: '100%', padding: '0.65rem', borderRadius: 'var(--border-radius-btn)', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
              />
            </div>

            <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Save size={16} style={{ flexShrink: 0 }} />
              <span>Save Profile Info</span>
            </button>
          </form>
        </div>

        {/* Nook Privacy & Access Control */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Globe size={20} style={{ flexShrink: 0 }} />
            <span>Nook Profile Privacy & Visibility</span>
          </div>
          <p style={{ fontSize: '0.85rem', opacity: 0.8, lineHeight: 1.5, marginBottom: '1rem' }}>
            Choose who can view your Nook profile page. You can switch between Public and Private at any time.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div
              onClick={() => handleUpdateNookPrivacy('public')}
              style={{
                background: nookVisibility === 'public' ? 'rgba(99, 102, 241, 0.18)' : 'rgba(0,0,0,0.2)',
                border: nookVisibility === 'public' ? '2px solid var(--accent-color)' : '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '1rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 800, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Globe size={18} color={nookVisibility === 'public' ? 'var(--accent-color)' : 'inherit'} />
                  <span>Public Nook</span>
                </span>
                {nookVisibility === 'public' && <span style={{ fontSize: '0.72rem', background: 'var(--accent-color)', color: '#fff', padding: '0.15rem 0.55rem', borderRadius: '10px', fontWeight: 700 }}>ACTIVE</span>}
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.75, lineHeight: 1.4 }}>
                Anyone on the web can visit your Nook URL and view your profile, music, and widgets.
              </p>
            </div>

            <div
              onClick={() => handleUpdateNookPrivacy('private')}
              style={{
                background: (nookVisibility === 'private' || nookVisibility === 'friends') ? 'rgba(99, 102, 241, 0.18)' : 'rgba(0,0,0,0.2)',
                border: (nookVisibility === 'private' || nookVisibility === 'friends') ? '2px solid var(--accent-color)' : '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '1rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 800, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Lock size={18} color={(nookVisibility === 'private' || nookVisibility === 'friends') ? 'var(--accent-color)' : 'inherit'} />
                  <span>Private (Friends Only)</span>
                </span>
                {(nookVisibility === 'private' || nookVisibility === 'friends') && <span style={{ fontSize: '0.72rem', background: 'var(--accent-color)', color: '#fff', padding: '0.15rem 0.55rem', borderRadius: '10px', fontWeight: 700 }}>ACTIVE</span>}
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.75, lineHeight: 1.4 }}>
                Only accepted friends can view your Nook profile. Unauthenticated users and non-friends will see a private profile message.
              </p>
            </div>
          </div>
        </div>

        {/* Mobile PWA & App Installation Card */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Smartphone size={20} style={{ flexShrink: 0 }} />
            <span>Mobile PWA & App Installation</span>
          </div>

          {isStandalone ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#22c55e', background: 'rgba(34, 197, 94, 0.1)', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
              <CheckCircle2 size={22} style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ fontSize: '0.95rem' }}>WebNook App Installed & Active!</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', opacity: 0.9 }}>You are currently running WebNook as a standalone native-feeling progressive web app.</p>
              </div>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: '0.9rem', opacity: 0.85, lineHeight: 1.5, marginBottom: '1rem' }}>
                Install WebNook on your Android phone, iPhone, or desktop to access your Nook like a native app directly from your home screen with zero browser address bars!
              </p>

              {isInstallable ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                  <button
                    type="button"
                    onClick={async () => {
                      const success = await promptInstall();
                      if (success) {
                        showToast('WebNook App installed successfully!', 'success');
                      }
                    }}
                    className="btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                  >
                    <Download size={18} />
                    <span>Install WebNook App to Home Screen</span>
                  </button>
                </div>
              ) : (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  <div style={{ fontWeight: 700, marginBottom: '0.4rem', color: 'var(--accent-color)' }}>📱 How to install WebNook on your phone:</div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: 1.6, opacity: 0.9 }}>
                    <li><strong>Android Chrome / Edge:</strong> Tap the 3 dots menu <span style={{ fontWeight: 800 }}>(⋮)</span> at top right ➔ Tap <strong>"Add to Home screen"</strong> or <strong>"Install app"</strong>.</li>
                    <li><strong>iOS Safari:</strong> Tap the Share button <span style={{ fontWeight: 800 }}>(⎋)</span> ➔ Scroll down & tap <strong>"Add to Home Screen"</strong>.</li>
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* TOTP Authenticator Setup */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <QrCode size={20} style={{ flexShrink: 0 }} />
            <span>TOTP Authenticator 2FA</span>
          </div>

          {user?.is_totp_enabled && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', color: '#22c55e', background: 'rgba(34, 197, 94, 0.1)', padding: '0.75rem 1rem', borderRadius: '10px', marginBottom: showRotateTotp ? '1rem' : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                <span>TOTP Authenticator is enabled on your account.</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowRotateTotp(prev => !prev);
                    setTotpQr(null);
                    setTotpSecret(null);
                  }}
                  className="btn-secondary"
                  style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem' }}
                >
                  {showRotateTotp ? 'Cancel Rotation' : 'Rotate TOTP Key'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsDisableTotpModalOpen(true)}
                  className="btn-secondary"
                  style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.45)' }}
                >
                  Disable TOTP 2FA
                </button>
              </div>
            </div>
          )}

          {(!user?.is_totp_enabled || showRotateTotp) && (
            <div>
              <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
                {user?.is_totp_enabled
                  ? 'Generate a new TOTP secret to replace your existing authenticator configuration.'
                  : 'Secure your account with authenticator apps like Google Authenticator or Authy.'}
              </p>
              {!totpQr ? (
                <form onSubmit={handleSetupTotp} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="password"
                    required
                    placeholder="Enter current password..."
                    value={totpSetupPassword}
                    onChange={e => setTotpSetupPassword(e.target.value)}
                    style={{ width: '210px', padding: '0.5rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                  />
                  {user?.is_totp_enabled && (
                    <input
                      type="text"
                      required
                      placeholder="Current 6-digit code"
                      value={totpSetupCode}
                      onChange={e => setTotpSetupCode(e.target.value)}
                      style={{ width: '170px', padding: '0.5rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)', textAlign: 'center' }}
                    />
                  )}
                  <button type="submit" disabled={isSettingUpTotp} className="btn-secondary">
                    {isSettingUpTotp ? 'Generating...' : user?.is_totp_enabled ? 'Generate New TOTP QR Code' : 'Generate TOTP QR Code'}
                  </button>
                </form>
              ) : (
                <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <img src={totpQr} alt="TOTP QR" style={{ width: '150px', height: '150px', borderRadius: '10px', background: '#fff', padding: '5px', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>Scan this QR code in your authenticator app (or enter the manual key below), then confirm with the 6-digit verification code:</p>
                    {totpSecret && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                        <code style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.35)', padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                          {totpSecret}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(totpSecret);
                            showToast(ok ? 'Manual TOTP key copied!' : 'Could not copy key', ok ? 'info' : 'error');
                          }}
                          className="btn-secondary"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <Copy size={12} />
                          <span>Copy Key</span>
                        </button>
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="123456"
                        value={totpCodeInput}
                        onChange={e => setTotpCodeInput(e.target.value)}
                        style={{ width: '120px', padding: '0.5rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)', textAlign: 'center' }}
                      />
                      <button type="button" onClick={handleVerifyTotp} className="btn-primary">Enable TOTP</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* WebAuthn / Passkeys Setup */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <KeyRound size={20} style={{ flexShrink: 0 }} />
            <span>Passkeys & Hardware Keys (WebAuthn)</span>
          </div>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '1rem' }}>
            Passkeys allow instant, passwordless biometrics (FaceID, TouchID, YubiKey) login. Confirm your current password{user?.is_totp_enabled ? ' and 2FA code' : ''} before adding or removing a passkey.
          </p>

          <form onSubmit={handleRegisterPasskey} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
            <input
              type="password"
              required
              placeholder="Current password..."
              value={passkeyPassword}
              onChange={e => setPasskeyPassword(e.target.value)}
              style={{ width: '195px', padding: '0.5rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
            />
            {user?.is_totp_enabled && (
              <input
                type="text"
                required
                placeholder="6-digit TOTP code"
                value={passkeyTotpCode}
                onChange={e => setPasskeyTotpCode(e.target.value)}
                style={{ width: '155px', padding: '0.5rem 0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)', textAlign: 'center' }}
              />
            )}
            <button type="submit" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <KeyRound size={16} style={{ flexShrink: 0 }} />
              <span>Register New Passkey</span>
            </button>
          </form>

          {passkeys.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <h4 style={{ fontSize: '0.85rem', opacity: 0.7 }}>Your Registered Passkeys:</h4>
              {passkeys.map(pk => (
                <div key={pk.id} style={{ background: 'rgba(0,0,0,0.2)', padding: '0.6rem 0.85rem', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', fontFamily: 'monospace' }}>Passkey ID: {pk.id.substring(0, 16)}...</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDeletePasskeyId(pendingDeletePasskeyId === pk.id ? null : pk.id);
                        setDeletePasskeyPassword('');
                        setDeletePasskeyTotpCode('');
                      }}
                      title="Remove passkey"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '0.2rem', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {pendingDeletePasskeyId === pk.id && (
                    <form onSubmit={handleDeletePasskey} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.6rem', paddingTop: '0.6rem', borderTop: '1px solid var(--border-color)' }}>
                      <input
                        type="password"
                        required
                        placeholder="Confirm password..."
                        value={deletePasskeyPassword}
                        onChange={e => setDeletePasskeyPassword(e.target.value)}
                        style={{ flex: '1 1 160px', padding: '0.42rem 0.65rem', borderRadius: '6px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                      />
                      {user?.is_totp_enabled && (
                        <input
                          type="text"
                          required
                          placeholder="6-digit TOTP"
                          value={deletePasskeyTotpCode}
                          onChange={e => setDeletePasskeyTotpCode(e.target.value)}
                          style={{ width: '130px', padding: '0.42rem 0.65rem', borderRadius: '6px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', textAlign: 'center', fontSize: '0.82rem' }}
                        />
                      )}
                      <button type="submit" className="btn-primary" style={{ background: '#ef4444', padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>Remove</button>
                      <button type="button" onClick={() => setPendingDeletePasskeyId(null)} className="btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>Cancel</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Email Notifications Preferences Card */}
        <div className="nook-panel">
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Mail size={20} style={{ flexShrink: 0 }} />
            <span>Email Notification Preferences</span>
          </div>
          <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1.25rem' }}>
            Choose which interactions will send styled system emails to your inbox.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.25rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={notifyEmailGuestbook}
                onChange={e => setNotifyEmailGuestbook(e.target.checked)}
              />
              <span>Send email when someone leaves a guestbook note on my Nook</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={notifyEmailFriends}
                onChange={e => setNotifyEmailFriends(e.target.checked)}
              />
              <span>Send email on new friend requests and accepted invitations</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={notifyEmailSystem}
                onChange={e => setNotifyEmailSystem(e.target.checked)}
              />
              <span>Send email for system announcements and admin notifications</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={notifyEmailMessages}
                onChange={e => setNotifyEmailMessages(e.target.checked)}
              />
              <span>Send email on new direct and group messages</span>
            </label>
          </div>

          <button onClick={handleSaveNotificationPreferences} className="btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Save size={16} />
            <span>Save Email Preferences</span>
          </button>
        </div>

        {/* Message Reaction Preferences Card */}
        <div className="nook-panel" style={{ marginTop: '1.5rem' }}>
          <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Smile size={20} style={{ flexShrink: 0 }} />
            <span>Message Reaction Preferences</span>
          </div>
          <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1.25rem' }}>
            Customize the quick emojis available when reacting to messages, and choose your default double-tap reaction emoji.
          </p>

          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Default Double-Tap Reaction Emoji</label>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Type or paste any emoji (e.g. ❤️, 🔥, 🎉)"
                value={defaultReaction}
                onChange={e => setDefaultReaction(e.target.value)}
                style={{
                  width: '100px',
                  fontSize: '1.3rem',
                  textAlign: 'center',
                  padding: '0.35rem 0.5rem',
                  borderRadius: '8px',
                  background: 'rgba(0,0,0,0.25)',
                  border: '2px solid var(--accent-color)',
                  color: 'var(--text-main)'
                }}
              />
              <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Or pick from quick reactions:</span>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                {reactionEmojis.map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setDefaultReaction(emoji)}
                    style={{
                      fontSize: '1.2rem',
                      padding: '0.3rem 0.5rem',
                      borderRadius: '8px',
                      border: defaultReaction === emoji ? '2px solid var(--accent-color)' : '1px solid var(--border-color)',
                      background: defaultReaction === emoji ? 'rgba(99, 102, 241, 0.25)' : 'rgba(0,0,0,0.2)',
                      cursor: 'pointer'
                    }}
                    title={`Set ${emoji} as Default`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>Quick Reactions List (Comma separated emojis)</label>
            <input
              type="text"
              value={reactionEmojisText}
              onChange={e => {
                const raw = e.target.value;
                setReactionEmojisText(raw);
                const split = raw.split(',').map(s => s.trim()).filter(Boolean);
                if (split.length > 0) setReactionEmojis(split);
              }}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', color: 'var(--text-main)', boxSizing: 'border-box' }}
            />
          </div>

          <button onClick={handleSaveReactionPreferences} className="btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Save size={16} />
            <span>Save Reaction Preferences</span>
          </button>
        </div>

        {/* Active Sessions & Devices */}
        <div className="nook-panel" style={{ marginTop: '1.5rem' }}>
          <div className="nook-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Monitor size={20} style={{ flexShrink: 0 }} />
              <span>Active Sessions &amp; Devices</span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleRevokeAllSessions(false)}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
              >
                Sign Out Other Devices
              </button>
              <button
                type="button"
                onClick={() => handleRevokeAllSessions(true)}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.45)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <LogOut size={14} />
                <span>Sign Out All Devices</span>
              </button>
            </div>
          </div>
          <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: '1rem' }}>
            Manage your active HttpOnly session cookies across browsers and devices.
          </p>
          {isLoadingSessions ? (
            <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>Loading active sessions...</p>
          ) : sessions.length === 0 ? (
            <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>No active tracked sessions found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {sessions.map((sess) => (
                <div
                  key={sess.jti}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '10px',
                    background: 'rgba(0,0,0,0.22)',
                    border: sess.is_current ? '1px solid var(--accent-color)' : '1px solid var(--border-color)'
                  }}
                >
                  <div style={{ minWidth: '200px', flex: 1 }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ wordBreak: 'break-word' }}>{sess.user_agent || 'Web Browser'}</span>
                      {sess.is_current && (
                        <span style={{ fontSize: '0.7rem', padding: '0.12rem 0.45rem', borderRadius: '999px', background: 'rgba(34, 197, 94, 0.18)', color: '#4ade80', fontWeight: 700 }}>
                          This Device
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.76rem', opacity: 0.7, marginTop: '0.2rem' }}>
                      IP: {sess.ip_address || 'unknown'} • Last seen: {sess.last_seen_at ? formatSmartNotificationTime(sess.last_seen_at) : 'recently'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(sess.jti, sess.is_current)}
                    className="btn-secondary"
                    style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                  >
                    {sess.is_current ? 'Sign Out' : 'Revoke'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Personal Media Library Link */}
        <div className="nook-panel" style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div className="nook-panel-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <HardDrive size={20} style={{ flexShrink: 0 }} />
              <span>Personal Media Library &amp; Quotas</span>
            </div>
            <p style={{ fontSize: '0.85rem', opacity: 0.8, margin: 0 }}>
              View all uploaded avatars, banners, audio tracks, and stickers, monitor storage usage, and clean up unreferenced files.
            </p>
          </div>
          <Link to="/media" className="btn-secondary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <HardDrive size={16} />
            <span>Open Media Library</span>
          </Link>
        </div>

        {/* Danger Zone: Account Deletion Card */}
        <div className="nook-panel" style={{ marginTop: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.4)' }}>
          <div className="nook-panel-header" style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={20} style={{ flexShrink: 0 }} />
            <span>Danger Zone</span>
          </div>
          <p style={{ fontSize: '0.85rem', opacity: 0.85, lineHeight: 1.5, marginBottom: '1.25rem' }}>
            Permanently delete your WebNook account, profile customizations, and stickers. This action is permanent and cannot be undone.
          </p>

          <button
            type="button"
            onClick={() => setDeleteModalStep(1)}
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              color: '#ef4444',
              border: '1px solid #ef4444',
              borderRadius: 'var(--border-radius-btn)',
              padding: '0.6rem 1.2rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <Trash2 size={16} />
            <span>Delete My Account</span>
          </button>
        </div>
      </div>

      {/* Double Confirmation Modal Step 1 */}
      {deleteModalStep === 1 && (
        <div className="custom-modal-backdrop" onClick={() => setDeleteModalStep(0)}>
          <div className="custom-modal-content" onClick={e => e.stopPropagation()} style={{ border: '1px solid #ef4444' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontWeight: 800, fontSize: '1.1rem' }}>
                <AlertTriangle size={22} />
                <span>Delete Account? (Step 1 of 2)</span>
              </div>
              <button onClick={() => setDeleteModalStep(0)} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ fontSize: '0.9rem', lineHeight: 1.5, opacity: 0.9, marginBottom: '1.5rem' }}>
              <p style={{ marginTop: 0 }}>
                Are you sure you want to delete your WebNook account <strong>@{user?.username}</strong>?
              </p>
              <ul style={{ paddingLeft: '1.2rem', margin: '0.5rem 0' }}>
                <li>Your Nook customizations, widgets, theme selections, and stickers will be permanently erased.</li>
                <li>Your friends list and pending requests will be cleared.</li>
                <li>Messages sent in chats will remain visible, but your profile avatar will be replaced by a <strong>generic gray silhouette avatar</strong> and your name will display as <strong>"Deleted User"</strong>.</li>
              </ul>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" onClick={() => setDeleteModalStep(0)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => { setDeleteModalStep(2); setDeleteConfirmText(''); }}
                style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 'var(--border-radius-btn)',
                  padding: '0.6rem 1.2rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Proceed to Final Step ➔
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Double Confirmation Modal Step 2 (Type Username or DELETE to Confirm) */}
      {deleteModalStep === 2 && (
        <div className="custom-modal-backdrop" onClick={() => setDeleteModalStep(0)}>
          <div className="custom-modal-content" onClick={e => e.stopPropagation()} style={{ border: '2px solid #ef4444', boxShadow: '0 0 25px rgba(239, 68, 68, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontWeight: 800, fontSize: '1.1rem' }}>
                <AlertTriangle size={22} />
                <span>Final Confirmation Required (Step 2 of 2)</span>
              </div>
              <button onClick={() => setDeleteModalStep(0)} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ fontSize: '0.9rem', lineHeight: 1.5, opacity: 0.9, marginBottom: '1.25rem' }}>
              <p style={{ marginTop: 0, color: '#ef4444', fontWeight: 700 }}>
                🚨 Final Warning: This action is permanent and cannot be undone!
              </p>
              <p>
                To confirm permanent deletion, please type <strong style={{ color: 'var(--accent-color)' }}>{user?.username}</strong> or <strong style={{ color: '#ef4444' }}>DELETE</strong> in the box below:
              </p>
              <input
                type="text"
                placeholder={`Type "${user?.username}" or "DELETE"`}
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid #ef4444',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  boxSizing: 'border-box',
                  marginTop: '0.5rem'
                }}
              />
              <input
                type="password"
                placeholder="Enter your current password to confirm"
                value={deletePassword}
                onChange={e => setDeletePassword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--border-color)',
                  color: '#ffffff',
                  fontSize: '0.92rem',
                  boxSizing: 'border-box',
                  marginTop: '0.65rem'
                }}
              />
              {user?.is_totp_enabled && (
                <input
                  type="text"
                  placeholder="Current 6-digit authenticator code"
                  value={deleteTotpCode}
                  onChange={e => setDeleteTotpCode(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(0,0,0,0.3)',
                    border: '1px solid var(--border-color)',
                    color: '#ffffff',
                    fontSize: '0.92rem',
                    boxSizing: 'border-box',
                    marginTop: '0.65rem',
                    textAlign: 'center'
                  }}
                />
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => {
                  setDeleteModalStep(0);
                  setDeletePassword('');
                  setDeleteTotpCode('');
                }}
                className="btn-secondary"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  isDeleting ||
                  (deleteConfirmText.trim() !== user?.username && deleteConfirmText.trim() !== 'DELETE') ||
                  !deletePassword ||
                  (Boolean(user?.is_totp_enabled) && !deleteTotpCode.trim())
                }
                onClick={handleDeleteAccount}
                style={{
                  background:
                    (deleteConfirmText.trim() === user?.username || deleteConfirmText.trim() === 'DELETE') &&
                    deletePassword &&
                    (!user?.is_totp_enabled || deleteTotpCode.trim())
                      ? '#ef4444'
                      : 'rgba(239, 68, 68, 0.3)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 'var(--border-radius-btn)',
                  padding: '0.6rem 1.2rem',
                  fontWeight: 800,
                  cursor:
                    (deleteConfirmText.trim() === user?.username || deleteConfirmText.trim() === 'DELETE') &&
                    deletePassword &&
                    (!user?.is_totp_enabled || deleteTotpCode.trim())
                      ? 'pointer'
                      : 'not-allowed',
                  opacity:
                    (deleteConfirmText.trim() === user?.username || deleteConfirmText.trim() === 'DELETE') &&
                    deletePassword &&
                    (!user?.is_totp_enabled || deleteTotpCode.trim())
                      ? 1
                      : 0.5
                }}
              >
                {isDeleting ? 'Deleting Account...' : 'Confirm Permanent Account Deletion'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disable TOTP 2FA Confirmation Modal */}
      {isDisableTotpModalOpen && (
        <div className="custom-modal-backdrop" onClick={() => setIsDisableTotpModalOpen(false)}>
          <div className="custom-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px', borderRadius: '14px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#f87171' }}>Disable TOTP 2FA</h3>
              <button type="button" onClick={() => setIsDisableTotpModalOpen(false)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <p style={{ fontSize: '0.85rem', opacity: 0.82, lineHeight: 1.5, marginBottom: '1rem' }}>
              To confirm disabling Two-Factor Authentication, enter <strong>both</strong> your account password and your current 6-digit authenticator code.
            </p>
            <form onSubmit={handleDisableTotp} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Account Password</label>
                <input
                  type="password"
                  required
                  value={disableTotpPassword}
                  onChange={e => setDisableTotpPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.25rem' }}>Current 6-Digit Authenticator Code</label>
                <input
                  type="text"
                  required
                  value={disableTotpCode}
                  onChange={e => setDisableTotpCode(e.target.value)}
                  placeholder="123456"
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-color)', color: 'var(--text-main)', textAlign: 'center' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.4rem' }}>
                <button type="button" onClick={() => setIsDisableTotpModalOpen(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={isDisablingTotp} className="btn-primary" style={{ background: '#ef4444' }}>
                  {isDisablingTotp ? 'Disabling...' : 'Disable 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* About WebNook Popup Modal */}
      {isAboutModalOpen && (
        <div className="custom-modal-backdrop" onClick={() => setIsAboutModalOpen(false)}>
          <div className="custom-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', borderRadius: '16px', border: '1px solid var(--border-color)', boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <img src={brandLogoUrl} alt={brandAppName} style={{ height: '36px', width: 'auto', borderRadius: '6px' }} onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent-color)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span>{brandAppName}</span>
                    <span style={{ fontSize: '0.75rem', padding: '0.15rem 0.55rem', borderRadius: '12px', background: 'var(--accent-color)', color: '#fff', fontWeight: 700 }}>
                      {aboutInfo?.currentVersion || 'v3.8.1'}
                    </span>
                  </h3>
                  <div style={{ fontSize: '0.78rem', opacity: 0.7, marginTop: '2px' }}>Powered by WebNook • Cozy Social Spaces</div>
                </div>
              </div>
              <button type="button" onClick={() => setIsAboutModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}>
                <X size={20} />
              </button>
            </div>

            {isAboutLoading ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', opacity: 0.7 }}>
                <Sparkles size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem', color: 'var(--accent-color)' }} />
                <p style={{ fontSize: '0.85rem' }}>Fetching release notes & system info...</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                {/* System Info Badges Row */}
                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '140px', background: 'rgba(0,0,0,0.25)', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7, textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <GitBranch size={13} color="var(--accent-color)" />
                      <span>Active Branch / Channel</span>
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, textTransform: 'capitalize' }}>
                      {aboutInfo?.channel ? `${aboutInfo.channel} (main)` : 'main (stable)'}
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: '140px', background: 'rgba(0,0,0,0.25)', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7, textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem' }}>
                      <span>Current Release</span>
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-color)' }}>
                      {aboutInfo?.latestRelease?.tag || aboutInfo?.currentVersion || 'v3.8.1'}
                    </div>
                  </div>
                </div>

                {/* Release Change Notes */}
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '0.9rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-color)' }}>
                    <Sparkles size={15} />
                    <span>Latest Release Notes & Features:</span>
                  </div>
                  <p style={{ fontSize: '0.83rem', lineHeight: 1.5, opacity: 0.9, margin: 0, whiteSpace: 'pre-wrap' }}>
                    {aboutInfo?.latestRelease?.notes || 'WebNook v3.8.1 upgrades the runtime and build stack to Node.js 26, React 19, React Router 8, Vite 8, and TypeScript 7, fixes empty media gallery rendering and layout selector bugs (#42, #43), applies nodemailer/semver/DOMPurify security updates, and refreshes the Alpine runtime base image.'}
                  </p>
                </div>

                {/* GitHub Repository Link Button */}
                <a
                  href={aboutInfo?.githubUrl || 'https://github.com/TylerHats/WebNook'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.6rem',
                    padding: '0.7rem 1.2rem',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    borderRadius: 'var(--border-radius-btn)'
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                  </svg>
                  <span>View Project Repository on GitHub</span>
                  <ExternalLink size={16} style={{ marginLeft: 'auto' }} />
                </a>

                <div style={{ textAlign: 'center', fontSize: '0.75rem', opacity: 0.6, marginTop: '0.2rem' }}>
                  Built with ❤️ for personal spaces and cozy web customization.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ImageCropModal
        isOpen={cropModal.isOpen}
        imageFile={cropModal.file}
        title={cropModal.title}
        aspectRatio={cropModal.aspectRatio}
        onCropComplete={(croppedFile) => {
          if (cropModal.target === 'avatar') {
            handleAvatarFileUpload(croppedFile, rawAvatarFile, cropModal.isRecrop);
          } else if (cropModal.target === 'banner') {
            handleBannerFileUpload(croppedFile, rawBannerFile, cropModal.isRecrop);
          }
        }}
        onClose={() => setCropModal({ ...cropModal, isOpen: false, file: null })}
      />
    </div>
  );
};
