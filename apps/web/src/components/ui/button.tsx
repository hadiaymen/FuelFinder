import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

// Adapted from shadcn/ui Button (Radix base): cva variants + Slot asChild.
// Restyled to the Stitch project tokens: the default variant is the project
// charcoal CTA (min 52px, charcoal bg, label-lg), outline is a light-surface
// button on a light-outline border. No extra accent colours.
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-charcoal text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.18)] hover:bg-charcoal/90',
        secondary: 'bg-light-grey text-main-text shadow-sm hover:bg-light-outline',
        outline:
          'border border-light-outline bg-light-surface text-main-text shadow-sm hover:bg-light-surface-subtle',
        ghost: 'text-main-text hover:bg-light-surface-subtle',
        destructive: 'bg-brand-brick text-white shadow-sm hover:bg-brand-brick/90',
        link: 'text-main-text underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-[52px] px-6 py-3.5',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'min-h-[56px] px-6 py-4',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
