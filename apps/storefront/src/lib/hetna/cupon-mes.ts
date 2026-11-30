// El cupón del mes que anuncian los banners del inicio. La MISMA lista vive en
// packages/api/src/lib/cupones.ts (BASES_CUPON_MES), que es la que lo cobra:
// si cambias una, cambia la otra. $100 en compras de $800 o más, uno por cuenta,
// sólo en su mes y con cupo (lo exige PROFECO: condiciones, vigencia y cantidad).
export const BASES_CUPON_MES: Record<number, string> = {
  1: "ANIONUEVO", 2: "AMOR", 3: "PRIMAVERA", 4: "NINOS", 5: "MAMA", 6: "PAPA",
  7: "VERANO", 8: "ESCUELA", 9: "PATRIA", 10: "MUERTOS", 11: "FINDEANIO", 12: "NAVIDAD",
}
export const CUPO_CUPON_MES = 30
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

export type CuponMes = { codigo: string; condiciones: string }

export function cuponDelMes(fecha = new Date()): CuponMes {
  const mx = new Date(fecha.getTime() - 6 * 3_600_000)
  const anio = mx.getUTCFullYear(), mes = mx.getUTCMonth() + 1
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate()
  const codigo = `${BASES_CUPON_MES[mes]}${String(anio).slice(2)}`
  return {
    codigo,
    condiciones: `$100 de descuento en compras de $800 o más en productos. Del 1 al ${ultimo} de ${MESES[mes - 1]}, uno por cuenta, primeros ${CUPO_CUPON_MES} cupones.`,
  }
}
