// Zonas privadas (cuenta, carrito, pago, mensajes) no se rastrean: no aportan a
// Google y gastan su tiempo de rastreo en páginas que piden iniciar sesión.
//
// Cada zona va en tres reglas (exacta, con "/" y con "?"): robots.txt compara el
// INICIO de la ruta, así que "/*/cart" a secas también bloqueaba
// /mx/disenar/disenos-2d/cartera-piel y /cartelas (Search Console, 27 dic 2026).
const FILTROS_CATALOGO = ["query", "cat", "material", "maquina", "taller", "estado", "cuenta", "oficio", "licencia", "disponible", "min_price", "max_price", "sortBy"]
const ZONAS = ["user", "cart", "checkout", "mensajes", "favoritos", "login", "register", "reset-password", "sin-cuenta"]

export const PRIVADAS = [
  "/api/",
  ...ZONAS.flatMap((z) => [`/*/${z}$`, `/*/${z}/`, `/*/${z}?`]),
  "/*/taller/",
  // Search Console (21 nov 2026): de 2,068 páginas "rastreadas sin indexar",
  // ~90% eran archivos que genera el diseñador de cajas (miniaturas y DXF en
  // /disenar/cajas/archivo/...) repetidos en cada país, más las mismas
  // herramientas con medidas en la URL (?x=60&y=220...). Son combinaciones
  // infinitas: Google gastaba ahí su tiempo de rastreo en vez de leer productos
  // y talleres. La página de cada herramienta (sin parámetros) sí se rastrea.
  "/*/disenar/cajas/archivo/",
  "/*/disenar/*?",
  "/*/cotizar?",
  // Search Console (26 dic 2026): 156 mil páginas "excluidas por noindex", en
  // su mayoría combinaciones de filtros del catálogo (material × máquina ×
  // estado × búsqueda). Ya llevan noindex; con esto Google además deja de
  // gastar visitas en ellas. La pestaña (?tipo=) y su paginación (?page=) sí
  // se rastrean, igual que la lista sin filtros.
  // Son TODAS las claves de lib/hetna/explorar.ts menos tipo y page (27 dic 2026:
  // faltaban cat, taller, oficio, precio y existencia).
  ...FILTROS_CATALOGO.map((filtro) => `/*/categories?*${filtro}=`),
]
