import { AVISO_PUBLICO, CTA_INICIAL, MENSAJE_INICIAL, coincide, ctaComentario, decidir, destinoMedido, destinoValido, limpiarPalabras, motivoPrivado, palabraValida, reglaPara, textoMensaje, trasPrivado } from "../social-palabras"
import { limpiarOrigen } from "../origen-visita"

const BASE = "https://hetnacnc.com"
const regla = (x: any = {}) => ({ id: "pal_abc12345", palabra: "GUIA", destino: `${BASE}/mx/calculadora-cnc`, mensaje: MENSAJE_INICIAL, activa: true, ...x })
const topes = { tope_corrida: 2, tope_dia: 5 }
const AHORA = new Date("2026-12-23T12:00:00Z")

describe("palabras clave: coincidencia", () => {
  it("no distingue mayúsculas, acentos ni puntuación", () => {
    for (const t of ["guia", "GUÍA", "Guía!", "¡guía!!", "quiero la GUIA por favor", "guía.", "#guia", "👉 Guía 👈"]) expect(coincide(t, "GUIA")).toBe(true)
    expect(coincide("guia", "Guía")).toBe(true)
  })
  it("sólo la palabra completa", () => {
    for (const t of ["guiar", "guias", "seguia", "laguia", "gu ia", "", "g.u.i.a"]) expect(coincide(t, "GUIA")).toBe(false)
  })
  it("la ñ no es n", () => {
    expect(coincide("diseño", "DISEÑO")).toBe(true)
    expect(coincide("diseno", "DISEÑO")).toBe(false)
  })
  it("una palabra clave es una sola palabra de 2 a 20 letras o números", () => {
    expect(palabraValida(" Guía ")).toBe("guia")
    for (const p of ["", "a", "dos palabras", "guía!", "x".repeat(21), null]) expect(palabraValida(p)).toBeNull()
  })
  it("elige la primera regla activa con destino; los comentarios largos siguen el camino de siempre", () => {
    const reglas = [regla({ id: "pal_apagada1", activa: false }), regla({ id: "pal_sindestino", palabra: "PLANO", destino: "" }), regla()]
    expect(reglaPara("Guía!", reglas)?.id).toBe("pal_abc12345")
    expect(reglaPara("plano", reglas)).toBeNull()
    expect(reglaPara("hola", reglas)).toBeNull()
    expect(reglaPara(`guia ${"muy largo ".repeat(20)}`, reglas)).toBeNull()
    expect(reglaPara("guia", [])).toBeNull()
  })
})

describe("palabras clave: destino y liga", () => {
  it("sólo acepta páginas https del dominio propio", () => {
    expect(destinoValido("https://hetnacnc.com/mx/calculadora-cnc#arriba", BASE)).toBe("https://hetnacnc.com/mx/calculadora-cnc")
    expect(destinoValido("https://www.hetnacnc.com/mx", BASE)).toBe("https://www.hetnacnc.com/mx")
    for (const u of ["http://hetnacnc.com/mx", "https://hetnacnc.com.evil.com/mx", "https://evil.com/?x=hetnacnc.com", "https://usuario@hetnacnc.com/", "https://hetnacnc.com:8443/", "javascript:alert(1)", "/mx/cotizar", ""]) expect(destinoValido(u, BASE)).toBeNull()
  })
  it("la liga lleva red, medio social, campaña comentario y el id del video; nada de la persona", () => {
    const u = new URL(destinoMedido(`${BASE}/mx/calculadora-cnc?x=1`, "instagram", "Estudio_9DB7 <a@b.com>"))
    expect(Object.fromEntries(u.searchParams)).toEqual({ x: "1", utm_source: "instagram", utm_medium: "social", utm_campaign: "comentario", utm_content: "estudio_9db7ab.com" })
    const o = limpiarOrigen({ fuente: u.searchParams.get("utm_source"), medio: u.searchParams.get("utm_medium"), campana: u.searchParams.get("utm_campaign"), contenido: "estudio_9db7c384" })
    expect(o).toEqual({ fuente: "instagram", medio: "social", campana: "comentario", contenido: "estudio_9db7c384" })
  })
  it("el mensaje pone la liga donde diga {liga}, o al final", () => {
    expect(textoMensaje(MENSAJE_INICIAL, "https://hetnacnc.com/r/abc")).toBe("¡Hola! Aquí tienes lo que pediste: https://hetnacnc.com/r/abc")
    expect(textoMensaje("Va: {{liga}} 👍", "L")).toBe("Va: L 👍")
    expect(textoMensaje("Aquí está", "L")).toBe("Aquí está L")
    expect(textoMensaje("", "L")).toBe("¡Hola! Aquí tienes lo que pediste: L")
  })
})

