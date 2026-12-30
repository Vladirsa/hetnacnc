// @ts-nocheck
// Modo niños (8 a 12 años) de las historias largas: 4 a 6 minutos de caricatura
// animada (tuki.ts), con un personaje (Tuki, Mila o Rocco) contando la historia, un reto con pausa para pensar
// y la respuesta al final. Usa la cadena de historia.ts con otro guion y cierre.
//
// Es para un canal APARTE: no menciona HETNA, no vende y nunca entra al Social
// Hub (ese canal publica todo como «no es para niños»). Se descarga y se sube a mano.
import { S, limpio, obj, validarHistoria } from "./historia"
import { GANCHOS, TIPOS_GANCHO, textoGancho } from "./ninos-ganchos"
import { PERSONAJES_NINOS } from "./ninos-config"
import { ACCIONES, EFECTOS, LUGARES, OBJETOS, escenaTuki } from "./tuki"

export const MIN_PALABRAS_NINOS = 600
export const MINIMO_SEG_NINOS = 210

const quien = (id?: string) => PERSONAJES_NINOS[id] || PERSONAJES_NINOS.tuki
const E = (enum_: string[], description: string) => ({ type: "string", enum: enum_, description })

export const ESQUEMA_NINOS = obj({
  tema: S("tema en 5 a 10 palabras"),
  titulo_seo: S("título en forma de pregunta que un niño haría, máximo 70 caracteres, que el video sí responde"),
  miniatura: S("texto de la miniatura: 2 a 4 palabras, distinto del título"),
  gancho: S("la frase de arranque: la misma de la primera narración, máximo 12 palabras, en forma de pregunta o reto"),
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
          narracion: S("lo que dice la voz: 1 o 2 frases cortas, de 14 a 24 palabras en total (la primera escena: sólo el gancho, 6 a 12 palabras)"),
          lugar: E(LUGARES, "dónde pasa la escena"),
          accion: E(ACCIONES, "lo que hace el personaje. senala, lupa: mira el objeto. flota: como sin gravedad o en el agua. fuera: el personaje no sale y sólo se ven los objetos"),
          objetos: {
            type: "array",
            description: "de 0 a 3 cosas que se ven, en el orden en que se nombran",
            items: obj({ id: E(OBJETOS, "qué es"), efecto: E(EFECTOS, "cómo se mueve. hunde y flota lo dejan caer en una pecera con agua; cruza pasa de lado a lado; late palpita; columpia se mece; zigzag va y viene saltando") }),
          },
          letrero: S("1 a 3 palabras o un número grande, máximo 24 letras, sólo si ayuda a entender; si no, vacío"),
          reto: { type: "boolean", description: "true SÓLO en la escena que hace la pregunta del reto; una en todo el guion" },
        }),
      },
    }),
  },
})

/** Instrucciones del guionista con el personaje y el lugar que escogió el dueño. Pura. */
export const sistemaNinos = (o: { personaje?: string; lugar?: string; gancho?: string } = {}) =>
  "Eres guionista de videos educativos de YouTube para niños de 8 a 12 años. Escribes en español de México, hablado, con frases cortas y palabras que un niño de 8 años entiende; si usas una palabra técnica, explícala enseguida con una comparación de su vida diaria. No los trates como bebés.\n" +
  `PERSONAJE: ${quien(o.personaje).nombre}, ${quien(o.personaje).que}, que hace preguntas, prueba ideas y a veces se equivoca. ${quien(o.personaje).genero === "f" ? "Ella" : "Él"} cuenta el video en primera persona y le habla de tú al niño; no hay narrador ni otros personajes.\n` +
  "ANIMACIÓN: es una caricatura y todo se mueve. En cada escena eliges lugar, acción y objetos del catálogo; no existe nada más, así que escoge un tema y ejemplos que se puedan contar con esos objetos y no describas en la voz algo que no se ve.\n" +
  "- Muestra la idea con el movimiento: si algo se hunde, usa hunde; si pesa más, crece; si se rompe el equilibrio, tiembla.\n" +
  "- Al menos 3 de cada 4 escenas llevan objetos. Cambia de acción en cada escena y de lugar en cada parte. Usa «fuera» en 1 de cada 5 escenas como máximo.\n" +
  (o.lugar && o.lugar !== "auto" ? `- La historia empieza y termina en el lugar «${o.lugar}»: úsalo en la primera y en la última parte.\n` : "") +
  "- «sorpresa» y «celebra» sólo cuando de verdad pasa algo sorprendente o se logra algo.\n" +
  "TEMAS: preguntas raras y divertidas sobre el espacio, los dinosaurios, los animales, el mar, el cuerpo, la comida, los juegos y las máquinas.\n" +
  "ESTRUCTURA:\n" +
  `- La primera narración es SÓLO el gancho, de 6 a 12 palabras, sin saludar ni presentarse, y con al menos un objeto a la vista. Tipo de gancho de este video: ${GANCHOS[o.gancho || ""] || GANCHOS[TIPOS_GANCHO[0]]}. Nada de peligro, miedo ni promesas que el video no cumpla.\n` +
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
  "La primera escena es un gancho: puede preguntar por algo que resulta falso o mostrar un error del personaje; no lo corrijas si el video lo aclara después. " +
  "En cada una escribe la narración corregida completa, con un largo parecido, palabras sencillas y conservando la pregunta si la tenía. Si todo está bien, regresa la lista vacía. " +
  "En «dudas» pon, en frases cortas en español, los datos que un adulto debería comprobar antes de publicar."

