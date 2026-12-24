// CAM Studio 2D: subir un DXF, ver la trayectoria y bajar el G-code.
//
// Calcular es libre y sin cuenta: quien llega tiene que poder comprobar que el
// producto sirve antes de que se le pida nada. Lo que tiene candado es el
// programa: al calcular se devuelve el dibujo de la trayectoria (para simular),
// no el G-code. El G-code sale sólo con `descargar=1`, después de que el API
// confirma el plan y el cupo del mes (lib/cam/cupo-servidor.ts).
//
// El motor es Python (infra/cam/bridges/dxf_gcode.py, ver su README). Se
// lanza como subproceso en vez de reimplementarlo en TypeScript: está
// verificado contra geometría real y portarlo sería reescribir código probado
// para ganar nada.
import { limpiarDinamica, tiempoRealDeGcode, type Dinamica } from "@/lib/cam/tiempo-real"
import { spawn } from "node:child_process"
import { comentariosAscii, comentariosEnIngles } from "@/lib/cam/gcode-en"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { NextResponse } from "next/server"

import { autorizarDescarga, huella, type TipoCam } from "@/lib/cam/cupo-servidor"
import { leerGcode } from "@/lib/cam/leer-gcode"

// CAM_PYTHON apunta al intérprete que tiene ezdxf y shapely instalados (ver
// infra/cam/requirements.txt). Sin él, esta ruta responde que el motor no
// está disponible en vez de tronar: es el "si un bridge falta, ese camino se
// apaga y el resto sigue" del patrón.
const PYTHON = process.env.CAM_PYTHON || "python3"
const BRIDGE =
  process.env.CAM_BRIDGE_DXF || path.join(process.cwd(), "..", "..", "infra", "cam", "bridges", "dxf_gcode.py")
// CAM Studio 2D (fase B): el mismo motor, pero por operaciones (cajeado,
// grabado en V, barrenado, láser...). Vive junto al primero.
const BRIDGE_OPS = path.join(path.dirname(BRIDGE), "cam2d.py")
const MAX_CONFIG = 20_000

// Un DXF de corte rara vez pasa de unos cientos de KB. 4 MB deja margen de
// sobra y corta de tajo el archivo equivocado.
const MAX_BYTES = 4 * 1024 * 1024
const TIMEOUT_MS = 30_000

// "propio" = material de la biblioteca del cliente (su tabla viaja en la config).
// Los de lámina son del plasma: el motor no les busca receta, sólo los anota.
const MATERIALES = ["mdf", "acrilico", "pino", "encino", "aluminio", "propio", "acero", "inoxidable", "aluminio_placa"]

type Respuesta = { ok: true; plan: Record<string, unknown>; gcode: string } | { ok: false; [k: string]: unknown }

function fallo(categoria: string, mensaje: string, remedio: string, status = 400) {
  return NextResponse.json(
    { ok: false, categoria, mensaje, remedio, reintentable: false },
    { status }
  )
}

// Falla nuestra (no del archivo): no culpar al archivo y, en /us, en inglés (ronda 12: Gaby, Héctor, Sam)
function falloServidor(ingles: boolean) {
  return ingles
    ? fallo("fallo_de_ejecucion", "We couldn't generate the G-code: the error was on our side, not in your file.", "Try again in a moment. If it keeps failing, write to us.", 500)
    : fallo("fallo_de_ejecucion", "No se pudo generar el G-code: la falla fue nuestra, no de tu archivo.", "Vuelve a intentarlo en un momento. Si sigue, escríbenos.", 500)
}

