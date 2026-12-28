// Textos para subir los videos cortos:
//   node textos-cortos.js <martes del corto 1, AAAA-MM-DD> [desde qué número] > cortos-textos.md
// Con «nombres» al final sólo saca la lista de archivos.
const G = { ...require("./guiones/cortos.js"), ...require("./guiones/cortos-laser-plasma.js"), ...require("./guiones/cortos-carpinteria.js") }
const inicio = process.argv[2]
const desde = Number(process.argv[3]) || 1

// Orden de publicación y el video largo que conviene ligar en «Video relacionado».
const ORDEN = [
  ["caja-rosas", "05-cajas"], ["licitaciones", "43-licitaciones"], ["portarretrato", "04-corazon-nombres"],
  ["calculadora", "03-calculadora"], ["posavasos", "02-letreros"], ["imagen-3d", "32-relieve"],
  ["marcalugares", "08-llaveros"], ["vectorizador", "09-vectorizador"], ["numero-xv", "02-letreros"],
  ["cotizador", "30-app-cotizador"], ["servilleteros", "08-llaveros"], ["modelos-3d", "38-modelos-3d"],
  ["cruz", "02-letreros"], ["disenar", "01-que-usar"], ["placa", "02-letreros"],
  ["relieve", "32-relieve"], ["tabla-quesos", "13-cam-2d"], ["mapa", "34-multicapa"],
  ["caja-bisagra", "05-cajas"], ["maceta-lamina", "29-desarrollo-lamina"], ["soporte-celular", "12-rompecabezas"],
  ["cajonera", "05-cajas"], ["celosia-foto", "22-celosias"], ["calendario", "14-relojes"],
  ["caja-curva", "05-cajas"], ["voronoi", "22-celosias"], ["laberinto", "12-rompecabezas"],
  ["incrustaciones", "13-cam-2d"], ["mandalas", "34-multicapa"], ["reloj-palabras", "14-relojes"],
  ["closet", "18-muebles"], ["librero", "26-planos-muebles"], ["mueble-tv", "18-muebles"],
  ["molduras", "32-relieve"], ["costillas", "22-celosias"],
]
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const FABRICA = ["caja-rosas", "portarretrato", "posavasos", "marcalugares", "numero-xv", "servilleteros", "cruz", "placa", "tabla-quesos", "mapa", "modelos-3d", ...Object.keys(require("./guiones/cortos-laser-plasma.js")).map((k) => k.replace("corto-", "")), "closet", "librero", "mueble-tv", "molduras", "costillas"]

const faltan = Object.keys(G).filter((k) => !ORDEN.some(([o]) => "corto-" + o === k))
if (faltan.length || !inicio) throw new Error(faltan.length ? "sin orden: " + faltan : "falta la fecha de inicio")

const fecha = (i) => {
  const d = new Date(inicio + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + Math.floor(i / 3) * 7 + (i % 3) * 2) // martes, jueves y sábado
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`
}
const filas = ORDEN.map(([id, largo], i) => ({ id, largo, dia: fecha(i), n: String(i + 1).padStart(2, "0"), ...G["corto-" + id] })).slice(desde - 1)
if (process.argv.includes("nombres")) return filas.forEach((x) => console.log(x.id, `corto-${x.n}-${x.id}`))

console.log(`# Videos cortos: textos listos para copiar

Sirven igual en YouTube Shorts, Facebook, Instagram, TikTok y estados de WhatsApp.

- En YouTube los enlaces de la descripción de un corto no se pueden tocar. En «Video relacionado» elige el video largo que va en la tabla; si todavía no sale, agrégalo después.
- La portada (\`.jpg\`) es para Facebook, Instagram y TikTok.
- La música es propia, hecha para estos videos.

| # | Día | Archivo | Video relacionado |
|---|---|---|---|
${filas.map((x) => `| ${x.n} | ${x.dia} | \`corto-${x.n}-${x.id}.mp4\` | \`${x.largo}\` |`).join("\n")}`)
for (const x of filas) {
  const e = x.video.etiquetas.split(",").slice(0, 4).map((t) => "#" + t.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ""))
  console.log(`
## ${x.n}. ${x.video.titulo}

**Título:** ${x.video.titulo}

**Descripción:**

${x.escenas.map((s) => s.voz).join(" ")}
${x.video.nota ? "\n" + x.video.nota + "\n" : ""}${FABRICA.includes(x.id) ? "\nHaz primero una pieza de prueba con tu material y tu máquina.\n" : ""}
https://hetnacnc.com/mx/${x.ruta.includes("modo=") ? x.ruta : x.ruta.split("?")[0]}

${[...new Set(e)].join(" ")}

**Etiquetas:** ${x.video.etiquetas}`)
}
