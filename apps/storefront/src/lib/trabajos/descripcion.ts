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
  /** Medidas leídas de cada archivo del cliente: nombre y datos */
  archivos: FichaFila[]
  /** El asistente avisó que el cliente no es técnico */
  clienteNoTecnico: boolean
}

// Las etiquetas que escribe resumen() del asistente; otras líneas «X: y» de un
// cliente que escribió a mano se dejan en su texto.
const ETIQUETAS_FICHA = ["Qué es", "Cómo", "Dónde va", "Material", "Medidas", "Cantidad", "Máquina"]

const sinPunto = (x: string) => x.trim().replace(/\.$/, "")

export function partirDescripcion(texto: string | null | undefined): DescripcionPartes {
  const partes: DescripcionPartes = { idea: "", ficha: [], hojas: "", parametros: null, archivos: [], clienteNoTecnico: false }
  const idea: string[] = []
  const lineas = String(texto || "").split(/\r?\n/)
  // El asistente pone primero lo que escribió el cliente y luego su ficha, que
  // empieza en «Qué es:». Si el cliente escribió «Material: acrílico…», es su
  // texto y ahí se queda: no se mezcla con la ficha.
  const inicio = lineas.reduce((n, l, i) => (/^\s*Qué es:\s/.test(l) ? i : n), -1)
  for (const [i, linea] of lineas.entries()) {
    const l = linea.trim()
    if (i < inicio) {
      idea.push(l)
      continue
    }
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
    // Lo que se leyó de cada archivo, después de la ficha
    const archivo = inicio >= 0 && l.match(/^Archivo (.+\.\w{2,4}): (.+)$/)
    if (archivo) {
      partes.archivos.push({ etiqueta: archivo[1], valor: sinPunto(archivo[2]) })
      continue
    }
    idea.push(l)
  }
  partes.idea = idea.join("\n").replace(/\n{3,}/g, "\n\n").trim()
  return partes
}

/** Etiquetas de la ficha que sólo ven clientes y talleres con cuenta */
export const FICHA_RESERVADA = new Set(["Medidas", "Cantidad"])

/** El texto del cliente para quien no tiene cuenta: sin los renglones donde escribió los datos reservados */
export const ideaPublica = (idea: string) =>
  idea.split("\n").filter((l) => !/^\s*(medidas?|cantidad|lo necesita para|frecuencia)\b[^:]{0,20}:/i.test(l)).join("\n").trim()

/** Ficha para la liga del cliente: lo del asistente y los campos del formulario, sin repetir. */
export function fichaCliente(descripcion: string | undefined, campos: FichaFila[]): { idea: string; ficha: (FichaFila & { nota?: string })[] } {
  const p = partirDescripcion(descripcion)
  const llave = (x: string) => x.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "")
  const ficha: (FichaFila & { nota?: string })[] = p.ficha.map((f) => {
    // «40 × 60 cm aprox. (confirmar con…)»: lo del paréntesis va en letra chica
    const m = f.valor.match(/^(.{2,}?)\s*\((.{12,})\)$/)
    return m ? { etiqueta: f.etiqueta, valor: m[1], nota: m[2] } : f
  })
  for (const c of campos) {
    if (!c.valor) continue
    // El proceso y la máquina dicen lo mismo («Router CNC»)
    const igual = ficha.some((f) => llave(f.etiqueta) === llave(c.etiqueta) || (c.etiqueta === "Servicio" && f.etiqueta === "Máquina"))
    if (!igual) ficha.push(c)
  }
  return { idea: p.idea, ficha }
}
