import { confirmarSolicitudWhatsapp } from "../../../lib/solicitud-whatsapp"
import { piezaSegura } from "../../../lib/pieza-trabajo"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_SUBIDA, asegurarSubidas } from "../../../lib/archivo-seguro"
import { leerArchivos } from "../../../lib/archivos-cliente"
import { leerEmpresa } from "../../../lib/cliente-empresa"
import { avisarPorAprobar, clientesDelEquipo, necesitaAprobacion } from "../../../lib/empresa-equipo"
import { afiliar, ligaActivar, tieneCuenta } from "../../../lib/afiliacion"
import { bloqueAfiliacion } from "../../../lib/afiliacion-correos"
import { cabecerasN8n } from "../../../lib/n8n-cabeceras"
import { sendEmail } from "../../../lib/resend"
import { difundirSolicitud } from "../../../lib/difusion"
import { estadoPorCp } from "../../../lib/estado-mx"
import { ADMIN_URL, asegurarSeguimiento, cambiarEtapa, horasRevision, ligaPanelSolicitud, revisionActiva } from "../../../lib/seguimiento"
import { ligarCliente } from "../../../lib/licitacion-extra"
import { aceptoAlEnviar } from "../../../lib/contratos/cliente"
import { asegurarPrivacidad, invitarTalleres, leerModalidad, leerPrivacidad } from "../../../lib/licitacion-privacidad"
import { asegurarPropuestaFormal } from "../../../lib/licitacion-propuesta"
import { esMiembroEmpresarial } from "../../../lib/confianza"
import {
  type ArchivoSolicitud,
  T_SOLICITUD,
  type Trabajo,
  boton,
  esc,
  fila,
  folioTexto,
  ligaPropuestas,
  marco,
  nuevoId,
  nuevoToken,
  STORE_URL,
  tablaTrabajo,
} from "../../../lib/licitacion"

// Solicitud de fabricación (licitación HETNA).
// - modo "directa": va a un taller elegido por el cliente.
// - modo "abierta": la ven todos los talleres en su panel y mandan propuesta.
// HETNA recibe todo; los talleres reciben el trabajo SIN datos de contacto;
// el cliente recibe una liga privada para comparar y elegir propuestas.

type Body = {
  taller?: string
  abierta?: boolean | string
  nombre?: string
  email?: string
  telefono?: string
  whatsapp?: string
  // Alta rápida con número de afiliado (lib/afiliacion.ts)
  crear_cuenta?: boolean | string
  ciudad?: string
  estado_mx?: string
  cp?: string
  necesidad?: string
  tiene_archivo?: string
  acabado?: string
  tolerancia?: string
  // Estrategia 2.4: orden de compra, "necesito factura" (con los datos guardados en Mi empresa) y pedido repetido
  orden_compra?: string
  con_factura?: string | boolean
  repite_folio?: string
  // De dónde vino (utm de la última liga): lib/origen-visita.ts
  origen?: unknown
  // «Que HETNA elija por mí» y presupuesto máximo (lib/hetna-elige)
  hetna_elige?: boolean
  tope_precio?: number | string
  medidas_archivo?: string
  pieza?: unknown
  // Lo que devolvió /store/solicitud-archivos, uno por archivo subido.
  archivos?: { clave?: string; nombre?: string; tamano?: number; solo_elegido?: boolean }[] | string
  servicio?: string
  material?: string
  cantidad?: string | number
  medidas?: string
  fecha?: string
  frecuencia?: string
  presupuesto?: string
  acepta_envio?: string
  descripcion?: string
  archivo_url?: string
  // Licitaciones 3.0 (Fase 1): privacidad por elemento y modalidad
  empresa?: string
  modalidad?: string
  /** La página mostró los Términos y condiciones junto al botón de enviar */
  acepta_terminos?: boolean
  privacidad?: Record<string, string> | string
  difundir_redes?: boolean | string
  invitados?: string[] | string
  solo_verificados?: boolean | string
  // Fase 2: "fabricacion" (piezas a la medida) o "suministro" (material/insumos)
  tipo?: string
  marca?: string
  unidad?: string
  sitio_web?: string // trampa para bots: debe llegar vacío
}

const SITIO = process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"
const corto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)
const DIAS_ABIERTA = 7
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Correo de HETNA: sólo los nombres. Antes llevaba ligas firmadas de 7 días
// que cualquiera con el correo podía abrir sin quedar registrado; ahora se
// descargan desde el dashboard, con permiso y registro (lib/archivo-acceso).
const listaDeArchivos = (archivos: ArchivoSolicitud[]) =>
  archivos.map((a) => esc(a.nombre)).join("<br/>") + `<br/><span style="color:#6B675C">Descárgalos desde el dashboard.</span>`

