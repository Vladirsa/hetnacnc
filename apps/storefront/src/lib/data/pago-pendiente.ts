'use server';

// Acciones de la página de espera (/checkout/mercadopago) para OXXO, SPEI y tarjetas en revisión.
import { cookies as nextCookies } from 'next/headers';
import { revalidateTag } from 'next/cache';

import { carritoDeReferencia } from '@/lib/hetna/pago-diferido';

import { getCacheTag, getCartId, removeCartId, setCartId } from './cookies';
import { leerPagoPendiente, type RespuestaPago } from './leer-pago-pendiente';

/** `propia`: la ficha la sacó este navegador. Si no, no se enseña su liga de pago. */
export type EstadoPago = RespuestaPago & { carrito: string | null; propia: boolean };

const COOKIE_FICHA = 'hetna_ficha';

export async function consultarPagoPendiente(referencia: string | null): Promise<EstadoPago> {
  const cookies = await nextCookies();
  const delNavegador = await getCartId();
  const carrito = carritoDeReferencia(referencia) || delNavegador || null;
  if (!carrito) return { estado: 'ninguno', carrito: null, propia: false };
  const propia = carrito === delNavegador || carrito === cookies.get(COOKIE_FICHA)?.value;

  const r = await leerPagoPendiente(carrito, referencia);

  // Con la ficha en la mano el carrito se aparta del navegador (ver retrieveCart). Se
  // recuerda cuál es para reconocer al cliente cuando vuelva a esta página.
  if (carrito === delNavegador && ['pendiente', 'confirmando', 'pedido'].includes(r.estado)) {
    cookies.set(COOKIE_FICHA, carrito, {
      maxAge: 60 * 60 * 24 * 15,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });
    await removeCartId();
    revalidateTag(await getCacheTag('carts'));
  }
  // Alguien pudo mandar la liga de SU ficha para que otro la pague
  if (r.estado === 'pendiente' && !propia) return { ...r, liga: null, carrito, propia };
  return { ...r, carrito, propia };
}

/** Cancela la ficha y regresa el carrito al navegador. Si ya se pagó, no cancela y dice cómo va. */
export async function cambiarFormaDePago(referencia: string | null): Promise<EstadoPago> {
  const actual = await consultarPagoPendiente(referencia);
  if (!actual.carrito || !actual.propia || actual.estado !== 'pendiente') return actual;
  const r = await leerPagoPendiente(actual.carrito, referencia, { cancelar: true });
  if (r.estado === 'ninguno') {
    await setCartId(actual.carrito);
    revalidateTag(await getCacheTag('carts'));
  }
  return { ...r, carrito: actual.carrito, propia: true };
}
