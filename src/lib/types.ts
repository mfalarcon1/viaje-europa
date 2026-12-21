import type { ISODate } from './dates';
import type { PlaceCategory, WishKind, WishPriority } from './constants';

/** Datos de un viaje que necesita la UI, en una sola respuesta (GET /api/trips/:id). */
export type Role = 'organizer' | 'member';
export type AvailabilityStatus = 'available' | 'maybe';
export type VoteValue = 'like' | 'must';

export interface TripInfo {
  id: string;
  name: string;
  description: string | null;
  year: number;
  /** Período del viaje (opcional). Sin él, el calendario usa el año completo. */
  startDate: ISODate | null;
  endDate: ISODate | null;
  /** Solo lo recibe quien organiza: el link de invitación lo comparte él. */
  inviteCode: string | null;
  inviteEnabled: boolean;
  version: number;
  createdBy: string;
}

export interface MemberDTO {
  userId: string;
  name: string;
  imageUrl: string | null;
  role: Role;
  color: string;
  avatarEmoji: string | null;
  joinedAt: string;
}

export interface AvailabilityDTO {
  id: string;
  userId: string;
  startDate: ISODate;
  endDate: ISODate;
  status: AvailabilityStatus;
  note: string | null;
}

export interface PlaceDTO {
  id: string;
  kind: 'city' | 'place';
  category: PlaceCategory | null;
  title: string;
  note: string | null;
  url: string | null;
  photoUrl: string | null;
  googlePlaceId: string | null;
  lat: number | null;
  lng: number | null;
  cityId: string | null;
  countryCode: string | null;
  eventStart: ISODate | null;
  eventEnd: ISODate | null;
  createdBy: string;
  createdAt: string;
}

export interface VoteDTO {
  id: string;
  userId: string;
  value: VoteValue;
  placeId: string | null;
  wishId: string | null;
}

export interface CommentDTO {
  id: string;
  authorId: string;
  body: string;
  placeId: string | null;
  wishId: string | null;
  createdAt: string;
}

export interface WishDTO {
  id: string;
  userId: string;
  title: string;
  kind: WishKind;
  priority: WishPriority;
  note: string | null;
  placeId: string | null;
  createdAt: string;
}

export type PlanKind = 'destination' | 'activity';

/** Destino (una ciudad durante un rango de días) o actividad (un día, hora opcional) del calendario. */
export interface PlanItemDTO {
  id: string;
  kind: PlanKind;
  title: string;
  startDate: ISODate;
  endDate: ISODate;
  /** 'HH:MM' (solo actividades). */
  startTime: string | null;
  placeId: string | null;
  note: string | null;
  createdBy: string;
  createdAt: string;
}

export interface PersonDTO {
  name: string;
  imageUrl: string | null;
}

export interface TripBundle {
  trip: TripInfo;
  me: { userId: string; role: Role };
  members: MemberDTO[];
  /** Todas las personas referenciadas (incluye ex miembros que dejaron pins o comentarios). */
  people: Record<string, PersonDTO>;
  availability: AvailabilityDTO[];
  places: PlaceDTO[];
  votes: VoteDTO[];
  comments: CommentDTO[];
  wishes: WishDTO[];
  plusOnes: { wishId: string; userId: string }[];
  plan: PlanItemDTO[];
  /** Funciones que dependen de configuración del servidor. */
  features: { photos: boolean };
}
