// Convierte el modelo en bloques fuera del hilo principal, para que la página no se trabe.
import { type Fuente, type PedidoBloques, trabajarBloques } from "./bloques3dTrabajo"

self.onmessage = async (e: MessageEvent<{ id: number; fuente: Fuente; pedido: PedidoBloques }>) => {
  const { id, fuente, pedido } = e.data
  try {
    self.postMessage({ id, ...(await trabajarBloques(fuente, pedido)) })
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
