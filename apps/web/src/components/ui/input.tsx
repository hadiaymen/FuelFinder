import * as React from 'react';
import { cn } from './utils';

// Project input style: borderless, light-surface-subtle fill, 44px min height,
// cyan-blue focus ring, muted placeholder.
const inputBase =
  'flex min-h-[44px] w-full rounded border-0 bg-light-surface-subtle px-4 py-2.5 font-body text-body-md text-main-text transition-colors placeholder:text-muted-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-blue disabled:cursor-not-allowed disabled:opacity-50';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input type={type} className={cn(inputBase, className)} ref={ref} {...props} />
  ),
);
Input.displayName = 'Input';

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea className={cn(inputBase, 'min-h-[80px]', className)} ref={ref} {...props} />
));
Textarea.displayName = 'Textarea';

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select className={cn(inputBase, className)} ref={ref} {...props}>
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn('font-label text-label-md leading-none text-main-text', className)}
      {...props}
    />
  ),
);
Label.displayName = 'Label';

export { Input, Textarea, Select, Label };
