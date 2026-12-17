import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

// Status badges use the Stitch project tokens only: charcoal for default,
// cyan-blue for live/active states, light-grey for muted, plus the brick
// red (#B42318) for failures and amber for warnings.
const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 font-label text-label-md transition-colors',
  {
    variants: {
      variant: {
        default: 'border-charcoal/20 bg-charcoal text-on-charcoal',
        secondary: 'border-light-outline bg-light-surface-container text-main-text',
        muted: 'border-light-outline bg-light-surface-subtle text-muted-text',
        outline: 'border-light-outline bg-light-surface text-main-text',
        active: 'border-cyan-blue/30 bg-cyan-blue text-charcoal',
        destructive: 'border-brand-brick/30 bg-brand-brick/10 text-brand-brick',
        warning: 'border-brand-amber/30 bg-brand-amber/10 text-brand-amber',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
