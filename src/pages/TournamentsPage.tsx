import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Tournament } from '../types/database';
import { isCancelledStatus, matchesModeFilter, type ModeCategory } from '../lib/format';
import { TournamentCard } from '../components/TournamentCard';
import { CardSkeletonGrid } from '../components/LoadingSkeleton';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

type StatusFilter = 'ACTIVE' | 'ALL' | 'COMPLETED' | 'MINE';

const MODE_OPTIONS: { key: ModeCategory; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'BR', label: 'Battle Royale' },
  { key: 'CS', label: 'Clash Squad' },
  { key: 'LONE_WOLF', label: 'Lone Wolf' },
];

const STATUS_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'ACTIVE', label: 'Open & Upcoming' },
  { key: 'ALL', label: 'All' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'MINE', label: 'My Matches' },
];

export function TournamentsPage() {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [modeFilter, setModeFilter] = useState<ModeCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTournaments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: fetchErr } = await supabase
        .from('tournaments_public')
        .select('*')
        .not('status', 'in', '(CANCELLED,CANCELED)')
        .order('start_time', { ascending: false })
        .limit(100);

      if (fetchErr) {
        const fb = await supabase
          .from('tournaments')
          .select(
            'id,title,game_mode,map,match_type,entry_fee_ac,prize_pool_ac,per_kill_ac,max_slots,registered_slots,status,start_time,room_released,rules,banner_url,reward_notes,created_at,updated_at,organizer_id,format'
          )
          .not('status', 'in', '(CANCELLED,CANCELED)')
          .order('start_time', { ascending: false })
          .limit(100);
        if (fb.error) throw fb.error;
        setTournaments(((fb.data || []) as Tournament[]).filter((t) => !isCancelledStatus(t.status)));
      } else {
        setTournaments(((data || []) as Tournament[]).filter((t) => !isCancelledStatus(t.status)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tournaments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTournaments();
  }, [loadTournaments]);

  useEffect(() => {
    if (!user?.id) {
      setRegisteredIds(new Set());
      return;
    }
    supabase
      .from('registrations')
      .select('tournament_id')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) {
          setRegisteredIds(new Set(data.map((r) => r.tournament_id as string)));
        }
      });
  }, [user?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const order = (s: string) => {
      if (s === 'LIVE') return 0;
      if (s === 'REGISTRATION_OPEN') return 1;
      if (s === 'UPCOMING') return 2;
      if (s === 'COMPLETED') return 3;
      return 4;
    };

    return tournaments
      .filter((t) => {
        if (isCancelledStatus(t.status)) return false;
        if (!matchesModeFilter(t, modeFilter)) return false;
        if (statusFilter === 'ACTIVE') {
          if (!['LIVE', 'REGISTRATION_OPEN', 'UPCOMING'].includes(t.status)) return false;
        } else if (statusFilter === 'COMPLETED') {
          if (t.status !== 'COMPLETED') return false;
        } else if (statusFilter === 'MINE') {
          if (!registeredIds.has(t.id)) return false;
        }
        if (q) {
          const hay = `${t.title} ${t.map} ${t.match_type} ${t.game_mode}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => order(a.status) - order(b.status));
  }, [tournaments, modeFilter, statusFilter, query, registeredIds]);

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Tournaments</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Browse Free Fire lobbies across Battle Royale, Clash Squad, and Lone Wolf.{' '}
            <Link to="/championships" className="text-accent hover:underline">
              View Championships
            </Link>
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, map, mode…"
            className="revora-input pl-9"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-5 mb-6 border-b border-line">
        <div className="flex items-center gap-1.5 flex-wrap">
          {MODE_OPTIONS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setModeFilter(m.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-control border whitespace-nowrap transition-colors ${
                modeFilter === m.key
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-line-strong'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStatusFilter(s.key)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-control whitespace-nowrap transition-colors ${
                statusFilter === s.key
                  ? 'bg-elevated text-ink border border-line-strong'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} onRetry={() => void loadTournaments()} />
        </div>
      )}

      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No matching tournaments"
          description={
            statusFilter === 'MINE' && !user
              ? 'Sign in to view your registered tournaments.'
              : 'Try clearing your search or switching status and mode filters.'
          }
          action={
            <button
              type="button"
              onClick={() => {
                setModeFilter('ALL');
                setStatusFilter('ALL');
                setQuery('');
              }}
              className="revora-btn-secondary"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((t) => (
            <TournamentCard
              key={t.id}
              tournament={t}
              isRegistered={registeredIds.has(t.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
