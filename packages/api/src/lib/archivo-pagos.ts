// Archivo de pagos para el banco (dispersión de SPEI a varios talleres de una vez).
// Sólo arma el archivo: el dinero lo mueve quien lo aprueba en el banco. Cada
// banco pide sus propias columnas; éste es un CSV genérico (clabe, titular,
// monto, concepto, referencia, correo) que se acomoda a cualquier formato.
import type { SaldoTaller } from "./saldos-por-taller"

/** CLABE de 18 dígitos con su dígito verificador (pesos 3, 7, 1). */
export function clabeValida(v: string | null | undefined): boolean {
  const d = String(v || "").replace(/[\s-]/g, "")
  if (!/^\d{18}$/.test(d)) return false
  const pesos = [3, 7, 1]
  const suma = d.slice(0, 17).split("").reduce((s, x, i) => s + ((Number(x) * pesos[i % 3]) % 10), 0)
  return (10 - (suma % 10)) % 10 === Number(d[17])
}

export type FilaPago = { clabe: string; titular: string; monto: number; concepto: string; referencia: string; correo: string; seller_id: string; nombre: string }
export type Omitido = { nombre: string; monto: number; motivo: string }

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const r2 = (n: number) => Math.round(n * 100) / 100

/** Talleres con saldo disponible en MXN a los que sí se les puede transferir, y los que se quedan fuera con su motivo. */
export function armarArchivoPagos(talleres: SaldoTaller[], fecha = new Date()): { filas: FilaPago[]; omitidos: Omitido[]; total: number } {
  const dia = fecha.toISOString().slice(0, 10)
  const filas: FilaPago[] = []
  const omitidos: Omitido[] = []
  for (const t of talleres) {
    if (!(t.disponible > 0)) continue
    const monto = r2(t.disponible)
    if (t.moneda !== "mxn") {
      omitidos.push({ nombre: t.nombre, monto, motivo: `Moneda ${t.moneda.toUpperCase()}: se paga aparte` })
    } else if (t.paypal && (!t.cuenta || t.pais_envio)) {
      omitidos.push({ nombre: t.nombre, monto, motivo: "Vende desde otro país: págale aparte, por transferencia" })
    } else if (!t.cuenta) {
      omitidos.push({ nombre: t.nombre, monto, motivo: "No ha guardado su cuenta" })
    } else if (!clabeValida(t.cuenta)) {
      omitidos.push({ nombre: t.nombre, monto, motivo: "Su CLABE no es válida (revisa los 18 dígitos)" })
    } else if (!t.titular) {
      omitidos.push({ nombre: t.nombre, monto, motivo: "Falta el nombre del titular" })
    } else {
      filas.push({
        clabe: t.cuenta.replace(/[\s-]/g, ""),
        titular: t.titular,
        monto,
        concepto: sinAcentos(`HETNA ventas ${dia}`).slice(0, 30),
        // referencia numérica de 7 dígitos que piden los bancos (consecutiva del archivo)
        referencia: String(filas.length + 1).padStart(7, "0"),
        correo: t.email || "",
        seller_id: t.seller_id,
        nombre: t.nombre,
      })
    }
  }
  return { filas, omitidos, total: r2(filas.reduce((s, f) => s + f.monto, 0)) }
}

const celda = (v: unknown) => {
  const s = v == null ? "" : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function archivoACsv(filas: FilaPago[]): string {
  const cab = ["clabe", "titular", "monto", "concepto", "referencia", "correo"]
  const k: (keyof FilaPago)[] = ["clabe", "titular", "monto", "concepto", "referencia", "correo"]
  return [cab, ...filas.map((f) => k.map((c) => (c === "monto" ? f.monto.toFixed(2) : f[c])))].map((r) => r.map(celda).join(",")).join("\n")
}
