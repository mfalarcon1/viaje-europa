'use client';

import { useState } from 'react';
import { initials } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Person } from './trip-context';

/** Avatar de un miembro: foto de Google, emoji o iniciales, siempre con su color (anillo o fondo). */
export function Avatar({
  person,
  size = 32,
  className,
  dashed,
  title,
}: {
  person: Pick<Person, 'name' | 'imageUrl' | 'color' | 'emoji'>;
  size?: number;
  className?: string;
  /** borde punteado: p. ej. "tal vez" */
  dashed?: boolean;
  title?: string;
}) {
  const [broken, setBroken] = useState(false);
  const showImage = !person.emoji && person.imageUrl && !broken;
  return (
    <span
      role="img"
      aria-label={title ?? person.name}
      title={title ?? person.name}
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-semibold text-white',
        dashed && 'outline-dashed outline-2 outline-offset-1',
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.38),
        backgroundColor: person.emoji ? '#fff' : person.color,
        boxShadow: `0 0 0 2px ${person.color}`,
        outlineColor: dashed ? person.color : undefined,
      }}
    >
      {person.emoji ? (
        <span style={{ fontSize: size * 0.58, lineHeight: 1 }}>{person.emoji}</span>
      ) : showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={person.imageUrl!}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        initials(person.name)
      )}
    </span>
  );
}

export function AvatarStack({ people, size = 26, max = 5 }: { people: Person[]; size?: number; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((p, i) => (
        <span key={p.userId} className={cn(i > 0 && '-ml-1.5')}>
          <Avatar person={p} size={size} />
        </span>
      ))}
      {extra > 0 ? (
        <span
          className="-ml-1.5 inline-flex items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground ring-2 ring-card"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
