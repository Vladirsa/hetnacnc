// Renueva la sesión del cliente mientras siga usando la página.
//
// La llave (_medusa_jwt) dura 7 días. Si ya tiene más de un día, en la siguiente
// página que abra se cambia por una nueva: quien entra seguido no vuelve a
// escribir su contraseña y quien deja de entrar una semana sí. Es una llamada al
// API por persona y día; si el API no contesta, se queda la llave que ya tenía.
import { datosDelToken } from './token';

const DIA_S = 60 * 60 * 24;

/** ¿La llave sigue viva y ya tiene más de un día? Sólo así vale la pena cambiarla. */
export const tocaRenovar = (token: string | null | undefined, ahoraMs = Date.now()) => {
  const d = token ? datosDelToken(token) : null;
  const ahora = ahoraMs / 1000;
  return !!d?.exp && !!d?.iat && !!d?.actor_id && d.exp > ahora && ahora - d.iat > DIA_S;
};

export const pedirTokenNuevo = async (token: string, backend: string | undefined): Promise<string | null> => {
  if (!backend) return null;
  try {
    const r = await fetch(`${backend}/auth/token/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(1500)
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { token?: unknown };
    return typeof d.token === 'string' && d.token ? d.token : null;
  } catch {
    return null;
  }
};
