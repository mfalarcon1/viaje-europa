'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { api, errorMessage } from '@/lib/client/api';
import { CURRENCIES } from '@/lib/constants';

export function JoinByCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (code.trim().length < 4) return;
        setBusy(true);
        try {
          const res = await api<{ tripId: string; alreadyMember: boolean }>('/api/join', { body: { code } });
          toast.success(res.alreadyMember ? 'Ya estabas en ese viaje' : '¡Te uniste al viaje!');
          router.push(`/v/${res.tripId}`);
        } catch (err) {
          toast.error(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <Input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Código, ej: K7P2QX"
        aria-label="Código de invitación"
        className="font-mono uppercase tracking-widest"
        maxLength={12}
        autoCapitalize="characters"
        autoComplete="off"
      />
      <Button type="submit" loading={busy} disabled={code.trim().length < 4}>
        Unirme
      </Button>
    </form>
  );
}

export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="lg"
      className="w-full"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const res = await api<{ tripId: string }>('/api/join', { body: { code } });
          router.push(`/v/${res.tripId}`);
        } catch (err) {
          toast.error(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      Unirme al viaje
    </Button>
  );
}

export function NewTripForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        try {
          const res = await api<{ id: string }>('/api/trips', {
            body: { name: name.trim(), description: description.trim() || null, baseCurrency: currency },
          });
          toast.success('¡Viaje creado! Ahora invita a tus amigos.');
          router.push(`/v/${res.id}/grupo`);
        } catch (err) {
          toast.error(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <Field label="Nombre del viaje" htmlFor="name">
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej: Europa 2027 con los cabros"
          maxLength={80}
          required
          autoFocus
        />
      </Field>
      <Field label="Descripción (opcional)" htmlFor="desc">
        <Textarea
          id="desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ej: mochileo de verano, varias ciudades"
          maxLength={500}
        />
      </Field>
      <Field label="Moneda base" htmlFor="currency" hint="Para los gastos compartidos (llegan en la Fase 3). Siempre verás el equivalente en CLP.">
        <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!name.trim()}>
        Crear viaje
      </Button>
    </form>
  );
}
