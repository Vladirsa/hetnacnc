// Qué oferta emergente va en cada página (components/hetna/OfertasEmergentes).
// Ofertas REALES de HETNA; si cambia una (monto, cupo, plazos), cámbiala aquí.
import { temporadaActiva } from "./ofertas-temporada"

// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/ofertas-emergentes.test.ts`
export type Oferta = {
  clave: string
  rutas: RegExp
  etiqueta: string
  titulo: string
  texto: string
  nota?: string
  codigo?: string
  boton: string
  liga: string
}

const ALTA_COTIZADOR = "/mx/register?volver=%2Fapi%2Fapp%2Fentrar-cotizador"

export const OFERTAS: Oferta[] = [
  {
    clave: "fundadores",
    // /talleres/unete y /talleres/fundadores ya traen esta oferta en una franja
    // naranja y la ventana tapaba la tabla de precios (prueba 3 con 20
    // celulares, dic 2026): ahí no sale ninguna (ver NUNCA).
    rutas: /^\/(sell-in-mexico|anunciate|latinoamerica|trabajos|distribuidores)(\/|$)/,
    etiqueta: "Talleres fundadores",
    titulo: "3 meses del plan Pro gratis",
    texto: "Y después el plan Taller a $299 al mes congelado de por vida, con la insignia de Taller fundador para siempre.",
    nota: "Cupo limitado a los primeros 30 talleres verificados.",
    boton: "Quiero mi lugar",
    liga: "/mx/talleres/fundadores",
  },
  {
    clave: "cotizador",
    // Sólo donde el visitante es un taller (calculadora de costos). En las
    // herramientas gratis (CAM, G-code, programas) la usa cualquiera y la
    // ventana estorbaba (prueba 2 con 20 celulares, dic 2026).
    // Ronda 6 (dic 2026): en /calculadora-cnc salía a media captura y se
    // tragaba el toque de la máquina; ahí ya no sale (ver NUNCA).
    rutas: /^\/cotizador(\/|$)/,
    etiqueta: "Para talleres CNC",
    titulo: "Prueba el Cotizador 14 días gratis",
    texto: "Mete tus costos una vez y cada cotización sale en 2 minutos, en PDF con tu logo y lista para mandar por WhatsApp.",
    nota: "Sin tarjeta. Después puedes seguir en el plan Gratis.",
    boton: "Empezar gratis",
    liga: ALTA_COTIZADOR,
  },
  {
    clave: "estudio3d",
    // Ronda 6: en /disenar tapaba los chips (Letreros, Cajas) y no abría la
    // herramienta. Las herramientas no llevan ventana (ver NUNCA).
    rutas: /^\/(escaneos|modelos-3d)(\/|$)/,
    etiqueta: "HETNA 3D Studio",
    titulo: "De una foto a un modelo 3D",
    texto: "Sube la foto de una figura o pieza y la IA arma el modelo en 3 a 5 minutos, listo en STL para imprimir o maquinar.",
    nota: "La primera conversión de cada mes es gratis.",
    boton: "Probar gratis",
    liga: "/mx/disenar/imagen-a-3d",
  },
  {
    clave: "bienvenida",
    rutas: /^\/(products|categories|collections|tienda|c|novedades|favoritos|planos)(\/|$)/,
    etiqueta: "Primera compra",
    titulo: "$100 de descuento",
    texto: "En tu primera compra en HETNA CNC, en compras de $800 o más en productos. Pago protegido con Mercado Pago o PayPal.",
    nota: "Escribe el código al pagar. Uno por cuenta.",
    codigo: "BIENVENIDA",
    boton: "Seguir comprando",
    liga: "",
  },
  {
    clave: "cotizar",
    rutas: /^\/?$|^\/(talleres|servicios|fabricacion|maquinas|cnc|aprendizaje-cnc|foro-cnc)(\/|$)/,
    etiqueta: "Piezas a la medida",
    titulo: "Cotiza tu pieza gratis",
    texto: "Publica tu plano, foto o medidas y recibe propuestas de talleres CNC de tu zona. Comparas y eliges; tú no pagas comisión.",
    nota: "Corte láser, router, plasma, torno, fresado e impresión 3D.",
    boton: "Pedir cotización",
    liga: "/mx/cotizar",
  },
]