describe("palabras clave: decisión, topes e idempotencia", () => {
  const e = (x: any = {}) => ({ auto: true, yaAutor: false, enCorrida: 0, hoy: 0, ...x })
  const c = { fecha: "2026-12-22T12:00:00Z", ahora: AHORA }
  it("se manda cuando todo está en orden", () => expect(decidir(c, e(), topes)).toBe("enviar"))
  it("no responde comentarios de más de 7 días", () => {
    expect(decidir({ fecha: "2026-12-16T11:59:00Z", ahora: AHORA }, e(), topes)).toBe("vencido")
    expect(decidir({ fecha: "2026-12-16T12:01:00Z", ahora: AHORA }, e(), topes)).toBe("enviar")
    expect(decidir({ fecha: "2026-12-01T00:00:00Z", ahora: AHORA }, e({ aprobado: true }), topes)).toBe("vencido")
  })
  it("una sola vez por persona, publicación y regla", () => expect(decidir(c, e({ yaAutor: true }), topes)).toBe("repetido"))
  it("con las respuestas automáticas apagadas va a aprobación", () => expect(decidir(c, e({ auto: false }), topes)).toBe("aprobar"))
  it("respeta el tope de la lectura y el del día", () => {
    expect(decidir(c, e({ enCorrida: 2 }), topes)).toBe("espera")
    expect(decidir(c, e({ hoy: 5 }), topes)).toBe("espera")
    expect(decidir(c, e({ enCorrida: 1, hoy: 4 }), topes)).toBe("enviar")
  })
  it("lo aprobado a mano sale aunque el tope esté lleno, pero no si ya se le mandó", () => {
    expect(decidir(c, e({ auto: false, aprobado: true, enCorrida: 9, hoy: 99 }), topes)).toBe("enviar")
    expect(decidir(c, e({ aprobado: true, yaAutor: true }), topes)).toBe("repetido")
  })
})

describe("palabras clave: privado o respuesta pública", () => {
  it("si el privado sale, en público sólo va el aviso", () => {
    expect(trasPrivado({ ok: true })).toEqual({ via: "privado", motivo: null })
    expect(AVISO_PUBLICO).not.toMatch(/http/)
  })
  it("si falla, la liga va en público y se guarda el motivo", () => {
    expect(trasPrivado({ ok: false, error: "Red desconocida: mensaje_privado" })).toEqual({ via: "publico", motivo: "El flujo de n8n todavía no tiene el paso de mensaje privado." })
    expect(motivoPrivado("(#200) Requires pages_messaging permission")).toMatch(/Falta el permiso/)
    expect(motivoPrivado("(#10) This message is sent outside of allowed window")).toMatch(/plazo/)
    expect(motivoPrivado("This message is sent outside of allowed window")).toMatch(/plazo/)
    expect(motivoPrivado("algo raro")).toBe("algo raro")
    expect(trasPrivado({}).via).toBe("publico")
  })
})

describe("palabras clave: configuración y frase del video", () => {
  it("empieza sin reglas y sin frase", () => {
    const c = limpiarPalabras({}, undefined, BASE)
    expect(c.reglas).toEqual([])
    expect(ctaComentario(c)).toBeNull()
  })
  it("guarda la palabra en mayúsculas con su id y no deja activar sin destino", () => {
    const c = limpiarPalabras({ reglas: [{ palabra: " guía ", destino: `${BASE}/mx/cotizar`, mensaje: "", activa: true }] }, undefined, BASE)
    expect(c.reglas[0]).toMatchObject({ palabra: "GUÍA", destino: `${BASE}/mx/cotizar`, mensaje: MENSAJE_INICIAL, activa: true })
    expect(c.reglas[0].id).toMatch(/^pal_[a-z0-9]+$/)
    expect(() => limpiarPalabras({ reglas: [{ palabra: "guia", destino: "", activa: true }] }, undefined, BASE)).toThrow(/primero elige/)
    expect(() => limpiarPalabras({ reglas: [{ palabra: "guia", destino: "https://otro.com/x" }] }, undefined, BASE)).toThrow(/hetnacnc\.com/)
    expect(() => limpiarPalabras({ reglas: [{ palabra: "dos palabras" }] }, undefined, BASE)).toThrow(/una sola palabra/)
    expect(() => limpiarPalabras({ reglas: [{ palabra: "guia" }, { palabra: "GUÍA" }] }, undefined, BASE)).toThrow(/repetida/)
  })
  it("los topes se quedan en un rango sensato", () => {
    const c = limpiarPalabras({ tope_corrida: 9999, tope_dia: -3 }, undefined, BASE)
    expect([c.tope_corrida, c.tope_dia]).toEqual([50, 1])
  })
  it("la frase sale sólo con una regla activa y se puede apagar", () => {
    const base = { tope_corrida: 10, tope_dia: 100, cta_texto: CTA_INICIAL }
    expect(ctaComentario({ ...base, reglas: [regla({ palabra: "GUÍA" })], cta_estudio: null })).toBe("Comenta GUÍA y te la mando")
    expect(ctaComentario({ ...base, reglas: [regla()], cta_estudio: false })).toBeNull()
    expect(ctaComentario({ ...base, reglas: [regla({ activa: false })], cta_estudio: true })).toBeNull()
    expect(ctaComentario({ ...base, reglas: [regla({ palabra: "PLANO" })], cta_estudio: true, cta_texto: "Escribe {palabra} y te lo paso" })).toBe("Escribe PLANO y te lo paso")
  })
})
