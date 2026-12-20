'use client';

import { Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '@/components/trip/avatar';
import { useTrip, useTripMutation } from '@/components/trip/trip-context';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { api } from '@/lib/client/api';
import { formatRelative } from '@/lib/dates';

type Target = { placeId: string } | { wishId: string };

export function Comments({ target }: { target: Target }) {
  const { tripId, commentsByPlace, commentsByWish, person, canModify } = useTrip();
  const list = 'placeId' in target ? (commentsByPlace.get(target.placeId) ?? []) : (commentsByWish.get(target.wishId) ?? []);
  const [text, setText] = useState('');

  const add = useTripMutation(
    (body: string) => api(`/api/trips/${tripId}/comments`, { body: { body, ...target } }),
    {
      optimistic: (b, body) => ({
        ...b,
        comments: [
          ...b.comments,
          {
            id: `tmp-${Date.now()}`,
            authorId: b.me.userId,
            body,
            placeId: 'placeId' in target ? target.placeId : null,
            wishId: 'wishId' in target ? target.wishId : null,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    },
  );
  const remove = useTripMutation((id: string) => api(`/api/trips/${tripId}/comments/${id}`, { method: 'DELETE' }), {
    optimistic: (b, id) => ({ ...b, comments: b.comments.filter((c) => c.id !== id) }),
  });

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    add.mutate(body);
  };

  return (
    <div className="space-y-3">
      {list.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay comentarios.</p> : null}
      <ul className="space-y-3">
        {list.map((c) => {
          const p = person(c.authorId);
          return (
            <li key={c.id} className="flex gap-2.5">
              <Avatar person={p} size={28} />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-muted px-3 py-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold">{p.name}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{formatRelative(c.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{c.body}</p>
              </div>
              {canModify(c.authorId) && !c.id.startsWith('tmp-') ? (
                <button
                  type="button"
                  className="self-start rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-danger"
                  aria-label="Borrar comentario"
                  onClick={() => remove.mutate(c.id)}
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="flex items-end gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escribe un comentario…"
          maxLength={2000}
          rows={1}
          className="min-h-11 py-2.5"
          aria-label="Nuevo comentario"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          }}
        />
        <Button size="icon" onClick={submit} disabled={!text.trim()} aria-label="Enviar comentario" className="shrink-0">
          <Send />
        </Button>
      </div>
    </div>
  );
}
