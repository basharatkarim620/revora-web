import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  CheckCheck,
  CheckCircle2,
  LogOut,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Registration, UserNotification } from '../types/database';
import {
  formatDateTime,
  getErrorMessage,
  getSafeImageUrl,
  isCancelledStatus,
  sanitizeFileName,
} from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';

export function ProfilePage() {
  const {
    user,
    profile,
    unreadCount,
    loading: authLoading,
    refreshProfile,
    refreshUnreadCount,
    signOut,
  } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [ign, setIgn] = useState('');
  const [uid, setUid] = useState('');
  const [preferredMode, setPreferredMode] = useState('SQUAD');
  const [teamName, setTeamName] = useState('');
  const [mobile, setMobile] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loadingExtra, setLoadingExtra] = useState(true);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setUsername(profile.username || '');
    setIgn(profile.free_fire_ign || '');
    setUid(profile.free_fire_uid || '');
    setPreferredMode(profile.preferred_mode || 'SQUAD');
    setTeamName(profile.team_name || '');
    setMobile(profile.mobile_number || '');
  }, [profile]);

  const loadAccountActivity = useCallback(async () => {
    if (!user?.id) {
      setLoadingExtra(false);
      return;
    }
    setLoadingExtra(true);
    const [regRes, notifRes] = await Promise.all([
      supabase
        .from('registrations')
        .select('*, tournaments(id,title,game_mode,map,status,start_time,entry_fee_ac,prize_pool_ac)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('user_notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

    if (!regRes.error && regRes.data) {
      setRegistrations(
        (regRes.data as Registration[]).filter(
          (r) => !isCancelledStatus(r.tournaments?.status)
        )
      );
    }
    if (!notifRes.error && notifRes.data) {
      setNotifications(notifRes.data as UserNotification[]);
    }
    setLoadingExtra(false);
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading && user?.id) {
      void loadAccountActivity();
    }
  }, [authLoading, user?.id, loadAccountActivity]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    setSaveError('');
    setSaveMessage('');
    try {
      // Only update user-editable fields (protect_user_fields blocks role, wallet_balance, stats).
      const { error } = await supabase
        .from('users')
        .update({
          full_name: fullName.trim(),
          username: username.trim(),
          free_fire_ign: ign.trim(),
          free_fire_uid: uid.trim(),
          preferred_mode: preferredMode,
          team_name: teamName.trim(),
          mobile_number: mobile.trim() || null,
        })
        .eq('id', user.id);

      if (error) {
        setSaveError(error.message);
        return;
      }
      await refreshProfile();
      setSaveMessage('Profile updated.');
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file || !user?.id) return;
    setUploadingAvatar(true);
    setSaveError('');
    setSaveMessage('');
    try {
      const safeName = sanitizeFileName(file.name);
      const path = `avatars/${user.id}/${Date.now()}_${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from('revora-assets')
        .upload(path, file, {
          contentType: file.type || 'image/jpeg',
          upsert: true,
        });
      if (uploadErr) {
        setSaveError(`Avatar upload failed: ${uploadErr.message}`);
        return;
      }
      const { data: pub } = supabase.storage.from('revora-assets').getPublicUrl(path);
      const { error: updateErr } = await supabase
        .from('users')
        .update({ avatar_url: pub.publicUrl })
        .eq('id', user.id);
      if (updateErr) {
        setSaveError(updateErr.message);
        return;
      }
      await refreshProfile();
      setSaveMessage('Avatar updated.');
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Avatar upload failed.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleMarkAllRead = async () => {
    await supabase.rpc('mark_all_notifications_read');
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await refreshUnreadCount();
  };

  const handleSignOut = async () => {
    await signOut();
    setSignOutOpen(false);
    navigate('/');
  };

  if (authLoading) return <PageLoader />;

  if (!user) {
    return (
      <div className="max-w-shell mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          icon={UserIcon}
          title="Sign in to view your profile"
          description="Update your Free Fire IGN and UID, track registered matches, and manage notifications."
          action={
            <Link to="/login" className="revora-btn-primary">
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Card */}
      <div className="revora-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 rounded-card bg-elevated border border-line overflow-hidden shrink-0 flex items-center justify-center">
            {profile?.avatar_url ? (
              <img
                src={getSafeImageUrl(profile.avatar_url) || profile.avatar_url}
                alt={profile.full_name || profile.username || 'Player avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserIcon className="w-7 h-7 text-ink-muted" />
            )}
            <label
              htmlFor="avatar-upload"
              aria-label="Upload avatar"
              className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity text-white"
            >
              <Camera className="w-4 h-4" />
              <input
                id="avatar-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingAvatar}
                onChange={(e) => void handleAvatarUpload(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-ink truncate">
                {profile?.full_name || profile?.username || 'Player'}
              </h1>
              {profile?.role && (
                <span className="px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded-control bg-elevated border border-line text-ink-secondary">
                  {profile.role}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted truncate">{profile?.email || user.email}</p>
            {uploadingAvatar && (
              <p className="mt-1 text-[11px] text-accent">Uploading avatar…</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSignOutOpen(true)}
          className="revora-btn-secondary self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link to="/wallet" className="revora-card p-3.5 text-center text-xs font-medium text-ink hover:border-line-strong transition-colors">
          Wallet & Ledger
        </Link>
        <Link to="/championships" className="revora-card p-3.5 text-center text-xs font-medium text-ink hover:border-line-strong transition-colors">
          Championships
        </Link>
        <Link to="/rankings" className="revora-card p-3.5 text-center text-xs font-medium text-ink hover:border-line-strong transition-colors">
          Rankings & Missions
        </Link>
        <Link to="/chat?tab=support" className="revora-card p-3.5 text-center text-xs font-medium text-ink hover:border-line-strong transition-colors">
          Support Tickets
        </Link>
      </div>

      {/* Career Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="revora-card p-4">
          <div className="text-[11px] text-ink-muted">Matches</div>
          <div className="mt-1 text-xl font-semibold text-ink tabular-nums">
            {profile?.total_matches ?? 0}
          </div>
        </div>
        <div className="revora-card p-4">
          <div className="text-[11px] text-ink-muted">Booyahs</div>
          <div className="mt-1 text-xl font-semibold text-ink tabular-nums">
            {profile?.booyah_count ?? 0}
          </div>
        </div>
        <div className="revora-card p-4">
          <div className="text-[11px] text-ink-muted">Total Kills</div>
          <div className="mt-1 text-xl font-semibold text-ink tabular-nums">
            {profile?.total_kills ?? 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Editor */}
        <form onSubmit={(e) => void handleSave(e)} className="revora-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink">Player Details</h2>

          {saveError && <ErrorBanner message={saveError} />}
          {saveMessage && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-control bg-status-success/10 border border-status-success/25 text-xs text-ink">
              <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
              {saveMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="pf-name" className="revora-label">
                Full Name
              </label>
              <input
                id="pf-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="pf-username" className="revora-label">
                Username
              </label>
              <input
                id="pf-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="pf-ign" className="revora-label">
                Free Fire IGN
              </label>
              <input
                id="pf-ign"
                type="text"
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="pf-uid" className="revora-label">
                Free Fire UID
              </label>
              <input
                id="pf-uid"
                type="text"
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                className="revora-input font-mono"
              />
            </div>
            <div>
              <label htmlFor="pf-team" className="revora-label">
                Team Name
              </label>
              <input
                id="pf-team"
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="pf-mode" className="revora-label">
                Preferred Mode
              </label>
              <select
                id="pf-mode"
                value={preferredMode}
                onChange={(e) => setPreferredMode(e.target.value)}
                className="revora-input"
              >
                <option value="SOLO">Solo</option>
                <option value="DUO">Duo</option>
                <option value="SQUAD">Squad</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pf-mobile" className="revora-label">
              Mobile Number
            </label>
            <input
              id="pf-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91"
              className="revora-input"
            />
          </div>

          <button type="submit" disabled={saving} className="revora-btn-primary">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </form>

        {/* Joined Matches + Notifications */}
        <div className="space-y-6">
          <div className="revora-card overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Trophy className="w-4 h-4 text-accent" />
                Joined Matches
              </h2>
              <Link to="/tournaments" className="text-xs text-accent hover:underline">
                Browse
              </Link>
            </div>
            {loadingExtra ? (
              <div className="p-6 text-center text-xs text-ink-muted">Loading…</div>
            ) : registrations.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">
                You haven&apos;t registered for any tournaments yet.
              </div>
            ) : (
              <div className="divide-y divide-line max-h-72 overflow-y-auto">
                {registrations.map((reg) => (
                  <Link
                    key={reg.id}
                    to={`/tournaments/${reg.tournament_id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-elevated/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink truncate">
                        {reg.tournaments?.title || 'Tournament'}
                      </div>
                      <div className="text-xs text-ink-muted">
                        Slot #{reg.slot_number} · IGN: {reg.ign}
                      </div>
                    </div>
                    <StatusBadge status={reg.tournaments?.status || reg.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="revora-card overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Bell className="w-4 h-4 text-accent" />
                Notifications
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1 text-xs text-accent hover:underline font-medium"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>
            {loadingExtra ? (
              <div className="p-6 text-center text-xs text-ink-muted">Loading…</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">No notifications yet.</div>
            ) : (
              <div className="divide-y divide-line max-h-72 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`px-4 py-3 ${!n.is_read ? 'bg-accent/5' : ''}`}
                  >
                    <div className="text-xs font-medium text-ink">{n.title}</div>
                    <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">{n.body}</p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {formatDateTime(n.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={signOutOpen}
        title="Sign out of Revora?"
        description="You can sign back in anytime with your email or Google account."
        confirmLabel="Sign out"
        variant="danger"
        onConfirm={() => void handleSignOut()}
        onCancel={() => setSignOutOpen(false)}
      />
    </div>
  );
}
