// Manda UNA hoja de un mueble al CAM 2D como trabajo completo: el dibujo desde la esquina de la
// hoja, su grosor y las operaciones ya puestas (barrenos, ranuras, cazoletas y perfiles).
//
// Usa la misma puerta por la que el CAM 2D recupera un trabajo a medias (sessionStorage
// «hetna-cam2d-temporal», EstudioCam2D.aplicarProyecto): así llega con sus operaciones.
import { irAHerramientaCam } from "@/components/hetna/cam/activa-cam"
import { leerInicio, maquinaDeInicio } from "@/lib/cam/inicio-cam2d"
import { leerBase } from "@/lib/hetna/base-herramientas"

import type { HojaCam } from "./hojasCam"
import { trabajoDeHoja } from "./trabajoCam"

const PUERTA = "hetna-cam2d-temporal"

/** El router con el que trabaja (el último que usó o el primero de su cuenta), para que no abra en láser. */
async function router(): Promise<string> {
  const { datos } = await leerBase()
  const propios = datos.maquinas.filter((m) => m.tipo === "router")
  return maquinaDeInicio(leerInicio(window.localStorage)?.maquinaId, propios, [{ id: "base-mach3" }])
}

export async function mandarHojaAlCam(h: HojaCam, o: { nombre: string; fresa: number; parada: boolean }): Promise<boolean> {
  try {
    const maquinaId = await router().catch(() => undefined)
    window.sessionStorage.setItem(PUERTA, JSON.stringify(trabajoDeHoja(h, { ...o, maquinaId })))
    return irAHerramientaCam("subir", { reiniciar: true })
  } catch {
    return false
  }
}
