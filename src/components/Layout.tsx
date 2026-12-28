import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Home,
  Trophy,
  Users,
  MessageSquare,
  Wallet,
  User,
  Download,
  Bot,
  AlertTriangle,
} from 'lucide-react';
import { RevoraLogo } from './RevoraLogo';
import { NotificationsPopover } from './NotificationsPopover';
import { RevoraAiDrawer } from './RevoraAiDrawer';
import { useAuth } from '../context/AuthContext';
import { ENV } from '../lib/env';
import { formatAC } from '../lib/format';

const DESKTOP_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/tournaments', label: 'Matches', end: false },
  { to: '/squads', label: 'Squads', end: false },
  { to: '/chat', label: 'Chat', end: false },
  { to: '/rankings', label: 'Rankings', end: false },
  { to: '/wallet', label: 'Wallet', end: false },
  { to: '/profile', label: 'Profile', end: false },
];

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/tournaments', label: 'Matches', icon: Trophy, end: false },
  { to: '/squads', label: 'Squads', icon: Users, end: false },
  { to: '/chat', label: 'Chat', icon: MessageSquare, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];

const FOOTER_LINKS = [
  { to: '/championships', label: 'Championships' },
  { to: '/rankings', label: 'Rankings' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms' },
  { to: '/refund-policy', label: 'Refund Policy' },
];

export function Layout() {
  const { user, wallet, profile } = useAuth();
  const [aiOpen, setAiOpen] = useState(false);

  const balance = wallet?.available_balance ?? profile?.wallet_balance ?? 0;

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Desktop & Mobile Top Header */}
      <header className="sticky top-0 z-40 h-14 bg-canvas/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-shell mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 lg:gap-5 shrink-0">
            <Link to="/" className="shrink-0" aria-label="Revora Esports Home">
              <RevoraLogo size={26} />
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-0.5 lg:gap-1 shrink-0">
              {DESKTOP_NAV.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `px-2.5 lg:px-3 py-1.5 text-[13px] lg:text-sm font-medium rounded-control whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'text-ink bg-elevated'
                        : 'text-ink-secondary hover:text-ink hover:bg-elevated/50'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {ENV.APK_DOWNLOAD_URL && (
              <a
                href={ENV.APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download
                title="Download Revora Android App v1.2.7"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink bg-surface border border-line hover:border-line-strong rounded-control transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Revora App</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              aria-label="Open Revora AI"
              title="Revora AI"
              className="inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink bg-surface border border-line hover:border-line-strong rounded-control transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-accent shrink-0" />
            </button>

            {user ? (
              <>
                <Link
                  to="/wallet"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-ink bg-surface border border-line hover:border-line-strong rounded-control tabular-nums whitespace-nowrap shrink-0 transition-colors"
                >
                  <Wallet className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="hidden sm:inline">{formatAC(balance)}</span>
                </Link>
                <NotificationsPopover />
              </>
            ) : (
              <Link
                to="/login"
                className="revora-btn-primary py-1.5 px-3 text-xs whitespace-nowrap shrink-0"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {!ENV.IS_SUPABASE_CONFIGURED && (
        <div className="bg-status-warning/10 border-b border-status-warning/25">
          <div className="max-w-shell mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-status-warning">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Set <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code className="font-mono">.env.local</code> to load live Supabase data.
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-safe-nav md:pb-12">
        <Outlet />
      </main>

      {/* Clean Footer with Links & Legal Pages */}
      <footer className="border-t border-line bg-canvas pb-20 md:pb-0">
        <div className="max-w-shell mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <RevoraLogo size={22} />
            <p className="text-xs text-ink-muted">
              Competitive Free Fire tournaments, squads & verified championships.
              1 AC = ₹1 INR.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {ENV.APK_DOWNLOAD_URL && (
              <a
                href={ENV.APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center gap-1 text-xs text-accent hover:text-accent-hover transition-colors font-medium"
              >
                <Download className="w-3 h-3" />
                Revora App
              </a>
            )}
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-xs text-ink-secondary hover:text-ink transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-sm border-t border-line safe-bottom"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-accent' : 'text-ink-muted hover:text-ink-secondary'
                }`
              }
            >
              <Icon className="w-[19px] h-[19px]" />
              <span className="truncate max-w-full px-1">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <RevoraAiDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  );
}
