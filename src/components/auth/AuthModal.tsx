import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { UserProfile } from '../../types/index';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  currentUser: UserProfile | null;
  token: string | null;
  adminSetup: { envPasscodeConfigured: boolean; claimed: boolean };
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  currentUser,
  token,
  adminSetup,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>(
    currentUser ? 'admin' : 'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLearner = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'learner@taistudio.example',
          password: 'CreateSmarter2026!',
        },
      });
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: { email, password, displayName },
      });
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !currentUser) {
      setError('Please sign in or create an account first before claiming admin access.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; role: 'admin' }>('/api/auth/claim-admin', {
        method: 'POST',
        token,
        body: { passcode: adminPasscode },
      });
      onAuthenticated(res.token, { ...currentUser, role: res.role });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[#F8F6EF] text-[#0E0E0E] border border-[#D4AF7C]/40 rounded-sm shadow-2xl overflow-hidden">
        <div className="bg-[#0E0E0E] text-[#F8F6EF] px-6 py-5 flex items-center justify-between border-b border-[#D4AF7C]/25">
          <div>
            <h2 id="auth-modal-title" className="font-editorial text-xl">
              T.AI STUDIO Account
            </h2>
            <p className="text-xs text-[#D4AF7C] mt-0.5">
              Studio workspace, library downloads & learning certificates
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 text-[#F8F6EF]/70 hover:text-[#F8F6EF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#0E0E0E]/5 rounded-sm">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded-sm transition-colors ${
                tab === 'login' ? 'bg-[#0E0E0E] text-[#F8F6EF]' : 'text-[#6B5B4E] hover:text-[#0E0E0E]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded-sm transition-colors ${
                tab === 'register' ? 'bg-[#0E0E0E] text-[#F8F6EF]' : 'text-[#6B5B4E] hover:text-[#0E0E0E]'
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('admin');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded-sm transition-colors ${
                tab === 'admin' ? 'bg-[#0E0E0E] text-[#F8F6EF]' : 'text-[#6B5B4E] hover:text-[#0E0E0E]'
              }`}
            >
              Founder Admin
            </button>
          </div>

          {error && (
            <div className="p-3 text-xs bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#991B1B] rounded-sm">
              {error}
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] hover:bg-[#0E0E0E]/90 rounded-sm disabled:opacity-50"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>

              <div className="pt-3 border-t border-[#6B5B4E]/20 space-y-2">
                <p className="text-xs text-[#6B5B4E]">
                  Exploring the platform? Use the seeded demo learner account:
                </p>
                <button
                  type="button"
                  onClick={handleDemoLearner}
                  disabled={loading}
                  className="w-full py-2.5 text-xs font-medium border border-[#D4AF7C] text-[#0E0E0E] hover:bg-[#E8CFC6]/40 rounded-sm transition-colors"
                >
                  Sign in as Demo Learner (50 credits)
                </button>
              </div>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Password (8+ characters)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] hover:bg-[#0E0E0E]/90 rounded-sm disabled:opacity-50"
              >
                {loading ? 'Creating account...' : 'Create account (30 free credits)'}
              </button>
            </form>
          )}

          {tab === 'admin' && (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <p className="text-xs text-[#6B5B4E] leading-relaxed">
                {adminSetup.envPasscodeConfigured
                  ? 'Sign in as a user first, then enter the server ADMIN_PASSCODE configured in Settings > Secrets.'
                  : !adminSetup.claimed
                    ? 'First-run setup: Sign in first, then choose a founder admin passcode (6+ characters) to claim the Admin Console.'
                    : 'Admin access has been claimed. Sign in and enter your founder admin passcode to elevate your session.'}
              </p>
              {!currentUser && (
                <p className="text-xs text-[#991B1B] bg-[#DC2626]/10 p-2.5 rounded-sm">
                  You must sign in or create an account before activating Founder Admin access.
                </p>
              )}
              <div>
                <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#6B5B4E] mb-1">
                  Founder Admin Passcode
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  minLength={6}
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Enter admin passcode"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !currentUser}
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] hover:bg-[#E8CFC6] rounded-sm disabled:opacity-50"
              >
                {loading ? 'Verifying...' : !adminSetup.claimed && !adminSetup.envPasscodeConfigured ? 'Claim Founder Admin Access' : 'Verify Admin Access'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