export async function POST(req: Request) {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return fallo("entrada_invalida", "No se pudo leer el archivo.", "Vuelve a elegirlo e intenta de nuevo.")
  }

  const archivo = form.get("dxf")
  if (!(archivo instanceof Blob)) {
    return fallo("entrada_invalida", "Falta el archivo DXF.", "Elige el archivo que quieres cortar.")
  }
  if (archivo.size > MAX_BYTES) {
    return fallo(
      "fuera_de_rango",
      "El archivo pesa más de 4 MB.",
      "Un DXF de corte casi nunca pasa de unos cientos de KB. Revisa que no traiga imágenes o sombreados dentro."
    )
  }

  const descargar = form.get("descargar") === "1"
  const ingles = form.get("idioma") === "en"
  // velocidad y aceleración de la máquina del usuario, para el tiempo real (opcional)
  let dinamicaPedida: Dinamica | null = null
  try {
    const txt = form.get("dinamica")
    if (typeof txt === "string" && txt.length < 600) dinamicaPedida = limpiarDinamica(JSON.parse(txt))
  } catch {
    dinamicaPedida = null
  }
  const din = dinamicaPedida
  const material = String(form.get("material") || "")
  if (!MATERIALES.includes(material)) {
    return fallo("entrada_invalida", "Material no reconocido.", "Elige uno de la lista.")
  }

  // Con "config" (JSON con máquina y operaciones) se usa el motor por
  // operaciones; sin él, el flujo de siempre (corte de contorno).
  const textoConfig = form.get("config")
  if (typeof textoConfig === "string" && textoConfig.trim()) {
    if (textoConfig.length > MAX_CONFIG) {
      return fallo("fuera_de_rango", "Son demasiadas operaciones.", "Usa 20 o menos.")
    }
    let config: Record<string, unknown>
    try {
      config = JSON.parse(textoConfig)
    } catch {
      return fallo("entrada_invalida", "No se pudieron leer las operaciones.", "Recarga la página e intenta de nuevo.")
    }
    const espesorOps = Number(form.get("espesor"))
    if (!Number.isFinite(espesorOps) || espesorOps <= 0 || espesorOps > 200) {
      return fallo("entrada_invalida", "El espesor del material no es válido.", "Captúralo en milímetros, entre 0.5 y 200.")
    }
    return conOperaciones(archivo, { ...config, material, espesor: espesorOps }, descargar, ingles, din)
  }

  const diametro = Number(form.get("diametro"))
  const espesor = Number(form.get("espesor"))
  if (!Number.isFinite(diametro) || diametro <= 0 || diametro > 25) {
    return fallo("entrada_invalida", "El diámetro de la fresa no es válido.", "Captúralo en milímetros, entre 0.5 y 25.")
  }
  if (!Number.isFinite(espesor) || espesor <= 0 || espesor > 200) {
    return fallo("entrada_invalida", "El espesor del material no es válido.", "Captúralo en milímetros, entre 0.5 y 200.")
  }

  const carpeta = await mkdtemp(path.join(tmpdir(), "hetna-cam-"))
  const entrada = path.join(carpeta, "pieza.dxf")
  const salida = path.join(carpeta, "pieza.nc")

  try {
    await writeFile(entrada, Buffer.from(await archivo.arrayBuffer()))

    const resultado = await correrBridge([entrada, salida, material, String(diametro), String(espesor)])

    if (!resultado.ok) {
      // El bridge ya devuelve el contrato completo (categoria, mensaje,
      // remedio); se pasa tal cual para no perder el remedio por el camino.
      return NextResponse.json(resultado, { status: 422 })
    }

    return entregar(await readFile(salida, "utf-8"), (resultado as any).plan, descargar, undefined, ingles, "2d", din)
  } catch (e) {
    console.error("[cam] falló la generación de G-code", e)
    return falloServidor(ingles)
  } finally {
    await rm(carpeta, { recursive: true, force: true }).catch(() => {})
  }
}

/**
 * El corte por plasma se descarga desde el plan Taller. Se decide por la máquina
 * y también por el tipo de las operaciones: así no se salta el candado mandando
 * "router" con operaciones de plasma (el motor además lo rechaza).
 */
function esPlasma(config: Record<string, unknown>): boolean {
  const maquina = config.maquina as { tipo?: unknown } | undefined
  if (maquina?.tipo === "plasma") return true
  const ops = Array.isArray(config.operaciones) ? (config.operaciones as { tipo?: unknown }[]) : []
  return ops.some((o) => typeof o?.tipo === "string" && o.tipo.startsWith("plasma"))
}

