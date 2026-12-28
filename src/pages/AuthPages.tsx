import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/format';
import { RevoraLogo } from '../components/RevoraLogo';
import { ErrorBanner } from '../components/EmptyState';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
    </svg>
  );
}

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) {
        setError(authErr.message);
        return;
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Sign in failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm revora-card p-6 space-y-5">
        <div className="space-y-2">
          <RevoraLogo size={28} />
          <h1 className="text-xl font-semibold text-ink pt-1">Sign in</h1>
          <p className="text-xs text-ink-secondary">
            Access your tournaments, AC wallet, and player profile.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <button
          type="button"
          onClick={() => void handleGoogle()}
          className="revora-btn-secondary w-full"
        >
          <GoogleIcon />
          Continue with Google
        </button>
        <p className="text-[11px] text-ink-muted text-center -mt-2">
          If Google redirect is blocked on your network, use Email &amp; Password below.
        </p>

        <div className="flex items-center gap-3 text-[11px] text-ink-muted">
          <span className="flex-1 h-px bg-line" />
          <span>or</span>
          <span className="flex-1 h-px bg-line" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label htmlFor="login-email" className="revora-label">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="revora-input"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="revora-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="revora-input"
            />
          </div>
          <button type="submit" disabled={loading} className="revora-btn-primary w-full">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-xs text-ink-secondary text-center">
          New to Revora?{' '}
          <Link to="/signup" className="text-accent hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data, error: authErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
          },
        },
      });
      if (authErr) {
        setError(authErr.message);
        return;
      }
      if (data.session) {
        navigate('/profile', { replace: true });
      } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in instead.');
      } else {
        setSubmitted(true);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create account.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm revora-card p-6 space-y-5">
        <div className="space-y-2">
          <RevoraLogo size={28} />
          <h1 className="text-xl font-semibold text-ink pt-1">Create account</h1>
          <p className="text-xs text-ink-secondary">
            One account synced across Revora Web and the Android app.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        {submitted ? (
          <div className="space-y-3 text-sm text-ink-secondary">
            <p className="text-ink font-medium">Check your email</p>
            <p className="text-xs leading-relaxed">
              We sent a verification link to <span className="text-ink">{email}</span>. Open it to
              activate your Revora account.
            </p>
            <Link to="/login" className="revora-btn-secondary w-full mt-2">
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void handleGoogle()}
              className="revora-btn-secondary w-full"
            >
              <GoogleIcon />
              Continue with Google
            </button>
            <p className="text-[11px] text-ink-muted text-center -mt-2">
              Email &amp; Password works on every network, even if Google OAuth is blocked.
            </p>

            <div className="flex items-center gap-3 text-[11px] text-ink-muted">
              <span className="flex-1 h-px bg-line" />
              <span>or</span>
              <span className="flex-1 h-px bg-line" />
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              <div>
                <label htmlFor="su-name" className="revora-label">
                  Full Name
                </label>
                <input
                  id="su-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Player name"
                  className="revora-input"
                />
              </div>
              <div>
                <label htmlFor="su-email" className="revora-label">
                  Email
                </label>
                <input
                  id="su-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="revora-input"
                />
              </div>
              <div>
                <label htmlFor="su-password" className="revora-label">
                  Password
                </label>
                <input
                  id="su-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="revora-input"
                />
              </div>
              <button type="submit" disabled={loading} className="revora-btn-primary w-full">
                {loading ? 'Creating account…' : 'Create account'}
              </button>
            </form>

            <p className="text-xs text-ink-secondary text-center">
              Already have an account?{' '}
              <Link to="/login" className="text-accent hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const handle = async () => {
      const { data, error: sessionErr } = await supabase.auth.getSession();
      if (!active) return;
      if (sessionErr) {
        setError(sessionErr.message);
        return;
      }
      if (data.session) {
        navigate('/', { replace: true });
        return;
      }

      // Exchange PKCE code if present
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (exchangeErr) {
          setError(exchangeErr.message);
          return;
        }
        navigate('/', { replace: true });
        return;
      }

      navigate('/login', { replace: true });
    };
    void handle();
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4">
      <div className="w-full max-w-sm revora-card p-6 text-center space-y-3">
        {error ? (
          <>
            <ErrorBanner message={error} />
            <Link to="/login" className="revora-btn-secondary w-full">
              Return to sign in
            </Link>
          </>
        ) : (
          <div className="flex items-center justify-center gap-2.5 text-sm text-ink-secondary">
            <span className="w-4 h-4 rounded-full border-2 border-line border-t-accent animate-spin" />
            Completing sign in…
          </div>
        )}
      </div>
    </div>
  );
}
