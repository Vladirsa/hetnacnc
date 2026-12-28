// Arma la funda fuera del hilo principal, para que la página no se trabe al mover una medida.
import type { Celular } from "@/lib/generador/celulares"
import { type OpcionesFunda, hacerFunda } from "@/lib/generador/fundas3d"

export type PedidoFunda = { id: number; celular: Celular; opciones: OpcionesFunda }

self.onmessage = async (e: MessageEvent<PedidoFunda>) => {
  const { id, celular, opciones } = e.data
  try {
    self.postMessage({ id, funda: await hacerFunda(celular, opciones) })
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
