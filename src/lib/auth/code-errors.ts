/** Largo del código que manda Neon Auth por correo. */
export const CODE_LENGTH = 6;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Correo limpio (sin espacios, en minúsculas) o null si no parece un correo. */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return EMAIL_RE.test(email) ? email : null;
}

/** Solo los dígitos del código, aunque lo peguen con espacios o guiones. */
export function cleanCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

/**
 * Código y estado HTTP de un error del cliente de Neon Auth. El SDK lanza un AuthApiError con su propio
 * código (p. ej. "validation_failed") y deja la respuesta original en `error` (p. ej. "INVALID_OTP").
 */
export function authErrorInfo(e: unknown): { code?: string; status?: number } {
  if (!e || typeof e !== 'object') return {};
  const err = e as { code?: unknown; status?: unknown; error?: { code?: unknown; status?: unknown } };
  const code = typeof err.error?.code === 'string' ? err.error.code : typeof err.code === 'string' ? err.code : undefined;
  const status = typeof err.error?.status === 'number' ? err.error.status : typeof err.status === 'number' ? err.status : undefined;
  return { code, status };
}

/** Mensaje en español para los errores de Neon Auth al pedir o usar el código. */
export function codeErrorMessage(error: { code?: string; status?: number } | null | undefined): string {
  switch (error?.code) {
    case 'INVALID_OTP':
      return 'El código no es correcto. Usa el del último correo que te llegó.';
    case 'OTP_EXPIRED':
      return 'El código venció. Pide uno nuevo.';
    case 'TOO_MANY_ATTEMPTS':
      return 'Demasiados intentos con ese código. Pide uno nuevo.';
    case 'INVALID_EMAIL':
      return 'Ese correo no parece válido.';
  }
  if (error?.status === 429) return 'Pediste muchos códigos seguidos. Espera un minuto y vuelve a intentar.';
  return 'No pudimos completar este paso. Revisa tu conexión e intenta de nuevo.';
}
