import { Link } from 'react-router-dom';
import { Calendar, Users, ArrowRight } from 'lucide-react';
import type { Tournament } from '../types/database';
import { formatAC, formatDateTime, getModeLabel, getSafeExternalHref } from '../lib/format';
import { StatusBadge } from './StatusBadge';
import { RevoraLogo } from './RevoraLogo';

interface TournamentCardProps {
  tournament: Tournament;
  isRegistered?: boolean;
}

export function TournamentCard({ tournament, isRegistered = false }: TournamentCardProps) {
  const maxSlots = Math.max(0, tournament.max_slots || 0);
  const registered = Math.max(0, tournament.registered_slots || 0);
  const fillPct = maxSlots > 0 ? Math.min(100, Math.round((registered / maxSlots) * 100)) : 0;
  const slotsLeft = Math.max(0, maxSlots - registered);
  const isOpen = tournament.status === 'REGISTRATION_OPEN' && slotsLeft > 0;
  const isFree = (tournament.entry_fee_ac ?? 0) <= 0;

  const safeBanner = getSafeExternalHref(tournament.banner_url);
  return (
    <Link
      to={`/tournaments/${tournament.id}`}
      className="group revora-card overflow-hidden flex flex-col hover:border-line-strong transition-colors"
    >
      <div className="relative h-36 bg-elevated overflow-hidden border-b border-line">
        {safeBanner ? (
          <img
            src={safeBanner}
            alt={tournament.title}
            loading="lazy"
            className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-canvas">
            <RevoraLogo size={36} showWordmark={false} className="opacity-45" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-canvas/85 to-transparent" />
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <span className="px-2 py-0.5 text-[11px] font-medium text-ink bg-canvas/85 border border-line rounded-control">
            Free Fire · {getModeLabel(tournament.match_type)}
          </span>
          <div className="bg-canvas/85 rounded-control">
            <StatusBadge status={isRegistered ? 'CONFIRMED' : tournament.status} />
          </div>
        </div>
        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-ink-secondary">
          <span className="uppercase tracking-wide font-medium">{tournament.map || 'BERMUDA'}</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="w-3 h-3" />
            {formatDateTime(tournament.start_time)}
          </span>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <h3 className="text-[15px] font-semibold text-ink line-clamp-1 group-hover:text-white">
          {tournament.title}
        </h3>
        <p className="mt-0.5 text-xs text-ink-muted line-clamp-1">
          {tournament.game_mode}
          {tournament.per_kill_ac > 0 ? ` · ${formatAC(tournament.per_kill_ac)} per kill` : ''}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-line">
          <div>
            <div className="text-[11px] text-ink-muted">Prize Pool</div>
            <div className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
              {formatAC(tournament.prize_pool_ac)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">Entry Fee</div>
            <div className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
              {isFree ? 'Free' : formatAC(tournament.entry_fee_ac)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">Slots</div>
            <div className="mt-0.5 text-sm font-semibold text-ink tabular-nums flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-ink-muted" />
              {registered}/{maxSlots}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="h-1 w-full bg-canvas rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                fillPct >= 100 ? 'bg-status-danger' : 'bg-accent'
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
            <span>
              {slotsLeft === 0
                ? 'Lobby full'
                : `${slotsLeft} ${slotsLeft === 1 ? 'slot' : 'slots'} left`}
            </span>
            <span className="tabular-nums">{fillPct}%</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs font-medium">
          <span className={isRegistered ? 'text-status-success' : isOpen ? 'text-accent' : 'text-ink-secondary'}>
            {isRegistered
              ? 'Registered · View Room'
              : isOpen
                ? 'Register now'
                : 'View details'}
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink group-hover:translate-x-0.5 transition-all" />
        </div>
      </div>
    </Link>
  );
}
