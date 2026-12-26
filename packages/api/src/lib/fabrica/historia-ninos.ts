// @ts-nocheck
// Modo niños (8 a 12 años) de las historias largas: 4 a 6 minutos, dibujo tipo
// caricatura, siempre el mismo personaje, un reto con pausa para pensar y la
// respuesta al final. Usa el motor de historia.ts con otro guion, estilo y cierre.
//
// Es para un canal APARTE: no menciona HETNA, no vende y nunca entra al Social
// Hub (ese canal publica todo como «no es para niños»). Se descarga y se sube a mano.
import { S, limpio, obj, validarHistoria } from "./historia"

export const MIN_PALABRAS_NINOS = 600
export const MINIMO_SEG_NINOS = 210
export const RETO_SEG = 6

// Personaje propio: la descripción va igual en cada imagen para que siempre se parezca
export const PERSONAJE = {
  nombre: "Tuki",
  dibujo: "Tuki, a small friendly round robot with a matte turquoise body, one large orange hexagonal ring around its face, two big round white eyes, short arms and yellow boots",
}
export const ESTILO_NINOS =
  "Bright colorful cartoon illustration for a kids educational show, clean thick outlines, simple shapes, cheerful daylight, friendly mood, original character design. No text, no letters, no logos, no watermarks."

export const ESQUEMA_NINOS = obj({
  tema: S("tema en 5 a 10 palabras"),
  titulo_seo: S("título en forma de pregunta que un niño haría, máximo 70 caracteres, que el video sí responde"),
  miniatura: S("texto de la miniatura: 2 a 4 palabras, distinto del título"),
  descripcion: S("2 líneas que cuentan el misterio sin dar la respuesta. Sin ligas ni ofertas"),
  hashtags: { type: "array", items: S("sin #") },
  partes: {
    type: "array",
    description: "de 4 a 5 partes",
    items: obj({
      nombre: S("nombre corto y divertido de la parte, máximo 40 caracteres"),
      escenas: {
        type: "array",
        description: "de 7 a 10 escenas",
        items: obj({
          narracion: S("lo que dice la voz: 1 o 2 frases cortas, de 14 a 24 palabras en total"),
          imagen: S("EN INGLÉS: lo que se ve mientras se dice esa frase (sujeto, acción, lugar). Si sale el robot, llámalo Tuki. Sin letras, sin niños ni personas reales"),
          personaje: { type: "boolean", description: "true si Tuki aparece en la imagen" },
          reto: { type: "boolean", description: "true SÓLO en la escena que hace la pregunta del reto; una en todo el guion" },
        }),
      },
    }),
  },
})

export const SISTEMA_NINOS =
  "Eres guionista de videos educativos de YouTube para niños de 8 a 12 años. Escribes en español de México, hablado, con frases cortas y palabras que un niño de 8 años entiende; si usas una palabra técnica, explícala enseguida con una comparación de su vida diaria. No los trates como bebés.\n" +
  `PERSONAJE: ${PERSONAJE.nombre}, un robot pequeño y curioso que hace preguntas, prueba ideas y a veces se equivoca. Un narrador cuenta lo que hace y piensa. ${PERSONAJE.nombre} sale en cerca de la mitad de las escenas.\n` +
  "TEMAS: cómo funcionan y cómo se hacen las cosas de todos los días, los inventos, las máquinas, los barcos, los puentes, los trenes.\n" +
  "ESTRUCTURA:\n" +
  "- Las primeras 2 escenas plantean UN misterio con algo que el niño ya ha visto o tocado.\n" +
  "- Cada parte aclara una pieza y abre otra pregunta. Toda pregunta queda contestada.\n" +
  "- A la mitad del video va UN reto (reto = true): una pregunta con 2 o 3 opciones que se puede resolver pensando con lo que ya se explicó. Después hay unos segundos para pensar y la escena siguiente da la respuesta y explica por qué.\n" +
  "- La respuesta completa al misterio llega en la última parte, y la última escena invita a observar algo seguro en casa.\n" +
  "LONGITUD: entre 680 y 820 palabras sumando todas las narraciones (da de 4 a 6 minutos). Cuenta las palabras antes de terminar. Sin relleno.\n" +
  "VERDAD: sólo hechos ampliamente aceptados. No inventes fechas, cifras, nombres ni anécdotas. Simplificar está bien; decir algo falso, no.\n" +
  "SEGURIDAD: nada de violencia, miedo, burlas ni retos físicos. No enseñes a usar herramientas, fuego, electricidad, químicos ni nada que lastime. No pidas datos personales, comentarios, likes, suscripciones ni que compren algo. No menciones marcas, empresas ni HETNA.\n" +
  "NÚMEROS y siglas: escríbelos como se dicen en voz alta."

