// Cálculo del relieve en segundo plano: la pantalla de dibujo no se congela mientras se calcula fino.
import { type Componente, calcularRelieve } from "./relieve"

type Pedido = { id: number; componentes: Componente[]; hoja: { ancho: number; alto: number }; o: { res?: number; suavizado?: number; molde?: boolean } }

self.onmessage = (e: MessageEvent<Pedido>) => {
  const { id, componentes, hoja, o } = e.data
  try {
    const malla = calcularRelieve(componentes, hoja, o)
    ;(self as unknown as Worker).postMessage({ id, malla }, [malla.z.buffer])
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ id, error: String(err) })
  }
}
