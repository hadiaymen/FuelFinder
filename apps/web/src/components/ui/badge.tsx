import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

// Status badges use the CampusFuel palette only: espresso / mocha / taupe /
// warm grey, plus a muted brick for failures. No bright green/red accents.
const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-brand-espresso/20 bg-brand-espresso text-brand-cream',
        secondary: 'border-brand-taupe/40 bg-brand-cream/70 text-brand-espresso',
        muted: 'border-brand-warm/50 bg-brand-surface text-brand-mocha',
        outline: 'border-brand-taupe/50 bg-white text-brand-espresso',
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