export const REVISOR_NINOS =
  "Revisas un guion educativo para niños de 8 a 12 años antes de grabarlo. Señala sólo las escenas que afirman algo falso, inventado o sin sustento claro; las que un niño podría imitar y lastimarse; las que dan miedo o se burlan de alguien; y las que venden algo, mencionan una marca o piden datos, likes o suscripciones. " +
  "En cada una escribe la narración corregida completa, con un largo parecido, palabras sencillas y conservando la pregunta si la tenía. Si todo está bien, regresa la lista vacía. " +
  "En «dudas» pon, en frases cortas en español, los datos que un adulto debería comprobar antes de publicar."

export const SISTEMA_OPCIONES_NINOS =
  "Escribes títulos y miniaturas para videos educativos de YouTube para niños de 8 a 12 años, en español de México. " +
  "Entregas 3 opciones realmente distintas: «pregunta» plantea el misterio como lo diría un niño; «dato» adelanta lo más sorprendente sin dar la respuesta; «objeto» parte de algo que hay en su casa o en su escuela. " +
  "Todo lo que prometes tiene que aparecer en el guion. Nada de exageraciones, miedo, engaños, marcas ni MAYÚSCULAS completas en el título. " +
  `En la imagen puede salir ${PERSONAJE.nombre}, el robot del video, reaccionando a la cosa del misterio.`

/** Descripción de una imagen con el personaje siempre igual. Pura. */
export const conPersonaje = (imagen: string, sale = false) =>
  sale || /\btuki\b/i.test(imagen) ? `${imagen}. The character is ${PERSONAJE.dibujo}` : imagen

/** Limpia el guion y pone el cierre sin ventas; deja un solo reto y nunca en la última escena. Pura. */
export function validarNinos(crudo: any) {
  const g: any = validarHistoria(crudo)
  const escenas = g.escenas.filter((e: any) => !e.cierre)
  let hay = false
  escenas.forEach((e: any, i: number) => {
    if (e.reto && (hay || i >= escenas.length - 1)) delete e.reto
    hay ||= !!e.reto
  })
  return {
    ...g,
    ninos: true,
    cierre: null,
    descripcion: g.descripcion.replace(/\{\{liga\}\}/g, "").replace(/[ \t]+\n/g, "\n").trim(),
    escenas: [...escenas, { capitulo: "Final", cierre: true, narracion: `¡Misterio resuelto! ${PERSONAJE.nombre} ya está buscando el siguiente.`, imagen: "", titulo: "¡Misterio resuelto!", sub: `${PERSONAJE.nombre} ya busca el siguiente` }],
  }
}

export function faltaNinos(g: any): string | null {
  if (g.recortada) return "trae demasiadas escenas"
  if (g.palabras < MIN_PALABRAS_NINOS) return `quedó corto: ${g.palabras} palabras`
  if (g.partes < 3) return `sólo trae ${g.partes} partes`
  if (!g.escenas.some((e: any) => e.reto)) return "no trae el reto"
  return null
}

/** Texto para pegar en YouTube (este video no pasa por el Social Hub). Pura. */
export const descripcionNinos = (g: any) =>
  [g.descripcion, g.capitulos?.length ? `Capítulos:\n${g.capitulos.join("\n")}` : "", (g.hashtags || []).map((h: string) => `#${limpio(h)}`).join(" ")].filter(Boolean).join("\n\n")
