'use server';

import { cabeceraIpCliente } from '@/lib/seguridad/ip-firmada';
import { HttpTypes } from '@medusajs/types';
import { revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { sdk } from '../client';
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setAuthToken
} from './cookies';
import { aceptarContratoCliente } from '@/lib/hetna/legal/aceptar';
import { eventoSocial } from '@/lib/hetna/social-evento';
import { idiomaServidor } from '@/i18n/servidor';
import { avisarIdiomaCorreo } from './idioma-correo';

// Una sola consulta por página aunque la pidan el layout, el encabezado y la
// propia página (el límite de espera de sdk hace que React no las junte solo).
const clienteDeLaPagina = cache(async (): Promise<HttpTypes.StoreCustomer | null> => {
  // Sin sesión getAuthHeaders regresa {}, que en un if cuenta como verdadero: cada
  // visitante sin cuenta le preguntaba al API quién era, dos veces por página, y
  // si el API se atoraba esperaba 5 s + 5 s (28 dic 2026).
  const authHeaders = await getAuthHeaders();
  if (!('authorization' in authHeaders)) return null;

  const next = {
    ...(await getCacheOptions('customers'))
  };

  return await (sdk.store.customers.me
    .query({
      fields: '*orders',
      fetchOptions: { headers: authHeaders, next, cache: 'force-cache' }
    } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer }>)
    .then(({ customer }) => customer ?? null)
    .catch(() => null);
});

// Aparte porque un archivo 'use server' sólo puede exportar funciones async
export const retrieveCustomer = async (): Promise<HttpTypes.StoreCustomer | null> => clienteDeLaPagina();

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders())
  };

  const updateRes = await sdk.store.customers.me
    .mutate({ ...body, fetchOptions: { headers } })
    .then(({ customer }) => customer)
    .catch(err => {
      throw new Error(err.message);
    });

  const cacheTag = await getCacheTag('customers');
  revalidateTag(cacheTag);

  return updateRes;
};

// ── Registro e inicio de sesión ──────────────────────────────────────────────
// En Medusa la cuenta son dos cosas: la "identidad" (correo + contraseña) y el
// "cliente" (nombre, teléfono, pedidos). Si el registro se corta entre las dos
// (se reinició el servidor, se cayó la conexión), queda una identidad sin
// cliente: el correo "ya existe" para registrarse, pero al entrar la cuenta no
// sirve y la tienda vuelve a pedir iniciar sesión. Las funciones de abajo
// reparan ese caso solas: entran con la contraseña y crean el cliente que faltó.

// La IP del comprador va firmada (lib/seguridad/ip-firmada.ts): así la bitácora
// de intentos fallidos del API ve de dónde viene cada uno
const entrarConCorreo = async (email: string, password: string) =>
  (sdk.auth.$actorType.$authProvider
    .mutate({ $actorType: 'customer', $authProvider: 'emailpass', email, password, fetchOptions: { headers: await cabeceraIpCliente() } } as never) as unknown as Promise<{ token: string }>)
    .then(({ token }) => token);

const clienteDeLaSesion = async (): Promise<HttpTypes.StoreCustomer | null> => {
  const headers = { ...(await getAuthHeaders()) };
  return (sdk.store.customers.me.query({ fetchOptions: { headers, cache: 'no-store' } } as never) as unknown as Promise<{
    customer: HttpTypes.StoreCustomer;
  }>)
    .then(({ customer }) => customer ?? null)
    .catch(() => null);
};

/** Con la sesión ya puesta: si no hay cliente, lo crea y vuelve a entrar para que el token lo incluya. */
async function asegurarCliente(
  email: string,
  password: string,
  datos: { first_name?: string; last_name?: string; phone?: string }
): Promise<{ cliente: HttpTypes.StoreCustomer | null; nuevo: boolean }> {
  const existente = await clienteDeLaSesion();
  if (existente) return { cliente: existente, nuevo: false };

  const headers = { ...(await getAuthHeaders()) };
  // El idioma va desde la creación: el correo de confirmación sale al instante
  const idioma = await idiomaServidor().catch(() => 'es' as const);
  const { customer } = await (sdk.store.customers.mutate({
    email,
    ...datos,
    ...(idioma === 'en' ? { metadata: { idioma: 'en' } } : {}),
    fetchOptions: { headers }
  } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer }>);

  // El token de antes no traía al cliente: uno nuevo que sí
  await setAuthToken(await entrarConCorreo(email, password));
  // nuevo: aquí nace la cuenta (para medir el registro una sola vez; entrar con
  // un correo que ya tenía cuenta no cuenta como registro)
  return { cliente: customer, nuevo: true };
}

const mensajeDeError = (e: unknown) => String((e as Error)?.message || e || '');

