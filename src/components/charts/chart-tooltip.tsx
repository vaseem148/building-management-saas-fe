'use client';

import { formatNumber } from '@/lib/format';

interface TipEntry {
  name?: string | number;
  value?: number | string | ReadonlyArray<number | string>;
  color?: string;
}

/** Tooltip body shared by the dashboard charts, styled like the rest of the UI. */
export function ChartTooltip({
  active,
  payload,
  label,
  locale,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TipEntry>;
  label?: string | number;
  locale: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label !== undefined ? <p className="mb-1 font-medium">{label}</p> : null}
      <ul className="grid grid-cols-1 gap-1">
        {payload.map((entry) => (
          <li key={String(entry.name)} className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ background: entry.color }} aria-hidden />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="tabular ms-auto ps-3 font-medium">
              {typeof entry.value === 'number'
                ? formatNumber(entry.value, locale, 1)
                : String(entry.value ?? '')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const axisTick = { fill: 'var(--muted-foreground)', fontSize: 11 };
