'use client';

import { Avatar } from '@/components/trip/avatar';
import { useTrip } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Segmented } from '@/components/ui/misc';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { PLACE_CATEGORIES, PLACE_CATEGORY_KEYS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { EMPTY_FILTERS, type PlaceFilters } from './filters';

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function FiltersSheet({
  open,
  onOpenChange,
  filters,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  filters: PlaceFilters;
  onChange: (f: PlaceFilters) => void;
}) {
  const { bundle, person, cities } = useTrip();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title="Filtros"
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => onChange(EMPTY_FILTERS)}>
              Limpiar
            </Button>
            <Button className="flex-1" onClick={() => onOpenChange(false)}>
              Ver resultados
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium">Agregado por</p>
            <div className="flex flex-wrap gap-2">
              {bundle.members.map((m) => {
                const active = filters.people.includes(m.userId);
                return (
                  <button
                    key={m.userId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...filters, people: toggle(filters.people, m.userId) })}
                    className={cn(
                      'flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-sm transition',
                      active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
                    )}
                  >
                    <Avatar person={person(m.userId)} size={22} />
                    {m.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Categoría</p>
            <div className="flex flex-wrap gap-2">
              {PLACE_CATEGORY_KEYS.map((k) => {
                const active = filters.categories.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...filters, categories: toggle(filters.categories, k) })}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-sm transition',
                      active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
                    )}
                  >
                    {PLACE_CATEGORIES[k].emoji} {PLACE_CATEGORIES[k].label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Ciudad</p>
            <Select value={filters.cityId} onChange={(e) => onChange({ ...filters, cityId: e.target.value })} aria-label="Ciudad">
              <option value="">Todas</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Votos</p>
            <Segmented
              value={filters.votes}
              onChange={(votes) => onChange({ ...filters, votes })}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'voted', label: 'Con votos' },
                { value: 'must', label: '⭐ Imperdibles' },
              ]}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
