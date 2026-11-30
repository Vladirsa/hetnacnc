'use server';

// ¿Ya está publicado (y a la venta) un personalizado de corte láser? Lo usan las herramientas
// para mostrar "Comprarlo hecho" sólo cuando la ficha existe (el sembrado corre después del
// despliegue).
import { getProductByHandle } from './products';
import { getRegion } from './regions';

export async function personalizadoALaVenta(handle: string, countryCode = 'mx'): Promise<boolean> {
  if (!/^[a-z0-9-]{3,80}$/.test(handle)) return false;
  try {
    const region = await getRegion(countryCode);
    if (!region) return false;
    const p = await getProductByHandle(handle, region.id);
    return !!p?.id;
  } catch {
    return false;
  }
}
