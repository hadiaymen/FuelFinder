import * as React from 'react';
import { MaterialSymbol } from '../MaterialSymbol';
import { cn } from './utils';

type AlertVariant = 'error' | 'warning' | 'info';

const icons: Record<AlertVariant, React.ReactNode> = {
  error: <MaterialSymbol name="error" size={18} />,
  warning: <MaterialSymbol name="warning" size={18} />,
  info: <MaterialSymbol name="info" size={18} />,
};

const styles: Record<AlertVariant, string> = {
  error: 'border-brand-brick/30 bg-brand-brick/10 text-brand-brick',
  warning: 'border-brand-amber/30 bg-brand-amber/10 text-brand-amber',
  info: 'border-light-outline bg-light-surface-subtle text-main-text',
};

export function Alert({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: AlertVariant;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3 font-body text-body-md',
        styles[variant],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{icons[variant]}</span>
      <div className="min-w-0">
        {title && <p className="font-title text-title-sm">{title}</p>}
        {children && <div className="mt-0.5 break-words">{children}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block size-5 animate-spin rounded-full border-2 border-light-outline border-t-charcoal',
        className,
      )}
      aria-label="Loading"
    />
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 font-body text-body-md text-muted-text">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-light-outline bg-light-surface-subtle/50 px-6 py-12 text-center">
      <p className="font-title text-title-md text-main-text">{title}</p>
      {description && (
        <p className="max-w-md font-body text-body-sm text-muted-text">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
