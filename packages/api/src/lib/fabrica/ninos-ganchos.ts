// Seis maneras de arrancar un video para niños. Se turnan para que no todos empiecen
// igual. Ninguna engaña: lo que el gancho pregunta, el video lo contesta.
export const GANCHOS: Record<string, string> = {
  imposible: "pregunta de algo que parece imposible (ejemplo: «¿Cómo flota algo tan pesado como un barco?»)",
  reto: "reto para el niño (ejemplo: «Tienes cinco segundos: ¿cuál crees que se hunde?»)",
  adivina: "adivinanza sobre la cosa principal sin nombrarla (ejemplo: «Tengo rayas y duermo de pie. ¿Quién soy?»)",
  verdad: "¿verdad o mentira? sobre un dato del video (ejemplo: «Los gatos siempre caen de pie. ¿Verdad o mentira?»)",
  pasaria: "¿qué pasaría si…? (ejemplo: «¿Qué pasaría si mañana no hubiera Luna?»)",
  error: "el personaje dice algo equivocado y duda enseguida (ejemplo: «Las abejas hacen miel con azúcar… ¿o no?»)",
}
export const TIPOS_GANCHO = Object.keys(GANCHOS)

/** El que sigue después del último usado. Pura. */
export const ganchoQueToca = (ultimo?: string, saltos = 1) => TIPOS_GANCHO[(TIPOS_GANCHO.indexOf(ultimo || "") + saltos) % TIPOS_GANCHO.length]

/** Texto del gancho: una línea, sin comillas, máximo 90 letras. Pura. */
export const textoGancho = (s: any) => {
  const t = String(s || "").replace(/[{}\\«»"]/g, "").replace(/\s+/g, " ").trim()
  return t.length <= 90 ? t : t.slice(0, 91).replace(/\s+\S*$/, "")
}
