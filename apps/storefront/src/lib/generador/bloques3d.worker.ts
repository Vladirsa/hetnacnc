// Convierte el modelo en bloques fuera del hilo principal, para que la página no se trabe.
import { type Fuente, type PedidoBloques, trabajarBloques } from "./bloques3dTrabajo"

// el modelo llega una sola vez; después sólo cambian los ajustes
let guardada: Fuente | null = null
self.onmessage = async (e: MessageEvent<{ id: number; fuente?: Fuente; pedido: PedidoBloques }>) => {
  const { id, fuente, pedido } = e.data
  guardada = fuente ?? guardada
  try {
    self.postMessage({ id, ...(await trabajarBloques(guardada!, pedido)) })
  } catch (err) {
    // `motor`: falló el programa, no el modelo; la página lo intenta sin trabajador
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err), motor: !(err instanceof Error) || err.name !== "Error" })
  }
}
