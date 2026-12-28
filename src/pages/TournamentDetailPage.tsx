import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  Trophy,
  Users,
  Crosshair,
  ShieldAlert,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  Registration,
  RoomAccessResponse,
  Tournament,
  TournamentMatch,
  TournamentResult,
} from '../types/database';
import {
  formatAC,
  formatDateTime,
  getErrorMessage,
  getModeLabel,
  getSafeExternalHref,
  isCancelledStatus,
} from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AdSlot } from '../components/AdSlot';
import { PageLoader } from '../components/LoadingSkeleton';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { RevoraLogo } from '../components/RevoraLogo';

type DetailTab = 'overview' | 'room' | 'results';

export function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, wallet, refreshWallet, refreshProfile } = useAuth();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [results, setResults] = useState<TournamentResult[]>([]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Join modal state
  const [joinOpen, setJoinOpen] = useState(false);
  const [ign, setIgn] = useState('');
  const [gameUid, setGameUid] = useState('');
  const [teamName, setTeamName] = useState('');
  const [phone, setPhone] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');

  // Room access state
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomAccess, setRoomAccess] = useState<RoomAccessResponse | null>(null);
  const [matchRooms, setMatchRooms] = useState<Record<string, RoomAccessResponse>>({});
  const [copiedField, setCopiedField] = useState('');

  const loadTournament = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [tRes, rRes] = await Promise.all([
        supabase
          .from('tournaments_public')
          .select('*')
          .eq('id', id)
          .maybeSingle(),
        supabase
          .from('tournament_results')
          .select('*')
          .eq('tournament_id', id)
          .order('rank', { ascending: true }),
      ]);

      if (tRes.error) throw tRes.error;
      if (!tRes.data || isCancelledStatus((tRes.data as Tournament).status)) {
        setError('This tournament is unavailable.');
        setTournament(null);
      } else {
        setTournament(tRes.data as Tournament);
      }
      if (!rRes.error && rRes.data) setResults(rRes.data as TournamentResult[]);

      if (user?.id) {
        const [regRes, mRes] = await Promise.all([
          supabase
            .from('registrations')
            .select('*')
            .eq('tournament_id', id)
            .eq('user_id', user.id)
            .maybeSingle(),
          supabase
            .from('tournament_matches')
            .select('id,tournament_id,match_number,map_name,status,start_time,created_at')
            .eq('tournament_id', id)
            .order('match_number', { ascending: true }),
        ]);
        if (!regRes.error) {
          setRegistration((regRes.data as Registration) || null);
        }
        if (!mRes.error && mRes.data) {
          setMatches(mRes.data as TournamentMatch[]);
        } else {
          setMatches([]);
        }
      } else {
        setRegistration(null);
        setMatches([]);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load tournament details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user?.id]);

  useEffect(() => {
    void loadTournament();
  }, [loadTournament]);

  useEffect(() => {
    if (profile) {
      setIgn((v) => v || profile.free_fire_ign || '');
      setGameUid((v) => v || profile.free_fire_uid || '');
      setTeamName((v) => v || profile.team_name || '');
      setPhone((v) => v || profile.mobile_number || '');
    }
  }, [profile]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const handleRevealRoom = async () => {
    if (!id || !user) return;
    setRoomLoading(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc('get_tournament_room_access', {
        p_tournament_id: id,
      });
      if (rpcErr) {
        setRoomAccess({ status: 'error', authorized: false, message: rpcErr.message });
      } else {
        setRoomAccess(data as RoomAccessResponse);
      }
    } catch (err) {
      setRoomAccess({
        status: 'error',
        authorized: false,
        message: getErrorMessage(err, 'Could not fetch room credentials.'),
      });
    } finally {
      setRoomLoading(false);
    }
  };

  const handleRevealMatchRoom = async (matchId: string) => {
    if (!id || !user) return;
    const { data, error: rpcErr } = await supabase.rpc('get_tournament_match_room_access', {
      p_tournament_id: id,
      p_match_id: matchId,
    });
    if (rpcErr) {
      setMatchRooms((prev) => ({
        ...prev,
        [matchId]: { status: 'error', authorized: false, message: rpcErr.message },
      }));
    } else {
      setMatchRooms((prev) => ({
        ...prev,
        [matchId]: data as RoomAccessResponse,
      }));
    }
  };

  const handleJoin = async () => {
    if (!id || !user) {
      navigate('/login');
      return;
    }
    if (!ign.trim() || !gameUid.trim()) {
      setJoinError('Enter both your Free Fire IGN and Game UID.');
      return;
    }
    setJoining(true);
    setJoinError('');
    try {
      const idempotencyKey = `entry_${id}_${user.id}`;
      const { data, error: rpcErr } = await supabase.rpc('deduct_tournament_entry_fee', {
        p_tournament_id: id,
        p_ign: ign.trim(),
        p_game_uid: gameUid.trim(),
        p_team_name: teamName.trim(),
        p_contact_phone: phone.trim(),
        p_idempotency_key: idempotencyKey,
      });

      if (rpcErr) {
        setJoinError(rpcErr.message);
        return;
      }

      const slotNumber = (data as { slot_number?: number } | null)?.slot_number;
      setJoinOpen(false);
      setJoinSuccess(
        slotNumber
          ? `Registration confirmed. Assigned slot #${slotNumber}.`
          : 'Registration confirmed.'
      );
      await Promise.all([loadTournament(), refreshWallet(), refreshProfile()]);
    } catch (err) {
      setJoinError(getErrorMessage(err, 'Failed to register for tournament.'));
    } finally {
      setJoining(false);
    }
  };

  if (loading) return <PageLoader />;

  if (!tournament) {
    return (
      <div className="max-w-shell mx-auto px-4 sm:px-6 py-10 space-y-4">
        <Link
          to="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to tournaments
        </Link>
        <ErrorBanner message={error || 'Tournament not found.'} onRetry={() => void loadTournament()} />
      </div>
    );
  }

  const maxSlots = Math.max(0, tournament.max_slots || 0);
  const registered = Math.max(0, tournament.registered_slots || 0);
  const slotsLeft = Math.max(0, maxSlots - registered);
  const fillPct = maxSlots > 0 ? Math.min(100, Math.round((registered / maxSlots) * 100)) : 0;
  const isOpen = tournament.status === 'REGISTRATION_OPEN' && slotsLeft > 0;
  const balance = wallet?.available_balance ?? profile?.wallet_balance ?? 0;

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <Link
        to="/tournaments"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink mb-4 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to tournaments
      </Link>

      {joinSuccess && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-3 rounded-control bg-status-success/10 border border-status-success/25 text-sm text-ink">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
          <span>{joinSuccess}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Banner Card */}
          <div className="revora-card overflow-hidden">
            <div className="relative aspect-[16/8] bg-elevated border-b border-line">
              {getSafeExternalHref(tournament.banner_url) ? (
                <img
                  src={getSafeExternalHref(tournament.banner_url)!}
                  alt={tournament.title}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-canvas">
                  <RevoraLogo size={44} showWordmark={false} className="opacity-45" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-canvas/85 via-canvas/15 to-transparent" />
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="px-2.5 py-1 text-[11px] font-medium text-ink bg-canvas/85 border border-line rounded-control">
                  Free Fire · {getModeLabel(tournament.match_type)}
                </span>
                <StatusBadge status={registration ? 'CONFIRMED' : tournament.status} />
              </div>
              <div className="absolute bottom-4 left-4 right-4">
                <h1 className="text-xl sm:text-2xl font-semibold text-ink">
                  {tournament.title}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {tournament.map || 'BERMUDA'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDateTime(tournament.start_time)}
                  </span>
                  <span>{tournament.game_mode}</span>
                </div>
              </div>
            </div>

            {/* Key stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line">
              <div className="p-4">
                <div className="text-[11px] text-ink-muted flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> Prize Pool
                </div>
                <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                  {formatAC(tournament.prize_pool_ac)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] text-ink-muted flex items-center gap-1">
                  <Crosshair className="w-3 h-3" /> Per Kill
                </div>
                <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                  {tournament.per_kill_ac > 0 ? formatAC(tournament.per_kill_ac) : '—'}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] text-ink-muted">Entry Fee</div>
                <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                  {tournament.entry_fee_ac > 0 ? formatAC(tournament.entry_fee_ac) : 'Free'}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] text-ink-muted flex items-center gap-1">
                  <Users className="w-3 h-3" /> Slots
                </div>
                <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                  {registered}/{maxSlots}
                </div>
              </div>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="flex items-center gap-1 border-b border-line">
            {(
              [
                { id: 'overview', label: 'Overview & Rules' },
                { id: 'room', label: 'Matches & Room' },
                { id: 'results', label: `Results${results.length ? ` (${results.length})` : ''}` },
              ] as { id: DetailTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  tab === t.id
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-secondary hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="revora-card p-5 space-y-3">
                <h2 className="text-sm font-semibold text-ink">Format</h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {tournament.match_type || tournament.game_mode}
                </p>
                {tournament.reward_notes && (
                  <div className="pt-3 border-t border-line">
                    <h3 className="text-xs font-medium text-ink-muted mb-1">Reward Breakdown</h3>
                    <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
                      {tournament.reward_notes}
                    </p>
                  </div>
                )}
              </div>

              <div className="revora-card p-5">
                <h2 className="text-sm font-semibold text-ink mb-2">Rules & Fair Play</h2>
                {tournament.rules ? (
                  <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
                    {tournament.rules}
                  </p>
                ) : (
                  <p className="text-sm text-ink-muted">
                    Standard Revora Free Fire rules apply. No emulators, hacks, or teaming allowed.
                    Join the custom room 5 minutes before start time with your registered IGN and UID.
                  </p>
                )}
              </div>

              {/* Modular Ad Slot — ONLY below rules on Tournament Details when enabled */}
              <AdSlot format="rectangle" slotId="tournament-below-rules" />
            </div>
          )}

          {tab === 'room' && (
            <div className="space-y-4">
              <div className="revora-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-accent" />
                    <h2 className="text-sm font-semibold text-ink">Custom Room Access</h2>
                  </div>
                  <span className="text-xs text-ink-muted">
                    {tournament.room_released ? 'Released' : 'Waiting for release'}
                  </span>
                </div>

                {!user ? (
                  <div className="text-sm text-ink-secondary">
                    <Link to="/login" className="text-accent hover:underline font-medium">
                      Sign in
                    </Link>{' '}
                    with your registered account to reveal custom room credentials.
                  </div>
                ) : !registration ? (
                  <div className="flex items-start gap-2.5 text-sm text-ink-secondary">
                    <Lock className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
                    <span>
                      Only confirmed participants can view the Room ID and Password once released.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {!roomAccess && (
                      <button
                        type="button"
                        onClick={() => void handleRevealRoom()}
                        disabled={roomLoading}
                        className="revora-btn-primary"
                      >
                        <KeyRound className="w-4 h-4" />
                        {roomLoading ? 'Checking…' : 'Reveal Room ID & Password'}
                      </button>
                    )}

                    {roomAccess && !roomAccess.authorized && (
                      <div className="space-y-3">
                        <div className="flex items-start gap-2.5 text-sm text-ink-secondary">
                          <ShieldAlert className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
                          <span>
                            {roomAccess.message || 'Room credentials have not been released yet.'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRevealRoom()}
                          disabled={roomLoading}
                          className="revora-btn-secondary text-xs py-1.5"
                        >
                          Refresh status
                        </button>
                      </div>
                    )}

                    {roomAccess?.authorized && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="bg-canvas border border-line rounded-control p-3.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-ink-muted">Room ID</div>
                            <div className="mt-0.5 font-mono text-base font-semibold text-ink">
                              {roomAccess.room_id || 'Pending'}
                            </div>
                          </div>
                          {roomAccess.room_id && (
                            <button
                              type="button"
                              onClick={() => void handleCopy('roomId', roomAccess.room_id!)}
                              className="revora-btn-ghost p-2"
                              aria-label="Copy Room ID"
                            >
                              {copiedField === 'roomId' ? (
                                <CheckCircle2 className="w-4 h-4 text-status-success" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                        <div className="bg-canvas border border-line rounded-control p-3.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-ink-muted">Password</div>
                            <div className="mt-0.5 font-mono text-base font-semibold text-ink">
                              {roomAccess.room_password || 'Pending'}
                            </div>
                          </div>
                          {roomAccess.room_password && (
                            <button
                              type="button"
                              onClick={() => void handleCopy('roomPw', roomAccess.room_password!)}
                              className="revora-btn-ghost p-2"
                              aria-label="Copy Room Password"
                            >
                              {copiedField === 'roomPw' ? (
                                <CheckCircle2 className="w-4 h-4 text-status-success" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Match Schedule */}
              {matches.length > 0 && (
                <div className="revora-card overflow-hidden">
                  <div className="px-4 py-3 border-b border-line">
                    <h3 className="text-sm font-semibold text-ink">Scheduled Matches</h3>
                  </div>
                  <div className="divide-y divide-line">
                    {matches.map((m) => {
                      const mr = matchRooms[m.id];
                      return (
                        <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-ink">
                                Match #{m.match_number} · {m.map_name}
                              </span>
                              <StatusBadge status={m.status} />
                            </div>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {formatDateTime(m.start_time)}
                            </p>
                          </div>
                          {registration && (
                            <div className="flex flex-col sm:items-end gap-1.5">
                              {mr?.authorized ? (
                                <div className="text-xs font-mono text-ink-secondary">
                                  ID: <span className="text-ink">{mr.room_id || '—'}</span> · PW:{' '}
                                  <span className="text-ink">{mr.room_password || '—'}</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleRevealMatchRoom(m.id)}
                                  className="revora-btn-secondary py-1.5 px-3 text-xs"
                                >
                                  Check match room
                                </button>
                              )}
                              {mr && !mr.authorized && (
                                <span className="text-[11px] text-ink-muted">{mr.message}</span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'results' && (
            <div className="space-y-4">
              {results.length === 0 ? (
                <EmptyState
                  icon={Trophy}
                  title="Results not published yet"
                  description="Official match rankings, kills, and AC rewards will appear here after verification."
                />
              ) : (
                <div className="revora-card overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-muted">
                        <th className="px-4 py-3 font-medium">Rank</th>
                        <th className="px-4 py-3 font-medium">Team / Player</th>
                        <th className="px-4 py-3 font-medium text-right">Kills</th>
                        <th className="px-4 py-3 font-medium text-right">Reward</th>
                        <th className="px-4 py-3 font-medium text-right">Payout</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {results.map((r) => (
                        <tr key={r.id} className="hover:bg-elevated/40">
                          <td className="px-4 py-3 font-semibold tabular-nums text-ink">
                            #{r.rank}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-ink">
                              {r.winner_team_name || r.winner_leader_name || 'Player'}
                            </div>
                            {r.winner_team_name && r.winner_leader_name && (
                              <div className="text-xs text-ink-muted">
                                {r.winner_leader_name}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                            {r.kills}
                          </td>
                          <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">
                            {formatAC(r.total_reward_ac || r.prize_amount_ac)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StatusBadge status={r.payout_status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Sidebar Action Panel */}
        <aside className="space-y-4">
          <div className="revora-card p-5 lg:sticky lg:top-20 space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-ink-secondary">Lobby slots</span>
                <span className="font-medium text-ink tabular-nums">
                  {registered} / {maxSlots}
                </span>
              </div>
              <div className="h-1.5 w-full bg-canvas rounded-full overflow-hidden">
                <div
                  className={`h-full ${fillPct >= 100 ? 'bg-status-danger' : 'bg-accent'}`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">
                {slotsLeft === 0
                  ? 'All slots are filled.'
                  : `${slotsLeft} ${slotsLeft === 1 ? 'slot' : 'slots'} remaining`}
              </p>
            </div>

            {registration ? (
              <div className="pt-4 border-t border-line space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-status-success">
                  <CheckCircle2 className="w-4 h-4" />
                  Registered · Slot #{registration.slot_number}
                </div>
                <div className="text-xs text-ink-secondary space-y-1">
                  <div>IGN: <span className="text-ink">{registration.ign}</span></div>
                  <div>UID: <span className="text-ink font-mono">{registration.game_uid}</span></div>
                  {registration.team_name && (
                    <div>Team: <span className="text-ink">{registration.team_name}</span></div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTab('room');
                    void handleRevealRoom();
                  }}
                  className="revora-btn-primary w-full"
                >
                  <KeyRound className="w-4 h-4" />
                  View Room Credentials
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-line space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-secondary">Entry fee</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {tournament.entry_fee_ac > 0 ? formatAC(tournament.entry_fee_ac) : 'Free'}
                  </span>
                </div>
                {user && tournament.entry_fee_ac > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-muted">Your AC balance</span>
                    <span
                      className={`tabular-nums font-medium ${
                        balance < tournament.entry_fee_ac
                          ? 'text-status-danger'
                          : 'text-ink-secondary'
                      }`}
                    >
                      {formatAC(balance)}
                    </span>
                  </div>
                )}

                {user ? (
                  <button
                    type="button"
                    disabled={!isOpen}
                    onClick={() => {
                      setJoinError('');
                      setJoinOpen(true);
                    }}
                    className="revora-btn-primary w-full"
                  >
                    {isOpen
                      ? tournament.entry_fee_ac > 0
                        ? `Join · ${formatAC(tournament.entry_fee_ac)}`
                        : 'Join Free'
                      : tournament.status === 'REGISTRATION_OPEN'
                        ? 'Lobby Full'
                        : 'Registration Closed'}
                  </button>
                ) : (
                  <Link to="/login" className="revora-btn-primary w-full">
                    Sign in to join
                  </Link>
                )}

                {user && tournament.entry_fee_ac > 0 && balance < tournament.entry_fee_ac && (
                  <Link
                    to="/wallet"
                    className="block text-center text-xs text-accent hover:underline"
                  >
                    Add AC in Wallet
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Registration Confirmation Modal */}
      <ConfirmDialog
        open={joinOpen}
        title={`Join ${tournament.title}`}
        description={
          tournament.entry_fee_ac > 0
            ? `${formatAC(tournament.entry_fee_ac)} will be deducted from your wallet atomically upon confirmation.`
            : 'Confirm your in-game details to claim a free slot in this tournament.'
        }
        confirmLabel={
          tournament.entry_fee_ac > 0
            ? `Confirm & Pay ${formatAC(tournament.entry_fee_ac)}`
            : 'Confirm Registration'
        }
        loading={joining}
        onConfirm={() => void handleJoin()}
        onCancel={() => !joining && setJoinOpen(false)}
      >
        <div className="space-y-3">
          {joinError && <ErrorBanner message={joinError} />}
          <div>
            <label htmlFor="join-ign" className="revora-label">
              Free Fire IGN *
            </label>
            <input
              id="join-ign"
              type="text"
              value={ign}
              onChange={(e) => setIgn(e.target.value)}
              placeholder="Your in-game name"
              className="revora-input"
              required
            />
          </div>
          <div>
            <label htmlFor="join-uid" className="revora-label">
              Free Fire UID *
            </label>
            <input
              id="join-uid"
              type="text"
              value={gameUid}
              onChange={(e) => setGameUid(e.target.value)}
              placeholder="Numeric player UID"
              className="revora-input font-mono"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="join-team" className="revora-label">
                Team Name
              </label>
              <input
                id="join-team"
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Optional"
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="join-phone" className="revora-label">
                Contact Phone
              </label>
              <input
                id="join-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="revora-input"
              />
            </div>
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
