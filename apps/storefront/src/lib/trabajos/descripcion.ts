// La descripción que arma el asistente (lib/cotizador/asistente.ts) llega como
// un solo texto: la idea del cliente, renglones «Etiqueta: valor.» y notas para
// el taller (hojas de material, aviso del asistente y parámetros de la
// Calculadora CNC). En la página pública del trabajo eso se veía como un
// volcado; aquí se separa para dibujarlo como ficha (dic 2026).

export type FichaFila = { etiqueta: string; valor: string }

export type DescripcionPartes = {
  /** Lo que escribió el cliente, con sus palabras */
  idea: string
  /** Datos del trabajo: Qué es, Cómo, Material, Medidas, Cantidad, Máquina… */
  ficha: FichaFila[]
  /** Hojas de material que ocupa el pedido (sólo para el taller) */
  hojas: string
  /** Parámetros de arranque de la Calculadora CNC, sin la liga */
  parametros: { maquina: string; valores: string } | null
  /** El asistente avisó que el cliente no es técnico */
  clienteNoTecnico: boolean
}

// Las etiquetas que escribe resumen() del asistente; otras líneas «X: y» de un
// cliente que escribió a mano se dejan en su texto.
const ETIQUETAS_FICHA = ["Qué es", "Cómo", "Dónde va", "Material", "Medidas", "Cantidad", "Máquina"]

const sinPunto = (x: string) => x.trim().replace(/\.$/, "")

export function partirDescripcion(texto: string | null | undefined): DescripcionPartes {
  const partes: DescripcionPartes = { idea: "", ficha: [], hojas: "", parametros: null, clienteNoTecnico: false }
  const idea: string[] = []
  for (const linea of String(texto || "").split(/\r?\n/)) {
    const l = linea.trim()
    if (!l) {
      idea.push("")
      continue
    }
    if (/^\(Datos del asistente de HETNA/i.test(l)) {
      partes.clienteNoTecnico = true
      continue
    }
    const param = l.match(/^Parámetros de arranque \(Calculadora CNC HETNA,\s*(.+?)\):\s*(.+)$/i)
    if (param) {
      const valores = param[2].replace(/\s*Ábrelos y ajústalos a tu máquina:?.*$/i, "")
      partes.parametros = { maquina: param[1].trim(), valores: sinPunto(valores) }
      continue
    }
    const hojas = l.match(/^Material a usar:\s*(.+)$/i)
    if (hojas) {
      partes.hojas = sinPunto(hojas[1])
      continue
    }
    const fila = l.match(/^([^:]{2,20}):\s*(.+)$/)
    if (fila && ETIQUETAS_FICHA.includes(fila[1].trim())) {
      partes.ficha.push({ etiqueta: fila[1].trim(), valor: sinPunto(fila[2]) })
      continue
    }
    idea.push(l)
  }
  partes.idea = idea.join("\n").replace(/\n{3,}/g, "\n\n").trim()
  return partes
}

/** Etiquetas de la ficha que sólo ven clientes y talleres con cuenta */
export const FICHA_RESERVADA = new Set(["Medidas", "Cantidad"])
