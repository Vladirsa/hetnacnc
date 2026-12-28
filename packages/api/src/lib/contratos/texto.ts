// Versión vigente y huella de cada contrato. Lo usan el API (firma, PDF) y la
// tienda (página pública), con el mismo código y el mismo texto.
//
// Esta carpeta (datos, contrato-taller, contrato-cliente y texto) está copiada tal
// cual en apps/storefront/src/lib/hetna/legal/contratos. Edita SIEMPRE la de
// packages/api y corre `bash scripts/sincronizar-contratos.sh`; la prueba
// contratos-datos.test.ts de la tienda truena si no son idénticas.
import { createHash } from "crypto"

import { PUBLICADO_CLIENTE, VERSION_CLIENTE, clienteEn, clienteEs } from "./contrato-cliente"
import { EXIGIBLE_TALLER, PUBLICADO_TALLER, VERSION_TALLER, tallerEn, tallerEs } from "./contrato-taller"
import type { TextoContrato, TipoContrato } from "./datos"

export const CONTRATOS: Record<TipoContrato, { version: string; publicado: string; exigible: string | null; es: TextoContrato; en: TextoContrato }> = {
  taller: { version: VERSION_TALLER, publicado: PUBLICADO_TALLER, exigible: EXIGIBLE_TALLER, es: tallerEs, en: tallerEn },
  cliente: { version: VERSION_CLIENTE, publicado: PUBLICADO_CLIENTE, exigible: null, es: clienteEs, en: clienteEn },
}

/** El contrato como texto corrido: es exactamente lo que cubre la huella. */
export function textoPlano(t: TextoContrato, version: string): string {
  const lineas = [t.titulo, `Versión ${version}`, ""]
  for (const c of t.clausulas) {
    lineas.push(c.titulo)
    for (const b of c.bloques) {
      if (typeof b === "string") lineas.push(b)
      else for (const x of b.lista) lineas.push(`- ${x}`)
    }
    lineas.push("")
  }
  return lineas.join("\n")
}

/** SHA-256 (hexadecimal) del texto en español. */
export const huellaDe = (t: TextoContrato, version: string) => createHash("sha256").update(textoPlano(t, version), "utf8").digest("hex")

export const huellaVigente = (tipo: TipoContrato) => huellaDe(CONTRATOS[tipo].es, CONTRATOS[tipo].version)

export type Trozo = { t: string; negrita?: boolean; href?: string }

/** Parte **negritas** y [ligas](/ruta) para pintarlas en la página y en el PDF. */
export function trozos(texto: string): Trozo[] {
  const out: Trozo[] = []
  let negrita = false
  for (const parte of texto.split("**")) {
    let desde = 0
    for (const m of parte.matchAll(/\[([^\]]+)\]\((\/[^)\s]*)\)/g)) {
      if (m.index! > desde) out.push({ t: parte.slice(desde, m.index), negrita })
      out.push({ t: m[1], negrita, href: m[2] })
      desde = m.index! + m[0].length
    }
    if (desde < parte.length) out.push({ t: parte.slice(desde), negrita })
    negrita = !negrita
  }
  return out
}
