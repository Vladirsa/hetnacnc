// "Cuánto te queda de cada venta": la comparación que prometen los correos de
// prospección (scripts/prospectos). La comisión de HETNA se lee de la lista de
// precios del backend (GET /store/hetna-tarifas, packages/api/src/lib/tarifas.ts)
// para que nunca diga algo distinto a los Términos para vendedores. Si no se
// puede leer, la sección no se muestra (no se inventa la cifra).
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const VENTA = 10000

type Fila = { concepto: string; precio: string; nota?: string }
type Grupo = { id: string; filas: Fila[] }

const pct = (s?: string) => {
  const m = String(s || "").match(/([\d.]+)\s*%/)
  return m ? Number(m[1]) : null
}

export type Comisiones = { general: number; maquinas: number | null; promo: number | null; mesesPromo: number | null }

// La tabla del backend tiene "Tus primeros N meses" (promo) y "Después"
// (general). Antes se buscaba "Todo lo demás", que ya no existe, y la
// sección no salía: Jorge no encontró el % en la landing (ronda 4).
export async function comisiones(): Promise<Comisiones | null> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-tarifas`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 600 },
    })
    if (!res.ok) return null
    const { grupos = [] } = (await res.json()) as { grupos?: Grupo[] }
    const ventas = grupos.find((g) => g.id === "ventas")
    const general = pct(ventas?.filas.find((f) => /^despu[eé]s$|todo lo dem/i.test(f.concepto.trim()))?.precio)
    const maquinas = pct(ventas?.filas.find((f) => /^m[aá]quinas/i.test(f.concepto))?.precio)
    const filaPromo = ventas?.filas.find((f) => /primeros\s+\d+\s+meses/i.test(f.concepto))
    const promo = pct(filaPromo?.precio)
    const mesesPromo = Number(filaPromo?.concepto.match(/(\d+)\s+meses/i)?.[1]) || null
    return general === null ? null : { general, maquinas, promo, mesesPromo }
  } catch {
    return null
  }
}

/** "1% tus primeros 3 meses, después 5% por venta" o "5% por venta". */
export function textoComision(c: Comisiones): string {
  return c.promo !== null && c.mesesPromo && c.promo < c.general
    ? `${c.promo}% tus primeros ${c.mesesPromo} meses, después ${c.general}% por venta`
    : `${c.general}% por venta`
}

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n)

export async function ComparativaComisiones() {
  const c = await comisiones()
  if (!c) return null
  const filas: { quien: string; regla: string; cobro: string; hetna?: boolean }[] = [
    { quien: "Mercado Libre", regla: "Publicación Premium: 12.5% a 20.5% según la categoría", cobro: `${pesos(VENTA * 0.125)} – ${pesos(VENTA * 0.205)}` },
    { quien: "Amazon", regla: "8% a 20% por venta + $600 al mes del plan profesional", cobro: `${pesos(VENTA * 0.08 + 600)} – ${pesos(VENTA * 0.2 + 600)}` },
    {
      quien: "HETNA CNC",
      regla: `${textoComision(c)}${c.maquinas !== null ? ` (${c.maquinas}% en máquinas CNC)` : ""}. Publicar es gratis.`,
      cobro: pesos((VENTA * c.general) / 100),
      hetna: true,
    },
  ]
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-extrabold text-[#142033] sm:text-3xl"><TS>Cuánto te queda de cada venta</TS></h2>
      <p className="mt-1 text-[#6B675C]"><TS>Ejemplo con una venta de</TS> {pesos(VENTA)} <TS>MXN.</TS></p>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F3F1EA] text-[#142033]">
            <tr>
              <th className="px-4 py-3 font-bold"><TS>Dónde vendes</TS></th>
              <th className="hidden px-4 py-3 font-bold sm:table-cell"><TS>Cómo cobra</TS></th>
              <th className="px-4 py-3 text-right font-bold"><TS>Te cobra aprox.</TS></th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.quien} className={`border-t border-[#E7E4DC] align-top ${f.hetna ? "bg-[#FFF4EA]" : ""}`}>
                <td className="px-4 py-3 font-semibold text-[#142033]">
                  <TS>{f.quien}</TS>
                  <span className="mt-0.5 block text-[12.5px] font-normal text-[#6B675C] sm:hidden"><TS>{f.regla}</TS></span>
                </td>
                <td className="hidden px-4 py-3 text-[#4A4740] sm:table-cell"><TS>{f.regla}</TS></td>
                <td className={`whitespace-nowrap px-4 py-3 text-right font-bold ${f.hetna ? "text-[#C2560A]" : "text-[#1B1B18]"}`}><TS>{f.cobro}</TS></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 space-y-1 text-[13px] text-[#6B675C]">
        <li>
          <TS>• Vendes con el nombre de tu taller y</TS> <b><TS>emites tu factura (CFDI) directamente a tu cliente</TS></b>.
        </li>
        <li>
          <TS>• Las solicitudes de fabricación (licitaciones) que ganes pagan a HETNA, a partir del 13 de diciembre de 2026, 1% tus primeros 3 meses (6 si eres fundador) y después 5%, más la comisión de cobro de Mercado Pago, PayPal o Stripe.</TS><TS>{" "}</TS>
          <LocalizedClientLink href="/terminos-vendedores#tarifas" className="font-semibold text-[#C2560A] underline">
            <TS>Ver todas las tarifas</TS>
          </LocalizedClientLink>
        </li>
        <li><TS>• Comisiones de Mercado Libre y Amazon: referencias publicadas por cada plataforma; varían por categoría y pueden cambiar.</TS></li>
      </ul>
    </section>
  )
}
