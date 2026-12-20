/** Solo rutas internas para ?next= (evita redirecciones abiertas a otros sitios). */
export function safeNext(next: string | string[] | undefined, fallback = '/viajes'): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (value.startsWith('/api/') || value.startsWith('/auth/')) return fallback;
  return value;
}
