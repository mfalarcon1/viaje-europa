import { describe, expect, it } from 'vitest';
import { authErrorInfo, cleanCode, cleanEmail, codeErrorMessage } from './code-errors';

describe('cleanEmail', () => {
  it('limpia espacios y mayúsculas', () => {
    expect(cleanEmail('  Cata.Rojas@Gmail.com ')).toBe('cata.rojas@gmail.com');
  });
  it('rechaza lo que no parece correo', () => {
    expect(cleanEmail('cata')).toBeNull();
    expect(cleanEmail('cata@gmail')).toBeNull();
    expect(cleanEmail('ca ta@gmail.com')).toBeNull();
    expect(cleanEmail('')).toBeNull();
  });
});

describe('cleanCode', () => {
  it('deja solo los dígitos y corta en 6', () => {
    expect(cleanCode('123 456')).toBe('123456');
    expect(cleanCode('12-34-56')).toBe('123456');
    expect(cleanCode('1234567')).toBe('123456');
    expect(cleanCode('abc')).toBe('');
  });
});

describe('authErrorInfo', () => {
  it('prefiere el código original que el SDK guarda en `error`', () => {
    const thrown = Object.assign(new Error('Invalid OTP'), {
      code: 'validation_failed',
      status: 400,
      error: { code: 'INVALID_OTP', message: 'Invalid OTP', status: 400 },
    });
    expect(authErrorInfo(thrown)).toEqual({ code: 'INVALID_OTP', status: 400 });
  });
  it('acepta errores sin `error` y valores raros', () => {
    expect(authErrorInfo({ code: 'OTP_EXPIRED', status: 400 })).toEqual({ code: 'OTP_EXPIRED', status: 400 });
    expect(authErrorInfo({ status: 429, error: { status: 429 } })).toEqual({ code: undefined, status: 429 });
    expect(authErrorInfo(new TypeError('Failed to fetch'))).toEqual({ code: undefined, status: undefined });
    expect(authErrorInfo(null)).toEqual({});
  });
});

describe('codeErrorMessage', () => {
  it('traduce los errores de Neon Auth', () => {
    expect(codeErrorMessage({ code: 'INVALID_OTP', status: 400 })).toMatch(/no es correcto/);
    expect(codeErrorMessage({ code: 'OTP_EXPIRED', status: 400 })).toMatch(/venció/);
    expect(codeErrorMessage({ code: 'TOO_MANY_ATTEMPTS', status: 403 })).toMatch(/Demasiados intentos/);
  });
  it('avisa cuando se piden muchos códigos seguidos', () => {
    expect(codeErrorMessage({ status: 429 })).toMatch(/Espera un minuto/);
  });
  it('tiene un mensaje por defecto', () => {
    expect(codeErrorMessage(null)).toMatch(/Revisa tu conexión/);
    expect(codeErrorMessage({ code: 'OTRA_COSA', status: 500 })).toMatch(/Revisa tu conexión/);
  });
});