// ── Confirmación de correo (packages/api/src/lib/verificar-correo.ts) ─────────
// Las cuentas nuevas no quedan con sesión hasta confirmar su correo.
const BACKEND = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const LLAVE = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

/** Con la sesión puesta: true si la cuenta todavía no confirma su correo. */
async function faltaConfirmar(): Promise<boolean> {
  try {
    const r = await fetch(`${BACKEND}/store/verificacion`, {
      headers: { ...(await getAuthHeaders()), 'x-publishable-api-key': LLAVE },
      cache: 'no-store'
    });
    if (!r.ok) return false;
    return Boolean(((await r.json()) as { requiere?: boolean }).requiere);
  } catch {
    return false;
  }
}

/** Confirma la cuenta con el código de 6 dígitos que llega en el correo. */
export async function confirmarConCodigo(email: string, codigo: string): Promise<{ ok: boolean; mensaje?: string }> {
  const limpio = String(codigo || '').replace(/[^0-9]/g, '');
  if (limpio.length !== 6) return { ok: false, mensaje: 'El código tiene 6 números.' };
  try {
    const r = await fetch(`${BACKEND}/hooks/verificar-correo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), codigo: limpio }),
      cache: 'no-store'
    });
    const d = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    return r.ok && d.ok ? { ok: true } : { ok: false, mensaje: d.message || 'No se pudo confirmar. Intenta de nuevo.' };
  } catch {
    return { ok: false, mensaje: 'No se pudo conectar. Intenta de nuevo.' };
  }
}

/** Vuelve a mandar la liga de confirmación (el servidor no dice si el correo existe). */
export async function reenviarConfirmacion(email: string): Promise<void> {
  await fetch(`${BACKEND}/hooks/verificar-correo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: String(email || '').trim().toLowerCase() }),
    cache: 'no-store'
  }).catch(() => undefined);
}

/**
 * Recomienda y gana: si llegó con la liga de un amigo (cookie hetna_ref, la
 * pone middleware.ts), liga la cuenta nueva con él. Nunca detiene el registro.
 */
async function vincularRecomendacion(): Promise<void> {
  try {
    const { cookies } = await import('next/headers');
    const tarro = await cookies();
    const codigo = tarro.get('hetna_ref')?.value;
    if (!codigo) return;
    await fetch(`${BACKEND}/store/hetna-recomienda/vincular`, {
      method: 'POST',
      headers: {
        ...(await getAuthHeaders()),
        'x-publishable-api-key': LLAVE,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ codigo }),
      cache: 'no-store'
    });
    tarro.delete('hetna_ref');
  } catch {
    // sin recomendación no pasa nada
  }
}

export async function signup(formData: FormData) {
  const password = formData.get('password') as string;
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const datos = {
    first_name: String(formData.get('first_name') || '').trim().slice(0, 80),
    last_name: String(formData.get('last_name') || '').trim().slice(0, 80),
    phone: String(formData.get('phone') || '').trim().slice(0, 30)
  };

  // Trampa para robots: el campo «sitio_web» no se ve en la página, una persona
  // nunca lo llena. Si viene lleno se contesta igual que siempre, sin crear nada.
  if (String(formData.get('sitio_web') || '').trim()) return { verificar: email };
  // El formulario ya los pide, pero aquí se revisa otra vez (no se confía en el navegador)
  // Un solo campo «Tu nombre»: los apellidos son opcionales
  if (!/\p{L}/u.test(datos.first_name)) {
    return 'Escribe tu nombre.';
  }

  try {
    let token: string;
    try {
      token = await (sdk.auth.$actorType.$authProvider.register
        .mutate({
          $actorType: 'customer',
          $authProvider: 'emailpass',
          email,
          password,
          fetchOptions: { headers: await cabeceraIpCliente() }
        } as never) as unknown as Promise<{ token: string }>)
        .then(({ token }) => token);
    } catch (e) {
      if (!/already exists/i.test(mensajeDeError(e))) throw e;
      // El correo ya tiene identidad: puede ser un registro que se quedó a
      // medias. Con la misma contraseña se entra y se termina.
      try {
        token = await entrarConCorreo(email, password);
      } catch {
        return 'Ese correo ya tiene una cuenta. Inicia sesión o usa "¿Olvidaste tu contraseña?".';
      }
    }

    await setAuthToken(token);
    const { cliente, nuevo } = await asegurarCliente(email, password, datos);
    await vincularRecomendacion();
    await aceptarContratoCliente({ origen: 'registro' });
    await eventoSocial('registro_cliente', email);

    // Cuenta nueva: sin sesión hasta que confirme su correo (la liga ya va en
    // camino; si es una cuenta que ya existía sin confirmar, se reenvía).
    if (await faltaConfirmar()) {
      await removeAuthToken();
      await reenviarConfirmacion(email);
      return { verificar: email, alta: nuevo };
    }

    const customerCacheTag = await getCacheTag('customers');
    revalidateTag(customerCacheTag);
    await transferCart().catch(() => undefined);

    return cliente ? { ...cliente, alta: nuevo } : cliente;
  } catch (error: unknown) {
    return mensajeDeError(error) || 'No se pudo crear la cuenta. Intenta de nuevo.';
  }
}