export const POST = async (req: MedusaRequest<Body>, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const b = ((req as any).validatedBody || req.body || {}) as Body

  if (b.sitio_web) {
    return res.status(200).json({ ok: true })
  }

  const email = corto(b.email, 160)
  const descripcion = corto(b.descripcion, 3000)
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Escribe un correo válido." })
  }
  if (descripcion.length < 10) {
    return res.status(400).json({ message: "Describe tu trabajo (mínimo 10 caracteres)." })
  }

  const archivos = leerArchivos(b.archivos)
  // Sólo claves que pasaron la revisión de contenido y antivirus de
  // /store/solicitud-archivos y que no usa ya otra solicitud.
  if (archivos.length) {
    await asegurarSubidas(knex)
    const filas = (await knex(T_SUBIDA)
      .whereIn("clave", archivos.map((a) => a.clave))
      .whereNull("usado_en")
      .whereNull("borrado_en")
      .select("clave")) as { clave: string }[]
    const validas = new Set(filas.map((f) => f.clave))
    // "Repetir pedido" (Mis piezas, estrategia 2.4): el mismo cliente puede
    // volver a usar los archivos de una solicitud suya anterior que no se han borrado.
    const clienteSesion = (req as any).auth_context?.actor_id
    if (clienteSesion && archivos.some((a) => !validas.has(a.clave))) {
      const suyas = (await knex(`${T_SUBIDA} as u`)
        .join(`${T_SOLICITUD} as s`, "s.id", "u.usado_en")
        .whereIn("u.clave", archivos.map((a) => a.clave))
        .whereNull("u.borrado_en")
        .whereIn("s.cliente_id", await clientesDelEquipo(knex, clienteSesion))
        .select("u.clave")) as { clave: string }[]
      for (const f of suyas) validas.add(f.clave)
    }
    const falta = archivos.find((a) => !validas.has(a.clave))
    if (falta) {
      return res.status(400).json({ message: `Vuelve a subir "${falta.nombre}": no lo encontramos o ya se usó en otra solicitud.` })
    }
  }
  const trabajo: Trabajo = {
    descripcion,
    necesidad: corto(b.necesidad, 80),
    tiene_archivo: corto(b.tiene_archivo, 80),
    acabado: corto(b.acabado, 120),
    tolerancia: corto(b.tolerancia, 80),
    medidas_archivo: corto(b.medidas_archivo, 400),
    pieza: piezaSegura(b.pieza),
    archivos,
    servicio: corto(b.servicio, 80),
    material: corto(b.material, 120),
    cantidad: corto(b.cantidad, 40),
    medidas: corto(b.medidas, 120),
    fecha: corto(b.fecha, 40),
    ciudad: corto(b.ciudad, 120),
    estado_mx: corto(b.estado_mx, 60) || estadoPorCp(b.cp) || "",
    cp: /^\d{5}$/.test(String(b.cp || "")) ? String(b.cp) : "",
    frecuencia: corto(b.frecuencia, 60),
    presupuesto: corto(b.presupuesto, 60),
    acepta_envio: corto(b.acepta_envio, 10),
    // Sólo ligas http(s): se pinta como <a href> en los paneles (javascript: no)
    archivo: /^https?:\/\//i.test(String(b.archivo_url || "").trim()) ? corto(b.archivo_url, 500) : "",
    marca: corto(b.marca, 120),
    unidad: corto(b.unidad, 40),
    orden_compra: corto(b.orden_compra, 60),
    repite_folio: /^[A-Z]{0,4}-?\d{1,10}$/i.test(String(b.repite_folio || "")) ? corto(b.repite_folio, 20) : "",
  }
  if (b.hetna_elige === true) {
    const tope = Math.round(Number(String(b.tope_precio ?? "").replace(/[^\d.]/g, "")))
    trabajo.hetna_elige = { tope: tope > 0 && tope <= 50_000_000 ? tope : null }
  }
  {
    const { limpiarOrigen } = require("../../../lib/origen-visita")
    const o = limpiarOrigen(b.origen)
    if (o) trabajo.origen = o
  }
  // Fase 4: exprés (sólo con la fase encendida y el sobreprecio definido)
  {
    const { configFase4 } = require("../../../lib/fase4")
    const c4 = configFase4()
    if (c4.activa && c4.expresPct && (b as any).expres === true) trabajo.expres = { pct: c4.expresPct }
  }
  // Factura: se toman los datos que el cliente guardó en Mi empresa (no del formulario)
  const quiereFactura = b.con_factura === true || b.con_factura === "1" || b.con_factura === "on"
  if (quiereFactura && (req as any).auth_context?.actor_id) {
    trabajo.factura = await leerEmpresa(knex, (req as any).auth_context.actor_id).catch(() => null)
  }
  const tipo = b.tipo === "suministro" ? "suministro" : "fabricacion"
  const contacto = {
    nombre: corto(b.nombre, 120),
    email,
    telefono: corto(b.telefono, 40),
    whatsapp: corto(b.whatsapp, 40),
    empresa: corto(b.empresa, 120),
  }
  let privacidadCruda: unknown = b.privacidad
  if (typeof privacidadCruda === "string") {
    try {
      privacidadCruda = JSON.parse(privacidadCruda)
    } catch {
      privacidadCruda = {}
    }
  }
  const privacidad = leerPrivacidad(privacidadCruda)
  const si = (v: unknown) => v === true || v === "1" || v === "true" || v === "si"

  // Taller elegido (opcional)
  let taller: { id: string; name: string; email: string | null; handle: string } | null = null
  const handle = corto(b.taller, 120)
  if (handle) {
    try {
      taller =
        (await knex("seller")
          .where({ handle })
          .whereNull("deleted_at")
          .first("id", "name", "email", "handle")) || null
    } catch (e) {
      logger.warn(`[licitacion] no se pudo buscar el taller ${handle}: ${(e as Error).message}`)
    }
  }
  const abierta = !taller || b.abierta === true || b.abierta === "1" || b.abierta === "true"
  const modo = abierta ? "abierta" : "directa"
  // Una solicitud directa (a un solo taller) es privada por naturaleza
  const modalidad = modo === "directa" ? "privada" : leerModalidad(b.modalidad)
  // Redes: toda solicitud abierta se anuncia sola (resumen sin contacto ni
  // archivos) para atraer talleres. Sólo no sale si el cliente desmarcó la
  // casilla ("0") o si es privada.
  const noDifundir = b.difundir_redes === false || b.difundir_redes === "0" || b.difundir_redes === "false" || b.difundir_redes === "no"
  const difundirRedes = modalidad !== "privada" && !noDifundir
  // Fase 3: licitación privada o restringida (abierta, no dirigida a un taller)
  // y "sólo talleres verificados" son de la Membresía Empresarial.
  const pideEmpresarial = (modo === "abierta" && modalidad !== "publica") || si(b.solo_verificados)
  // Sólo con la sesión del miembro: antes bastaba escribir en el formulario el
  // correo de un miembro (auditoría Thermos, 15 nov 2026)
  const miembro = pideEmpresarial
    ? await esMiembroEmpresarial(knex, { customerId: (req as any).auth_context?.actor_id })
    : false
  if (pideEmpresarial && !miembro) {
    return res.status(403).json({
      message: "Las licitaciones privadas, restringidas y \"sólo talleres verificados\" son de la Membresía Empresarial: inicia sesión con tu cuenta de miembro. Por ahora es gratis: escríbenos y te la activamos. También puedes mandar tu solicitud como pública.",
      empresarial: true,
    })
  }
  const soloVerificados = miembro && si(b.solo_verificados)

  // Guardar. Con revisión, la solicitud nace en "revision": no la ve ningún
  // taller ni sale en el tablero hasta que HETNA la aprueba, y sus 7 días
  // para recibir propuestas empiezan a contar desde la aprobación.
  const revision = revisionActiva()
  // Empresas (2.4, parte 2): lo que pide un comprador con "aprobación de
  // pedidos" activa nace en "por_aprobar" y no llega a ningún taller hasta
  // que un administrador de su empresa lo aprueba (nunca se aprueba solo).
  const porAprobar = await necesitaAprobacion(knex, (req as any).auth_context?.actor_id).catch(() => null)
  const detenida = revision || Boolean(porAprobar)
  const token = nuevoToken()
  let folio = ""
  let sol: any = null
  try {
    await asegurarSeguimiento(knex)
    await asegurarPrivacidad(knex)
    await asegurarPropuestaFormal(knex)
    const [fila0] = await knex(T_SOLICITUD)
      .insert({
        id: nuevoId("sol"),
        token,
        modo,
        taller_id: taller?.id ?? null,
        estado: porAprobar ? "por_aprobar" : revision ? "revision" : "abierta",
        trabajo,
        contacto,
        modalidad,
        privacidad,
        difundir_redes: difundirRedes,
        tipo,
        solo_verificados: soloVerificados,
        cierra_en: detenida ? null : new Date(Date.now() + DIAS_ABIERTA * 864e5),
      })
      .returning(["id", "folio", "token", "modo", "taller_id", "trabajo", "contacto", "modalidad", "privacidad", "difundir_redes", "tipo", "solo_verificados"])
    sol = fila0
    folio = folioTexto(fila0.folio)
    if (archivos.length) {
      await knex(T_SUBIDA).whereIn("clave", archivos.map((a) => a.clave)).update({ usado_en: fila0.id })
    }
    if (modalidad === "privada" && b.invitados) await invitarTalleres(knex, fila0.id, b.invitados)
    // Con sesión iniciada queda en "Mis solicitudes" del cliente.
    const clienteId = (req as any).auth_context?.actor_id
    if (clienteId) await ligarCliente(knex, fila0.id, clienteId).catch(() => {})
    await cambiarEtapa(knex, sol, "nueva", { actor: "cliente", correo: false })
    await cambiarEtapa(knex, sol, detenida ? "en_revision" : "enviada_talleres", { actor: "sistema", correo: false, whatsapp: false })
    if (porAprobar)
      await avisarPorAprobar(knex, porAprobar, folio, [trabajo.servicio, trabajo.material, trabajo.cantidad, descripcion.slice(0, 200)].filter(Boolean).join(" · "), contacto.nombre || email).catch(() => null)
  } catch (e) {
    logger.error(`[licitacion] no se pudo guardar la solicitud: ${(e as Error).message}`)
    return res.status(500).json({ message: "No se pudo registrar tu solicitud. Intenta de nuevo en unos minutos." })
  }

  if (sol) await aceptoAlEnviar(knex, req, { solicitud: sol.id, folio, contacto: { ...contacto, email } })

  // WhatsApp al cliente: «ya te estamos buscando el mejor taller» (lib/solicitud-whatsapp).
  // Sin esperar: la cola de WhatsApp pausa entre mensajes.
  if (sol) void confirmarSolicitudWhatsapp(knex, sol, logger)

  // Alta rápida del cliente (lib/afiliacion.ts): sin sesión y con la casilla
  // «Crear mi cuenta» marcada, recibe ya su número de afiliado y la liga para
  // elegir su contraseña. Si falla, la solicitud sigue igual.
  let afiliacion: { numero: string; activar: string | null; cuenta_existe: boolean; ligaCorreo: string | null } | null = null
  const sesion = (req as any).auth_context?.actor_id
  if (!sesion && si(b.crear_cuenta)) {
    try {
      const a = await afiliar(knex, {
        email,
        nombre: contacto.nombre || null,
        telefono: contacto.whatsapp || contacto.telefono || null,
        origen: "solicitud",
      })
      if (a) {
        const existe = !!a.customer_id || (await tieneCuenta(knex, email))
        afiliacion = {
          numero: a.numero,
          // La liga de pantalla sólo si el número se acaba de crear: si ya
          // existía, quien manda la solicitud podría no ser el dueño del correo
          // (auditoría Thermos, 15 nov 2026). La del correo le llega al dueño.
          activar: existe || !a.nueva ? null : ligaActivar(a.token_pantalla),
          cuenta_existe: existe,
          ligaCorreo: existe ? null : ligaActivar(a.token_correo),
        }
      }
    } catch (e) {
      logger.warn(`[afiliacion] no se pudo dar número a ${email}: ${(e as Error).message}`)
    }
  }

  // Respondemos ya; los correos salen después (Resend permite ~2 por segundo).
  res.status(200).json({
    ok: true,
    folio,
    token,
    taller: taller ? taller.name : null,
    revision,
    // Empresas: espera la aprobación de un administrador de su empresa
    por_aprobar: Boolean(porAprobar),
    // No se dice si ese correo ya tiene cuenta: este formulario no pide sesión
    // y servía para averiguar qué correos están registrados.
    afiliacion: afiliacion ? { numero: afiliacion.numero, activar: afiliacion.activar } : null,
  })

  const liga = ligaPropuestas(token)

  // 1) HETNA: todo, y si hay revisión, la liga para aprobarla
  const destinoHetna = process.env.HETNA_LEADS_EMAIL
  if (destinoHetna) {
    const r = await sendEmail({
      to: destinoHetna,
      subject: `[${folio}] ${revision ? "Revisar y aprobar" : "Nueva"} solicitud ${modo}${taller ? ` · ${taller.name}` : ""}`,
      html: marco(
        `Solicitud ${folio} (${modo})${taller ? ` para ${taller.name}` : ""}`,
        (revision
          ? `<p style="margin:0 0 12px;color:#40403A">Revísala y apruébala en el dashboard. Si nadie la revisa en ${horasRevision()} horas, se envía sola a los talleres.</p>`
          : "") +
          tablaTrabajo(trabajo) +
          `<table style="border-collapse:collapse;font-size:14px;margin-top:14px">` +
          fila("Nombre", contacto.nombre) +
          fila("Correo", contacto.email) +
          fila("Teléfono", contacto.telefono) +
          fila("WhatsApp", contacto.whatsapp) +
          // fila() escapa el valor; las ligas van en HTML ya escapado.
          (archivos.length
            ? `<tr><td style="padding:6px 12px 6px 0;color:#6B675C;vertical-align:top">Archivos</td><td style="padding:6px 0">${listaDeArchivos(archivos)}</td></tr>`
            : "") +
          `</table>` +
          (revision ? boton("Revisar en el dashboard", `${ADMIN_URL}/solicitudes`) : boton("Ver la solicitud en el panel", ligaPanelSolicitud(folio)))
      ),
    })
    if (!r.sent) logger.info(`[licitacion] correo a HETNA no enviado: ${r.reason}`)
    await pausa(600)
  }

  // 2) Cliente: confirmación con liga privada
  {
    const r = await sendEmail({
      to: email,
      subject: `[${folio}] Recibimos tu solicitud — ${SITIO}`,
      html: marco(
        "Recibimos tu solicitud",
        `<p style="margin:0 0 12px;color:#40403A">Hola${contacto.nombre ? ` ${esc(contacto.nombre)}` : ""}, tu folio es <strong>${esc(folio)}</strong>. ` +
          (porAprobar
            ? `Antes de enviarla a los talleres, un administrador de <strong>${esc(porAprobar.nombre)}</strong> tiene que aprobarla; ya le avisamos.`
            : revision
            ? `Primero revisamos que tenga lo necesario para cotizar (normalmente en menos de ${horasRevision()} horas); si falta algo te escribimos. Luego la enviamos ` +
              (abierta ? `a los talleres de la red, que te mandan propuestas durante ${DIAS_ABIERTA} días.` : `a <strong>${esc(taller!.name)}</strong> para que te cotice.`)
            : abierta
              ? `Los talleres de la red recibirán tu solicitud y te mandarán sus propuestas durante los próximos ${DIAS_ABIERTA} días.`
              : `<strong>${esc(taller!.name)}</strong> recibirá tu solicitud y te mandará su propuesta.`) +
          ` Te avisaremos por correo en cada paso.</p>` +
          `<p style="margin:0 0 12px;color:#40403A">Guarda esta liga: ahí ves en qué va tu solicitud, comparas propuestas y eliges.</p>` +
          boton("Seguir mi solicitud", liga) +
          `<p style="margin:10px 0 0;font-size:13px;color:#6B675C">¿Perdiste esta liga? Pídela otra vez en ` +
          `<a href="${STORE_URL}/mx/cotizar/recuperar" style="color:#C2560A">${STORE_URL.replace(/^https?:\/\//, "")}/mx/cotizar/recuperar</a> con este mismo correo.</p>` +
          (afiliacion ? bloqueAfiliacion({ numero: afiliacion.numero, ligaActivar: afiliacion.ligaCorreo }) : "") +
          `<hr style="border:0;border-top:1px solid #E7E4DC;margin:20px 0"/>` +
          tablaTrabajo(trabajo)
      ),
    })
    if (!r.sent) logger.info(`[licitacion] confirmación no enviada: ${r.reason}`)
    await pausa(600)
  }

  // 3) Talleres y redes: ya, o cuando HETNA la apruebe
  const avisados = detenida ? 0 : await difundirSolicitud(knex, logger, sol)

  // 4) n8n
  const n8n = process.env.N8N_QUOTE_LEAD_WEBHOOK_URL
  if (n8n) {
    try {
      await fetch(n8n, {
        method: "POST",
        headers: cabecerasN8n(),
        body: JSON.stringify({
          tipo: "solicitud_taller",
          folio,
          modo,
          taller: taller ? { nombre: taller.name, handle: taller.handle } : null,
          ...trabajo,
          ...contacto,
          liga,
        }),
      })
    } catch (e) {
      logger.warn(`[licitacion] fallo aviso n8n: ${(e as Error).message}`)
    }
  }

  logger.info(`[licitacion] ${folio} ${modo}${taller ? ` para ${taller.handle}` : ""}, ${revision ? "en revisión" : `avisos: ${avisados}`}`)
}
