import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, CheckCircle2, Trophy, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  Championship,
  ChampionshipMatch,
  ChampionshipStage,
  ChampionshipStanding,
  Team,
} from '../types/database';
import { formatAC, formatShortDate, getErrorMessage } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function ChampionshipsPage() {
  const { user, loading: authLoading } = useAuth();
  const [championships, setChampionships] = useState<Championship[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stages, setStages] = useState<ChampionshipStage[]>([]);
  const [matches, setMatches] = useState<ChampionshipMatch[]>([]);
  const [standings, setStandings] = useState<ChampionshipStanding[]>([]);
  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const [registerOpen, setRegisterOpen] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [registerSuccess, setRegisterSuccess] = useState('');

  const loadChampionships = useCallback(async () => {
    if (!user?.id) {
      setChampionships([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [champRes, teamRes] = await Promise.all([
        supabase
          .from('championships')
          .select('*')
          .order('starts_at', { ascending: false }),
        supabase
          .from('teams')
          .select('*')
          .eq('leader_user_id', user.id),
      ]);

      if (champRes.error) throw champRes.error;
      const list = (champRes.data || []) as Championship[];
      setChampionships(list);
      setSelectedId((prev) => prev || list[0]?.id || null);

      if (!teamRes.error && teamRes.data) {
        const teams = teamRes.data as Team[];
        setMyTeams(teams);
        setSelectedTeamId((prev) => prev || teams[0]?.id || '');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load championships.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading) void loadChampionships();
  }, [authLoading, loadChampionships]);

  const loadDetails = useCallback(async (champId: string) => {
    setDetailLoading(true);
    const [stRes, mRes, standingsRes] = await Promise.all([
      supabase
        .from('championship_stages')
        .select('*')
        .eq('championship_id', champId)
        .order('stage_number', { ascending: true }),
      supabase
        .from('championship_matches')
        .select('*')
        .eq('championship_id', champId)
        .order('match_number', { ascending: true }),
      supabase
        .from('championship_standings')
        .select('*')
        .eq('championship_id', champId)
        .order('leaderboard_rank', { ascending: true }),
    ]);

    setStages(!stRes.error && stRes.data ? (stRes.data as ChampionshipStage[]) : []);
    setMatches(!mRes.error && mRes.data ? (mRes.data as ChampionshipMatch[]) : []);
    setStandings(
      !standingsRes.error && standingsRes.data
        ? (standingsRes.data as ChampionshipStanding[])
        : []
    );
    setDetailLoading(false);
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadDetails(selectedId);
    }
  }, [selectedId, loadDetails]);

  const selected = championships.find((c) => c.id === selectedId) || null;

  const handleRegisterTeam = async () => {
    if (!selected || !selectedTeamId) {
      setRegisterError('Select one of your teams to register.');
      return;
    }
    setRegistering(true);
    setRegisterError('');
    try {
      const { data, error: rpcErr } = await supabase.rpc('register_championship_team', {
        p_championship_id: selected.id,
        p_team_id: selectedTeamId,
        p_group_name: groupName.trim(),
      });
      if (rpcErr) {
        setRegisterError(rpcErr.message);
        return;
      }
      const already = (data as { already_registered?: boolean } | null)?.already_registered;
      setRegisterSuccess(
        already ? 'Your team is already registered in this championship.' : 'Team registered successfully.'
      );
      setRegisterOpen(false);
      setGroupName('');
    } catch (err) {
      setRegisterError(getErrorMessage(err, 'Failed to register team.'));
    } finally {
      setRegistering(false);
    }
  };

  if (authLoading || loading) return <PageLoader />;

  if (!user) {
    return (
      <div className="max-w-shell mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          icon={Award}
          title="Sign in to view championships"
          description="Multi-stage Revora championships, verified standings, and team registration are available to signed-in players."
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
      <div>
        <h1 className="text-2xl font-semibold text-ink">Championships</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Multi-stage tournaments with verified standings tables and team registration.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadChampionships()} />}
      {registerSuccess && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-control bg-status-success/10 border border-status-success/25 text-sm text-ink">
          <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
          <span>{registerSuccess}</span>
        </div>
      )}

      {championships.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No championships published yet"
          description="Upcoming multi-stage championships and points tables will appear here once published by Revora organizers."
          action={
            <Link to="/tournaments" className="revora-btn-secondary">
              Browse daily tournaments
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Championship List */}
          <div className="space-y-3">
            {championships.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setRegisterSuccess('');
                }}
                className={`w-full text-left revora-card p-4 transition-colors ${
                  selectedId === c.id
                    ? 'border-accent bg-elevated/60'
                    : 'hover:border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] text-ink-muted font-medium">
                    {c.game_mode || 'SQUAD'}
                  </span>
                  <StatusBadge status={c.status} />
                </div>
                <h2 className="text-sm font-semibold text-ink line-clamp-1">{c.title}</h2>
                <div className="mt-2 flex items-center justify-between text-xs text-ink-secondary">
                  <span className="tabular-nums font-medium text-ink">
                    {formatAC(Number(c.prize_pool || 0))}
                  </span>
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Calendar className="w-3 h-3" />
                    {formatShortDate(c.starts_at)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Selected Championship Detail & Standings */}
          <div className="lg:col-span-2 space-y-5">
            {selected && (
              <>
                <div className="revora-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={selected.status} />
                        <span className="text-xs text-ink-muted">
                          {selected.game_mode || 'Free Fire'}
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg font-semibold text-ink">{selected.title}</h2>
                      {selected.description && (
                        <p className="mt-1 text-sm text-ink-secondary leading-relaxed">
                          {selected.description}
                        </p>
                      )}
                    </div>

                    {selected.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterError('');
                          setRegisterOpen(true);
                        }}
                        className="revora-btn-primary"
                      >
                        <Users className="w-4 h-4" />
                        Register Team
                      </button>
                    )}
                  </div>

                  {selected.rules && (
                    <div className="pt-4 border-t border-line">
                      <h3 className="text-xs font-medium text-ink-muted mb-1">Rules</h3>
                      <p className="text-sm text-ink-secondary whitespace-pre-wrap leading-relaxed">
                        {selected.rules}
                      </p>
                    </div>
                  )}
                </div>

                {/* Verified Standings Table */}
                <div className="revora-card overflow-hidden">
                  <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-accent" />
                      Verified Standings
                    </h3>
                    <span className="text-xs text-ink-muted">Official points table</span>
                  </div>
                  {detailLoading ? (
                    <div className="p-6 text-center text-xs text-ink-muted">Loading standings…</div>
                  ) : standings.length === 0 ? (
                    <div className="p-8 text-center text-sm text-ink-secondary">
                      Standings will appear once match results are verified.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-line text-[11px] uppercase tracking-wider text-ink-muted">
                            <th className="px-4 py-3 font-medium">Rank</th>
                            <th className="px-4 py-3 font-medium">Team</th>
                            <th className="px-4 py-3 font-medium text-right">Matches</th>
                            <th className="px-4 py-3 font-medium text-right">Kills</th>
                            <th className="px-4 py-3 font-medium text-right">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {standings.map((row) => (
                            <tr key={row.team_id} className="hover:bg-elevated/40">
                              <td className="px-4 py-3 font-semibold tabular-nums text-ink">
                                #{row.leaderboard_rank}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-ink">{row.team_name}</div>
                                {row.team_tag && (
                                  <div className="text-xs text-ink-muted">{row.team_tag}</div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                                {row.matches_played}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                                {row.total_kills}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                                {row.total_points}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Stages & Matches */}
                {(stages.length > 0 || matches.length > 0) && (
                  <div className="revora-card p-5 space-y-4">
                    <h3 className="text-sm font-semibold text-ink">Stages & Schedule</h3>
                    {stages.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {stages.map((st) => (
                          <div
                            key={st.id}
                            className="bg-canvas border border-line rounded-control p-3.5 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-[11px] text-ink-muted">
                                Stage {st.stage_number}
                              </div>
                              <div className="text-sm font-medium text-ink">{st.name}</div>
                            </div>
                            <StatusBadge status={st.status} />
                          </div>
                        ))}
                      </div>
                    )}
                    {matches.length > 0 && (
                      <div className="divide-y divide-line border-t border-line pt-2">
                        {matches.map((m) => (
                          <div
                            key={m.id}
                            className="py-2.5 flex items-center justify-between text-xs"
                          >
                            <span className="text-ink font-medium">
                              Match #{m.match_number} · {m.map_name || 'TBA'}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-ink-muted">
                                {formatShortDate(m.scheduled_at)}
                              </span>
                              <StatusBadge status={m.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={registerOpen}
        title="Register team for championship"
        description="Only team leaders can register their squad into a published championship."
        confirmLabel="Register Team"
        loading={registering}
        onConfirm={() => void handleRegisterTeam()}
        onCancel={() => !registering && setRegisterOpen(false)}
      >
        <div className="space-y-3">
          {registerError && <ErrorBanner message={registerError} />}
          {myTeams.length === 0 ? (
            <p className="text-xs text-ink-secondary leading-relaxed">
              You don&apos;t lead any team yet. Create a squad in the Revora Android app first, then
              return here to register it.
            </p>
          ) : (
            <>
              <div>
                <label htmlFor="champ-team" className="revora-label">
                  Select Team
                </label>
                <select
                  id="champ-team"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="revora-input"
                >
                  {myTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} {team.tag ? `[${team.tag}]` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="champ-group" className="revora-label">
                  Group (Optional)
                </label>
                <input
                  id="champ-group"
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Group A"
                  className="revora-input"
                />
              </div>
            </>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}
