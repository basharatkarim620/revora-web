import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, X, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ENV } from '../lib/env';
import { SUPABASE_API_BASE } from '../lib/supabase';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  error?: boolean;
}

interface RevoraAiDrawerProps {
  open: boolean;
  onClose: () => void;
}

const SUGGESTIONS = [
  'Which Revora tournaments are open right now?',
  'Best rush strategy for Clash Squad 4v4?',
  'Mera next registered match kab hai?',
];

export function RevoraAiDrawer({ open, onClose }: RevoraAiDrawerProps) {
  const { session } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState<'en' | 'hinglish' | 'hi'>('en');
  const [loading, setLoading] = useState(false);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const ask = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading || !session?.access_token) return;

    setInput('');
    setLastFailedQuestion(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    };

    const history = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await fetch(
        `${SUPABASE_API_BASE}/functions/v1/revora-ai-assistant`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
            apikey: ENV.SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            action: 'chat',
            question,
            language,
            history,
          }),
        }
      );

      const data = (await response.json().catch(() => null)) as
        | { success?: boolean; answer?: string; error?: string }
        | null;

      if (!response.ok || !data?.success || !data.answer) {
        const msg =
          data?.error || 'Revora AI is temporarily unavailable. Please try again.';
        setLastFailedQuestion(question);
        setMessages((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: 'assistant', content: msg, error: true },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', content: data.answer! },
        ]);
      }
    } catch {
      setLastFailedQuestion(question);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach Revora AI right now. Check your connection and retry.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label="Revora AI Assistant"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-surface border-l border-line flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-control bg-elevated border border-line flex items-center justify-center text-accent shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink">Revora AI</h2>
              <p className="text-[11px] text-ink-muted truncate">
                Read-only esports & tournament assistant
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'hinglish' | 'hi')}
              className="bg-canvas border border-line rounded-control px-2 py-1 text-xs text-ink-secondary focus:outline-none focus:border-accent"
            >
              <option value="en">EN</option>
              <option value="hinglish">Hinglish</option>
              <option value="hi">हिंदी</option>
            </select>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Revora AI"
              className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {!session ? (
            <div className="revora-card p-5 text-center my-8">
              <Bot className="w-6 h-6 text-ink-secondary mx-auto mb-2.5" />
              <p className="text-sm font-medium text-ink">Sign in to use Revora AI</p>
              <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                Ask about live tournaments, your registered matches, points tables, and Free Fire strategy.
              </p>
              <Link
                to="/login"
                onClick={onClose}
                className="revora-btn-primary mt-4 w-full"
              >
                Sign in
              </Link>
            </div>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="space-y-4 pt-2">
                  <div>
                    <p className="text-sm font-medium text-ink">Ask about live lobbies or strategy</p>
                    <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                      Connected directly to Revora&apos;s read-only tournament assistant. Room IDs, passwords, and payment details are never exposed.
                    </p>
                  </div>
                  <div className="space-y-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void ask(s)}
                        className="w-full text-left px-3.5 py-2.5 text-xs text-ink-secondary hover:text-ink bg-canvas border border-line hover:border-line-strong rounded-control transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-card text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-accent text-white'
                        : m.error
                          ? 'bg-status-danger/10 border border-status-danger/25 text-ink'
                          : 'bg-canvas border border-line text-ink'
                    }`}
                  >
                    {m.content}
                    {m.error && lastFailedQuestion && (
                      <button
                        type="button"
                        onClick={() => void ask(lastFailedQuestion)}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-card bg-canvas border border-line text-xs text-ink-secondary">
                    Thinking…
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </>
          )}
        </div>

        {session && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="p-3 border-t border-line flex items-center gap-2 safe-bottom"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Revora AI anything…"
              maxLength={1000}
              disabled={loading}
              className="revora-input flex-1"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="revora-btn-primary px-3 py-2.5 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