export const sistemaOpcionesNinos = (g: any) =>
  "Escribes títulos y miniaturas para videos educativos de YouTube para niños de 8 a 12 años, en español de México. " +
  "Entregas 3 opciones realmente distintas: «pregunta» plantea el misterio como lo diría un niño; «dato» adelanta lo más sorprendente sin dar la respuesta; «objeto» parte de algo que hay en su casa o en su escuela. " +
  "Todo lo que prometes tiene que aparecer en el guion. Nada de exageraciones, miedo, engaños, marcas ni MAYÚSCULAS completas en el título. " +
  `En «imagen» escribe SÓLO una clave de esta lista, la del objeto principal del misterio: ${OBJETOS.join(", ")}. ${quien(g.personaje?.id).nombre} sale solo junto a ella.`

const MINI = [["sorpresa", "crece"], ["piensa", "quieto"], ["senala", "quieto"]]
/** Escena de la miniatura número k: Tuki reaccionando al objeto, a la derecha; el texto va a la izquierda. Pura. */
export function escenaMiniatura(g: any, imagen: string, k: number) {
  const id = OBJETOS.find((x) => x === String(imagen).trim().toLowerCase()) || g.escenas.flatMap((e: any) => e.objetos || [])[0]?.id || "signo_pregunta"
  const [accion, efecto] = MINI[k % 3]
  return { lugar: g.escenas[0]?.lugar || "laboratorio", accion, objetos: [{ id, efecto }], miniatura: true, personaje: g.personaje }
}

/** Limpia el guion y pone el cierre sin ventas; deja un solo reto y nunca en la última escena. Pura. */
export function validarNinos(crudo: any, o: { personaje?: string; color?: string; accesorio?: string; lugar?: string; gancho?: string } = {}) {
  const g: any = validarHistoria(crudo, escenaTuki)
  const escenas = g.escenas.filter((e: any) => !e.cierre)
  let hay = false
  escenas.forEach((e: any, i: number) => {
    if (e.reto && (hay || i >= escenas.length - 1)) delete e.reto
    hay ||= !!e.reto
  })
  // El lugar escogido se respeta aunque la IA lo olvide: primera y última parte
  if (LUGARES.includes(o.lugar)) for (const e of escenas) if (e.capitulo === escenas[0].capitulo || e.capitulo === escenas[escenas.length - 1].capitulo) e.lugar = o.lugar
  const gancho = { tipo: GANCHOS[o.gancho || ""] ? o.gancho! : TIPOS_GANCHO[0], texto: textoGancho(crudo?.gancho || g.titulo_seo) }
  if (escenas[0]) escenas[0].gancho = gancho
  const id = PERSONAJES_NINOS[o.personaje] ? o.personaje : "tuki"
  return {
    ...g,
    ninos: true,
    gancho,
    animado: true,
    personaje: { id, color: o.color || "original", accesorio: o.accesorio || "ninguno" },
    cierre: null,
    descripcion: g.descripcion.replace(/\{\{liga\}\}/g, "").replace(/Imágenes ilustrativas[^\n]*/, "Guion y voz hechos con ayuda de inteligencia artificial.").replace(/[ \t]+\n/g, "\n").trim(),
    escenas: [...escenas, { capitulo: "Final", cierre: true, narracion: `¡Misterio resuelto! Yo ya estoy buscando el siguiente. ¡Nos vemos!`, imagen: "", titulo: "¡Misterio resuelto!", sub: `${quien(id).nombre} ya busca el siguiente` }],
  }
}

export function faltaNinos(g: any): string | null {
  if (g.recortada) return "trae demasiadas escenas"
  if (g.palabras < MIN_PALABRAS_NINOS) return `quedó corto: ${g.palabras} palabras`
  if (g.partes < 3) return `sólo trae ${g.partes} partes`
  const con = g.escenas.filter((e: any) => !e.cierre)
  if (con.filter((e: any) => e.objetos?.length).length < con.length / 2) return "casi no muestra objetos"
  if (!g.escenas.some((e: any) => e.reto)) return "no trae el reto"
  return null
}

/** Texto para pegar en YouTube (este video no pasa por el Social Hub). Pura. */
export const descripcionNinos = (g: any) =>
  [g.descripcion, g.capitulos?.length ? `Capítulos:\n${g.capitulos.join("\n")}` : "", (g.hashtags || []).map((h: string) => `#${limpio(h)}`).join(" ")].filter(Boolean).join("\n\n")
