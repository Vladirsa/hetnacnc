// @ts-nocheck
// Lo que el dueño escoge para los videos de niños: voz, personaje, lugar y temas.
// Se guarda en la config del Estudio (clave «ninos») y cada video usa lo que esté puesto al empezar.
import { LUGARES } from "./tuki"

// Voces de MiniMax (fal). El tono sube en semitonos: así suenan a caricatura
export const VOCES_NINOS = {
  robotito: { nombre: "Robotito (aguda y alegre)", voice_id: "Decent_Boy", pitch: 3, emotion: "happy" },
  nino: { nombre: "Niño", voice_id: "Decent_Boy", pitch: 0, emotion: "happy" },
  nina: { nombre: "Niña alegre", voice_id: "Lively_Girl", pitch: 1, emotion: "happy" },
  chispa: { nombre: "Chispa (muy animada)", voice_id: "Exuberant_Girl", pitch: 2, emotion: "happy" },
  amigo: { nombre: "Amigo joven", voice_id: "Casual_Guy", pitch: 1, emotion: "happy" },
  estudio: { nombre: "La voz de los videos de HETNA (adulto)" },
}

export const PERSONAJES_NINOS = {
  tuki: { nombre: "Tuki", que: "un robot pequeño y curioso", etiqueta: "Tuki, el robot", genero: "m" },
  mila: { nombre: "Mila", que: "una gatita exploradora, valiente y muy preguntona", etiqueta: "Mila, la gatita", genero: "f" },
  rocco: { nombre: "Rocco", que: "un dinosaurio pequeño, bromista y despistado", etiqueta: "Rocco, el dinosaurio", genero: "m" },
}
// Tienen que ser los mismos nombres que en assets/tuki/anim.js (lo revisa una prueba)
export const COLORES_NINOS = { original: "Su color", azul: "Azul", morado: "Morado", rosa: "Rosa", verde: "Verde", rojo: "Rojo", naranja: "Naranja" }
export const ACCESORIOS_NINOS = { ninguno: "Nada", lentes: "Lentes", gorra: "Gorra", mono: "Moño", capa: "Capa", audifonos: "Audífonos" }
export const NOMBRES_LUGAR = {
  laboratorio: "Laboratorio", puerto: "Puerto", ciudad: "Ciudad", campo: "Campo", fabrica: "Fábrica", cocina: "Cocina", espacio: "Espacio", bajo_agua: "Bajo el agua", parque: "Parque de diversiones",
  selva: "Selva", escuela: "Escuela", castillo: "Castillo", playa: "Playa", recamara: "Recámara",
}

export const TOPE_MES = 25 // USD al mes; alcanza para uno diario
export const MAX_TEMAS = 60
export const TEMAS_INICIALES = [
  "¿Qué pasaría si la Luna desapareciera?", "¿Un T. rex corría más rápido que tú?", "¿Por qué flota un barco de acero?", "¿Cómo haces popó en el espacio?",
  "¿Por qué no te caes en la montaña rusa?", "¿Qué pasa cuando le jalas al baño?", "¿Cómo sabe el celular dónde estás?", "¿Por qué te duele la cabeza con el helado?",
  "¿Qué hay adentro de un volcán?", "¿Por qué los puentes tienen triángulos?", "¿Cómo se sostiene un avión en el aire?", "¿Cómo pelea tu cuerpo contra los gérmenes?",
  "¿Existen los extraterrestres?", "¿Por qué a veces se ve la Luna de día?", "¿Por qué los gatos caen parados?", "¿Cómo hacen miel las abejas?",
]

const uno = (x: any, lista: any, def: string) => (typeof x === "string" && Object.hasOwn(lista, x) ? x : def)

/** Limpia la lista de temas: sin vacíos ni repetidos. Pura. */
export function limpiarTemas(x: any): string[] {
  const vistos = new Set<string>()
  return (Array.isArray(x) ? x : [])
    .map((t: any) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, 120))
    .filter((t: string) => t.length > 3 && !vistos.has(t.toLowerCase()) && vistos.add(t.toLowerCase()))
    .slice(0, MAX_TEMAS)
}

/** Lo guardado, siempre completo y con valores que existen. Pura. */
export function cfgNinos(v: any) {
  return {
    voz: uno(v?.voz, VOCES_NINOS, "robotito"),
    personaje: uno(v?.personaje, PERSONAJES_NINOS, "tuki"),
    color: uno(v?.color, COLORES_NINOS, "original"),
    accesorio: uno(v?.accesorio, ACCESORIOS_NINOS, "ninguno"),
    lugar: LUGARES.includes(v?.lugar) ? v.lugar : "auto",
    diario: v?.diario === true,
    tope: Number(v?.tope) >= 1 ? Math.min(500, Math.round(Number(v.tope))) : TOPE_MES,
    temas: Array.isArray(v?.temas) ? limpiarTemas(v.temas) : TEMAS_INICIALES,
  }
}

const lista = (o: any) => Object.entries(o).map(([id, x]: any) => ({ id, nombre: x.etiqueta || x.nombre || x }))
/** Config y catálogo para el panel. */
export const panelNinos = (v: any) => ({
  ...cfgNinos(v),
  opciones: { voces: lista(VOCES_NINOS), personajes: lista(PERSONAJES_NINOS), colores: lista(COLORES_NINOS), accesorios: lista(ACCESORIOS_NINOS), lugares: [{ id: "auto", nombre: "La IA elige" }, ...lista(NOMBRES_LUGAR)] },
})

/** Une lo guardado con el cambio; temas null = volver a los iniciales. Pura. */
export function cambiarNinos(antes: any, cambio: any) {
  const c: any = {}
  for (const k of ["voz", "personaje", "color", "accesorio", "lugar", "temas", "diario", "tope"]) if (cambio?.[k] !== undefined) c[k] = cambio[k]
  return cfgNinos({ ...(antes || {}), ...c })
}

/** Ajustes de voz para MiniMax; null = la voz del Estudio. Pura. */
export function vozNinos(id: string) {
  const { voice_id, pitch, emotion } = (VOCES_NINOS[id] || {}) as any
  return voice_id ? { voice_id, pitch, emotion } : null
}

/** Una frase corta con la voz escogida (menos de 0.01 USD). */
export async function probarVozNinos(cfg: any) {
  const v = vozNinos(cfg.voz)
  if (!v) throw new Error("Esa es la voz de los videos de HETNA: ya la conoces. Escoge otra para probarla.")
  const p = PERSONAJES_NINOS[cfg.personaje]
  const r = await require("./estudio").vozEscena(`¡Hola! Soy ${p.nombre}. ¿Listo para resolver un misterio conmigo?`, v.voice_id, 1, v)
  return { url: r.url, costo: r.costo }
}
