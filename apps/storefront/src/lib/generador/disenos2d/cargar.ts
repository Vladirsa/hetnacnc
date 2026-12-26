// Baja la familia de un diseño sólo cuando se abre.
import type { Ficha } from "../fichas"
import { type Familia, disenoPorId } from "./catalogo"
import { type Diseno2D, fichaDe } from "./kit"

const MOTORES: Record<Familia, () => Promise<Record<string, Diseno2D>>> = {
  negocios: () => import("./negocios").then((m) => m.NEGOCIOS),
  senales: () => import("./senales").then((m) => m.SENALES_2D),
  herreria: () => import("./herreria").then((m) => m.HERRERIA),
}
export async function cargarFicha(id: string): Promise<Ficha> {
  const meta = disenoPorId(id)
  if (!meta) throw new Error(`No existe el diseño ${id}`)
  return fichaDe(meta, (await MOTORES[meta.familia]())[id])
}
