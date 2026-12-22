import 'server-only';

// Pregunta al API cómo va un pago de Mercado Pago que se confirma después
// (packages/api/src/api/store/pago-pendiente). Sólo lee o cancela: no toca cookies,
// así que se puede usar al dibujar una página.
const BACKEND = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const LLAVE = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type RespuestaPago =
  | { estado: 'pedido'; pedido: string }
  | { estado: 'aprobado' | 'confirmando' | 'ninguno' | 'sin-respuesta' }
  | {
      estado: 'pendiente';
      tipo: 'efectivo' | 'transferencia' | 'revision';
      liga: string | null;
      vence: string | null;
      monto: number | null;
    };

export async function leerPagoPendiente(
  carrito: string,
  ref: string | null,
  { ms = 20_000, cancelar = false } = {}
): Promise<RespuestaPago> {
  const url = `${BACKEND}/store/pago-pendiente/${encodeURIComponent(carrito)}`;
  try {
    const r = await fetch(cancelar || !ref ? url : `${url}?ref=${encodeURIComponent(ref)}`, {
      method: cancelar ? 'POST' : 'GET',
      headers: { 'x-publishable-api-key': LLAVE, 'Content-Type': 'application/json' },
      ...(cancelar ? { body: JSON.stringify({ ref }) } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(ms)
    });
    return r.ok ? await r.json() : { estado: 'sin-respuesta' };
  } catch {
    return { estado: 'sin-respuesta' };
  }
}
