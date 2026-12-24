// Datos INVENTADOS para grabar el panel del taller en local (`cd apps/vendor && bun run dev`).
// Nada sale a internet ni toca la tienda: todas las respuestas del servidor son de aquí.
const BASE = "http://localhost:7001/seller"
const dia = (n) => new Date(Date.now() + n * 864e5).toISOString()

const seller = {
  id: "sel_ejemplo", name: "Taller Ejemplo", handle: "taller-ejemplo", status: "open", currency_code: "mxn",
  email: "taller@ejemplo.com", logo: null, banner: null, metadata: {}, created_at: dia(-40),
}
const miembro = { id: "mem_1", seller_id: seller.id, is_owner: true, role_id: "admin", seller, member: { id: "m1", first_name: "Taller", last_name: "Ejemplo", email: "taller@ejemplo.com", locale: "es" } }

const solicitudes = [
  {
    id: "s1", folio: "EJEMPLO-01", estado: "abierta", tipo: "fabricacion", modalidad: "abierta", para_mi: true, cierra_en: dia(4), etapa: null,
    propuestas_recibidas: 1, mi_propuesta: null, mi_respuesta: null, eleccion: null, reputacion_cliente: null, preguntas: [],
    trabajo: { servicio: "Corte láser", material: "Acrílico 3 mm", cantidad: "50", ciudad: "Puebla", estado_mx: "Puebla", descripcion: "Llaveros redondos de 5 cm con el logo de un restaurante. Una sola tinta grabada.", archivos: [{ nombre: "llavero.dxf" }] },
  },
  {
    id: "s2", folio: "EJEMPLO-02", estado: "abierta", tipo: "fabricacion", modalidad: "abierta", para_mi: false, cierra_en: dia(6), etapa: null,
    propuestas_recibidas: 0, mi_propuesta: null, mi_respuesta: null, eleccion: null, reputacion_cliente: null, preguntas: [],
    trabajo: { servicio: "Corte CNC", material: "MDF 15 mm", cantidad: "12", ciudad: "Querétaro", estado_mx: "Querétaro", descripcion: "Exhibidores de mostrador, armados sin pintar." },
  },
]

// Referencias reales de packages/api/src/lib/mis-precios.ts (sugeridos), sin ajustes del dueño
const s = (familia, nombre, con, m2) => ({ familia, nombre, con, m2 })
const precios = {
  tarifas: {}, servicios: ["Corte láser", "Corte CNC"], diseno: {},
  procesos_corte: ["Corte láser", "Corte CNC", "Corte plasma"], procesos_3d: ["Maquinado CNC", "Torno CNC", "Impresión 3D"],
  sugeridos: {
    "Corte láser": [s("mdf", "MDF", "MDF 3 mm", 310), s("madera", "Madera / triplay", "Triplay 6 mm", 580), s("acrilico", "Acrílico", "Acrílico 3 mm", 1760)],
    "Corte CNC": [s("mdf", "MDF", "MDF 6 mm", 340), s("madera", "Madera / triplay", "Triplay 12 mm", 650), s("melamina", "Melamina", "Melamina 16 mm", 690), s("acrilico", "Acrílico", "Acrílico 6 mm", 3140)],
    "Corte plasma": [s("acero", "Acero", 'Acero 3 mm (1/8")', 1430), s("inox", "Acero inoxidable", "Inoxidable 3 mm", 3870)],
  },
}

const cotizaciones = { app: true, moneda: "MXN", taller: { nombre: "Taller Ejemplo" }, ultimas: [] }

const mov = (n, productos, estado, estado_nombre, extra) => {
  const comision = productos * 0.01, cargo = Math.round((productos * 0.0406 + 4.64) * 100) / 100
  return { order_id: "o" + n, display_id: n, moneda: "MXN", productos, envio: 0, comision, cargo_procesador: cargo, procesador: "mercadopago", neto: Math.round((productos - comision - cargo) * 100) / 100, digital: false, estado, estado_nombre, creado: dia(-12 + (n % 10)), ...extra }
}
const movimientos = [
  mov(103, 1200, "pendiente", "Pendiente", {}),
  mov(102, 850, "disponible", "Disponible", { entregado_en: dia(-5), disponible_en: dia(-1) }),
  mov(101, 640, "pagado", "Pagado", { entregado_en: dia(-10), disponible_en: dia(-7), pagado_en: dia(-3), pago_referencia: "EJEMPLO" }),
]
const neto = (e) => movimientos.filter((m) => m.estado === e).reduce((a, m) => a + m.neto, 0)
const saldo = { dias_liberacion: 3, resumen: { MXN: { pendiente: neto("pendiente"), disponible: neto("disponible"), pagado: neto("pagado") } }, movimientos }

