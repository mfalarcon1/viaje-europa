import { Fragment } from 'react';
import { MONTHS, monthGrid, WEEKDAYS_SHORT, type ISODate } from '@/lib/dates';
import { cn } from '@/lib/utils';

/** Grilla de un mes, semanas de lunes a domingo. `renderDay` dibuja cada día. */
export function MonthGrid({
  year,
  month,
  renderDay,
  compact = false,
  id,
}: {
  year: number;
  month: number;
  renderDay: (date: ISODate) => React.ReactNode;
  compact?: boolean;
  id?: string;
}) {
  const cells = monthGrid(year, month);
  return (
    <div id={id} className={cn(compact ? '' : 'scroll-mt-28')}>
      <p className={cn('font-semibold capitalize', compact ? 'mb-1 text-[13px]' : 'mb-2 text-[15px]')}>
        {MONTHS[month - 1]}
        {compact ? '' : ` ${year}`}
      </p>
      <div className={cn('grid grid-cols-7', compact ? 'gap-[3px]' : 'gap-1')}>
        {WEEKDAYS_SHORT.map((w, i) => (
          <div
            key={i}
            className={cn('text-center font-medium text-muted-foreground', compact ? 'text-[9px]' : 'pb-1 text-[11px]')}
            aria-hidden
          >
            {w}
          </div>
        ))}
        {cells.map((d, i) => (d ? <Fragment key={d}>{renderDay(d)}</Fragment> : <div key={`e${i}`} aria-hidden />))}
      </div>
    </div>
  );
}