// servicios/cotizador-cnc: la página ya vende el Cotizador; su ventana "Prueba el
// Cotizador 14 días" encima de ella sólo estorbaba (prueba con 20 celulares, dic 2026).
// Páginas de ayuda, legales y de vendedor: quien llega ahí está leyendo o
// resolviendo algo; la ventana tapaba el texto (prueba 3, dic 2026).
const NUNCA = new RegExp(
  "^/(" +
    [
      "cart", "checkout", "user", "login", "register", "activar", "forgot-password", "reset-password",
      "order", "orders", "panel", "seller", "sellers", "vendedor", "dashboard", "eliminar-cuenta", "r/", "api/",
      "mensajes", "chat-taller", "opinion", "sin-cuenta",
      "servicios/cotizador-cnc(/|$)", "servicios/envios-hetna",
      // Ronda 4 (dic 2026): salía al bajar en /talleres y en la ficha de
      // producto, y tapaba el aviso «Agregado» después de agregar al carrito.
      "talleres(/|$)", "products(/|$)",
      "ayuda", "preguntas-frecuentes", "faq", "contacto", "devoluciones", "envios", "formas-de-pago",
      "aviso-de-privacidad", "privacidad", "terminos", "quienes-somos", "reclamaciones", "rastrear",
      "licencias-disenos",
      // Herramientas: quien está capturando no debe ver una ventana encima (ronda 6).
      "calculadora-cnc", "cotizar", "disenar", "cam(/|$)", "herramientas-cnc",
    ].join("|") +
    ")"
)
// Categorías de servicios para empresas: ahí no va la oferta de temporada
// (regalos de Navidad en Maquila o Maquinado, prueba 3, dic 2026) ni el
// descuento de tienda; va la de cotizar una pieza.
const CATEGORIAS_SERVICIO =
  /^\/categories\/(maquila|produccion[a-z0-9-]*|maquinado[a-z0-9-]*|torneado[a-z0-9-]*|fresado[a-z0-9-]*|corte-(laser|plasma|agua|router)[a-z0-9-]*|router-cnc|impresion-3d|prototipado|programacion-cam|diseno-2d-3d|inyeccion[a-z0-9-]*|soldadura[a-z0-9-]*|doblez[a-z0-9-]*)(\/|$)/
export const DIAS = 7
export const CLAVE_VISTO = (c: string) => `hetna_oferta_${c}`
export const CLAVE_SESION = "hetna_oferta_sesion"
/** sessionStorage: cuándo se agregó algo al carrito (lo pone avisoAgregado). */
export const CLAVE_AGREGADO = "hetna_agregado_en"
export const ESPERA_TRAS_AGREGAR_MS = 15000

/** ¿Se agregó algo al carrito hace menos de 15 s? Ahí no sale ninguna oferta. */
export function agregadoReciente(marca: string | number | null | undefined, ahora = Date.now()): boolean {
  const t = Number(marca || 0)
  return t > 0 && ahora - t >= 0 && ahora - t < ESPERA_TRAS_AGREGAR_MS
}

/** "/mx/products/abc" → { pais: "mx", ruta: "/products/abc" } */
export function separarRuta(pathname: string) {
  const m = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname || "")
  return m ? { pais: m[1], ruta: m[2] || "/" } : { pais: "", ruta: pathname || "/" }
}

// En temporada (lib/hetna/ofertas-temporada), estas páginas muestran la de la fecha
const RUTAS_TEMPORADA = /^\/?$|^\/(products|categories|collections|tienda|c|novedades|favoritos)(\/|$)/

/** ¿La URL trae una búsqueda? ("?query=…" o "?q=…"). Con búsqueda no sale ninguna:
 *  la ventana tapaba los resultados (prueba 3, dic 2026). */
export function hayBusqueda(search = ""): boolean {
  const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  return !!((p.get("query") || "").trim() || (p.get("q") || "").trim())
}

/** La oferta que va en esta página (o null). Temporada de su país primero; si no, la de la sección (sólo /mx). */
export function ofertaPara(pathname: string, hoy = new Date(), search = ""): Oferta | null {
  const { pais, ruta } = separarRuta(pathname)
  if (!pais || NUNCA.test(ruta) || hayBusqueda(search)) return null
  // Categorías para empresas (maquila, maquinado…): la ventana se comía el
  // toque en las preguntas frecuentes (ronda 4); ahí no sale ninguna.
  if (CATEGORIAS_SERVICIO.test(ruta)) return null
  if (RUTAS_TEMPORADA.test(ruta)) {
    const t = temporadaActiva(pais, hoy)
    if (t)
      return {
        clave: `temporada_${pais}_${t.clave}_${hoy.getFullYear()}`,
        rutas: RUTAS_TEMPORADA,
        etiqueta: "De temporada",
        titulo: t.titulo,
        texto: t.texto,
        nota: "¿No encuentras lo que buscas? Cotiza gratis una pieza a la medida con talleres de tu zona.",
        boton: t.busqueda ? "Ver ideas" : "Cotizar mi pieza",
        liga: t.busqueda ? `/${pais}/categories?query=${encodeURIComponent(t.busqueda)}` : `/${pais}/cotizar`,
      }
  }
  if (pais !== "mx") return null
  return OFERTAS.find((o) => o.rutas.test(ruta)) || null
}