const publicar = {
  fondo_blanco: false, fondo_revisar: true,
  categorias: [
    { id: "c1", nombre: "Fresas y brocas", ruta: "Herramientas › Fresas y brocas" },
    { id: "c2", nombre: "Letreros", ruta: "Productos terminados › Letreros" },
    { id: "c3", nombre: "Llaveros", ruta: "Productos terminados › Llaveros" },
    { id: "c4", nombre: "Relojes", ruta: "Productos terminados › Relojes" },
  ],
}

const RESPUESTAS = {
  "GET /vendor/members/me": { seller_member: miembro, member: miembro.member },
  "GET /vendor/sellers": { seller_members: [miembro], count: 1 },
  "GET /vendor/feature-flags": { feature_flags: {} },
  "GET /vendor/sellers/me": { seller },
  "GET /vendor/hetna-solicitudes": {
    solicitudes, cupo: { plan: "taller", nombre: "Taller", limite: 5, quedan: 5 },
    cobro_taller: { mercadopago: true, paypal: false, comision_pct: 1, comision_hasta: "2027-02-28T06:00:00Z", comision_despues: 5 }, filtro_clientes: { minimo: 0, nuevos: true, ocultas: 0 },
  },
  "POST /vendor/hetna-solicitudes/s1/propuesta": { ok: true },
  "GET /vendor/hetna-mis-precios": precios,
  "GET /vendor/hetna-cotizaciones": cotizaciones,
  "GET /vendor/hetna-saldo": saldo,
  "GET /vendor/hetna-publicar": publicar,
  "GET /vendor/hetna-requisitos": { exento: true, listo: true, terminos: { ok: true }, tarjeta: { ok: true } },
  "GET /vendor/hetna-alta": { puede_publicar: true },
  "POST /vendor/hetna-publicar": { handle: "ejemplo" },
  "POST /vendor/hetna-publicar/revisar-foto": { blanco: true },
}

/** Responde todo /vendor con los datos de arriba; lo que no conoce, vacío. */
async function datos(contexto) {
  await contexto.route((u) => u.hostname === "localhost" && /^\/(vendor|auth|store)(\/|$)/.test(u.pathname), async (r) => {
    const req = r.request(), ruta = new URL(req.url()).pathname, llave = `${req.method()} ${ruta}`
    let cuerpo = RESPUESTAS[llave]
    if (llave === "POST /vendor/hetna-solicitudes/s1/propuesta") {
      const f = req.postDataJSON()
      solicitudes[0].mi_propuesta = { ...f, precio: Number(f.precio), dias: Number(f.dias), estado: "enviada", version: 1, adjuntos: [] }
      solicitudes[0].propuestas_recibidas = 2
    }
    if (llave === "POST /vendor/hetna-mis-precios") {
      const f = req.postDataJSON()
      cuerpo = { ok: true, tarifas: f.tarifas, diseno: f.diseno }
    }
    if (llave === "POST /vendor/hetna-cotizaciones") {
      const f = req.postDataJSON()
      const total = f.partidas.reduce((a, p) => a + p.cantidad * p.precio, 0) * (f.iva ? 1 + f.iva_pct / 100 : 1)
      cuerpo = { folio: "COT-001", total, anticipo: (total * f.anticipo_pct) / 100, liga: "https://hetnacnc.com/c/ejemplo", whatsapp: "https://wa.me/" }
    }
    if (llave === "POST /vendor/uploads") cuerpo = { files: [{ url: "data:image/png;base64," + require("fs").readFileSync(`${process.env.EJEMPLOS}/producto.png`).toString("base64") }] }
    await r.fulfill({
      status: 200, contentType: "application/json", body: JSON.stringify(cuerpo || {}),
      headers: { "access-control-allow-origin": "http://localhost:7001", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type, x-seller-id, authorization, x-publishable-api-key", "access-control-allow-methods": "*" },
    })
  })
}

module.exports = { BASE, datos }
