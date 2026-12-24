// @ts-nocheck
// Modo «Curiosidad y problemas» del video diario con clips reales: seis tipos de
// gancho que despiertan curiosidad (el error caro, el peligro, el dinero, el
// rescate, el reto y la polémica) y las reglas para que el gancho sea verdad.
// Aquí sólo hay reglas puras (con pruebas); nada llama a la IA.

export const GANCHOS_CURIOSIDAD = ["error_caro", "peligro", "dinero", "rescate", "reto", "polemica"] as const

/** Lo que se le pide al guionista con cada tipo de gancho. */
export const INSTRUCCION_CURIOSIDAD: Record<string, string> = {
  error_caro: "Error caro: abre con la consecuencia de un error real y frecuente («Este error arruina la pieza completa»). Di qué se arruina, explica la causa y al final cómo evitarlo. Sin decir cuánto dinero costó.",
  peligro: "Peligro: abre con algo que nunca se debe hacer («Nunca hagas esto con una fresa»). Explica qué le pasa a la herramienta, a la pieza o a la máquina y cuál es la forma segura. Sin sangre, lesiones ni accidentes.",
  dinero: "Dinero: abre preguntando cuánto cobraría quien ve el video («¿Cuánto cobrarías por esto?»). Enseña qué cosas se toman en cuenta para cobrar (material, tiempo, herramienta, acabado). NUNCA digas un precio: la respuesta es cómo se calcula.",
  rescate: "Rescate: abre con la pieza como estaba y promete ver cómo quedó («Llegó así. Mira cómo quedó»). Cuenta el problema y el arreglo, y deja el resultado para el final. No inventes de quién era ni de dónde llegó.",
  reto: "Reto: abre con algo que muchos creen imposible o muy difícil («Dicen que esto no se puede cortar»). Muestra qué lo hace difícil y qué lo hace posible. No inventes que un cliente o una persona lo dijo o lo pidió.",
  polemica: "Polémica: abre con una comparación que divide al taller («¿Láser o plasma? Te están vendiendo mal»). Da el criterio técnico para elegir según material, espesor y acabado, sin atacar marcas ni personas.",
}

/** Gancho de respaldo de cada tipo: genérico y sin nada que comprobar. */
const RESPALDO: Record<string, { narracion: string; pantalla: string }> = {
  error_caro: { narracion: "Este error arruina la pieza completa.", pantalla: "Este error arruina la pieza" },
  peligro: { narracion: "Nunca hagas esto en tu taller.", pantalla: "Nunca hagas esto" },
  dinero: { narracion: "¿Cuánto cobrarías por un trabajo así?", pantalla: "¿Cuánto cobrarías por esto?" },
  rescate: { narracion: "Llegó así. Espera a ver cómo quedó.", pantalla: "Llegó así. Mira cómo quedó" },
  reto: { narracion: "Muchos creen que esto no se puede hacer.", pantalla: "Dicen que no se puede" },
  polemica: { narracion: "En esto ningún taller se pone de acuerdo.", pantalla: "¿Tú de qué lado estás?" },
}
const PREGUNTA: Record<string, string> = {
  error_caro: "¿Ya te pasó?", peligro: "¿Tú cómo lo haces?", dinero: "¿Tú cuánto cobrarías?",
  rescate: "¿Tú la habrías salvado?", reto: "¿Tú lo intentarías?", polemica: "¿Tú cuál prefieres?",
}

/**
 * Tipos que se pueden usar hoy. «Rescate» afirma que se ve una pieza antes y
 * después: sólo entra si el video es de ese tema y hay clips de «Antes y después».
 */
export function candidatosCuriosidad(tema?: string | null, porTema: Record<string, number> = {}): string[] {
  const hay = tema === "antes-despues" && Number(porTema["antes-despues"]) > 0
  return GANCHOS_CURIOSIDAD.filter((g) => g !== "rescate" || hay)
}

/** Reglas del guion en este modo (van en el prompt). */
export function reglasCuriosidad(porTema: Record<string, number> = {}) {
  const clips = Object.entries(porTema).filter(([, n]) => Number(n) > 0).map(([t, n]) => `${t} ${n}`).join(", ")
  return (
    "MODO CURIOSIDAD Y PROBLEMAS (manda sobre las demás reglas de estilo):\n" +
    "- Segundos 0 a 2: la falla, la chispa o el resultado que sorprende, dicho de inmediato y sin introducción.\n" +
    "- UN SOLO problema por video; no mezcles dos temas ni hagas listas.\n" +
    "- No reveles la pieza terminada ni la respuesta hasta el final: cuéntala en la penúltima escena.\n" +
    "- Última escena (máximo 14 palabras): la llamada a la acción de siempre y, al cierre, una pregunta corta que invite a opinar en los comentarios.\n" +
    "- El gancho promete SÓLO lo que el video cumple.\n" +
    "- Nada de lesiones, sangre ni accidentes; no inventes accidentes, clientes, anécdotas presentadas como reales, precios, porcentajes ni estadísticas.\n" +
    "- Los consejos de seguridad son conservadores: máquina apagada para revisar o cambiar herramienta, equipo de protección, seguir el manual; ante la duda, pedir ayuda a alguien con experiencia. Nunca sugieras quitar guardas o protecciones.\n" +
    `- El video se arma con clips del banco (${clips || "sin datos"}), escogidos por tema: no afirmes que en pantalla se ve algo específico que quizá no está.` +
    (Number(porTema["antes-despues"]) > 0 ? "" : " No hay clips de antes y después: no digas «así llegó esta pieza» ni «mira cómo quedó».")
  )
}

