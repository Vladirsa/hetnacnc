// Aviso de los archivos CAD del cliente (enero 2027, Fase 7).
//
// Para qué: el taller sí puede bajar el STL o DXF del cliente en su panel y
// verlo en el visor 3D, pero el WhatsApp y el correo de «solicitud nueva» no
// decían que la solicitud traía archivo. Un taller de impresión 3D nos escribió
// que «no le llegaban» los archivos: cotizaba contestando el WhatsApp, sin
// abrir nunca el panel.
//
// Aquí se arma la línea que avisa del archivo. No da ligas ni cambia permisos:
// quién puede bajar qué lo sigue decidiendo licitacion-privacidad.ts.

import { ocultarContacto } from "./licitacion"

/** Archivos de dibujo o modelo (no fotos ni PDF) */
export const EXT_CAD = /\.(stl|obj|3mf|step|stp|iges|igs|dxf|dwg|svg)$/i
/** Los que el visor de la tienda (/mx/visor) sabe abrir */
export const EXT_VISOR = /\.(stl|obj|dxf|svg)$/i

export const esArchivoCad = (nombre: string) => EXT_CAD.test(nombre || "")

const MAX_NOMBRES = 3

/** Nombre del archivo tal como lo verá el taller: sin datos de contacto y corto */
function nombreVisible(nombre: string): string {
  const n = ocultarContacto(String(nombre || "").trim())
  return n.length > 60 ? `${n.slice(0, 57)}...` : n
}

function lista(nombres: string[]): string {
  const vis = nombres.slice(0, MAX_NOMBRES).map(nombreVisible)
  const resto = nombres.length - vis.length
  return resto > 0 ? `${vis.join(", ")} y ${resto} más` : vis.join(", ")
}

/**
 * Líneas de aviso de los archivos CAD, en texto plano (WhatsApp y correo).
 * `abierto` = este taller ya lo puede bajar; si no, se le dice que lo pida.
 * Devuelve [] si la solicitud no trae archivos CAD. Pura.
 */
export function avisoArchivosCad(archivos: { nombre: string; abierto: boolean }[]): string[] {
  const cad = (archivos || []).filter((a) => esArchivoCad(a.nombre))
  if (!cad.length) return []
  const abiertos = cad.filter((a) => a.abierto).map((a) => a.nombre)
  const cerrados = cad.filter((a) => !a.abierto).map((a) => a.nombre)
  const lineas: string[] = []
  if (abiertos.length) {
    const visor = abiertos.some((n) => EXT_VISOR.test(n))
    const uno = abiertos.length === 1
    lineas.push(
      `📐 ${uno ? "Archivo del cliente" : "Archivos del cliente"}: ${lista(abiertos)}. ` +
        `${uno ? "Ábrelo" : "Ábrelos"} en el portal para ${visor ? `${uno ? "verlo" : "verlos"} en el visor o ${uno ? "descargarlo" : "descargarlos"}` : uno ? "descargarlo" : "descargarlos"}.`
    )
  }
  if (cerrados.length) {
    const uno = cerrados.length === 1
    const quien = abiertos.length ? "También subió" : "El cliente subió"
    lineas.push(
      `🔒 ${quien} ${lista(cerrados)}, pero por ahora no ${uno ? "está abierto" : "están abiertos"} para ti. ` +
        `En el portal ves qué pide el cliente para compartir${uno ? "lo" : "los"}.`
    )
  }
  return lineas
}
