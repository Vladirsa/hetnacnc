// Laboratorio CAM > Torno 4 ejes: POST /api/cam/torno
//
// Recibe la pieza (segmentos, material, máquina, fresa y RPM) y devuelve el
// G-code. El motor vive aquí, en el servidor (lib/torno/gcode.ts), para que
// haya una sola versión y nadie dependa de cálculos hechos en su navegador.
//
// Va bajo /api/cam/ a propósito: Nginx manda /api/(app|cam|foro|mp|...) a la
// tienda y todo lo demás de /api/ a Medusa. Un /api/gcode suelto se perdería.
//
// Calcular es libre. El programa completo sólo se entrega con `descargar: true`,
// si el plan incluye el torno y queda cupo en el mes (lib/cam/cupo-servidor.ts);
// al calcular se devuelven los datos y las primeras líneas, para revisar.
import { NextResponse } from "next/server"

import { pistaSimulacion } from "@/lib/torno/pista"
import { verificarPrograma } from "@/lib/torno/verificar"
import { autorizarDescarga, huella } from "@/lib/cam/cupo-servidor"
import { limpiarDinamica, tiempoRealDeGcode } from "@/lib/cam/tiempo-real"
import { generarGCode, validarEntrada, invertirGiroA, paraControl } from "@/lib/torno/gcode"

export const dynamic = "force-dynamic"

// El dibujo de un grabado o la cuadrícula de un relieve van dentro del diseño
const MAX_BYTES = 1_200_000
// Lo que se enseña al calcular: encabezado y arranque, suficiente para revisar el formato
const LINEAS_DE_VISTA = 60

export async function POST(req: Request) {
  const largo = Number(req.headers.get("content-length") || 0)
  if (largo > MAX_BYTES) {
    return NextResponse.json({ error: "El diseño es demasiado grande." }, { status: 413 })
  }

  let body: unknown
  try {
    const texto = await req.text()
    if (texto.length > MAX_BYTES) {
      return NextResponse.json({ error: "El diseño es demasiado grande." }, { status: 413 })
    }
    body = JSON.parse(texto)
  } catch {
    return NextResponse.json({ error: "El cuerpo de la solicitud no es JSON válido." }, { status: 400 })
  }

  const revisado = validarEntrada(body)
  if (!revisado.ok) {
    return NextResponse.json({ error: revisado.error }, { status: 400 })
  }

  const descargar = (body as { descargar?: unknown })?.descargar === true
  // Giro del eje A invertido: se aplica al programa que se entrega. La verificación y la simulación se
  // hacen sobre el giro normal, que es el que la pieza debe ver.
  const invertir = (body as { invertirGiro?: unknown })?.invertirGiro === true
  // El formato del control (%, número de programa, fin de línea) se pone al final, sobre el programa ya revisado
  const adaptado = (texto: string) => paraControl(texto, revisado.entrada.control)
  const entregar = (texto: string) => adaptado(invertir ? `(Giro del eje A INVERTIDO: +A y -A intercambiados)\n${invertirGiroA(texto)}` : texto).gcode
  try {
    const { gcode, ...generado } = generarGCode(revisado.entrada)
    const datos = { ...generado, avisos: [...generado.avisos, ...adaptado("").avisos] }
    if (!descargar) {
      const lineas = entregar(gcode).split(/\r?\n/)
      // Verificación: se corre el programa completo sobre el bloque (cortó de más, sobrante, rápidos).
      // Son sólo números; si la revisión falla por lo que sea, el programa se entrega igual.
      let verificacion = null
      try {
        verificacion = verificarPrograma(gcode, revisado.entrada)
      } catch {
        verificacion = null
      }
      // Pista para ver el corte en pantalla: unos cientos de puntos por pasada, no el programa
      let simulacion = null
      try {
        simulacion = pistaSimulacion(gcode, revisado.entrada)
      } catch {
        simulacion = null
      }
      // Tiempo real: con la velocidad y aceleración de la máquina del usuario (si las mandó)
      let tiempoReal = null
      try {
        const din = (body as { dinamica?: unknown })?.dinamica
        if (din && typeof din === "object") tiempoReal = tiempoRealDeGcode(gcode, limpiarDinamica(din), { radioMach3: revisado.entrada.radioMach3 })
      } catch {
        tiempoReal = null
      }
      // El eje giratorio tiene tope: si se piden más RPM de las que da, el control lo frena y el trabajo se alarga
      try {
        const din = (body as { dinamica?: unknown })?.dinamica
        if (tiempoReal && din && typeof din === "object") {
          const tope = limpiarDinamica(din).va / 360, pedidas = Math.round(Math.max(...Object.values(generado.rpmPico ?? revisado.entrada.rpm ?? {}).filter((v): v is number => typeof v === "number" && v > 0), 0) * 10) / 10
          if (pedidas > tope * 1.02) datos.avisos.push(`Pides hasta ${pedidas} RPM de la pieza, pero tu eje giratorio da como máximo ${tope.toFixed(1)} RPM (${Math.round(tope * 360)} °/min en tu control). La máquina irá más lento de lo pedido y el trabajo tardará lo que dice el tiempo real. Baja las RPM de la pieza o revisa la velocidad del eje A en tu control.`)
        }
      } catch {}
      return NextResponse.json({ ...datos, tiempoReal, verificacion, simulacion, vista: lineas.slice(0, LINEAS_DE_VISTA).join("\n"), lineasOcultas: Math.max(0, lineas.length - LINEAS_DE_VISTA) })
    }
    // Con grabado o relieve sobre la pieza se necesita el plan que los incluye
    const t = revisado.entrada.tallados
    const no = await autorizarDescarga(t?.grabado?.activo || t?.relieve?.activo ? "torno_grabado" : "torno", huella(gcode))
    if (no) return NextResponse.json(no.negado, { status: no.status })
    return NextResponse.json({ ...datos, gcode: entregar(gcode) })
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : "Error desconocido"
    return NextResponse.json({ error: `No se pudo generar el G-code: ${mensaje}` }, { status: 400 })
  }
}
