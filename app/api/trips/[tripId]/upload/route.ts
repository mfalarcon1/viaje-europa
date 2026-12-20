import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { tripRoute } from '@/lib/server/authz';
import { badRequest, forbidden, HttpError, json } from '@/lib/server/http';

/**
 * Subida de fotos directo desde el navegador a Vercel Blob: aquí solo se emite un token de un solo uso
 * (tras validar que eres miembro del viaje). La foto se comprime en el celular antes de subirla.
 */
export const POST = tripRoute(async (req, { tripId }) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new HttpError(503, 'Las fotos aún no están configuradas (falta conectar Vercel Blob).', 'blob_not_configured');
  }
  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    throw badRequest('Solicitud inválida.');
  }
  const result = await handleUpload({
    body,
    request: req,
    onBeforeGenerateToken: async (pathname) => {
      if (!pathname.startsWith(`trips/${tripId}/`)) throw forbidden('Ruta de subida inválida.');
      return {
        allowedContentTypes: ['image/webp', 'image/jpeg', 'image/png'],
        maximumSizeInBytes: 6 * 1024 * 1024,
        addRandomSuffix: true,
      };
    },
  });
  return json(result);
});
