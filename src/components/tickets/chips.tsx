import {
  ArrowUpDownIcon,
  BotIcon,
  BugIcon,
  DropletsIcon,
  HammerIcon,
  ListChecksIcon,
  type LucideIcon,
  SnowflakeIcon,
  SparklesIcon,
  WrenchIcon,
  ZapIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge, type Tone } from '@/components/ui/badge';
import type { Category, Priority, Status, Ticket } from '@/lib/api/types';
import { compactDuration, remaining } from '@/lib/format';
import { cn } from '@/lib/utils';

export const CATEGORIES: readonly Category[] = [
  'ac_hvac',
  'plumbing',
  'electrical',
  'lift',
  'pest_control',
  'cleaning',
  'civil',
  'other',
];
export const PRIORITIES: readonly Priority[] = ['emergency', 'high', 'normal', 'low'];
export const STATUSES: readonly Status[] = [
  'open',
  'assigned',
  'in_progress',
  'on_hold',
  'reopened',
  'resolved',
  'closed',
];
export const ACTIVE_STATUSES: readonly Status[] = [
  'open',
  'assigned',
  'in_progress',
  'on_hold',
  'reopened',
];

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  ac_hvac: SnowflakeIcon,
  plumbing: DropletsIcon,
  electrical: ZapIcon,
  lift: ArrowUpDownIcon,
  pest_control: BugIcon,
  cleaning: SparklesIcon,
  civil: HammerIcon,
  other: WrenchIcon,
};

const STATUS_TONES: Record<Status, Tone> = {
  open: 'info',
  assigned: 'violet',
  in_progress: 'primary',
  on_hold: 'warning',
  resolved: 'success',
  closed: 'neutral',
  reopened: 'danger',
};

const PRIORITY_TONES: Record<Priority, Tone> = {
  emergency: 'danger',
  high: 'warning',
  normal: 'neutral',
  low: 'neutral',
};

export function StatusBadge({ status }: { status: Status }) {
  const t = useTranslations('status');
  return <Badge tone={STATUS_TONES[status]}>{t(status)}</Badge>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const t = useTranslations('priority');
  return (
    <Badge tone={PRIORITY_TONES[priority]} className={cn(priority === 'low' && 'opacity-70')}>
      {priority === 'emergency' ? (
        <span className="relative flex size-1.5" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-full bg-current" />
        </span>
      ) : null}
      {t(priority)}
    </Badge>
  );
}

export function CategoryLabel({ category, className }: { category: Category; className?: string }) {
  const t = useTranslations('category');
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Icon className="size-3.5 text-muted-foreground" aria-hidden />
      {t(category)}
    </span>
  );
}

/** Live countdown while the ticket is open, met or missed once it is resolved. */
export function SlaBadge({
  ticket,
  now,
}: {
  ticket: Pick<Ticket, 'status' | 'slaState' | 'slaDueAt'>;
  now: number;
}) {
  const t = useTranslations('sla');
  if (!ACTIVE_STATUSES.includes(ticket.status)) {
    const met = ticket.slaState === 'met';
    return <Badge tone={met ? 'success' : 'danger'}>{t(met ? 'met' : 'missed')}</Badge>;
  }
  if (ticket.status === 'on_hold') return <Badge tone="neutral">{t('paused')}</Badge>;
  const left = remaining(ticket.slaDueAt, now);
  const time = compactDuration(left);
  if (left.overdue || ticket.slaState === 'breached') {
    return (
      <Badge tone="danger" className="tabular">
        {t('overdue', { time })}
      </Badge>
    );
  }
  return (
    <Badge tone={ticket.slaState === 'at_risk' ? 'warning' : 'success'} className="tabular">
      {t('left', { time })}
    </Badge>
  );
}

export function TriageSourceBadge({ source }: { source: string }) {
  const t = useTranslations('tickets');
  return source === 'ai' ? (
    <Badge tone="violet">
      <BotIcon className="size-3" aria-hidden />
      {t('aiTriaged')}
    </Badge>
  ) : (
    <Badge tone="neutral">
      <ListChecksIcon className="size-3" aria-hidden />
      {t('rulesTriaged')}
    </Badge>
  );
}
