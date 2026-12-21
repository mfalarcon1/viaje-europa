import 'server-only';
import { z } from 'zod';
import { PLACE_CATEGORY_KEYS, WISH_KIND_KEYS, WISH_PRIORITY_KEYS } from '@/lib/constants';
import { isISODate } from '@/lib/dates';

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label}: debe ser texto` })
    .trim()
    .min(min, { error: min <= 1 ? `${label} es obligatorio` : `${label}: mínimo ${min} caracteres` })
    .max(max, { error: `${label}: máximo ${max} caracteres` });

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label}: máximo ${max} caracteres` })
    .nullish()
    .transform((v) => (v ? v : null));

export const isoDate = z.string().refine(isISODate, { error: 'Fecha inválida (formato AAAA-MM-DD)' });
export const uuid = z.uuid({ error: 'Identificador inválido' });

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/[^\s]+$/i.test(v), { error: 'El link debe empezar con http:// o https://' });

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const countryCode = z
  .string()
  .regex(/^[A-Za-z]{2}$/)
  .transform((v) => v.toUpperCase())
  .nullish()
  .transform((v) => v ?? null);
const googlePlaceId = z
  .string()
  .trim()
  .min(3)
  .max(300)
  .regex(/^[A-Za-z0-9_\-:.]+$/, { error: 'place_id inválido' })
  .nullish()
  .transform((v) => v ?? null);

/** Solo fotos subidas a nuestro Vercel Blob (evita imágenes externas que rastreen a los demás). */
const blobPhotoUrl = httpUrl.refine(
  (v) => {
    if (v === null) return true;
    try {
      return new URL(v).hostname.endsWith('.blob.vercel-storage.com');
    } catch {
      return false;
    }
  },
  { error: 'La foto debe subirse desde la app' },
);

/** Ajustes del viaje (solo quien organiza). El período va siempre de a pares: inicio y fin, o ambos null. */
export const updateTripSchema = z
  .object({
    name: trimmed(1, 80, 'El nombre').optional(),
    description: optionalText(500, 'La descripción').optional(),
    inviteEnabled: z.boolean().optional(),
    startDate: isoDate.nullable().optional(),
    endDate: isoDate.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nada que actualizar' })
  .refine((v) => (v.startDate === undefined) === (v.endDate === undefined), {
    error: 'El período necesita inicio y fin',
    path: ['endDate'],
  })
  .refine((v) => (v.startDate === null) === (v.endDate === null), { error: 'El período necesita inicio y fin', path: ['endDate'] })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    error: 'El período termina antes de empezar',
    path: ['endDate'],
  });

export const joinSchema = z.object({ code: z.string().trim().min(4).max(20) });

export const paintSchema = z
  .object({
    startDate: isoDate,
    endDate: isoDate,
    status: z.enum(['available', 'maybe']).nullable(),
    note: optionalText(280, 'La nota'),
    /** Si viene, primero se borra ese rango (para "editar" un rango). */
    replaceId: uuid.optional(),
  })
  .refine((v) => v.startDate <= v.endDate, { error: 'La fecha de inicio es posterior a la de fin' });

const newCitySchema = z.object({
  title: trimmed(1, 120, 'El nombre de la ciudad'),
  googlePlaceId,
  lat,
  lng,
  countryCode,
});

export const createPlaceSchema = z
  .object({
    kind: z.enum(['city', 'place']),
    category: z.enum(PLACE_CATEGORY_KEYS).nullish(),
    title: trimmed(1, 120, 'El título'),
    note: optionalText(2000, 'La nota'),
    url: httpUrl,
    photoUrl: blobPhotoUrl,
    googlePlaceId,
    lat: lat.nullish(),
    lng: lng.nullish(),
    countryCode,
    cityId: uuid.nullish(),
    newCity: newCitySchema.nullish(),
    eventStart: isoDate.nullish(),
    eventEnd: isoDate.nullish(),
    wishId: uuid.nullish(),
  })
  .refine((v) => v.kind === 'city' || !!v.category, { error: 'Elige una categoría', path: ['category'] })
  .refine((v) => (v.lat == null) === (v.lng == null), { error: 'Coordenadas incompletas', path: ['lat'] })
  .refine((v) => !v.googlePlaceId || v.lat != null, { error: 'Falta la ubicación del lugar', path: ['lat'] })
  .refine((v) => !v.eventEnd || !v.eventStart || v.eventEnd >= v.eventStart, {
    error: 'El evento termina antes de empezar',
    path: ['eventEnd'],
  });

export const updatePlaceSchema = z
  .object({
    title: trimmed(1, 120, 'El título').optional(),
    category: z.enum(PLACE_CATEGORY_KEYS).optional(),
    note: optionalText(2000, 'La nota').optional(),
    url: httpUrl.optional(),
    photoUrl: blobPhotoUrl.optional(),
    cityId: uuid.nullable().optional(),
    eventStart: isoDate.nullable().optional(),
    eventEnd: isoDate.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nada que actualizar' });

export const refreshCoordsSchema = z.object({
  items: z
    .array(z.object({ id: uuid, lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
    .min(1)
    .max(50),
});

export const voteSchema = z.object({
  placeId: uuid,
  value: z.enum(['like', 'must']).nullable(),
});

export const createCommentSchema = z
  .object({
    body: trimmed(1, 2000, 'El comentario'),
    placeId: uuid.optional(),
    wishId: uuid.optional(),
  })
  .refine((v) => (v.placeId ? 1 : 0) + (v.wishId ? 1 : 0) === 1, { error: 'El comentario debe ir en un pin o un deseo' });

export const createWishSchema = z.object({
  title: trimmed(1, 120, 'El deseo'),
  kind: z.enum(WISH_KIND_KEYS),
  priority: z.enum(WISH_PRIORITY_KEYS),
  note: optionalText(1000, 'La nota'),
  placeId: uuid.nullish(),
});

export const updateWishSchema = z
  .object({
    title: trimmed(1, 120, 'El deseo').optional(),
    kind: z.enum(WISH_KIND_KEYS).optional(),
    priority: z.enum(WISH_PRIORITY_KEYS).optional(),
    note: optionalText(1000, 'La nota').optional(),
    placeId: uuid.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nada que actualizar' });

export const plusOneSchema = z.object({ on: z.boolean() });

const hhmm = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: 'Hora inválida (formato HH:MM)' })
  .nullish()
  .transform((v) => v ?? null);

/** Destino (ciudad + rango de días) o actividad (un día, hora opcional) del calendario. */
export const createPlanItemSchema = z
  .object({
    kind: z.enum(['destination', 'activity']),
    title: trimmed(1, 120, 'El título'),
    startDate: isoDate,
    endDate: isoDate.nullish(),
    startTime: hhmm,
    placeId: uuid.nullish(),
    note: optionalText(1000, 'La nota'),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { error: 'Termina antes de empezar', path: ['endDate'] });

export const updatePlanItemSchema = z
  .object({
    title: trimmed(1, 120, 'El título').optional(),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
    startTime: hhmm.optional(),
    placeId: uuid.nullable().optional(),
    note: optionalText(1000, 'La nota').optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Nada que actualizar' });
