// Cómo se junta «Mis retazos» de este navegador con el de la cuenta. Sin pantalla ni red.
//
// No se manda la lista completa sino qué se agregó y qué se quitó: si en el celular marcan un
// retazo como usado mientras en la computadora guardan otros, ninguno pisa al otro.
import { REGLAS_RETAZO, type RetazoGuardado } from "./retazos"

export const LLAVE_NOTA_RETAZOS = "hetna_retazos_cuenta_v1"
/** De qué cuenta es la lista de este navegador (null: de nadie todavía) y qué falta subir, por id. */
export type NotaRetazos = { cuenta: string | null; agregar: string[]; quitar: string[] }

const ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === "string" && !!i && i.length <= 40))].slice(-REGLAS_RETAZO.maximo * 2) : [])
export function notaRetazosValida(x: unknown): NotaRetazos {
  const n = (x && typeof x === "object" ? x : {}) as Partial<NotaRetazos>
  return { cuenta: typeof n.cuenta === "string" && n.cuenta ? n.cuenta : null, agregar: ids(n.agregar), quitar: ids(n.quitar) }
}

/** Anota lo que cambió aquí. Sin cuenta todavía no hace falta: al entrar se sube todo. */
export function anotar(n: NotaRetazos, antes: RetazoGuardado[], despues: RetazoGuardado[]): NotaRetazos {
  if (!n.cuenta) return n
  const habia = new Set(antes.map((r) => r.id)), hay = new Set(despues.map((r) => r.id))
  const salen = [...habia].filter((id) => !hay.has(id))
  return notaRetazosValida({ cuenta: n.cuenta, agregar: [...n.agregar.filter((id) => hay.has(id)), ...[...hay].filter((id) => !habia.has(id))], quitar: [...n.quitar, ...salen] })
}

/** Lo que ya se subió deja de estar pendiente (lo que se movió mientras tanto, sigue). */
export const subido = (n: NotaRetazos, cuenta: string, agregar: string[], quitar: string[]): NotaRetazos => ({ cuenta, agregar: n.agregar.filter((id) => !agregar.includes(id)), quitar: n.quitar.filter((id) => !quitar.includes(id)) })

/** La lista que vale con sesión, y lo que falta subir para que la cuenta quede igual. */
export function juntarRetazos(o: { nota: NotaRetazos; cuenta: string; aqui: RetazoGuardado[]; alla: RetazoGuardado[] }): { lista: RetazoGuardado[]; agregar: RetazoGuardado[]; quitar: string[] } {
  const enCuenta = new Set(o.alla.map((r) => r.id))
  const mia = o.nota.cuenta === o.cuenta
  // de nadie: se sube todo · de esta cuenta: sólo lo pendiente (lo demás que falte allá, ya lo quitaron
  // en otro equipo) · de otra cuenta: nada, no se mezclan
  const pendiente = mia ? o.aqui.filter((r) => o.nota.agregar.includes(r.id)) : o.nota.cuenta ? [] : o.aqui
  const agregar = pendiente.filter((r) => !enCuenta.has(r.id) && r.id.length > 0 && r.id.length <= 40)
  const quitar = mia ? o.nota.quitar : []
  return { lista: [...agregar, ...o.alla.filter((r) => !quitar.includes(r.id))].slice(0, REGLAS_RETAZO.maximo), agregar, quitar: quitar.filter((id) => enCuenta.has(id)) }
}
