// Cómo se cobra un trabajo de fabricación, para los textos públicos que lo prometen.
//
// Hay dos formas (packages/api/src/lib/licitacion-cobro.ts):
//   - por omisión: el taller con Mercado Pago conectado cobra directo y puede pedir
//     anticipo; sin cuenta conectada cobra HETNA;
//   - con FASE4_ACTIVA=1 en el backend: HETNA cobra SIEMPRE el 100 % al elegir y le
//     transfiere al taller cuando el cliente confirma que recibió.
// El backend dice cuál está vigente en GET /store/fase4 (cobra_siempre). Estos textos
// cambian solos con ese interruptor: una página no puede prometer anticipo o cobro
// directo cuando ya no existen, ni lo contrario. Textos aprobados el 26 dic 2026.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

/** ¿HETNA cobra todos los trabajos de fabricación? Si no se puede preguntar, se asume
 *  que no: es lo que el sitio decía antes de que existiera el interruptor. */
export async function cobraSiempreHetna(): Promise<boolean> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/fase4`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 300 },
    })
    if (!res.ok) return false
    return (await res.json())?.cobra_siempre === true
  } catch {
    return false
  }
}

export const P_ANTICIPO = "¿Tengo que pagar un anticipo?"

const DIRECTO = {
  /** /talleres/unete, "Cuándo te pagan" */
  tallerCuandoTePagan: "Solicitudes de fabricación con tu Mercado Pago conectado: el cliente te paga directo, al momento de pagar.",
  /** /trabajos/[folio], lo que gana el taller al cotizar */
  tallerSiTeElige: "✓ Si te elige, te paga directo a tu Mercado Pago (o por HETNA si no lo conectas)",
  /** Preguntas frecuentes de fabricación: "¿Tengo que pagar un anticipo?" */
  clienteAnticipo:
    "Depende del taller: cada propuesta dice si pide anticipo y de qué porcentaje, y lo ves antes de elegir. Si le pagas a HETNA, HETNA retiene el anticipo y los pagos siguientes hasta que recibes tu pedido; si le pagas directo al taller por la plataforma, el dinero le llega en el momento.",
}

const POR_HETNA: typeof DIRECTO = {
  tallerCuandoTePagan: "Solicitudes de fabricación: el cliente paga el 100 % a HETNA al elegirte y te lo transferimos cuando confirma que recibió.",
  tallerSiTeElige: "✓ Si te elige, paga el 100 % a HETNA y te lo transferimos al confirmar la entrega",
  clienteAnticipo: "Pagas el total a HETNA al elegir la propuesta. HETNA lo retiene y se lo entrega al taller cuando confirmas que recibiste tu pedido.",
}

/** Los tres textos según quién cobra. Pura. */
export const textosCobro = (cobraHetna: boolean) => (cobraHetna ? POR_HETNA : DIRECTO)
