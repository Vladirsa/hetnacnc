// Anexo A del contrato para talleres: la lista de precios y comisiones de hoy.
// Aparte de avisos.ts para que requisitos-vendedor.ts no dependa de tarifas.ts.
import { tarifasHetna } from "../tarifas"
import type { Aceptacion } from "./aceptaciones"

/** Si no se puede leer, regresa null y el PDF manda a la página. */
export async function anexoTarifas(scope: any): Promise<Aceptacion["anexo"]> {
  try {
    const { grupos } = await tarifasHetna(scope)
    return grupos.flatMap((g) => g.filas.map((f) => ({ concepto: `${g.titulo} · ${f.concepto}`, precio: f.precio, ...(f.nota ? { nota: f.nota } : {}) })))
  } catch {
    return null
  }
}
