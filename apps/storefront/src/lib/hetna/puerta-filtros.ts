// Puerta para robots en los filtros del catálogo (30 dic 2026).
//
// El 29-30 dic un robot pidió /xx/categories?… 768 mil veces en 19 horas, desde
// 554 mil direcciones distintas y con nombre de Chrome: combinaciones sin fin de
// material × máquina × cuenta. Cada una arma una página completa, así que la
// tienda se quedó atorada y los clientes veían 500, 504 y 525. No hace caso de
// robots.txt y, con tantas direcciones, bloquear por IP no sirve.
//
// Lo que sí lo distingue: llega DIRECTO a una combinación de 2 o más filtros, sin
// ninguna galleta. Una persona combina filtros con clics, o sea que ya abrió una
// página (el navegador le puso _medusa_cache_id) y navega por dentro (cabecera rsc).
// Si alguien abre en frío una liga compartida con varios filtros, ve «Abriendo el
// catálogo…» un instante: la página pone la galleta y se recarga sola.
//
// Responde 403 y no 200 a propósito: nginx guarda copia de los 200 y le daría esta
// página también a quien ya pasó. Google no pierde nada: esas combinaciones ya
// llevan noindex y están cerradas en robots.txt.

export const GALLETA_PASO = "hetna_paso"

const RUTA = /^\/(?:[a-z]{2}\/)?categories\/?$/i
const FILTROS = ["cat", "material", "maquina", "taller", "estado", "cuenta", "oficio", "licencia", "disponible", "min_price", "max_price"]

/** Cuántos valores de filtro trae la dirección (material=mdf,pino cuenta 2). */
export const cuantosFiltros = (sp: URLSearchParams) =>
  FILTROS.reduce((n, f) => n + sp.getAll(f).join(",").split(",").filter((v) => v.trim()).length, 0)

type Visita = { metodo: string; ruta: string; busqueda: URLSearchParams; rsc: boolean; conocida: boolean }

/** ¿Es una combinación de filtros pedida en frío, sin haber pisado el sitio? */
export const pideFiltrosEnFrio = (v: Visita) =>
  (v.metodo === "GET" || v.metodo === "HEAD") && !v.rsc && !v.conocida && RUTA.test(v.ruta) && cuantosFiltros(v.busqueda) >= 2

/** Página mínima. No lleva nada de la dirección: así no hay forma de colarle código. */
export const PAGINA_PASO = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Abriendo el catálogo… | HETNA CNC</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;font:600 18px system-ui,sans-serif;color:#142033;background:#fff}a{color:#B34D07}</style></head><body><p id="t">Abriendo el catálogo…</p><a href="/mx/categories">Ver todo el catálogo</a><script>if(document.cookie.indexOf("${GALLETA_PASO}=1")<0){document.cookie="${GALLETA_PASO}=1;path=/;max-age=86400;samesite=lax";if(document.cookie.indexOf("${GALLETA_PASO}=1")>=0)location.reload();else document.getElementById("t").textContent="Activa las cookies para usar los filtros."}</script></body></html>`
