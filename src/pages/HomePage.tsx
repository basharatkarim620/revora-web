import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Trophy,
  ArrowRight,
  ShieldCheck,
  Zap,
  Wallet,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ENV } from '../lib/env';
import type { HomeBanner, Tournament } from '../types/database';
import {
  getSafeExternalHref,
  getSafeImageUrl,
  isCancelledStatus,
  matchesModeFilter,
  type ModeCategory,
} from '../lib/format';
import { TournamentCard } from '../components/TournamentCard';
import { ScrollWall3D } from '../components/ScrollWall3D';
import { AdSlot } from '../components/AdSlot';
import { CardSkeletonGrid } from '../components/LoadingSkeleton';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

const MODE_FILTERS: { key: ModeCategory; label: string }[] = [
  { key: 'ALL', label: 'All Modes' },
  { key: 'BR', label: 'Battle Royale' },
  { key: 'CS', label: 'Clash Squad' },
  { key: 'LONE_WOLF', label: 'Lone Wolf' },
];

export function HomePage() {
  const { user } = useAuth();
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [modeFilter, setModeFilter] = useState<ModeCategory>('ALL');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bannerRes, tournRes] = await Promise.all([
        supabase
          .from('home_banners')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true }),
        supabase
          .from('tournaments_public')
          .select('*')
          .not('status', 'in', '(CANCELLED,CANCELED)')
          .order('start_time', { ascending: false })
          .limit(24),
      ]);

      if (!bannerRes.error && bannerRes.data) {
        setBanners(bannerRes.data as HomeBanner[]);
      }

      if (tournRes.error) {
        // Fallback to tournaments table if view is restricted
        const fallbackRes = await supabase
          .from('tournaments')
          .select(
            'id,title,game_mode,map,match_type,entry_fee_ac,prize_pool_ac,per_kill_ac,max_slots,registered_slots,status,start_time,room_released,rules,banner_url,reward_notes,created_at,updated_at,organizer_id,format'
          )
          .not('status', 'in', '(CANCELLED,CANCELED)')
          .order('start_time', { ascending: false })
          .limit(24);
        if (fallbackRes.error) throw fallbackRes.error;
        setTournaments(((fallbackRes.data || []) as Tournament[]).filter((t) => !isCancelledStatus(t.status)));
      } else {
        setTournaments(((tournRes.data || []) as Tournament[]).filter((t) => !isCancelledStatus(t.status)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Revora data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!user?.id) {
      setRegisteredIds(new Set());
      return;
    }
    supabase
      .from('registrations')
      .select('tournament_id')
      .eq('user_id', user.id)
      .eq('status', 'CONFIRMED')
      .then(({ data }) => {
        if (data) {
          setRegisteredIds(new Set(data.map((r) => r.tournament_id as string)));
        }
      });
  }, [user?.id]);

  // Auto-advance banner carousel gently
  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % banners.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  const sortedAndFiltered = useMemo(() => {
    const rank = (status: string) => {
      switch (status) {
        case 'LIVE':
          return 0;
        case 'REGISTRATION_OPEN':
          return 1;
        case 'UPCOMING':
          return 2;
        case 'COMPLETED':
          return 3;
        default:
          return 4;
      }
    };
    return tournaments
      .filter((t) => !isCancelledStatus(t.status) && matchesModeFilter(t, modeFilter))
      .sort((a, b) => rank(a.status) - rank(b.status))
      .slice(0, 6);
  }, [tournaments, modeFilter]);

  const activeBanner = banners[bannerIndex];
  const activeBannerHref = activeBanner
    ? getSafeExternalHref(activeBanner.destination_value)
    : null;

  return (
    <div>
      {/* Restrained Editorial Header (no oversized AI hero) */}
      <section className="max-w-shell mx-auto px-4 sm:px-6 pt-8 pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
              Revora Esports
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              Competitive Free Fire lobbies,{' '}
              <span className="text-ink-secondary font-medium">verified results.</span>
            </h1>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              Join daily Battle Royale, Clash Squad, and Lone Wolf matches with instant room
              release, transparent AC ledger (1 AC = ₹1 INR), and multi-stage championships.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link to="/tournaments" className="revora-btn-primary">
              Browse tournaments
              <ArrowRight className="w-4 h-4" />
            </Link>
            {ENV.APK_DOWNLOAD_URL && (
              <a
                href={ENV.APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="revora-btn-secondary"
              >
                <Download className="w-4 h-4" />
                Revora App
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Active Home Banners Carousel */}
      {banners.length > 0 && activeBanner && (
        <section
          aria-label="Featured promotions"
          className="max-w-shell mx-auto px-4 sm:px-6 pb-6"
        >
          <div className="rounded-card border border-line bg-surface overflow-hidden">
            <div className="relative w-full aspect-[16/9] sm:aspect-[16/7] max-h-[420px] bg-canvas flex items-center justify-center">
              <img
                src={getSafeImageUrl(activeBanner.image_url) || activeBanner.image_url}
                alt={activeBanner.title}
                className="w-full h-full object-contain bg-canvas"
              />
            </div>

            <div className="px-4 py-3 sm:px-5 border-t border-line flex items-center justify-between gap-3 bg-surface">
              <div className="min-w-0 flex items-center gap-3">
                <span className="px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-secondary bg-elevated border border-line rounded-control shrink-0">
                  Featured
                </span>
                <h2 className="text-xs sm:text-sm font-medium text-ink truncate">
                  {activeBanner.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {banners.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBannerIndex((prev) => (prev - 1 + banners.length) % banners.length)
                      }
                      aria-label="Previous banner"
                      className="w-7 h-7 rounded-control bg-canvas border border-line text-ink-secondary hover:text-ink hover:border-line-strong flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <div className="hidden sm:flex items-center gap-1 px-1.5">
                      {banners.map((b, idx) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBannerIndex(idx)}
                          aria-label={`Show banner ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === bannerIndex ? 'w-4 bg-accent' : 'w-1.5 bg-ink-muted/50'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBannerIndex((prev) => (prev + 1) % banners.length)}
                      aria-label="Next banner"
                      className="w-7 h-7 rounded-control bg-canvas border border-line text-ink-secondary hover:text-ink hover:border-line-strong flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {activeBannerHref && (
                  <a
                    href={activeBannerHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="revora-btn-secondary py-1.5 px-3 text-xs shrink-0"
                  >
                    Open
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Modular Ad Slot — ONLY rendered when VITE_ADS_ENABLED=true */}
      <div className="max-w-shell mx-auto px-4 sm:px-6 pb-6 empty:hidden">
        <AdSlot format="horizontal" slotId="home-below-banners" />
      </div>

      {/* 3D Scroll Walls showcase (editorial perspective marquee inspired by floodesign reference) */}
      {!loading && (tournaments.length > 0 || banners.length > 0) && (
        <ScrollWall3D tournaments={tournaments} banners={banners} />
      )}

      {/* Upcoming & Active Tournaments Grid */}
      <section className="max-w-shell mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-ink">Tournaments</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Filter by mode and lock your lobby slot before registration closes.
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {MODE_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setModeFilter(f.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-control border whitespace-nowrap transition-colors ${
                  modeFilter === f.key
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-line-strong'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void loadData()} />}

        {loading ? (
          <CardSkeletonGrid count={6} />
        ) : sortedAndFiltered.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No tournaments found for this mode"
            description="Check back soon for new scheduled lobbies or switch to All Modes."
            action={
              modeFilter !== 'ALL' ? (
                <button
                  type="button"
                  onClick={() => setModeFilter('ALL')}
                  className="revora-btn-secondary"
                >
                  Show all modes
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedAndFiltered.map((t) => (
              <TournamentCard
                key={t.id}
                tournament={t}
                isRegistered={registeredIds.has(t.id)}
              />
            ))}
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <Link to="/tournaments" className="revora-btn-secondary">
            View all tournaments
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Clean 3-column product flow summary */}
      <section className="max-w-shell mx-auto px-4 sm:px-6 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-8 border-t border-line">
          <div className="space-y-1.5">
            <div className="w-8 h-8 rounded-control bg-surface border border-line flex items-center justify-center text-accent mb-2">
              <Zap className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-ink">Instant Slot Confirmation</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Entry fees settle atomically through Supabase RPCs with automatic slot assignment.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="w-8 h-8 rounded-control bg-surface border border-line flex items-center justify-center text-accent mb-2">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-ink">Protected Room Credentials</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Room ID and password stay hidden until released and unlock only for confirmed players.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="w-8 h-8 rounded-control bg-surface border border-line flex items-center justify-center text-accent mb-2">
              <Wallet className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-ink">Unified AC Ledger</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Shared wallet synced with the Revora Android app. Every deposit and payout stays auditable at 1 AC = ₹1.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