/** Al calcular: el dibujo de la trayectoria. Al descargar: el programa, si el plan lo permite. */
// sim: la versión con comentarios (diámetro de cada fresa) cuando el controlador no los acepta
async function entregar(gcode: string, plan: unknown, descargar: boolean, sim?: string, ingles = false, tipo: TipoCam = "2d", din: Dinamica | null = null) {
  // /us: comentarios del programa en inglés (ronda 11, Sam)
  if (ingles) gcode = comentariosEnIngles(gcode)
  // Ronda 16 (Sam): comentarios solo ASCII en /mx y /us
  gcode = comentariosAscii(gcode)
  if (sim) sim = comentariosAscii(ingles ? comentariosEnIngles(sim) : sim)
  // Ronda 9 (Gaby): sin cuenta se enseñan las primeras líneas del programa
  // (encabezado y arranque); el programa completo sigue pidiendo la descarga.
  let tiempoReal = null
  if (!descargar && din) {
    try {
      tiempoReal = tiempoRealDeGcode(gcode, din)
    } catch {
      tiempoReal = null
    }
  }
  if (!descargar) return NextResponse.json({ ok: true, plan, tiempoReal, trayectoria: leerGcode(sim || gcode), vista: gcode.split("\n").slice(0, 20).join("\n"), lineas: gcode.split("\n").length })
  const no = await autorizarDescarga(tipo, huella(gcode))
  if (no) return NextResponse.json(no.negado, { status: no.status })
  return NextResponse.json({ ok: true, plan, gcode })
}

async function conOperaciones(archivo: Blob, config: Record<string, unknown>, descargar: boolean, ingles = false, din: Dinamica | null = null) {
  const carpeta = await mkdtemp(path.join(tmpdir(), "hetna-cam-"))
  const entrada = path.join(carpeta, "pieza.dxf")
  const salida = path.join(carpeta, "pieza.nc")
  const rutaConfig = path.join(carpeta, "config.json")
  try {
    await writeFile(entrada, Buffer.from(await archivo.arrayBuffer()))
    await writeFile(rutaConfig, JSON.stringify(config))
    const resultado = await correrBridge([entrada, salida, rutaConfig], BRIDGE_OPS)
    if (!resultado.ok) return NextResponse.json(resultado, { status: 422 })
    const sim = await readFile(`${salida}.sim`, "utf-8").catch(() => undefined)
    return entregar(await readFile(salida, "utf-8"), (resultado as any).plan, descargar, sim, ingles, esPlasma(config) ? "plasma" : "2d", din)
  } catch (e) {
    console.error("[cam] falló la generación por operaciones", e)
    return falloServidor(ingles)
  } finally {
    await rm(carpeta, { recursive: true, force: true }).catch(() => {})
  }
}

function correrBridge(args: string[], bridge = BRIDGE): Promise<Respuesta> {
  return new Promise((resolve) => {
    const proceso = spawn(PYTHON, [bridge, ...args], { timeout: TIMEOUT_MS })
    let salida = ""
    let errores = ""

    proceso.stdout.on("data", (d) => (salida += d))
    proceso.stderr.on("data", (d) => (errores += d))

    proceso.on("error", (e) => {
      // El intérprete no existe o no es ejecutable: el motor no está
      // instalado en este servidor.
      console.error("[cam] no se pudo lanzar el motor", e)
      resolve({
        ok: false,
        categoria: "no_disponible",
        mensaje: "El generador de G-code no está disponible en este momento.",
        remedio: "Inténtalo más tarde. Ya estamos enterados.",
        reintentable: true,
      })
    })

    proceso.on("close", (codigo) => {
      try {
        resolve(JSON.parse(salida))
      } catch {
        console.error(`[cam] el motor salió con ${codigo}:`, errores.slice(-800))
        resolve({
          ok: false,
          categoria: "fallo_de_ejecucion",
          mensaje: "El motor no pudo procesar el archivo.",
          remedio: "Vuelve a exportar el DXF desde tu programa de dibujo e intenta otra vez.",
          reintentable: true,
        })
      }
    })
  })
}
