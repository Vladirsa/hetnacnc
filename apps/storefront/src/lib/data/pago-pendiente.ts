'use server';

// ¿Cómo va un pago de Mercado Pago que se confirma después (OXXO, SPEI, tarjeta
// en revisión)? El API lo pregunta a Mercado Pago (store/pago-pendiente).
import { revalidateTag } from 'next/cache';

import { carritoDeReferencia } from '@/lib/hetna/pago-diferido';

import { getCacheTag, getCartId, removeCartId } from './cookies';

const BACKEND = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const LLAVE = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type EstadoPago =
  | { estado: 'pedido'; pedido: string }
  | { estado: 'aprobado'; carrito: string }
  | {
      estado: 'pendiente';
      carrito: string;
      tipo: 'efectivo' | 'transferencia' | 'revision';
      liga: string | null;
      vence: string | null;
      monto: number | null;
    }
  | { estado: 'ninguno'; carrito: string | null }
  | { estado: 'sin-respuesta' };

export async function consultarPagoPendiente(referencia: string | null): Promise<EstadoPago> {
  const delNavegador = await getCartId();
  const carrito = carritoDeReferencia(referencia) || delNavegador || null;
  if (!carrito) return { estado: 'ninguno', carrito: null };

  let r: any;
  try {
    const res = await fetch(`${BACKEND}/store/pago-pendiente/${encodeURIComponent(carrito)}`, {
      headers: { 'x-publishable-api-key': LLAVE },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000)
    });
    if (!res.ok) return { estado: 'sin-respuesta' };
    r = await res.json();
  } catch {
    return { estado: 'sin-respuesta' };
  }

  // Con la ficha en la mano el carrito se aparta del navegador: si el cliente lo
  // cambiara, el total ya no sería el de su ficha y habría que cancelarla. Para
  // pagar de otra forma lo recupera desde la página de espera.
  if ((r.estado === 'pendiente' || r.estado === 'pedido') && carrito === delNavegador) {
    await removeCartId();
    revalidateTag(await getCacheTag('carts'));
  }
  return r.estado === 'pedido' ? r : { ...r, carrito };
}
