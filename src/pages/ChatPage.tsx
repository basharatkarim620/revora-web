import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bot,
  Globe,
  Headphones,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import { SUPABASE_API_BASE, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ENV } from '../lib/env';
import type {
  ChatChannelType,
  ChatMessage,
  FriendRequest,
  PublicPlayerProfile,
  SupportTicket,
  Team,
} from '../types/database';
import { formatDateTime, getErrorMessage } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { PageLoader } from '../components/LoadingSkeleton';

type ChatSection = 'global' | 'direct' | 'squad' | 'support' | 'ai';

function buildDirectChannelId(a: string, b: string): string {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x <= y ? `dm_${x}__${y}` : `dm_${y}__${x}`;
}

export function ChatPage() {
  const { user, session, profile, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as ChatSection) || 'global';

  const [section, setSection] = useState<ChatSection>(
    ['global', 'direct', 'squad', 'support', 'ai'].includes(initialTab)
      ? initialTab
      : 'global'
  );
  const [friends, setFriends] = useState<PublicPlayerProfile[]>([]);
  const [activeFriendId, setActiveFriendId] = useState<string | null>(null);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  // Support ticket modal
  const [ticketOpen, setTicketOpen] = useState(false);
  const [tSubject, setTSubject] = useState('');
  const [tCategory, setTCategory] = useState('TOURNAMENT');
  const [tDesc, setTDesc] = useState('');
  const [tCreating, setTCreating] = useState(false);

  // Embedded Revora AI state
  const [aiMessages, setAiMessages] = useState<{ id: string; role: 'user' | 'assistant'; content: string; error?: boolean }[]>([]);
  const [aiLang, setAiLang] = useState<'en' | 'hinglish' | 'hi'>('en');
  const [aiLoading, setAiLoading] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const loadDirectory = useCallback(async () => {
    if (!user?.id) return;
    const [frRes, tmRes, ledRes, profRes, tickRes] = await Promise.all([
      supabase
        .from('friend_requests')
        .select('*')
        .eq('status', 'ACCEPTED')
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`),
      supabase.from('team_members').select('team_id').eq('user_id', user.id).limit(1),
      supabase.from('teams').select('*').eq('leader_user_id', user.id).limit(1),
      supabase
        .from('public_player_profile_data')
        .select('id,username,full_name,free_fire_ign,free_fire_uid,team_name,booyah_count,total_matches,total_kills,avatar_url')
        .limit(200),
      supabase
        .from('support_tickets')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(20),
    ]);

    const profMap: Record<string, PublicPlayerProfile> = {};
    if (!profRes.error && profRes.data) {
      for (const p of profRes.data as PublicPlayerProfile[]) {
        profMap[p.id] = p;
      }
    }

    if (!frRes.error && frRes.data) {
      const ids = (frRes.data as FriendRequest[]).map((r) =>
        r.sender_id === user.id ? r.recipient_id : r.sender_id
      );
      const unique = Array.from(new Set(ids));
      const friendList = unique.map(
        (id) =>
          profMap[id] || {
            id,
            username: 'player',
            full_name: 'Friend',
            free_fire_ign: 'Friend',
            free_fire_uid: '',
            team_name: '',
            booyah_count: 0,
            total_matches: 0,
            total_kills: 0,
            avatar_url: '',
          }
      );
      setFriends(friendList);
      setActiveFriendId((prev) => prev || friendList[0]?.id || null);
    }

    if (!ledRes.error && ledRes.data && ledRes.data.length > 0) {
      setMyTeam(ledRes.data[0] as Team);
    } else if (!tmRes.error && tmRes.data && tmRes.data.length > 0) {
      const tid = tmRes.data[0].team_id as string;
      const { data: teamRow } = await supabase.from('teams').select('*').eq('id', tid).maybeSingle();
      setMyTeam((teamRow as Team) || null);
    } else {
      setMyTeam(null);
    }

    if (!tickRes.error && tickRes.data) {
      const list = tickRes.data as SupportTicket[];
      setTickets(list);
      setActiveTicketId((prev) => prev || list[0]?.id || null);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading && user?.id) {
      void loadDirectory();
    }
  }, [authLoading, user?.id, loadDirectory]);

  const activeChannel = useMemo<{
    channelType: ChatChannelType;
    channelId: string;
    title: string;
    subtitle: string;
  } | null>(() => {
    if (!user?.id) return null;
    if (section === 'global') {
      return {
        channelType: 'GLOBAL',
        channelId: 'global_community',
        title: 'Global Chat',
        subtitle: 'Community channel synced with Revora Android',
      };
    }
    if (section === 'direct' && activeFriendId) {
      const f = friends.find((x) => x.id === activeFriendId);
      return {
        channelType: 'DIRECT',
        channelId: buildDirectChannelId(user.id, activeFriendId),
        title: f?.free_fire_ign || f?.username || 'Direct Chat',
        subtitle: 'Private chat with accepted friend',
      };
    }
    if (section === 'squad' && myTeam) {
      return {
        channelType: 'TEAM',
        channelId: myTeam.id,
        title: `${myTeam.name} Chat`,
        subtitle: 'Visible only to your squad members',
      };
    }
    if (section === 'support' && activeTicketId) {
      const t = tickets.find((x) => x.id === activeTicketId);
      return {
        channelType: 'SUPPORT',
        channelId: activeTicketId,
        title: t?.subject || 'Support Ticket',
        subtitle: `Ticket status: ${t?.status || 'OPEN'}`,
      };
    }
    return null;
  }, [section, user?.id, activeFriendId, friends, myTeam, activeTicketId, tickets]);

  const loadMessages = useCallback(async () => {
    if (!activeChannel) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    setError('');
    const { data, error: fetchErr } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('channel_type', activeChannel.channelType)
      .eq('channel_id', activeChannel.channelId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (fetchErr) {
      setError(fetchErr.message);
    } else {
      setMessages((data || []) as ChatMessage[]);
    }
    setLoadingMsgs(false);
  }, [activeChannel]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  // Realtime subscription scoped to active channel
  useEffect(() => {
    if (!activeChannel) return;
    const channel = supabase
      .channel(`chat:${activeChannel.channelType}:${activeChannel.channelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `channel_id=eq.${activeChannel.channelId}`,
        },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (row.channel_type !== activeChannel.channelType) return;
          setMessages((prev) =>
            prev.some((m) => m.id === row.id) ? prev : [...prev, row]
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeChannel]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiMessages, aiLoading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    if (section === 'ai') {
      await handleAskAi(text);
      return;
    }

    if (!user?.id || !activeChannel || sending) return;
    setSending(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        sender_id: user.id,
        channel_type: activeChannel.channelType,
        channel_id: activeChannel.channelId,
        sender_name:
          profile?.free_fire_ign || profile?.full_name || profile?.username || 'Player',
        sender_role: profile?.role || 'PLAYER',
        message: text,
      };
      if (activeChannel.channelType === 'DIRECT' && activeFriendId) {
        const sorted = [user.id, activeFriendId].sort((a, b) =>
          a.toLowerCase().localeCompare(b.toLowerCase())
        );
        payload.participant_a_id = sorted[0];
        payload.participant_b_id = sorted[1];
      }

      const { data, error: insErr } = await supabase
        .from('chat_messages')
        .insert(payload)
        .select('*')
        .single();

      if (insErr) {
        setError(insErr.message);
        return;
      }
      setDraft('');
      if (data) {
        const row = data as ChatMessage;
        setMessages((prev) =>
          prev.some((m) => m.id === row.id) ? prev : [...prev, row]
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to send message.'));
    } finally {
      setSending(false);
    }
  };

  const handleAskAi = async (question: string) => {
    if (!session?.access_token || aiLoading) return;
    setDraft('');
    const history = aiMessages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));
    setAiMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', content: question }]);
    setAiLoading(true);
    try {
      const res = await fetch(`${SUPABASE_API_BASE}/functions/v1/revora-ai-assistant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          apikey: ENV.SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ action: 'chat', question, language: aiLang, history }),
      });
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; answer?: string; error?: string }
        | null;
      if (!res.ok || !json?.success || !json.answer) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: json?.error || 'Revora AI is unavailable right now.',
            error: true,
          },
        ]);
      } else {
        setAiMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', content: json.answer! },
        ]);
      }
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach Revora AI right now.',
          error: true,
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!user?.id || !tSubject.trim() || !tDesc.trim()) {
      setError('Enter both subject and description.');
      return;
    }
    setTCreating(true);
    setError('');
    try {
      const { data, error: insErr } = await supabase
        .from('support_tickets')
        .insert({
          user_id: user.id,
          subject: tSubject.trim(),
          category: tCategory,
          description: tDesc.trim(),
          status: 'OPEN',
          priority: 'NORMAL',
        })
        .select('*')
        .single();
      if (insErr || !data) {
        setError(insErr?.message || 'Could not create ticket.');
        return;
      }
      setTicketOpen(false);
      setTSubject('');
      setTDesc('');
      await loadDirectory();
      setActiveTicketId((data as SupportTicket).id);
      setSection('support');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create support ticket.'));
    } finally {
      setTCreating(false);
    }
  };

  const switchSection = (next: ChatSection) => {
    setSection(next);
    setSearchParams({ tab: next });
    setError('');
  };

  if (authLoading) return <PageLoader />;

  if (!user) {
    return (
      <div className="max-w-shell mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          icon={MessageSquare}
          title="Sign in to access Revora Chat"
          description="Join Global Chat, message friends directly, talk with your squad, open Support tickets, or ask Revora AI."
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
    <div className="max-w-shell mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Chat</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Synced live with Revora Android channels.
          </p>
        </div>
        {section === 'support' && (
          <button
            type="button"
            onClick={() => {
              setError('');
              setTicketOpen(true);
            }}
            className="revora-btn-primary text-xs py-2"
          >
            <Plus className="w-3.5 h-3.5" />
            New Ticket
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadMessages()} />}

      <div className="revora-card overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
        {/* Channel Sidebar */}
        <aside className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r border-line bg-surface flex flex-col">
          <div className="p-2 grid grid-cols-5 md:grid-cols-1 gap-1 border-b border-line">
            {(
              [
                { id: 'global', label: 'Global Chat', icon: Globe },
                { id: 'direct', label: 'Direct', icon: MessageSquare },
                { id: 'squad', label: 'Squad Chat', icon: Users },
                { id: 'support', label: 'Support', icon: Headphones },
                { id: 'ai', label: 'Revora AI', icon: Bot },
              ] as { id: ChatSection; label: string; icon: typeof Globe }[]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => switchSection(id)}
                className={`flex items-center justify-center md:justify-start gap-2.5 px-2.5 py-2 rounded-control text-xs font-medium transition-colors ${
                  section === id
                    ? 'bg-elevated text-ink border border-line-strong'
                    : 'text-ink-secondary hover:text-ink hover:bg-elevated/40 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${section === id ? 'text-accent' : ''}`} />
                <span className="hidden md:inline truncate">{label}</span>
              </button>
            ))}
          </div>

          {/* Sub-list for Direct friends or Support tickets */}
          {section === 'direct' && (
            <div className="p-2 space-y-1 max-h-48 md:max-h-none md:flex-1 overflow-y-auto">
              {friends.length === 0 ? (
                <div className="p-4 text-center space-y-2">
                  <p className="text-xs text-ink-muted">No accepted friends yet.</p>
                  <Link to="/squads" className="text-xs text-accent hover:underline">
                    Find teammates
                  </Link>
                </div>
              ) : (
                friends.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFriendId(f.id)}
                    className={`w-full text-left px-3 py-2 rounded-control text-xs transition-colors ${
                      activeFriendId === f.id
                        ? 'bg-accent/15 text-ink'
                        : 'text-ink-secondary hover:bg-elevated/50 hover:text-ink'
                    }`}
                  >
                    <div className="font-medium truncate">
                      {f.free_fire_ign || f.username || 'Friend'}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {section === 'support' && (
            <div className="p-2 space-y-1 max-h-48 md:max-h-none md:flex-1 overflow-y-auto">
              {tickets.length === 0 ? (
                <p className="p-4 text-center text-xs text-ink-muted">No support tickets yet.</p>
              ) : (
                tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTicketId(t.id)}
                    className={`w-full text-left px-3 py-2 rounded-control text-xs space-y-1 transition-colors ${
                      activeTicketId === t.id
                        ? 'bg-accent/15 text-ink'
                        : 'text-ink-secondary hover:bg-elevated/50 hover:text-ink'
                    }`}
                  >
                    <div className="font-medium truncate">{t.subject}</div>
                    <StatusBadge status={t.status} />
                  </button>
                ))
              )}
            </div>
          )}
        </aside>

        {/* Active Conversation Pane */}
        <section className="md:col-span-8 lg:col-span-9 flex flex-col bg-canvas">
          {/* Header */}
          <div className="px-4 py-3 border-b border-line bg-surface flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink truncate">
                {section === 'ai'
                  ? 'Revora AI Assistant'
                  : activeChannel?.title ||
                    (section === 'squad'
                      ? 'Squad Chat'
                      : section === 'direct'
                        ? 'Direct Chat'
                        : 'Support Chat')}
              </h2>
              <p className="text-[11px] text-ink-muted truncate">
                {section === 'ai'
                  ? 'Read-only live tournament & strategy assistant'
                  : activeChannel?.subtitle || 'Select or create a conversation'}
              </p>
            </div>
            {section === 'ai' ? (
              <select
                aria-label="AI Language"
                value={aiLang}
                onChange={(e) => setAiLang(e.target.value as 'en' | 'hinglish' | 'hi')}
                className="bg-canvas border border-line rounded-control px-2 py-1 text-xs text-ink-secondary"
              >
                <option value="en">EN</option>
                <option value="hinglish">Hinglish</option>
                <option value="hi">हिंदी</option>
              </select>
            ) : (
              activeChannel && (
                <button
                  type="button"
                  onClick={() => void loadMessages()}
                  aria-label="Refresh messages"
                  className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[460px]">
            {section === 'ai' ? (
              <>
                {aiMessages.length === 0 && (
                  <p className="text-xs text-ink-muted text-center py-10">
                    Ask about live tournaments, points tables, or Free Fire strategy.
                  </p>
                )}
                {aiMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 rounded-card text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-accent text-white'
                          : m.error
                            ? 'bg-status-danger/10 border border-status-danger/25 text-ink'
                            : 'bg-surface border border-line text-ink'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="text-xs text-ink-muted">Thinking…</div>
                )}
              </>
            ) : !activeChannel ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm text-ink-secondary">
                  {section === 'squad'
                    ? 'Join or create a squad to unlock Squad Chat.'
                    : section === 'direct'
                      ? 'Accept a friend request in Squads & Teammates to start messaging.'
                      : 'Create a support ticket to message Revora Admins.'}
                </p>
                {section === 'squad' && (
                  <Link to="/squads" className="revora-btn-secondary inline-flex mt-2 text-xs">
                    Go to Squads
                  </Link>
                )}
              </div>
            ) : loadingMsgs ? (
              <p className="text-xs text-ink-muted text-center py-10">Loading messages…</p>
            ) : messages.length === 0 ? (
              <p className="text-xs text-ink-muted text-center py-10">
                No messages yet. Say hello.
              </p>
            ) : (
              messages.map((m) => {
                const isOwn = m.sender_id === user.id;
                const role = (m.sender_role || '').toUpperCase();
                return (
                  <div
                    key={m.id}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[82%] space-y-1 ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-muted px-0.5">
                        <span className="font-medium text-ink-secondary">
                          {isOwn ? 'You' : m.sender_name || 'Player'}
                        </span>
                        {(role === 'ADMIN' || role === 'ORGANIZER') && (
                          <span className="px-1.5 py-px text-[9px] font-medium uppercase tracking-wider rounded bg-elevated border border-line text-accent">
                            {role}
                          </span>
                        )}
                        <span>{formatDateTime(m.created_at)}</span>
                      </div>
                      <div
                        className={`px-3.5 py-2.5 rounded-card text-sm leading-relaxed whitespace-pre-wrap break-words ${
                          isOwn
                            ? 'bg-accent text-white'
                            : 'bg-surface border border-line text-ink'
                        }`}
                      >
                        {m.message}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          {(section === 'ai' || activeChannel) && (
            <form
              onSubmit={(e) => void handleSend(e)}
              className="p-3 border-t border-line bg-surface flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  section === 'ai' ? 'Ask Revora AI…' : `Message ${activeChannel?.title || ''}…`
                }
                maxLength={section === 'ai' ? 1000 : 4000}
                disabled={sending || aiLoading}
                className="revora-input flex-1"
              />
              <button
                type="submit"
                disabled={sending || aiLoading || !draft.trim()}
                aria-label="Send message"
                className="revora-btn-primary px-3 py-2.5 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Create Support Ticket Modal */}
      <ConfirmDialog
        open={ticketOpen}
        title="New Support Ticket"
        description="Describe your issue and our admin team will reply right inside Support Chat."
        confirmLabel="Create Ticket"
        loading={tCreating}
        onConfirm={() => void handleCreateTicket()}
        onCancel={() => !tCreating && setTicketOpen(false)}
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="tk-subject" className="revora-label">
              Subject *
            </label>
            <input
              id="tk-subject"
              type="text"
              value={tSubject}
              onChange={(e) => setTSubject(e.target.value)}
              placeholder="e.g. Deposit UTR not approved yet"
              className="revora-input"
            />
          </div>
          <div>
            <label htmlFor="tk-cat" className="revora-label">
              Category
            </label>
            <select
              id="tk-cat"
              value={tCategory}
              onChange={(e) => setTCategory(e.target.value)}
              className="revora-input"
            >
              <option value="TOURNAMENT">Tournament / Room</option>
              <option value="WALLET">Wallet / Deposit / Withdrawal</option>
              <option value="ACCOUNT">Account / Profile</option>
              <option value="REPORT">Report Player / Bug</option>
            </select>
          </div>
          <div>
            <label htmlFor="tk-desc" className="revora-label">
              Description *
            </label>
            <textarea
              id="tk-desc"
              rows={3}
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
              placeholder="Share match ID, UTR, or details…"
              className="revora-input resize-none"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
