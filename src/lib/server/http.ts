import 'server-only';
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const unauthorized = () => new HttpError(401, 'Necesitas iniciar sesión.', 'unauthorized');
export const forbidden = (m = 'No tienes permiso para hacer esto.') => new HttpError(403, m, 'forbidden');
export const notFound = (m = 'No encontrado.') => new HttpError(404, m, 'not_found');
export const badRequest = (m: string) => new HttpError(400, m, 'bad_request');
export const conflict = (m: string, extra?: Record<string, unknown>) => new HttpError(409, m, 'conflict', extra);

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } });
}

export function noContent() {
  return new Response(null, { status: 204 });
}

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest('El cuerpo de la solicitud no es JSON válido.');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path?.length ? ` (${issue.path.join('.')})` : '';
    throw badRequest(`${issue?.message ?? 'Datos inválidos'}${where}`);
  }
  return result.data;
}

/** Código SQLSTATE de un error de Postgres (directo o envuelto por Drizzle). */
export function pgCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } } | undefined;
  return err?.code ?? err?.cause?.code;
}

export function handleError(e: unknown): Response {
  if (e instanceof HttpError) {
    return json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
  }
  const code = pgCode(e);
  if (code === '23505') return json({ error: 'Eso ya existe.', code: 'conflict' }, { status: 409 });
  if (code === '23503') return json({ error: 'Referencia inválida.', code: 'bad_reference' }, { status: 400 });
  if (code === '23514' || code === '22P02' || code === '22007')
    return json({ error: 'Datos inválidos.', code: 'bad_request' }, { status: 400 });
  console.error('[api] error inesperado', e);
  return json({ error: 'Ocurrió un error inesperado. Intenta de nuevo.', code: 'internal' }, { status: 500 });
}

/** Rechaza mutaciones cross-site (defensa extra sobre las cookies SameSite=Lax). */
export function assertSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    if (new URL(origin).host !== host) throw forbidden('Origen no permitido.');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw forbidden('Origen no permitido.');
  }
}

type RouteCtx = { params: Promise<any> };

/** Envuelve un handler sin viaje: manejo uniforme de errores y chequeo de origen. */
export function route(handler: (req: Request, params: Record<string, string>) => Promise<Response>) {
  return async (req: Request, ctx: RouteCtx): Promise<Response> => {
    try {
      assertSameOrigin(req);
      return await handler(req, (await ctx.params) ?? {});
    } catch (e) {
      return handleError(e);
    }
  };
}
