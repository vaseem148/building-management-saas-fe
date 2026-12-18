import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset [&_svg]:size-3',
  {
    variants: {
      tone: {
        neutral: 'bg-secondary text-secondary-foreground ring-border',
        primary: 'bg-accent text-accent-foreground ring-primary/20',
        info: 'bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300',
        violet: 'bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300',
        success: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300',
        warning: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300',
        danger: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export type Tone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
