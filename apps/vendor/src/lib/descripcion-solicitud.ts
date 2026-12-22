// Ordena la descripción de una solicitud para la ficha del taller (Solicitudes).
// Misma lógica que apps/admin/src/lib/descripcion-solicitud.ts: si cambia una, cambiar la otra.
//
// El asistente de /cotizar arma la descripción como renglones "Clave: valor."
// (Qué es, Cómo, Material, Medidas…) seguidos de notas técnicas largas (hojas
// que caben, parámetros de la calculadora con una liga enorme). En renglones
// corridos no se lee: aquí se separa en datos cortos (para una cuadrícula),
// notas técnicas (plegadas) y texto libre del cliente.

export type DatoSolicitud = { clave: string; valor: string }
export type NotaSolicitud = { titulo: string; texto: string; liga: string | null }
export type DescripcionOrdenada = { titulo: string; datos: DatoSolicitud[]; notas: NotaSolicitud[]; libre: string[] }

const LIGA = /https?:\/\/\S+/i
// Renglones del asistente que son explicación para el taller, no un dato corto
const ES_NOTA = /^(material a usar|par[aá]metros de arranque|datos para que el taller|datos del asistente)/i
const LARGO_DATO = 70

const limpio = (s: string) => s.replace(/\s+/g, " ").trim()
const sinPunto = (s: string) => s.replace(/\.$/, "").trim()
const llave = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "")

/**
 * Separa la descripción. `yaMostrados` son etiquetas que la tarjeta ya enseña
 * con los campos de la solicitud (Material, Medidas, Cantidad…): si el renglón
 * dice lo mismo, no se repite.
 */
export function ordenarDescripcion(descripcion: unknown, yaMostrados: Record<string, unknown> = {}): DescripcionOrdenada {
  const out: DescripcionOrdenada = { titulo: "", datos: [], notas: [], libre: [] }
  const mostrados = new Map(Object.entries(yaMostrados).map(([k, v]) => [llave(k), llave(String(v ?? ""))]))
  for (const crudo of String(descripcion || "").split(/\r?\n/)) {
    const renglon = limpio(crudo)
    if (!renglon) continue
    // "(Datos del asistente de HETNA: …)" viene entre paréntesis
    const sinParentesis = renglon.replace(/^\((.*)\)$/, "$1")
    const m = sinParentesis.match(/^([^:]{2,90}):\s+(.+)$/)
    const liga = renglon.match(LIGA)?.[0] || null
    if (!m || /^https?$/i.test(m[1])) {
      if (liga) out.notas.push({ titulo: "Liga", texto: limpio(renglon.replace(LIGA, "")), liga })
      else out.libre.push(renglon)
      continue
    }
    const clave = limpio(m[1].replace(/\s*\(.*$/, "")) || limpio(m[1])
    const valor = sinPunto(limpio(m[2].replace(LIGA, "")))
    if (ES_NOTA.test(sinParentesis) || liga) {
      out.notas.push({ titulo: limpio(m[1]), texto: valor.replace(/:$/, "").trim(), liga })
      continue
    }
    // Una frase del cliente con dos puntos ("Necesito esto: …") no es un dato:
    // se queda a la vista como texto suyo, nunca plegada
    if (clave.length > 28 || clave.split(" ").length > 4 || valor.length > LARGO_DATO) {
      out.libre.push(renglon)
      continue
    }
    if (llave(clave) === "quees" && !out.titulo) {
      out.titulo = valor
      continue
    }
    const repetido = mostrados.get(llave(clave))
    if (repetido !== undefined && (repetido === llave(valor) || repetido.includes(llave(valor)) || llave(valor).includes(repetido))) continue
    out.datos.push({ clave, valor })
  }
  return out
}