export async function login(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = formData.get('password') as string;

  try {
    await setAuthToken(await entrarConCorreo(email, password));
    // Cuenta que quedó a medias (identidad sin cliente): sin nombre no se
    // puede completar aquí; se termina desde «Crear cuenta» con la misma contraseña.
    if (!(await clienteDeLaSesion())) {
      await removeAuthToken();
      return {
        success: false,
        message: 'Te falta terminar tu registro: entra a "Crear cuenta" con este mismo correo y contraseña, y escribe tu nombre.'
      };
    }

    if (await faltaConfirmar()) {
      await removeAuthToken();
      await reenviarConfirmacion(email);
      return {
        success: false,
        verificar: true,
        message: `Primero confirma tu correo: te mandamos una liga a ${email}. Revisa también spam o promociones.`
      };
    }

    const customerCacheTag = await getCacheTag('customers');
    revalidateTag(customerCacheTag);
    await avisarIdiomaCorreo();

    return { success: true };
  } catch (error: unknown) {
    const m = mensajeDeError(error);
    return {
      success: false,
      message: /invalid email or password|unauthorized/i.test(m)
        ? 'Correo o contraseña incorrectos.'
        : m || 'No se pudo iniciar sesión. Intenta de nuevo.'
    };
  }
}

export async function signout() {
  await removeAuthToken();

  const customerCacheTag = await getCacheTag('customers');
  revalidateTag(customerCacheTag);

  await removeCartId();

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);
  redirect(`/`);
}

export async function transferCart() {
  const cartId = await getCartId();

  if (!cartId) {
    return;
  }

  const headers = await getAuthHeaders();

  await sdk.store.carts.$id.customer.mutate({ $id: cartId, fetchOptions: { headers } });

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);
}

