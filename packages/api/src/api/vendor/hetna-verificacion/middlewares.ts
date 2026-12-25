// Middlewares de la verificación de talleres.
//
// 1) Subida de documentos: lee el formulario con el archivo (máx. 8 MB, uno por vez).
//
// 2) Datos protegidos del taller: desde su panel, un taller guarda su perfil en
//    metadata (POST /vendor/sellers/me). Sin esta protección podría escribir él
//    mismo "verificado: true", "fundador: true" o su calificación. Aquí esas
//    llaves se reemplazan siempre por las que ya tiene guardadas: solo el
//    administrador las cambia.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MercurModules } from "@mercurjs/types"

import { leerMultipart } from "../../cam-multipart"
import { MAX_MB } from "../../../lib/verificacion-archivos"

const PROTEGIDAS = [
  "verificado",
  // Fase 3: empresa verificada, pago de verificación y certificaciones aprobadas
  "empresa_verificada",
  "empresa_verificada_desde",
  "verificacion_pagada",
  "certificaciones",
  "verificado_desde",
  "fundador",
  "fundador_desde",
  "plan_pro_hasta",
  "prueba",
  // Constancias legales: cuándo aceptó los términos y autorizó sus datos bancarios
  "terminos_vendedor_en",
  "consentimiento_bancario_en",
  "consentimiento_bancario_fuente",
  // Confirmación de correo del alta (lib/alta-taller.ts)
  "correo_confirmado",
  "correo_confirmado_en",
  "correo_confirmado_email",
  // Requisitos para publicar (lib/requisitos-vendedor.ts)
  "terminos_version",
  "terminos_nombre",
  "terminos_ip",
  "terminos_agente",
  "terminos_quien",
  "tarjeta",
  "tarjeta_verificada_en",
  "requisitos_exento",
  // Plan puesto a mano por HETNA (licitacion-plan, licitacion-cobro, ia-fabricacion)
  "plan",
  "plan_vence",
  // Invitaciones entre talleres y seguimiento del alta (lib/referidos.ts, lib/alta-recordatorios.ts)
  "referido_por",
  "referido_en",
  "embajador",
  "embajador_desde",
  "aviso_confirmar",
  "felicitado_primer_producto",
  // Bienvenida al aprobarse (lib/aprobar-taller.ts): se manda una sola vez
  "bienvenida_hetna_en",
  // Taller destacado en Impresión 3D bajo pedido: sólo lo escribe el pago (lib/impresion-bajo-pedido.ts)
  "destacado_impresion",
  // Taller destacado en los planos de la tienda: sólo lo escribe el pago (lib/planos-destacado.ts)
  "destacado_planos",
]
// Puntajes medidos por HETNA (lib/trust.ts, asignación): el taller no los escribe
const PROTEGIDAS_PERFIL = [
  "calificacion",
  "resenas",
  "resenas_hetna",
  "indicadores",
  "reputacion_comercial",
  "capacidad_tecnica",
  "historial_suficiente",
  "medido",
]

type Meta = Record<string, unknown>
const objeto = (v: unknown): Meta => (v && typeof v === "object" && !Array.isArray(v) ? (v as Meta) : {})

function blindar(nueva: Meta, guardada: Meta): Meta {
  const out: Meta = { ...nueva }
  for (const k of PROTEGIDAS) {
    if (k in guardada) out[k] = guardada[k]
    else delete out[k]
  }
  if ("perfil" in out) {
    const perfil = { ...objeto(out.perfil) }
    const perfilGuardado = objeto(guardada.perfil)
    for (const k of PROTEGIDAS_PERFIL) {
      if (k in perfilGuardado) perfil[k] = perfilGuardado[k]
      else delete perfil[k]
    }
    out.perfil = perfil
  }
  return out
}

