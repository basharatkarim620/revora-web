import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  FriendRequest,
  PlayerAvailabilityPost,
  PublicPlayerProfile,
  SquadRecruitmentPost,
  Team,
  TeamInvitation,
  TeamJoinRequest,
  TeamMember,
} from '../types/database';
import { getErrorMessage, getSafeExternalHref } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';

type SquadTab = 'squads' | 'teammates' | 'requests' | 'mine';

const GAMEPLAY_ROLES = ['Rusher', 'Sniper', 'Support', 'IGL', 'Flanker', 'All-Rounder'];

export function SquadsPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<SquadTab>('squads');
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [recruitPosts, setRecruitPosts] = useState<SquadRecruitmentPost[]>([]);
  const [playerPosts, setPlayerPosts] = useState<PlayerAvailabilityPost[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PublicPlayerProfile>>({});
  const [joinRequests, setJoinRequests] = useState<TeamJoinRequest[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [openOnly, setOpenOnly] = useState(false);

  // Join squad modal
  const [joinTeam, setJoinTeam] = useState<Team | null>(null);
  const [joinRole, setJoinRole] = useState('Rusher');
  const [joinMessage, setJoinMessage] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Create squad modal
  const [createOpen, setCreateOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamTag, setTeamTag] = useState('');
  const [teamMode, setTeamMode] = useState('SQUAD');
  const [teamDesc, setTeamDesc] = useState('');

  // Invite player modal
  const [inviteTarget, setInviteTarget] = useState<PublicPlayerProfile | null>(null);
  const [inviteMessage, setInviteMessage] = useState('');

  // Post availability modal
  const [availOpen, setAvailOpen] = useState(false);
  const [availMode, setAvailMode] = useState('SQUAD');
  const [availRole, setAvailRole] = useState('Rusher');
  const [availStyle, setAvailStyle] = useState('Aggressive');
  const [availTime, setAvailTime] = useState('Evenings IST');
  const [availDesc, setAvailDesc] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [teamsRes, membersRes] = await Promise.all([
        supabase.from('teams').select('*').order('created_at', { ascending: false }).limit(80),
        supabase.from('team_members').select('*').limit(400),
      ]);
      if (teamsRes.error) throw teamsRes.error;
      setTeams((teamsRes.data || []) as Team[]);
      setMembers((membersRes.data || []) as TeamMember[]);

      if (!user?.id) {
        setRecruitPosts([]);
        setPlayerPosts([]);
        setProfiles({});
        setJoinRequests([]);
        setInvitations([]);
        setFriendRequests([]);
        return;
      }

      const [recRes, availRes, profRes, joinRes, invRes, frRes] = await Promise.all([
        supabase
          .from('squad_recruitment_posts')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(80),
        supabase
          .from('player_availability_posts')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(80),
        supabase
          .from('public_player_profile_data')
          .select('id,username,full_name,free_fire_ign,free_fire_uid,team_name,booyah_count,total_matches,total_kills,avatar_url,career_rp,seasonal_rp,current_rank,current_division')
          .limit(200),
        supabase
          .from('team_join_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('team_invitations')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('friend_requests')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(80),
      ]);

      if (!recRes.error && recRes.data) setRecruitPosts(recRes.data as SquadRecruitmentPost[]);
      if (!availRes.error && availRes.data) setPlayerPosts(availRes.data as PlayerAvailabilityPost[]);
      if (!profRes.error && profRes.data) {
        const map: Record<string, PublicPlayerProfile> = {};
        for (const p of profRes.data as PublicPlayerProfile[]) {
          map[p.id] = p;
        }
        setProfiles(map);
      }
      if (!joinRes.error && joinRes.data) setJoinRequests(joinRes.data as TeamJoinRequest[]);
      if (!invRes.error && invRes.data) setInvitations(invRes.data as TeamInvitation[]);
      if (!frRes.error && frRes.data) setFriendRequests(frRes.data as FriendRequest[]);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load squads and players.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading) void loadAll();
  }, [authLoading, loadAll]);

  const memberCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of members) {
      counts[m.team_id] = (counts[m.team_id] || 0) + 1;
    }
    return counts;
  }, [members]);

  const recruitByTeam = useMemo(() => {
    const map: Record<string, SquadRecruitmentPost> = {};
    for (const r of recruitPosts) {
      if (r.is_open) map[r.team_id] = r;
    }
    return map;
  }, [recruitPosts]);

  const myLedTeam = useMemo(
    () => (user?.id ? teams.find((t) => t.leader_user_id === user.id) || null : null),
    [teams, user?.id]
  );

  const myMemberTeamIds = useMemo(() => {
    const set = new Set<string>();
    if (!user?.id) return set;
    for (const m of members) {
      if (m.user_id === user.id) set.add(m.team_id);
    }
    if (myLedTeam) set.add(myLedTeam.id);
    return set;
  }, [members, user?.id, myLedTeam]);

  const myTeam = useMemo(() => {
    if (myLedTeam) return myLedTeam;
    const firstId = Array.from(myMemberTeamIds)[0];
    return firstId ? teams.find((t) => t.id === firstId) || null : null;
  }, [myLedTeam, myMemberTeamIds, teams]);

  const myAvailability = useMemo(
    () => (user?.id ? playerPosts.find((p) => p.player_id === user.id) || null : null),
    [playerPosts, user?.id]
  );

  const pendingBadgeCount = useMemo(() => {
    if (!user?.id) return 0;
    const incJoin = joinRequests.filter(
      (r) => r.status === 'PENDING' && (r.player_id === user.id || myLedTeam?.id === r.team_id)
    ).length;
    const incInv = invitations.filter(
      (i) => i.status === 'PENDING' && (i.player_id === user.id || i.invited_by === user.id)
    ).length;
    const incFr = friendRequests.filter(
      (f) => f.status === 'PENDING' && (f.recipient_id === user.id || f.sender_id === user.id)
    ).length;
    return incJoin + incInv + incFr;
  }, [joinRequests, invitations, friendRequests, user?.id, myLedTeam?.id]);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (modeFilter !== 'ALL' && (t.game_mode || '').toUpperCase() !== modeFilter) return false;
      if (openOnly && t.recruitment_status !== 'OPEN') return false;
      if (q) {
        const hay = `${t.name} ${t.tag} ${t.description || ''} ${t.game_mode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teams, modeFilter, openOnly, query]);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playerPosts.filter((p) => {
      if (!p.is_active && p.player_id !== user?.id) return false;
      if (modeFilter !== 'ALL' && (p.preferred_mode || '').toUpperCase() !== modeFilter) return false;
      if (q) {
        const prof = profiles[p.player_id];
        const hay = `${prof?.free_fire_ign || ''} ${prof?.username || ''} ${prof?.full_name || ''} ${p.preferred_role} ${p.play_style} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [playerPosts, profiles, modeFilter, query, user?.id]);

  const getFriendStatus = (otherId: string): FriendRequest | undefined =>
    friendRequests.find(
      (f) =>
        (f.sender_id === user?.id && f.recipient_id === otherId) ||
        (f.recipient_id === user?.id && f.sender_id === otherId)
    );

  const handleRequestJoin = async () => {
    if (!joinTeam || !user) return;
    setActionLoading(true);
    setActionError('');
    try {
      const { error: rpcErr } = await supabase.rpc('request_team_join', {
        p_team_id: joinTeam.id,
        p_requested_role: joinRole,
        p_message: joinMessage.trim(),
      });
      if (rpcErr) {
        setActionError(rpcErr.message);
        return;
      }
      setJoinTeam(null);
      setJoinMessage('');
      setNotice(`Join request sent to ${joinTeam.name}.`);
      await loadAll();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not send join request.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateSquad = async () => {
    if (!user?.id || !teamName.trim()) {
      setActionError('Enter a squad name.');
      return;
    }
    setActionLoading(true);
    setActionError('');
    try {
      const cleanTag = teamTag.trim().toUpperCase().slice(0, 6);
      const { data: created, error: createErr } = await supabase
        .from('teams')
        .insert({
          name: teamName.trim(),
          tag: cleanTag,
          logo_url: '',
          leader_user_id: user.id,
          description: teamDesc.trim(),
          game_mode: teamMode,
          team_type: 'TOURNAMENT',
          max_members: teamMode === 'DUO' ? 2 : teamMode === 'SOLO' ? 1 : 4,
          recruitment_status: 'OPEN',
        })
        .select('*')
        .single();

      if (createErr || !created) {
        setActionError(createErr?.message || 'Failed to create squad.');
        return;
      }

      await supabase.from('team_members').insert({
        team_id: created.id,
        user_id: user.id,
        role: 'LEADER',
        gameplay_role: 'IGL',
      });

      await supabase.from('squad_recruitment_posts').insert({
        team_id: created.id,
        leader_user_id: user.id,
        game_mode: teamMode,
        team_type: 'TOURNAMENT',
        description: teamDesc.trim() || `${teamName.trim()} is recruiting competitive players.`,
        required_roles: ['Rusher', 'Support'],
        is_open: true,
        role_slots: {},
      });

      setCreateOpen(false);
      setTeamName('');
      setTeamTag('');
      setTeamDesc('');
      setNotice('Squad created and listed for recruitment.');
      setTab('mine');
      await loadAll();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not create squad.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handlePostAvailability = async () => {
    if (!user?.id) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (myAvailability) {
        const { error: updErr } = await supabase
          .from('player_availability_posts')
          .update({
            preferred_mode: availMode,
            preferred_role: availRole,
            play_style: availStyle.trim(),
            availability: availTime.trim(),
            description: availDesc.trim(),
            is_active: true,
          })
          .eq('id', myAvailability.id);
        if (updErr) {
          setActionError(updErr.message);
          return;
        }
      } else {
        const { error: insErr } = await supabase.from('player_availability_posts').insert({
          player_id: user.id,
          preferred_mode: availMode,
          preferred_role: availRole,
          play_style: availStyle.trim(),
          availability: availTime.trim(),
          description: availDesc.trim(),
          is_active: true,
        });
        if (insErr) {
          setActionError(insErr.message);
          return;
        }
      }
      setAvailOpen(false);
      setNotice('Your player availability card is now live.');
      await loadAll();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to save availability post.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendInvite = async () => {
    if (!myLedTeam || !inviteTarget) return;
    setActionLoading(true);
    setActionError('');
    try {
      const { error: rpcErr } = await supabase.rpc('send_team_invitation', {
        p_team_id: myLedTeam.id,
        p_player_id: inviteTarget.id,
        p_message: inviteMessage.trim(),
      });
      if (rpcErr) {
        setActionError(rpcErr.message);
        return;
      }
      setInviteTarget(null);
      setInviteMessage('');
      setNotice(`Invitation sent to ${inviteTarget.free_fire_ign || inviteTarget.username}.`);
      await loadAll();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to send invitation.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleFriendRequest = async (playerId: string) => {
    if (!user) return;
    setError('');
    const { error: rpcErr } = await supabase.rpc('send_friend_request', {
      p_recipient_id: playerId,
    });
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    setNotice('Friend request sent.');
    await loadAll();
  };

  const runRpcAction = async (fn: string, params: Record<string, unknown>, successMsg: string) => {
    setError('');
    const { error: rpcErr } = await supabase.rpc(fn, params);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    setNotice(successMsg);
    await loadAll();
  };

  if (authLoading || loading) return <PageLoader />;

  return (
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Squads & Teammates</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Find an active squad, recruit teammates, and manage invitations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user && !myTeam && (
            <button
              type="button"
              onClick={() => {
                setActionError('');
                setCreateOpen(true);
              }}
              className="revora-btn-primary"
            >
              <Plus className="w-4 h-4" />
              Create Squad
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => {
                setActionError('');
                if (myAvailability) {
                  setAvailMode(myAvailability.preferred_mode || 'SQUAD');
                  setAvailRole(myAvailability.preferred_role || 'Rusher');
                  setAvailStyle(myAvailability.play_style || '');
                  setAvailTime(myAvailability.availability || '');
                  setAvailDesc(myAvailability.description || '');
                }
                setAvailOpen(true);
              }}
              className="revora-btn-secondary"
            >
              <UserPlus className="w-4 h-4" />
              {myAvailability ? 'Edit Looking for Team' : 'Post Availability'}
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadAll()} />}
      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-control bg-status-success/10 border border-status-success/25 text-sm text-ink">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notice"
            className="text-ink-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto">
        {(
          [
            { id: 'squads', label: `Find a Squad (${teams.length})` },
            { id: 'teammates', label: `Find a Teammate (${filteredPlayers.length})` },
            {
              id: 'requests',
              label: `Requests${pendingBadgeCount > 0 ? ` (${pendingBadgeCount})` : ''}`,
            },
            { id: 'mine', label: 'My Squad' },
          ] as { id: SquadTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === 'squads' || tab === 'teammates') && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'squads' ? 'Search squad name or tag…' : 'Search IGN, role, style…'}
              className="revora-input pl-9"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {['ALL', 'SQUAD', 'DUO', 'SOLO'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-control border transition-colors ${
                  modeFilter === m
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink'
                }`}
              >
                {m === 'ALL' ? 'All Modes' : m}
              </button>
            ))}
            {tab === 'squads' && (
              <button
                type="button"
                onClick={() => setOpenOnly((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-control border transition-colors ${
                  openOnly
                    ? 'bg-elevated text-ink border-line-strong'
                    : 'bg-surface text-ink-muted border-line hover:text-ink'
                }`}
              >
                Open Only
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB: Find a Squad */}
      {tab === 'squads' && (
        filteredTeams.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No squads match your filter"
            description="Try clearing search or create your own competitive squad."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTeams.map((team) => {
              const count = memberCounts[team.id] ?? 0;
              const max = team.max_members || 4;
              const isOpen = team.recruitment_status === 'OPEN' && count < max;
              const isMine = myMemberTeamIds.has(team.id);
              const post = recruitByTeam[team.id];
              const alreadyRequested = joinRequests.some(
                (r) => r.team_id === team.id && r.player_id === user?.id && r.status === 'PENDING'
              );
              const logo = getSafeExternalHref(team.logo_url);

              return (
                <div key={team.id} className="revora-card p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-control bg-elevated border border-line overflow-hidden flex items-center justify-center shrink-0 text-xs font-semibold text-ink-secondary">
                        {logo ? (
                          <img src={logo} alt={team.name} className="w-full h-full object-cover" />
                        ) : (
                          (team.tag || team.name).slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-ink truncate">
                          {team.name}{' '}
                          {team.tag && (
                            <span className="text-ink-muted font-normal">[{team.tag}]</span>
                          )}
                        </h2>
                        <p className="text-xs text-ink-muted">
                          {team.game_mode || 'SQUAD'} · {count}/{max} members
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={isOpen ? 'OPEN' : 'COMPLETED'} />
                  </div>

                  <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2 flex-1">
                    {post?.description || team.description || 'Competitive Free Fire squad on Revora.'}
                  </p>

                  {post?.required_roles && post.required_roles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {post.required_roles.slice(0, 3).map((role) => (
                        <span
                          key={role}
                          className="px-2 py-0.5 text-[11px] bg-canvas border border-line rounded-control text-ink-secondary"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-3 border-t border-line">
                    {!user ? (
                      <Link to="/login" className="revora-btn-secondary w-full py-2 text-xs">
                        Sign in to request
                      </Link>
                    ) : isMine ? (
                      <Link to="/chat?tab=squad" className="revora-btn-secondary w-full py-2 text-xs">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Open Squad Chat
                      </Link>
                    ) : alreadyRequested ? (
                      <span className="block text-center text-xs text-status-warning py-2">
                        Request pending
                      </span>
                    ) : isOpen && post ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError('');
                          setJoinTeam(team);
                        }}
                        className="revora-btn-primary w-full py-2 text-xs"
                      >
                        Request to Join
                      </button>
                    ) : (
                      <span className="block text-center text-xs text-ink-muted py-2">
                        {isOpen ? 'Invite only' : 'Roster full'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB: Find a Teammate */}
      {tab === 'teammates' && (
        !user ? (
          <EmptyState
            icon={UserPlus}
            title="Sign in to discover teammates"
            description="Player availability cards, career stats, friend requests, and squad invitations require an account."
            action={
              <Link to="/login" className="revora-btn-primary">
                Sign in
              </Link>
            }
          />
        ) : filteredPlayers.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="No players currently listed"
            description="Post your availability so squad leaders can invite you."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlayers.map((post) => {
              const prof = profiles[post.player_id];
              const isSelf = post.player_id === user.id;
              const fr = getFriendStatus(post.player_id);
              const avatar = getSafeExternalHref(prof?.avatar_url);

              return (
                <div key={post.id} className="revora-card p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-control bg-elevated border border-line overflow-hidden flex items-center justify-center shrink-0 text-xs font-semibold text-ink-secondary">
                        {avatar ? (
                          <img src={avatar} alt={prof?.free_fire_ign || 'Player'} className="w-full h-full object-cover" />
                        ) : (
                          (prof?.free_fire_ign || prof?.username || 'P').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-ink truncate">
                          {prof?.free_fire_ign || prof?.username || prof?.full_name || 'Player'}
                        </h2>
                        <p className="text-xs text-ink-muted truncate">
                          {post.preferred_mode} · {post.preferred_role || 'Flexible'}
                        </p>
                      </div>
                    </div>
                    {prof?.current_rank && (
                      <span className="px-2 py-0.5 text-[10px] font-medium bg-elevated border border-line rounded-control text-ink-secondary whitespace-nowrap">
                        {prof.current_rank}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2 flex-1">
                    {post.description || `${post.play_style || 'Team player'} · ${post.availability || 'Flexible schedule'}`}
                  </p>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-[11px]">
                    <div>
                      <div className="text-ink-muted">Matches</div>
                      <div className="font-medium text-ink tabular-nums">{prof?.total_matches ?? 0}</div>
                    </div>
                    <div>
                      <div className="text-ink-muted">Booyahs</div>
                      <div className="font-medium text-ink tabular-nums">{prof?.booyah_count ?? 0}</div>
                    </div>
                    <div>
                      <div className="text-ink-muted">Kills</div>
                      <div className="font-medium text-ink tabular-nums">{prof?.total_kills ?? 0}</div>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="pt-2 border-t border-line flex items-center gap-2">
                      {fr?.status === 'ACCEPTED' ? (
                        <Link to="/chat?tab=direct" className="revora-btn-secondary flex-1 py-2 text-xs">
                          <MessageSquare className="w-3.5 h-3.5" />
                          Message
                        </Link>
                      ) : fr?.status === 'PENDING' ? (
                        <span className="flex-1 text-center text-xs text-status-warning py-2">
                          Friend pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleFriendRequest(post.player_id)}
                          className="revora-btn-secondary flex-1 py-2 text-xs"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Friend
                        </button>
                      )}

                      {myLedTeam && prof && (
                        <button
                          type="button"
                          onClick={() => {
                            setActionError('');
                            setInviteTarget(prof);
                          }}
                          className="revora-btn-primary py-2 px-3 text-xs"
                        >
                          Invite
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

      {/* TAB: Requests & Invitations */}
      {tab === 'requests' && (
        !user ? (
          <EmptyState
            icon={Users}
            title="Sign in to view requests"
            description="Manage squad join requests, invitations, and friend requests."
            action={
              <Link to="/login" className="revora-btn-primary">
                Sign in
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="revora-card overflow-hidden">
              <div className="px-4 py-3 border-b border-line text-sm font-semibold text-ink">
                Squad Join Requests
              </div>
              <div className="divide-y divide-line">
                {joinRequests.length === 0 ? (
                  <p className="p-5 text-xs text-ink-muted text-center">No join requests.</p>
                ) : (
                  joinRequests.slice(0, 15).map((r) => {
                    const team = teams.find((t) => t.id === r.team_id);
                    const applicant = profiles[r.player_id];
                    const canReview = myLedTeam?.id === r.team_id && r.status === 'PENDING';
                    const canCancel = r.player_id === user.id && r.status === 'PENDING';
                    return (
                      <div key={r.id} className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink truncate">
                            {canReview
                              ? applicant?.free_fire_ign || 'Player'
                              : team?.name || 'Squad'}
                          </span>
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="text-[11px] text-ink-muted">
                          Role: {r.requested_role || 'Flexible'}
                          {r.message ? ` · "${r.message}"` : ''}
                        </p>
                        {canReview && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_team_join_request',
                                  { p_request_id: r.id, p_accept: true },
                                  'Player accepted into your squad.'
                                )
                              }
                              className="revora-btn-primary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_team_join_request',
                                  { p_request_id: r.id, p_accept: false },
                                  'Join request declined.'
                                )
                              }
                              className="revora-btn-secondary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() =>
                              void runRpcAction(
                                'cancel_team_join_request',
                                { p_request_id: r.id },
                                'Join request cancelled.'
                              )
                            }
                            className="text-xs text-ink-muted hover:text-status-danger"
                          >
                            Cancel request
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="revora-card overflow-hidden">
              <div className="px-4 py-3 border-b border-line text-sm font-semibold text-ink">
                Squad Invitations
              </div>
              <div className="divide-y divide-line">
                {invitations.length === 0 ? (
                  <p className="p-5 text-xs text-ink-muted text-center">No invitations.</p>
                ) : (
                  invitations.slice(0, 15).map((inv) => {
                    const team = teams.find((t) => t.id === inv.team_id);
                    const target = profiles[inv.player_id];
                    const isRecipient = inv.player_id === user.id && inv.status === 'PENDING';
                    const isSender = inv.invited_by === user.id && inv.status === 'PENDING';
                    return (
                      <div key={inv.id} className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink truncate">
                            {isRecipient ? team?.name || 'Squad' : target?.free_fire_ign || 'Player'}
                          </span>
                          <StatusBadge status={inv.status} />
                        </div>
                        {inv.message && (
                          <p className="text-[11px] text-ink-muted">&ldquo;{inv.message}&rdquo;</p>
                        )}
                        {isRecipient && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_team_invitation',
                                  { p_invitation_id: inv.id, p_accept: true },
                                  'You joined the squad.'
                                )
                              }
                              className="revora-btn-primary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_team_invitation',
                                  { p_invitation_id: inv.id, p_accept: false },
                                  'Invitation declined.'
                                )
                              }
                              className="revora-btn-secondary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                        {isSender && (
                          <button
                            type="button"
                            onClick={() =>
                              void runRpcAction(
                                'cancel_team_invitation',
                                { p_invitation_id: inv.id },
                                'Invitation cancelled.'
                              )
                            }
                            className="text-xs text-ink-muted hover:text-status-danger"
                          >
                            Cancel invitation
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="revora-card overflow-hidden">
              <div className="px-4 py-3 border-b border-line text-sm font-semibold text-ink">
                Friend Requests
              </div>
              <div className="divide-y divide-line">
                {friendRequests.length === 0 ? (
                  <p className="p-5 text-xs text-ink-muted text-center">No friend requests.</p>
                ) : (
                  friendRequests.slice(0, 15).map((f) => {
                    const otherId = f.sender_id === user.id ? f.recipient_id : f.sender_id;
                    const other = profiles[otherId];
                    const canRespond = f.recipient_id === user.id && f.status === 'PENDING';
                    const canCancel = f.sender_id === user.id && f.status === 'PENDING';
                    return (
                      <div key={f.id} className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink truncate">
                            {other?.free_fire_ign || other?.username || 'Player'}
                          </span>
                          <StatusBadge status={f.status} />
                        </div>
                        {canRespond && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_friend_request',
                                  { p_request_id: f.id, p_accept: true },
                                  'Friend request accepted.'
                                )
                              }
                              className="revora-btn-primary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runRpcAction(
                                  'respond_friend_request',
                                  { p_request_id: f.id, p_accept: false },
                                  'Friend request declined.'
                                )
                              }
                              className="revora-btn-secondary py-1.5 px-2.5 text-xs flex-1"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() =>
                              void runRpcAction(
                                'cancel_friend_request',
                                { p_request_id: f.id },
                                'Friend request cancelled.'
                              )
                            }
                            className="text-xs text-ink-muted hover:text-status-danger"
                          >
                            Cancel request
                          </button>
                        )}
                        {f.status === 'ACCEPTED' && (
                          <Link to="/chat?tab=direct" className="text-xs text-accent hover:underline">
                            Open Direct Chat
                          </Link>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB: My Squad */}
      {tab === 'mine' && (
        !user ? (
          <EmptyState
            icon={Users}
            title="Sign in to view your squad"
            description="Create a squad or accept an invitation to manage your roster and chat."
            action={
              <Link to="/login" className="revora-btn-primary">
                Sign in
              </Link>
            }
          />
        ) : !myTeam ? (
          <EmptyState
            icon={Users}
            title="You are not in a squad yet"
            description="Request to join an open squad or create your own team to register for championships."
            action={
              <button
                type="button"
                onClick={() => {
                  setActionError('');
                  setCreateOpen(true);
                }}
                className="revora-btn-primary"
              >
                <Plus className="w-4 h-4" />
                Create Squad
              </button>
            }
          />
        ) : (
          <div className="revora-card p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-ink">
                    {myTeam.name}{' '}
                    {myTeam.tag && (
                      <span className="text-ink-muted font-normal">[{myTeam.tag}]</span>
                    )}
                  </h2>
                  <StatusBadge status={myTeam.recruitment_status === 'OPEN' ? 'OPEN' : 'COMPLETED'} />
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  {myTeam.game_mode} · {memberCounts[myTeam.id] ?? 0}/{myTeam.max_members || 4} players
                </p>
              </div>
              <Link to="/chat?tab=squad" className="revora-btn-primary">
                <MessageSquare className="w-4 h-4" />
                Open Squad Chat
              </Link>
            </div>

            <div className="divide-y divide-line border-t border-line">
              {members
                .filter((m) => m.team_id === myTeam.id)
                .map((m) => {
                  const prof = profiles[m.user_id];
                  return (
                    <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-ink">
                          {prof?.free_fire_ign || prof?.username || 'Squad Member'}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {m.gameplay_role || 'Player'}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded-control bg-elevated border border-line text-ink-secondary">
                        {m.role}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        )
      )}

      {/* Join Squad Modal */}
      <ConfirmDialog
        open={Boolean(joinTeam)}
        title={`Request to join ${joinTeam?.name || 'Squad'}`}
        description="The squad leader will review your request and notify you."
        confirmLabel="Send Request"
        loading={actionLoading}
        onConfirm={() => void handleRequestJoin()}
        onCancel={() => !actionLoading && setJoinTeam(null)}
      >
        <div className="space-y-3">
          {actionError && <ErrorBanner message={actionError} />}
          <div>
            <label htmlFor="join-role" className="revora-label">
              Preferred Role
            </label>
            <select
              id="join-role"
              value={joinRole}
              onChange={(e) => setJoinRole(e.target.value)}
              className="revora-input"
            >
              {GAMEPLAY_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="join-msg" className="revora-label">
              Short Intro (optional)
            </label>
            <input
              id="join-msg"
              type="text"
              value={joinMessage}
              onChange={(e) => setJoinMessage(e.target.value)}
              placeholder="Active hours, K/D, experience…"
              maxLength={300}
              className="revora-input"
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Create Squad Modal */}
      <ConfirmDialog
        open={createOpen}
        title="Create a Squad"
        description="Your squad will be synced with the Revora Android app immediately."
        confirmLabel="Create Squad"
        loading={actionLoading}
        onConfirm={() => void handleCreateSquad()}
        onCancel={() => !actionLoading && setCreateOpen(false)}
      >
        <div className="space-y-3">
          {actionError && <ErrorBanner message={actionError} />}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="sq-name" className="revora-label">
                Squad Name *
              </label>
              <input
                id="sq-name"
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Apex Union"
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="sq-tag" className="revora-label">
                Tag
              </label>
              <input
                id="sq-tag"
                type="text"
                value={teamTag}
                onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
                placeholder="AU"
                maxLength={6}
                className="revora-input uppercase font-mono"
              />
            </div>
          </div>
          <div>
            <label htmlFor="sq-mode" className="revora-label">
              Mode
            </label>
            <select
              id="sq-mode"
              value={teamMode}
              onChange={(e) => setTeamMode(e.target.value)}
              className="revora-input"
            >
              <option value="SQUAD">Squad (4 players)</option>
              <option value="DUO">Duo (2 players)</option>
            </select>
          </div>
          <div>
            <label htmlFor="sq-desc" className="revora-label">
              Description
            </label>
            <input
              id="sq-desc"
              type="text"
              value={teamDesc}
              onChange={(e) => setTeamDesc(e.target.value)}
              placeholder="Looking for regular scrim players…"
              maxLength={300}
              className="revora-input"
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Invite Player Modal */}
      <ConfirmDialog
        open={Boolean(inviteTarget)}
        title={`Invite ${inviteTarget?.free_fire_ign || inviteTarget?.username || 'Player'}`}
        description={`Invite this player to join ${myLedTeam?.name || 'your squad'}.`}
        confirmLabel="Send Invitation"
        loading={actionLoading}
        onConfirm={() => void handleSendInvite()}
        onCancel={() => !actionLoading && setInviteTarget(null)}
      >
        <div className="space-y-3">
          {actionError && <ErrorBanner message={actionError} />}
          <div>
            <label htmlFor="inv-msg" className="revora-label">
              Message (optional)
            </label>
            <input
              id="inv-msg"
              type="text"
              value={inviteMessage}
              onChange={(e) => setInviteMessage(e.target.value)}
              placeholder="Join our CS/BR lineup…"
              maxLength={300}
              className="revora-input"
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Post Availability Modal */}
      <ConfirmDialog
        open={availOpen}
        title={myAvailability ? 'Update Availability' : 'Find a Squad — Post Availability'}
        description="List yourself in Find a Teammate so active squads can invite you."
        confirmLabel="Save Post"
        loading={actionLoading}
        onConfirm={() => void handlePostAvailability()}
        onCancel={() => !actionLoading && setAvailOpen(false)}
      >
        <div className="space-y-3">
          {actionError && <ErrorBanner message={actionError} />}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="av-mode" className="revora-label">
                Preferred Mode
              </label>
              <select
                id="av-mode"
                value={availMode}
                onChange={(e) => setAvailMode(e.target.value)}
                className="revora-input"
              >
                <option value="SQUAD">Squad</option>
                <option value="DUO">Duo</option>
                <option value="SOLO">Solo</option>
              </select>
            </div>
            <div>
              <label htmlFor="av-role" className="revora-label">
                Role
              </label>
              <select
                id="av-role"
                value={availRole}
                onChange={(e) => setAvailRole(e.target.value)}
                className="revora-input"
              >
                {GAMEPLAY_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="av-style" className="revora-label">
                Playstyle
              </label>
              <input
                id="av-style"
                type="text"
                value={availStyle}
                onChange={(e) => setAvailStyle(e.target.value)}
                placeholder="Aggressive / Tactical"
                className="revora-input"
              />
            </div>
            <div>
              <label htmlFor="av-time" className="revora-label">
                Availability
              </label>
              <input
                id="av-time"
                type="text"
                value={availTime}
                onChange={(e) => setAvailTime(e.target.value)}
                placeholder="Evenings IST"
                className="revora-input"
              />
            </div>
          </div>
          <div>
            <label htmlFor="av-desc" className="revora-label">
              About you
            </label>
            <input
              id="av-desc"
              type="text"
              value={availDesc}
              onChange={(e) => setAvailDesc(e.target.value)}
              placeholder="Looking for a serious daily scrim squad…"
              maxLength={300}
              className="revora-input"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
