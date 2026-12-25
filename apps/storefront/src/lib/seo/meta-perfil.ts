// Título y descripción de Google de los perfiles NO RECLAMADOS del directorio.
// Son lo que más enseña Google de HETNA (dic 2026: 1,549 apariciones y 20 clics
// en una semana, la mayoría buscando el nombre del negocio): decían «servicios,
// ubicación y cotización» a todos y la descripción era el texto crudo de sus
// redes. Ahora dicen qué hace esa empresa, reconocido en lo que ella misma
// publica; si no se reconoce nada, no se inventa.
export type PerfilSeo = { nombre: string; ciudad?: string; estado?: string; tipo: "taller" | "proveedor" | "instructor"; servicios?: string }

// En el orden en que conviene decirlas. `texto` va a media frase.
const QUE_HACE: { texto: string; patron: RegExp }[] = [
  { texto: "corte láser", patron: /(?:corte|cortamos|cortadora)[^.]{0,30}l[aá]ser|l[aá]ser[^.]{0,12}corte/i },
  { texto: "grabado láser", patron: /grabad[oa]s?[^.]{0,25}l[aá]ser|l[aá]ser[^.]{0,12}grabad/i },
  { texto: "corte plasma", patron: /plasma/i },
  { texto: "router CNC", patron: /\brouter/i },
  { texto: "maquinado CNC", patron: /maquinad|mecanizad|machining/i },
  { texto: "torno y fresado", patron: /\btorno\b.{0,40}fresad|fresad.{0,40}\btorno\b/i },
  { texto: "torno", patron: /\btorno\b|\btornead/i },
  { texto: "impresión 3D", patron: /impresi[oó]n(?:es)? (?:en )?3d|3d print|manufactura aditiva/i },
  { texto: "impresoras 3D", patron: /impresoras? 3d/i },
  { texto: "letreros", patron: /\bletreros?\b|anuncios luminosos|se[ñn]al[eé]tica/i },
  { texto: "impresión digital", patron: /impresi[oó]n digital|gran formato/i },
  { texto: "herrería", patron: /herrer[ií]a/i },
  { texto: "estructuras metálicas", patron: /estructuras? met[aá]lica/i },
  { texto: "carpintería", patron: /carpinter[ií]a/i },
  { texto: "muebles a la medida", patron: /muebles (?:a (?:la |tu )?medida|personalizados)/i },
  { texto: "moldes y troqueles", patron: /\bmoldes\b|\btroquel/i },
  { texto: "herramientas de corte", patron: /insertos|herramientas? de corte|\bfresas\b|\bbrocas\b/i },
  { texto: "cursos de CNC", patron: /curso|capacitaci[oó]n/i },
]

// Google corta la descripción en ~160 caracteres: el cierre más largo que quepa.
// Ojo: la solicitud le llega a la red HETNA, no a esta empresa (no es parte de
// HETNA); el cierre no puede prometer otra cosa.
const MAX_DESCRIPCION = 160
const CIERRES = ["Conoce qué hace y en qué zona está, y pide cotización gratis a los talleres de la red HETNA.", "Cotiza gratis con los talleres de la red HETNA."]
const recortar = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, Math.max(0, max - 1)).replace(/\s+\S*$/, "").replace(/[,;:\s]+$/, "")}…`)

const plano = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** Lo que la empresa dice que hace, en palabras cortas ("corte láser", "torno y fresado"). */
export function queHace(texto: string): string[] {
  const v = QUE_HACE.filter((q) => q.patron.test(texto)).map((q) => q.texto)
  return v.filter((x) => !(x === "torno" && v.includes("torno y fresado")) && !(x === "impresoras 3D" && v.includes("impresión 3D")))
}

const lista = (v: string[]) => (v.length > 1 ? `${v.slice(0, -1).join(", ")} y ${v[v.length - 1]}` : v[0] || "")

export function metaPerfil(p: PerfilSeo): { titulo: string; descripcion: string } {
  const hace = queHace(`${p.nombre}. ${p.servicios || ""}`)
  // «Corte CNC Tijuana en Tijuana»: si el nombre ya dice el lugar, no se repite
  const lugar = p.ciudad || p.estado || ""
  const conLugar = lugar && !plano(p.nombre).includes(plano(lugar)) ? `${p.nombre} en ${lugar}` : p.nombre
  // Google corta en ~60 caracteres: primero lo que no está ya en el nombre
  const nuevas = hace.filter((x) => !plano(p.nombre).includes(plano(x)))
  const opciones = [nuevas.slice(0, 3), nuevas.slice(0, 2), nuevas.slice(0, 1)].filter((v) => v.length).map((v) => `${conLugar}: ${lista(v)}`)
  const titulo = [...opciones, `${conLugar}: ${lugar ? "servicios y ubicación" : "qué servicios ofrece"}`, conLugar].find((t) => t.length <= 60) || p.nombre

  const donde = [...new Set([p.ciudad, p.estado].filter(Boolean))].join(", ")
  const quien = donde ? `${p.nombre} (${donde})` : p.nombre
  const crudo = (p.servicios || "").replace(/\s+/g, " ").trim()
  const que = hace.length ? lista(hace.slice(0, 5)) : recortar(crudo.replace(/[.\s]+$/, ""), MAX_DESCRIPCION - quien.length - CIERRES[1].length - 4)
  const inicio = que ? `${quien}: ${que}${/…$/.test(que) ? "" : "."}` : `${quien}.`
  const descripcion = (donde ? CIERRES : CIERRES.slice(1)).map((c) => `${inicio} ${c}`).find((d) => d.length <= MAX_DESCRIPCION) || inicio
  return { titulo: titulo.length <= 52 ? `${titulo} | HETNA` : titulo, descripcion }
}