async function protegerMetadata(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const r = req as unknown as { body?: Meta; validatedBody?: Meta; session?: { seller_id?: string } }
    const tocaMetadata = (b?: Meta) => !!b && "metadata" in b
    if (!tocaMetadata(r.body) && !tocaMetadata(r.validatedBody)) return next()

    // POST /vendor/sellers (alta): todavía no hay datos guardados, así que se
    // quitan todas las llaves protegidas. POST /vendor/sellers/:id: Mercur ya
    // exige que :id sea del taller de la sesión (auditoría Thermos, 15 nov 2026).
    const esAlta = req.method === "POST" && /\/vendor\/sellers\/?$/.test(String(req.originalUrl || req.url || "").split("?")[0])
    const sellerId = esAlta ? null : (req.params as Record<string, string>)?.id && req.params.id !== "me" ? req.params.id : req.get("x-seller-id") || r.session?.seller_id
    if (!sellerId && !esAlta) return next() // sin taller la ruta original responde el error

    const sellers = req.scope.resolve(MercurModules.SELLER) as {
      retrieveSeller: (id: string) => Promise<{ metadata?: Meta | null }>
    }
    const guardada = sellerId ? objeto((await sellers.retrieveSeller(sellerId))?.metadata) : {}

    // Se blinda tanto el cuerpo crudo como el ya validado: así no importa en qué
    // orden corran este middleware y el validador de Mercur.
    if (tocaMetadata(r.body)) r.body!.metadata = blindar(objeto(r.body!.metadata), guardada)
    if (tocaMetadata(r.validatedBody)) r.validatedBody!.metadata = blindar(objeto(r.validatedBody!.metadata), guardada)
    next()
  } catch (e) {
    // Si no se puede leer el taller, no se deja pasar el cambio de metadata
    res.status(503).json({ message: "No se pudo guardar en este momento. Intenta de nuevo." })
  }
}

// Datos bancarios del taller (LFPDPPP art. 7: consentimiento expreso para datos
// patrimoniales). El formulario del panel muestra la autorización por escrito
// junto al botón de guardar (textos en apps/vendor/src/i18n). Al guardar datos de
// cuenta, aquí se deja constancia de la fecha en los datos del taller.
const CAMPOS_BANCARIOS = ["holder_name", "account_number", "iban", "routing_number", "bic"]

async function constanciaBancaria(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const cuerpo = objeto((req as unknown as { body?: unknown }).body)
    const trae = CAMPOS_BANCARIOS.some((k) => typeof cuerpo[k] === "string" && (cuerpo[k] as string).trim() !== "")
    const sellerId = (req.params as { id?: string })?.id
    if (trae && sellerId) await registrarConstancia(req.scope, sellerId, { bancario: "panel" })
  } catch (e) {
    req.scope.resolve("logger").warn(`[constancias] no se registró el consentimiento bancario: ${(e as Error).message}`)
  }
  next()
}

// Agrega sólo sus llaves, en una operación. Antes leía metadata y la guardaba
// completa: corre al crearse el taller, a la vez que aceptarTerminos, y a veces
// borraba la aceptación que se acababa de guardar (24 dic 2026).
export async function registrarConstancia(
  container: MedusaRequest["scope"],
  sellerId: string,
  que: { bancario?: string; terminos?: boolean },
) {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const ahora = new Date().toISOString()
  // A la izquierda lo que no debe pisar lo que ya hay; a la derecha lo que sí se actualiza
  await knex.raw(`update seller set metadata = ?::jsonb || coalesce(metadata, '{}'::jsonb) || ?::jsonb, updated_at = now() where id = ?`, [
    JSON.stringify(que.terminos ? { terminos_vendedor_en: ahora } : {}),
    JSON.stringify(que.bancario ? { consentimiento_bancario_en: ahora, consentimiento_bancario_fuente: que.bancario } : {}),
    sellerId,
  ])
}

export const vendorVerificacionMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/vendor/sellers/:id/payment-details",
    middlewares: [constanciaBancaria],
  },
  {
    method: ["POST"],
    matcher: "/vendor/hetna-verificacion/archivos",
    middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: MAX_MB, forma: "lista" })],
  },
  {
    method: ["POST"],
    matcher: "/vendor/sellers/me",
    middlewares: [protegerMetadata],
  },
  // Mercur también deja editar el taller por su id y darlo de alta con metadata
  {
    method: ["POST"],
    matcher: "/vendor/sellers/:id",
    middlewares: [protegerMetadata],
  },
  {
    method: ["POST"],
    matcher: "/vendor/sellers",
    middlewares: [protegerMetadata],
  },
]
