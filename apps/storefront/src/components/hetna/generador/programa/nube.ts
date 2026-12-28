// Los proyectos de Cuarto completo en la cuenta: qué se queda, qué se sube y qué cambió en otro
// equipo. Sin red ni pantalla (lo usa useProyectosCuenta.ts), para poder probarlo solo.
//
// El navegador guarda su copia de cada proyecto y con qué versión de la cuenta va. Nunca se pisa
// trabajo: si se cambió aquí y también en otro equipo, lo de aquí queda como copia aparte.
import { fichaValida, huella, type Ficha, type Proyecto } from "./docEstudio"

export type Remoto = { id: string; nombre: string; version: string; ficha?: Ficha }
export type EnLista = { clave: string; nombre: string; fecha: number; ficha?: Ficha; muebles: number; local: Proyecto | null; remoto: Remoto | null }

export function remotoValido(x: { id?: unknown; nombre?: unknown; actualizado?: unknown; ficha?: unknown }): Remoto | null {
  const t = Date.parse(String(x.actualizado))
  if (typeof x.id !== "string" || !/^dis_[a-f0-9]{20}$/.test(x.id) || !isFinite(t)) return null
  const ficha = fichaValida(x.ficha)
  return { id: x.id, nombre: String(x.nombre || "Mi proyecto").slice(0, 60), version: new Date(t).toISOString(), ...(ficha ? { ficha } : {}) }
}

export const sinSubir = (p: Proyecto) => !p.nube || p.nube.huella !== huella(p.nombre, p.doc)

/** El id que toma en este navegador un proyecto que se baja de la cuenta. */
export const idLocalDe = (remotoId: string) => `p${remotoId.slice(4)}`

/**
 * Junta lo de este navegador con la lista de la cuenta.
 * - locales: cómo queda la lista del navegador
 * - subir: ids por subir (nuevos o con cambios)
 * - viejos: ids de aquí que en la cuenta ya van más adelante; no traen cambios propios: se bajan al abrirlos
 * - borrados: ids que se borraron en otro equipo
 */
export function conciliar(locales: Proyecto[], remotos: Remoto[], cuenta: string) {
  const porId = new Map(remotos.map((r) => [r.id, r]))
  const quedan: Proyecto[] = [], subir: string[] = [], viejos: string[] = [], borrados: string[] = []
  for (const p of locales) {
    // de otra cuenta que usó este navegador: ni se sube ni se toca
    if (p.nube && p.nube.cuenta !== cuenta) {
      quedan.push(p)
      continue
    }
    const r = p.nube && porId.get(p.nube.id)
    const pendiente = sinSubir(p)
    if (p.nube && !r) {
      if (!pendiente) {
        borrados.push(p.id)
        continue
      }
      // se borró allá, pero aquí se siguió trabajando: vuelve a subir como nuevo
      const { nube: _n, ...solo } = p
      quedan.push(solo)
      subir.push(p.id)
      continue
    }
    quedan.push(p)
    if (pendiente) subir.push(p.id)
    else if (r && r.version !== p.nube!.version) viejos.push(p.id)
  }
  return { locales: quedan, subir, viejos, borrados }
}

/** Lo que se enseña: lo de este navegador y lo que sólo está en la cuenta, lo último primero. */
export function juntar(locales: Proyecto[], remotos: Remoto[], cuenta: string | null): EnLista[] {
  const mios = locales.filter((p) => !cuenta || !p.nube || p.nube.cuenta === cuenta)
  const porId = new Map(remotos.map((r) => [r.id, r]))
  const usados = new Set<string>()
  const lista = mios.map((p): EnLista => {
    const r = (p.nube && porId.get(p.nube.id)) || null
    if (r) usados.add(r.id)
    // si en la cuenta va más adelante, se enseña lo de la cuenta
    const nuevo = r && p.nube && r.version !== p.nube.version && !sinSubir(p)
    const ficha = nuevo ? r.ficha : p.ficha || r?.ficha
    return { clave: p.id, nombre: nuevo ? r.nombre : p.nombre, fecha: nuevo ? Date.parse(r.version) : p.fecha, ...(ficha ? { ficha } : {}), muebles: ficha ? ficha.muebles : p.doc.items.length, local: p, remoto: r }
  })
  for (const r of remotos) if (!usados.has(r.id)) lista.push({ clave: r.id, nombre: r.nombre, fecha: Date.parse(r.version), ...(r.ficha ? { ficha: r.ficha } : {}), muebles: r.ficha?.muebles || 0, local: null, remoto: r })
  return lista.sort((a, b) => b.fecha - a.fecha)
}

/** En qué va el proyecto. Si se cambió después de cotizar o de bajar los archivos, lo dice. */
export function estadoDe(f?: Ficha): { texto: string; tipo: "diseno" | "cotizada" | "archivos" } {
  const cambio = (h: string) => (f?.h && f.h !== h ? " · cambió" : "")
  if (f?.arch) return { texto: `Archivos listos${cambio(f.arch)}`, tipo: "archivos" }
  if (f?.cot) return { texto: `Cotizada${cambio(f.cot)}`, tipo: "cotizada" }
  return { texto: "Diseñando", tipo: "diseno" }
}
