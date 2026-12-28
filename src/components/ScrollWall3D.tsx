import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { HomeBanner, Tournament } from '../types/database';
import { formatAC, getModeLabel, getSafeExternalHref, getSafeImageUrl, isCancelledStatus } from '../lib/format';
import { StatusBadge } from './StatusBadge';

interface ScrollWallTile {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  imageUrl: string;
  status?: string;
  to?: string;
  href?: string;
}

interface ScrollWall3DProps {
  tournaments: Tournament[];
  banners: HomeBanner[];
}

/**
 * Restrained 3D scroll-wall showcase inspired by editorial 3D scroll walls
 * (floodesign marquee template reference). Uses GPU-composited perspective,
 * gentle scroll-linked tilt/parallax, and two opposite marquee tracks with
 * dark charcoal surface discipline — no neon glow or heavy blurs.
 */
export function ScrollWall3D({ tournaments, banners }: ScrollWall3DProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rowARef = useRef<HTMLDivElement | null>(null);
  const rowBRef = useRef<HTMLDivElement | null>(null);

  const tiles = useMemo<ScrollWallTile[]>(() => {
    const items: ScrollWallTile[] = [];

    for (const t of tournaments) {
      if (isCancelledStatus(t.status)) continue;
      const safeImg = getSafeImageUrl(t.banner_url);
      if (!safeImg) continue;
      items.push({
        id: `t-${t.id}`,
        title: t.title,
        subtitle: getModeLabel(t.match_type),
        meta: `${formatAC(t.prize_pool_ac)} prize · ${t.entry_fee_ac > 0 ? formatAC(t.entry_fee_ac) : 'Free'}`,
        imageUrl: safeImg,
        status: t.status,
        to: `/tournaments/${t.id}`,
      });
    }

    for (const b of banners) {
      const safeImg = getSafeImageUrl(b.image_url);
      if (!safeImg) continue;
      const href = getSafeExternalHref(b.destination_value) ?? undefined;
      items.push({
        id: `b-${b.id}`,
        title: b.title,
        subtitle: 'Featured',
        meta: b.destination_type && b.destination_type !== 'NONE' ? b.destination_type : 'Revora',
        imageUrl: safeImg,
        href,
      });
    }

    if (items.length === 0) return [];

    // Ensure enough cards for seamless marquee without fabricating fake stats/data
    const padded: ScrollWallTile[] = [];
    while (padded.length < 8) {
      for (const item of items) {
        padded.push(item);
        if (padded.length >= 12) break;
      }
    }
    return padded;
  }, [tournaments, banners]);

  useEffect(() => {
    if (tiles.length === 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;

    const update = () => {
      const container = containerRef.current;
      const stage = stageRef.current;
      if (!container || !stage) return;

      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Normalized progress from -1 (below viewport) to +1 (above viewport)
      const centerDelta = (rect.top + rect.height / 2 - vh / 2) / vh;
      const clamped = Math.max(-1.2, Math.min(1.2, centerDelta));

      const rotateX = 14 + clamped * 8; // deeper editorial 3D tilt inspired by scroll walls
      const rotateY = clamped * -5.5;
      const scale = 0.99 - Math.abs(clamped) * 0.03;

      stage.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

      if (rowARef.current) {
        rowARef.current.style.transform = `translate3d(${(clamped * -42).toFixed(1)}px, 0, 12px)`;
      }
      if (rowBRef.current) {
        rowBRef.current.style.transform = `translate3d(${(clamped * 42).toFixed(1)}px, 0, -8px)`;
      }
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [tiles.length]);

  if (tiles.length === 0) return null;

  const mid = Math.ceil(tiles.length / 2);
  const rowA = tiles.slice(0, mid);
  const rowB = tiles.slice(mid);
  const doubledA = [...rowA, ...rowA];
  const doubledB = [...(rowB.length ? rowB : rowA), ...(rowB.length ? rowB : rowA)];

  const renderTile = (tile: ScrollWallTile, key: string) => {
    const body = (
      <div className="group relative w-[250px] sm:w-[300px] shrink-0 bg-surface border border-line hover:border-line-strong rounded-card overflow-hidden transition-colors">
        <div className="h-[142px] sm:h-[164px] overflow-hidden bg-elevated relative">
          <img
            src={tile.imageUrl}
            alt={tile.title}
            loading="lazy"
            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-canvas/85 via-canvas/15 to-transparent" />
          {tile.status && (
            <div className="absolute top-2.5 right-2.5">
              <StatusBadge status={tile.status} />
            </div>
          )}
        </div>
        <div className="p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-ink-muted truncate">{tile.subtitle}</div>
            <div className="text-sm font-medium text-ink truncate">{tile.title}</div>
          </div>
          <span className="text-[11px] text-ink-secondary whitespace-nowrap tabular-nums shrink-0">
            {tile.meta}
          </span>
        </div>
      </div>
    );

    if (tile.to) {
      return (
        <Link key={key} to={tile.to} className="shrink-0">
          {body}
        </Link>
      );
    }
    if (tile.href) {
      return (
        <a key={key} href={tile.href} target="_blank" rel="noopener noreferrer" className="shrink-0">
          {body}
        </a>
      );
    }
    return <div key={key} className="shrink-0">{body}</div>;
  };

  return (
    <section
      ref={containerRef}
      aria-label="Recent arenas and featured posters"
      className="relative py-8 sm:py-12 overflow-x-clip border-y border-line bg-canvas"
    >
      <div className="relative z-20 max-w-shell mx-auto px-4 sm:px-6 mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Match Archive & Highlights
          </p>
          <h2 className="mt-1 text-lg sm:text-xl font-semibold text-ink">
            Built for{' '}
            <span className="text-ink-secondary font-medium">daily competitive lobbies</span>
          </h2>
        </div>
        <Link
          to="/tournaments"
          className="text-xs font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap"
        >
          Browse all
        </Link>
      </div>

      {/* Edge fades scoped strictly to the marquee tracks so heading stays crisp */}
      <div className="relative scroll-wall-viewport overflow-hidden py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-24 z-10 bg-gradient-to-r from-canvas to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-24 z-10 bg-gradient-to-l from-canvas to-transparent"
        />
        <div ref={stageRef} className="scroll-wall-stage space-y-4">
          <div ref={rowARef}>
            <div className="flex w-max gap-4 animate-marquee-left">
              {doubledA.map((tile, idx) => renderTile(tile, `a-${idx}-${tile.id}`))}
            </div>
          </div>
          <div ref={rowBRef}>
            <div className="flex w-max gap-4 animate-marquee-right">
              {doubledB.map((tile, idx) => renderTile(tile, `b-${idx}-${tile.id}`))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
