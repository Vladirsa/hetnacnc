// Informe técnico para Muse (GET /api/muse/informe-tecnico, con su token).
//
// Pasa por Muse y por WhatsApp, así que sólo lleva conteos y estados de
// infraestructura: nada de clientes (nombre, correo, teléfono, dirección), nada
// del directorio de talleres, ni textos de reseñas o reclamos. Los avisos que
// mencionan pedidos o talleres salen sólo como conteo por tipo.
import { claveAviso } from "./control-aviso-clave"

/** Avisos de infraestructura: su título no trae datos de nadie. */
const TIPOS_CON_TITULO = new Set(["saldo_envios", "saldo_servicio", "limite_servicio", "vencimiento", "servicio_sin_leer", "respaldo", "guia_error"])

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const texto = (v: unknown, max = 160) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)

type Entradas = {
  ventas?: any // calcularCentroControl().ventas
  avisos?: any[] // calcularCentroControl().avisos
  servicios?: any[] // vigilarServicios()
  estrategia?: any // tableroEstrategia()
  uso7?: any[] // resumenUso(7 días)
  uso30?: any[] // resumenUso(30 días)
  ahora?: Date
}

export function armarInforme(e: Entradas) {
  const v = e.ventas || {}
  const avisos = e.avisos || []
  const porTipo: Record<string, { rojo: number; ambar: number; azul: number }> = {}
  for (const a of avisos) {
    const t = texto(a.tipo, 40) || "otro"
    const f = (porTipo[t] ||= { rojo: 0, ambar: 0, azul: 0 })
    if (a.nivel in f) f[a.nivel as "rojo" | "ambar" | "azul"]++
  }
  const est = e.estrategia || {}
  const periodo = (p: any) =>
    p && {
      solicitudes: num(p.solicitudes),
      con_propuesta: num(p.con_propuesta),
      horas_primera_propuesta: p.horas_primera_propuesta ?? null,
      talleres_activos: num(p.talleres_activos),
      origenes: p.origenes ?? null,
    }
  const uso = (xs?: any[]) =>
    (xs || []).slice(0, 25).map((f) => ({
      herramienta: texto(f.herramienta, 60),
      vistas: num(f.vista),
      disenos: num(f.diseno),
      descargas: num(f.descarga),
      cotizar: num(f.cotizar),
      solicitudes: num(f.solicitudes),
    }))
  return {
    generado: (e.ahora || new Date()).toISOString(),
    // Sólo cantidades; sin ingresos, ticket ni nombres de talleres o productos
    sitio_7_dias: {
      pedidos: num(v.pedidos),
      clientes_nuevos: num(v.clientes_nuevos),
      clientes_total: num(v.clientes_total),
      talleres_nuevos: num(v.talleres_nuevos),
      talleres_total: num(v.talleres_total),
      carritos_abandonados: num(v.carritos_abandonados),
    },
    embudo_30_dias: { actual: periodo(est.actual), anterior: periodo(est.anterior) },
    red: est.red && {
      talleres: num(est.red.talleres),
      puntualidad_pct: est.red.puntualidad_pct ?? null,
      con_capacidad_libre: num(est.red.con_capacidad_libre),
      con_precios: est.red.con_precios ?? null,
    },
    herramientas_7_dias: uso(e.uso7),
    herramientas_30_dias: uso(e.uso30),
    servicios: (e.servicios || []).map((s) => ({ id: texto(s.id, 40), nombre: texto(s.nombre, 60), estado: texto(s.estado, 20), valor: texto(s.valor, 60) })),
    avisos: {
      por_tipo: porTipo,
      // Con clave estable, para que Muse no repita el mismo aviso cada vez
      infraestructura: avisos
        .filter((a) => TIPOS_CON_TITULO.has(a.tipo) && (a.nivel === "rojo" || a.nivel === "ambar"))
        .map((a) => ({ clave: claveAviso(a), nivel: a.nivel, tipo: a.tipo, titulo: texto(a.titulo) })),
    },
  }
}

/** Caché de unos minutos: calcularCentroControl recorre todos los pedidos. */
let guardado: { hasta: number; datos: any } | null = null
export async function informeConCache<T>(generar: () => Promise<T>, ahora = Date.now(), minutos = 5): Promise<T> {
  if (guardado && guardado.hasta > ahora) return guardado.datos
  const datos = await generar()
  guardado = { hasta: ahora + minutos * 60_000, datos }
  return datos
}
export const olvidarInforme = () => { guardado = null }
