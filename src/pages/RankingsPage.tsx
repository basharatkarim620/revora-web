import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, RefreshCw, Target, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  Mission,
  PlayerMissionProgress,
  PlayerRankedProfile,
  PublicPlayerProfile,
  RankedSeason,
} from '../types/database';
import { formatShortDate, getErrorMessage } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';

export function RankingsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'leaderboard' | 'missions'>('leaderboard');
  const [season, setSeason] = useState<RankedSeason | null>(null);
  const [ranked, setRanked] = useState<PlayerRankedProfile[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PublicPlayerProfile>>({});
  const [missions, setMissions] = useState<Mission[]>([]);
  const [progress, setProgress] = useState<Record<string, PlayerMissionProgress>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [seasonRes, rankedRes, missionRes] = await Promise.all([
        supabase
          .from('ranked_seasons')
          .select('*')
          .eq('is_active', true)
          .order('starts_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('player_ranked_profiles')
          .select('*')
          .order('seasonal_rp', { ascending: false })
          .limit(50),
        supabase
          .from('missions')
          .select('*')
          .order('category', { ascending: true })
          .limit(40),
      ]);

      if (!seasonRes.error && seasonRes.data) setSeason(seasonRes.data as RankedSeason);
      if (!rankedRes.error && rankedRes.data) setRanked(rankedRes.data as PlayerRankedProfile[]);
      if (!missionRes.error && missionRes.data) setMissions(missionRes.data as Mission[]);

      if (user?.id) {
        const [profRes, progRes] = await Promise.all([
          supabase
            .from('public_player_profiles')
            .select('id,username,full_name,free_fire_ign,free_fire_uid,team_name,booyah_count,total_matches,total_kills,avatar_url')
            .limit(200),
          supabase
            .from('player_mission_progress')
            .select('*')
            .eq('user_id', user.id),
        ]);
        if (!profRes.error && profRes.data) {
          const map: Record<string, PublicPlayerProfile> = {};
          for (const p of profRes.data as PublicPlayerProfile[]) {
            map[p.id] = p;
          }
          setProfiles(map);
        }
        if (!progRes.error && progRes.data) {
          const pMap: Record<string, PlayerMissionProgress> = {};
          for (const pr of progRes.data as PlayerMissionProgress[]) {
            pMap[pr.mission_id] = pr;
          }
          setProgress(pMap);
        }
      } else {
        setProfiles({});
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load rankings.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefreshMissions = async () => {
    if (!user) return;
    setRefreshing(true);
    setError('');
    const { error: rpcErr } = await supabase.rpc('refresh_player_mission_progress');
    if (rpcErr) {
      setError(rpcErr.message);
    } else {
      setNotice('Mission progress refreshed.');
      await loadData();
    }
    setRefreshing(false);
  };

  const handleClaim = async (missionId: string, periodKey: string) => {
    setError('');
    const { error: rpcErr } = await supabase.rpc('claim_mission_reward', {
      p_mission_id: missionId,
      p_period_key: periodKey,
    });
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    setNotice('Mission reward claimed.');
    await loadData();
  };

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
            {season ? season.display_name || season.name : 'Ranked'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Rankings & Missions</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {season
              ? `${season.subtitle || 'Verified tournament RP'} · ${formatShortDate(season.starts_at)} – ${formatShortDate(season.ends_at)}`
              : 'Live player leaderboard and seasonal RP missions.'}
          </p>
        </div>

        {tab === 'missions' && user && (
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefreshMissions()}
            className="revora-btn-secondary text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh progress
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadData()} />}
      {notice && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-control bg-status-success/10 border border-status-success/25 text-sm text-ink">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
          {notice}
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-line">
        <button
          type="button"
          onClick={() => setTab('leaderboard')}
          className={`px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'leaderboard'
              ? 'border-accent text-ink'
              : 'border-transparent text-ink-secondary hover:text-ink'
          }`}
        >
          Leaderboard
        </button>
        <button
          type="button"
          onClick={() => setTab('missions')}
          className={`px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'missions'
              ? 'border-accent text-ink'
              : 'border-transparent text-ink-secondary hover:text-ink'
          }`}
        >
          Missions ({missions.length})
        </button>
      </div>

      {tab === 'leaderboard' && (
        ranked.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No ranked standings yet"
            description="Complete verified tournaments to earn RP and climb the Revora leaderboard."
          />
        ) : (
          <div className="revora-card overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Player</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium text-right">Seasonal RP</th>
                  <th className="px-4 py-3 font-medium text-right">Career RP</th>
                  <th className="px-4 py-3 font-medium text-right">Kills</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ranked.map((row, idx) => {
                  const prof = profiles[row.user_id];
                  return (
                    <tr key={row.user_id} className="hover:bg-elevated/40">
                      <td className="px-4 py-3 font-semibold tabular-nums text-ink">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">
                          {prof?.free_fire_ign || prof?.username || 'Player'}
                        </div>
                        {prof?.team_name && (
                          <div className="text-xs text-ink-muted">{prof.team_name}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {[row.current_rank, row.current_division].filter(Boolean).join(' ') || 'Unranked'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                        {row.seasonal_rp}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                        {row.career_rp}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                        {prof?.total_kills ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'missions' && (
        missions.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No active missions"
            description="Check back soon for new daily and seasonal RP missions."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missions.map((m) => {
              const pr = progress[m.id];
              const current = pr?.current_value ?? 0;
              const target = pr?.target_value_snapshot ?? m.target_value ?? 1;
              const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
              const canClaim = pr && pr.status === 'COMPLETED';
              return (
                <div key={m.id} className="revora-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-ink-muted">
                        {m.category}
                      </div>
                      <h2 className="mt-0.5 text-sm font-semibold text-ink">{m.title}</h2>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-elevated border border-line rounded-control text-ink tabular-nums shrink-0">
                      <Award className="w-3 h-3 text-accent" />
                      +{m.reward_rp} RP
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{m.description}</p>
                  {user && (
                    <div className="space-y-1.5 pt-2 border-t border-line">
                      <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span className="tabular-nums">
                          {current} / {target}
                        </span>
                        {pr?.status ? <StatusBadge status={pr.status} /> : <span>{pct}%</span>}
                      </div>
                      <div className="h-1.5 w-full bg-canvas rounded-full overflow-hidden">
                        <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      {canClaim && pr && (
                        <button
                          type="button"
                          onClick={() => void handleClaim(m.id, pr.period_key)}
                          className="revora-btn-primary w-full py-2 text-xs mt-2"
                        >
                          Claim +{m.reward_rp} RP
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