export const addCustomerAddress = async (formData: FormData): Promise<any> => {
  const address = {
    address_name: formData.get('address_name') as string,
    first_name: formData.get('first_name') as string,
    last_name: formData.get('last_name') as string,
    company: formData.get('company') as string,
    address_1: formData.get('address_1') as string,
    city: formData.get('city') as string,
    postal_code: formData.get('postal_code') as string,
    country_code: formData.get('country_code') as string,
    phone: formData.get('phone') as string,
    province: formData.get('province') as string,
    is_default_billing: Boolean(formData.get('isDefaultBilling')),
    is_default_shipping: Boolean(formData.get('isDefaultShipping'))
  };

  const headers = {
    ...(await getAuthHeaders())
  };

  return (sdk.store.customers.me.addresses
    .mutate({ ...address, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const deleteCustomerAddress = async (addressId: string): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders())
  };

  await (sdk.store.customers.me.addresses.$addressId
    .delete({ $addressId: addressId, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const updateCustomerAddress = async (formData: FormData): Promise<any> => {
  const addressId = formData.get('addressId') as string;

  if (!addressId) {
    return { success: false, error: 'Address ID is required' };
  }

  const address = {
    address_name: formData.get('address_name') as string,
    first_name: formData.get('first_name') as string,
    last_name: formData.get('last_name') as string,
    company: formData.get('company') as string,
    address_1: formData.get('address_1') as string,
    address_2: formData.get('address_2') as string,
    city: formData.get('city') as string,
    postal_code: formData.get('postal_code') as string,
    province: formData.get('province') as string,
    country_code: formData.get('country_code') as string
  } as HttpTypes.StoreUpdateCustomerAddress;

  const phone = formData.get('phone') as string;

  if (phone) {
    address.phone = phone;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return (sdk.store.customers.me.addresses.$addressId
    .mutate({ $addressId: addressId, ...address, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const updateCustomerPassword = async (password: string, token: string): Promise<any> => {
  const res = await (sdk.auth.$actorType.$authProvider.update
    .mutate({
      $actorType: 'customer',
      $authProvider: 'emailpass',
      password,
      fetchOptions: { headers: { authorization: `Bearer ${token}` } }
    } as never) as unknown as Promise<unknown>)
    .then(async () => {
      await removeAuthToken();
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch((err: any) => {
      return { success: false, error: err.toString() };
    });

  return res;
};

// Con fetch directo: Medusa contesta 201 sin cuerpo y el cliente tipado lo
// tomaba como error aunque el correo sí se mandaba (por eso no salía el aviso).
export const sendResetPasswordEmail = async (email: string) => {
  try {
    const r = await fetch(`${BACKEND}/auth/customer/emailpass/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email }),
      cache: 'no-store'
    });
    return r.ok ? { success: true, error: null } : { success: false, error: `HTTP ${r.status}` };
  } catch (err: unknown) {
    return { success: false, error: String(err) };
  }
};

// ── Número de afiliación y «Activar mi cuenta» (packages/api/src/lib/afiliacion.ts) ──

/** ¿Hay sesión de cliente? (para no ofrecer «Crear mi cuenta» a quien ya tiene) */
export async function haySesionCliente(): Promise<boolean> {
  const auth = await getAuthHeaders();
  if (!('authorization' in auth)) return false;
  return Boolean(await clienteDeLaSesion());
}

export type DatosActivacion = {
  numero: string;
  email: string;
  first_name: string;
  last_name: string;
  telefono: string;
  cuenta_existe: boolean;
};

export async function datosActivacion(t: string): Promise<DatosActivacion | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(String(t || ''))) return null;
  try {
    const r = await fetch(`${BACKEND}/store/hetna-afiliacion/activar?t=${encodeURIComponent(t)}`, {
      headers: { 'x-publishable-api-key': LLAVE },
      cache: 'no-store'
    });
    return r.ok ? ((await r.json()) as DatosActivacion) : null;
  } catch {
    return null;
  }
}

/** Mi número de afiliación (con sesión). Las cuentas de antes lo reciben aquí. */
export async function miAfiliacion(): Promise<string | null> {
  const auth = await getAuthHeaders();
  if (!('authorization' in auth)) return null;
  try {
    const r = await fetch(`${BACKEND}/store/hetna-afiliacion`, {
      headers: { ...auth, 'x-publishable-api-key': LLAVE },
      cache: 'no-store'
    });
    return r.ok ? (((await r.json()) as { numero?: string }).numero ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * «Activar mi cuenta»: el correo viene de la liga (no del formulario), la persona
 * sólo elige su contraseña. Con la liga del correo la cuenta queda confirmada y
 * entra directo; con la de la pantalla le llega el «confirma tu correo» normal.
 */
export async function activarCuenta(
  formData: FormData
): Promise<{ ok: true; numero: string; alta?: boolean } | { ok: false; mensaje: string; verificar?: string; alta?: boolean }> {
  const t = String(formData.get('t') || '');
  const password = String(formData.get('password') || '');
  const datos = await datosActivacion(t);
  if (!datos) return { ok: false, mensaje: 'Esta liga ya no es válida. Crea tu cuenta normalmente.' };
  if (password.length < 8) return { ok: false, mensaje: 'Tu contraseña debe tener al menos 8 caracteres.' };
  const email = datos.email;
  const perfil = {
    first_name: String(formData.get('first_name') || datos.first_name || '').slice(0, 80),
    last_name: String(formData.get('last_name') || datos.last_name || '').slice(0, 80),
    phone: String(formData.get('phone') || datos.telefono || '').slice(0, 30)
  };

  try {
    let token: string;
    try {
      token = await (sdk.auth.$actorType.$authProvider.register.mutate({
        $actorType: 'customer',
        $authProvider: 'emailpass',
        email,
        password
      } as never) as unknown as Promise<{ token: string }>).then(({ token }) => token);
    } catch (e) {
      if (!/already exists/i.test(mensajeDeError(e))) throw e;
      try {
        token = await entrarConCorreo(email, password);
      } catch {
        return { ok: false, mensaje: 'Ese correo ya tiene una cuenta. Inicia sesión o usa "¿Olvidaste tu contraseña?".' };
      }
    }
    await setAuthToken(token);
    const { nuevo } = await asegurarCliente(email, password, perfil);

    // Liga la cuenta con su número (y la confirma si la liga es la del correo)
    const r = await fetch(`${BACKEND}/store/hetna-afiliacion/activar`, {
      method: 'POST',
      headers: { ...(await getAuthHeaders()), 'x-publishable-api-key': LLAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ t }),
      cache: 'no-store'
    });
    const res = (await r.json().catch(() => ({}))) as { numero?: string };
    await vincularRecomendacion();
    await aceptarContratoCliente({ origen: 'registro' });
    await eventoSocial('registro_cliente', email);

    if (await faltaConfirmar()) {
      await removeAuthToken();
      await reenviarConfirmacion(email);
      return { ok: false, mensaje: '', verificar: email, alta: nuevo };
    }
    revalidateTag(await getCacheTag('customers'));
    await transferCart().catch(() => undefined);
    return { ok: true, numero: res.numero || datos.numero, alta: nuevo };
  } catch (error: unknown) {
    return { ok: false, mensaje: mensajeDeError(error) || 'No se pudo activar tu cuenta. Intenta de nuevo.' };
  }
}
