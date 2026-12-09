// Ronda 15: quien buscaba "fresa", "router cnc" u "hoja de mdf" recibía
// organizadores y cortadores de galletas sin que nadie le dijera que eso no se
// vende todavía. Si la búsqueda pide una de estas cosas y ningún producto la
// nombra al inicio de su título, se avisa con honestidad y se ofrece cotizar.
const NORMAL = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

const CASOS: { patron: RegExp; inicio: RegExp; que: string }[] = [
  { patron: /\b(fresas?|brocas?|cortadores? (de )?(carburo|router)|end ?mill)\b/, inicio: /^(fresa|broca|cortador (de )?(carburo|router))/, que: "fresas ni herramienta de corte" },
  { patron: /\b(router|laser|plasma|maquina)s? cnc\b|\bmaquinas?\b/, inicio: /^(router|laser|plasma|maquina)/, que: "máquinas CNC" },
  { patron: /\b(hojas?|placas?|laminas?|tableros?) (de )?(mdf|acrilico|triplay|melamina)\b|\b(mdf|acrilico|triplay) (en )?hojas?\b/, inicio: /^(hoja|placa|lamina|tablero)/, que: "material en hoja (MDF, acrílico o triplay)" },
]

export function sinVenta(consulta: string, titulos: string[]): string | null {
  const q = NORMAL(consulta || "")
  if (q.length < 3) return null
  const caso = CASOS.find((c) => c.patron.test(q))
  if (!caso) return null
  if (titulos.some((t) => caso.inicio.test(NORMAL(t)))) return null
  return caso.que
}