const NUM = "(?:cinco|diez|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|mil|miles|\\w*cientos|mill[oó]n|millones)"
const CIFRAS = new RegExp(`[$€%]|\\bpor ciento\\b|\\d[\\d.,]*\\s*(?:mil\\s+)?(?:pesos|mxn|usd|d[oó]lares|varos|millones|clientes|talleres)\\b|\\b${NUM}\\s+(?:de\\s+)?(?:pesos|d[oó]lares|clientes|talleres)\\b|\\b\\w+ de cada (?:\\d+|tres|cuatro|cinco|diez|cien)\\b`, "i")
const LESIONES = /sangre|amput|mutil|\bmuert[eo]|\bmuri[oó]|\bmat[oó](?![a-záéíóúñ])|\baccidente|\bherid[oa]|lesi[oó]n|\bcieg[oa]\b|(perdi[oó]|perder|cort[oó]|arranc\w*|vol[oó]|vuela)\s+(un|el|la|los|las|su|sus|tu|tus)\s+(dedo|mano|ojo|brazo)/i
const CLIENTE = /\b(un|una|mi|este|nuestro)\s+client[ea]\b|\bme (dijeron|trajeron|pidieron|encargaron)\b/i
const RESCATE = /\bas[ií] (nos |me )?lleg[oó]|\blleg[oó] as[ií]|\bc[oó]mo qued[oó]|\bas[ií] qued[oó]/i

/** Por qué un gancho no puede salir tal cual (null = está bien). */
export function problemaGancho(texto: string, o: { hayRescate?: boolean } = {}): string | null {
  const t = String(texto || "")
  if (CIFRAS.test(t)) return "traía un precio o una cifra sin comprobar"
  if (LESIONES.test(t)) return "hablaba de lesiones o accidentes"
  if (CLIENTE.test(t)) return "contaba un caso de cliente sin comprobar"
  if (!o.hayRescate && RESCATE.test(t)) return "prometía un antes y después sin clips de ese tema"
  return null
}

const palabras = (t: string) => String(t || "").split(/\s+/).filter(Boolean).length

/**
 * Revisa el guion en este modo SIN rechazarlo: si el gancho no pasa, entra la
 * primera apertura alternativa que sí (o el respaldo de su tipo) y queda la nota;
 * la última escena siempre cierra con una pregunta. Cambia `g` y lo regresa.
 */
export function revisarCuriosidad(g: any, porTema: Record<string, number> = {}) {
  const hayRescate = Number(porTema["antes-despues"]) > 0
  const mal = (...xs: string[]) => problemaGancho(xs.join(" · "), { hayRescate })
  // El armado usa hasta 5 escenas: si vienen más, se conserva la última (el cierre)
  if (g.escenas.length > 5) g.escenas = [...g.escenas.slice(0, 4), g.escenas[g.escenas.length - 1]]
  g.aperturas = (g.aperturas || []).filter((a: any) => !mal(a.narracion, a.pantalla))
  const notas: string[] = []
  const motivo = mal(g.escenas[0].narracion, g.gancho_pantalla)
  if (motivo) {
    const otra = g.aperturas.shift()
    const r = otra || RESPALDO[g.gancho_estilo] || RESPALDO.error_caro
    g.escenas[0] = { ...g.escenas[0], narracion: r.narracion }
    g.gancho_pantalla = r.pantalla
    if (otra) g.gancho_estilo = otra.estilo
    notas.push(`Se cambió el gancho porque ${motivo}.`)
  }
  const titulo = mal(g.titulo_seo)
  if (titulo) {
    const tema = String(g.tema || "").trim()
    g.titulo_seo = tema && !mal(tema) ? tema.charAt(0).toUpperCase() + tema.slice(1, 70) : g.gancho_pantalla
    notas.push(`Se cambió el título porque ${titulo}.`)
  }
  // El resto del guion no se toca, pero se avisa para que el dueño lo revise
  if (CIFRAS.test([g.descripcion, ...g.escenas.slice(1).map((e: any) => e.narracion)].join(" · "))) notas.push("El guion menciona precios o porcentajes: revísalos antes de publicar.")
  const u = g.escenas.length - 1
  const fin = String(g.escenas[u].narracion || "").trim()
  if (!/\?\s*$/.test(fin)) {
    const p = PREGUNTA[g.gancho_estilo] || "¿Tú qué opinas?"
    const base = palabras(fin) + palabras(p) <= 15 ? fin.replace(/[.!…\s]+$/, "") : "Entra a hetnacnc.com"
    g.escenas[u] = { ...g.escenas[u], narracion: `${base}. ${p}` }
  }
  if (notas.length) g.revision_gancho = notas.join(" ")
  return g
}
