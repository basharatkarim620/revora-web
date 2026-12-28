import type { Tournament } from '../types/database';

export function formatAC(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n)) return '0 AC';
  return `${Math.round(n).toLocaleString('en-IN')} AC`;
}

export function formatINRFromPaise(paise: number | null | undefined): string {
  const n = Number(paise ?? 0) / 100;
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatINR(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getModeLabel(matchType: string | null | undefined): string {
  if (!matchType) return 'Match';
  const primary = matchType.split('|')[0]?.trim() || matchType;
  if (primary === 'BATTLE_ROYALE') return 'Battle Royale';
  return primary;
}

export type ModeCategory = 'ALL' | 'BR' | 'CS' | 'LONE_WOLF';

export function matchesModeFilter(t: Tournament, filter: ModeCategory): boolean {
  if (filter === 'ALL') return true;
  const hay = `${t.match_type || ''} ${t.game_mode || ''} ${t.title || ''}`.toLowerCase();
  if (filter === 'BR') {
    return hay.includes('battle royale') || hay.includes('battle_royale') || /\bbr\b/.test(hay);
  }
  if (filter === 'CS') {
    return hay.includes('clash squad') || /\bcs\b/.test(hay);
  }
  if (filter === 'LONE_WOLF') {
    return hay.includes('lone wolf') || hay.includes('iron cage');
  }
  return true;
}

export function isCancelledStatus(status: string | null | undefined): boolean {
  const s = (status || '').trim().toUpperCase();
  return s === 'CANCELLED' || s === 'CANCELED';
}

export function getStatusMeta(status: string | null | undefined): {
  label: string;
  dotClass: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
} {
  const s = (status || '').toUpperCase();
  if (s === 'LIVE' || s === 'ONGOING' || s === 'IN_PROGRESS') {
    return {
      label: 'Live',
      dotClass: 'bg-status-danger',
      textClass: 'text-status-danger',
      bgClass: 'bg-status-danger/10',
      borderClass: 'border-status-danger/25',
    };
  }
  if (s === 'REGISTRATION_OPEN' || s === 'OPEN' || s === 'PUBLISHED') {
    return {
      label: s === 'PUBLISHED' ? 'Open' : 'Open',
      dotClass: 'bg-status-success',
      textClass: 'text-status-success',
      bgClass: 'bg-status-success/10',
      borderClass: 'border-status-success/25',
    };
  }
  if (s === 'UPCOMING' || s === 'SCHEDULED' || s === 'PENDING') {
    return {
      label: s === 'PENDING' ? 'Pending' : 'Upcoming',
      dotClass: 'bg-accent',
      textClass: 'text-accent',
      bgClass: 'bg-accent/10',
      borderClass: 'border-accent/25',
    };
  }
  if (s === 'APPROVED' || s === 'COMPLETED' || s === 'CONFIRMED' || s === 'PAID') {
    return {
      label:
        s === 'APPROVED'
          ? 'Approved'
          : s === 'CONFIRMED'
            ? 'Confirmed'
            : s === 'PAID'
              ? 'Paid'
              : 'Completed',
      dotClass: 'bg-ink-secondary',
      textClass: s === 'COMPLETED' ? 'text-ink-secondary' : 'text-status-success',
      bgClass: s === 'COMPLETED' ? 'bg-elevated' : 'bg-status-success/10',
      borderClass: s === 'COMPLETED' ? 'border-line' : 'border-status-success/25',
    };
  }
  if (s === 'REJECTED' || s === 'CANCELLED' || s === 'FAILED') {
    return {
      label: s === 'REJECTED' ? 'Rejected' : s === 'CANCELLED' ? 'Cancelled' : 'Failed',
      dotClass: 'bg-status-danger',
      textClass: 'text-status-danger',
      bgClass: 'bg-status-danger/10',
      borderClass: 'border-status-danger/25',
    };
  }
  if (s === 'PROCESSING') {
    return {
      label: 'Processing',
      dotClass: 'bg-status-warning',
      textClass: 'text-status-warning',
      bgClass: 'bg-status-warning/10',
      borderClass: 'border-status-warning/25',
    };
  }
  return {
    label: s ? s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'Unknown',
    dotClass: 'bg-ink-muted',
    textClass: 'text-ink-secondary',
    bgClass: 'bg-elevated',
    borderClass: 'border-line',
  };
}

export function getSafeExternalHref(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

const SUPABASE_PUBLIC_STORAGE_PREFIX =
  'https://soqgylafkwrrvlvuwbhw.supabase.co/storage/v1/object/public/';

/**
 * Validates external image URLs and routes public Supabase Storage images
 * through the same-origin /supabase proxy on Cloudflare so images load even
 * when an ISP blocks *.supabase.co DNS.
 */
export function getSafeImageUrl(value: string | null | undefined): string | null {
  const safe = getSafeExternalHref(value);
  if (!safe) return null;
  if (
    typeof window !== 'undefined' &&
    safe.startsWith(SUPABASE_PUBLIC_STORAGE_PREFIX)
  ) {
    const host = window.location.hostname.toLowerCase();
    const isHostedOnRevora =
      host === 'revoraesports.site' ||
      host === 'www.revoraesports.site' ||
      host.endsWith('.workers.dev');
    if (isHostedOnRevora) {
      return `${window.location.origin}/supabase/storage/v1/object/public/${safe.slice(
        SUPABASE_PUBLIC_STORAGE_PREFIX.length
      )}`;
    }
  }
  return safe;
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'file';
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return fallback;
}
