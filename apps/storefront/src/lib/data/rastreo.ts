'use server';

// Rastreo de pedido sin cuenta (página /rastrear): número de pedido + correo.
// El API responde lo mínimo (packages/api/src/lib/rastreo-publico.ts).
import { cabeceraIpCliente } from '@/lib/seguridad/ip-firmada';

const BACKEND = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const LLAVE = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type PedidoRastreado = {
  numero: number;
  estado: 'cancelado' | 'entregado' | 'enviado' | 'preparacion' | 'pagado' | 'recibido';
  estado_texto: string;
  creado: string | null;
  enviado: string | null;
  entregado: string | null;
  taller: string | null;
  articulos: { titulo: string; cantidad: number }[];
  envios: { guia: string; url: string | null; paqueteria: string | null; entregado: boolean }[];
};

export type RespuestaRastreo = { ok: true; pedido: PedidoRastreado } | { ok: false; mensaje: string };

export async function rastrearPedido(pedido: string, correo: string): Promise<RespuestaRastreo> {
  try {
    const r = await fetch(`${BACKEND}/store/hetna-rastreo-publico`, {
      method: 'POST',
      headers: { 'x-publishable-api-key': LLAVE, 'Content-Type': 'application/json', ...(await cabeceraIpCliente()) },
      body: JSON.stringify({ pedido: String(pedido || '').slice(0, 20), correo: String(correo || '').slice(0, 254) }),
      cache: 'no-store',
    });
    const datos = (await r.json().catch(() => ({}))) as { pedido?: PedidoRastreado; message?: string };
    if (r.ok && datos.pedido) return { ok: true, pedido: datos.pedido };
    return { ok: false, mensaje: datos.message || 'No pudimos revisar tu pedido. Intenta de nuevo en un momento.' };
  } catch {
    return { ok: false, mensaje: 'No pudimos revisar tu pedido. Intenta de nuevo en un momento.' };
  }
}
