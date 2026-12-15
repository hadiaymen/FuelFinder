import * as React from 'react';
import { AlertCircle, Info, TriangleAlert } from 'lucide-react';
import { cn } from './utils';

type AlertVariant = 'error' | 'warning' | 'info';

const icons: Record<AlertVariant, React.ReactNode> = {
  error: <AlertCircle className="size-4 shrink-0" />,
  warning: <TriangleAlert className="size-4 shrink-0" />,
  info: <Info className="size-4 shrink-0" />,
};

const styles: Record<AlertVariant, string> = {
  error: 'border-brand-brick/30 bg-brand-brick/10 text-brand-brick',
  warning: 'border-brand-amber/30 bg-brand-amber/10 text-brand-amber',
  info: 'border-brand-taupe/40 bg-brand-cream/60 text-brand-espresso',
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
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm',
        styles[variant],
        className,
      )}
    >
      <span className="mt-0.5">{icons[variant]}</span>
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="mt-0.5 break-words">{children}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block size-5 animate-spin rounded-full border-2 border-brand-taupe border-t-brand-espresso',
        className,
      )}
      aria-label="Loading"
    />
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-brand-mocha">
      <Spinner />
      <span className="text-sm">{label}</span>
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
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand-warm/60 bg-brand-surface/50 px-6 py-12 text-center">
      <p className="font-semibold text-brand-espresso">{title}</p>
      {description && <p className="max-w-md text-sm text-brand-mocha">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
