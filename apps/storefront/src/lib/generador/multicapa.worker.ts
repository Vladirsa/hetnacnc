// Separa la imagen en capas fuera del hilo principal, para que la página no se trabe.
import { type OpcionesMulticapa, hacerMulticapa } from "@/lib/generador/multicapa"
import { type Imagen, gris } from "@/lib/generador/trazado"

let imagen: Imagen | null = null
let tonos: Uint8Array | null = null

self.onmessage = (e: MessageEvent<{ id: number; imagen?: Imagen; opciones: OpcionesMulticapa }>) => {
  const { id, opciones } = e.data
  try {
    if (e.data.imagen) {
      imagen = e.data.imagen
      tonos = gris(imagen)
    }
    if (!imagen || !tonos) throw new Error("sin imagen")
    self.postMessage({ id, resultado: hacerMulticapa(imagen, opciones, tonos) })
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
