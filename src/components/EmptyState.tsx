import type { LucideIcon } from 'lucide-react';
import { AlertCircle } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="revora-card px-6 py-12 text-center flex flex-col items-center">
      {Icon && (
        <div className="w-10 h-10 rounded-control bg-elevated border border-line flex items-center justify-center text-ink-secondary mb-3.5">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 text-sm text-ink-secondary max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-control bg-status-danger/10 border border-status-danger/25 text-sm text-ink"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="w-4 h-4 text-status-danger shrink-0" />
        <span className="text-ink-secondary">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-medium text-ink hover:text-accent transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}
