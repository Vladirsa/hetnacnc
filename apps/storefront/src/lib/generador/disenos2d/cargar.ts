// Baja la familia de un diseño sólo cuando se abre.
import type { Ficha } from "../fichas"
import type { Familia, MetaDiseno } from "./catalogo"
import { type Diseno2D, fichaDe } from "./kit"

const MOTORES: Record<Familia, () => Promise<Record<string, Diseno2D>>> = {
  negocios: () => import("./negocios").then((m) => m.NEGOCIOS),
  senales: () => import("./senales").then((m) => m.SENALES_2D),
  herreria: () => import("./herreria").then((m) => m.HERRERIA),
  industria: () => import("./industria").then((m) => m.INDUSTRIA),
  taller: () => import("./taller").then((m) => m.TALLER),
  mascotas: () => import("./mascotas").then((m) => m.MASCOTAS),
  escuela: () => import("./escuela").then((m) => m.ESCUELA),
  bodas: () => import("./bodas").then((m) => m.BODAS),
  hogar: () => import("./hogar").then((m) => m.HOGAR),
  recuerdo: () => import("./recuerdo").then((m) => m.RECUERDO),
  auto: () => import("./auto").then((m) => m.AUTO),
  jardin: () => import("./jardin").then((m) => m.JARDIN),
  papel: () => import("./papel").then((m) => m.PAPEL),
  premios: () => import("./premios").then((m) => m.PREMIOS),
  escritorio: () => import("./escritorio").then((m) => m.ESCRITORIO),
  llaveros: () => import("./llaveros").then((m) => m.LLAVEROS_2D),
  luz: () => import("./sombras").then((m) => m.LUZ),
  musica: () => import("./juegosMusica").then((m) => m.MUSICA),
  regalos: () => import("./familiaRegalos").then((m) => m.FAMILIA_REGALOS),
}
export async function cargarFicha(meta: MetaDiseno): Promise<Ficha> {
  return fichaDe(meta, (await MOTORES[meta.familia]())[meta.id])
}
