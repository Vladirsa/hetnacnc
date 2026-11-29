import { esAudio, motivoVoz, proveedorOido, proveedorVoz, textoParaVoz } from "../whatsapp-voz"

describe("voz del WhatsApp", () => {
  const antes = { ...process.env }
  afterEach(() => {
    process.env = { ...antes }
  })

  it("lo hablado no lleva ligas, formato ni emojis", () => {
    const t = textoParaVoz(
      "¡Hola! 👋 Con gusto le ayudo.\n\nSu solicitud quedó registrada con el folio *HET-00007*. Aquí puede ver las propuestas: https://hetnacnc.com/mx/cotizar/propuestas/abc123"
    )
    expect(t).not.toMatch(/https?:/)
    expect(t).not.toMatch(/[*👋]/u)
    expect(t).toContain("HET-00007")
    expect(t).toMatch(/^¡Hola!/)
  })

  it("si sólo había una liga no se manda audio", () => {
    expect(textoParaVoz("Liga: https://hetnacnc.com/mx/cart")).toBe("")
  })

  it("lo largo se corta en una frase completa", () => {
    const largo = Array.from({ length: 40 }, (_, i) => `Esta es la frase número ${i} de la explicación.`).join(" ")
    const t = textoParaVoz(largo)
    expect(t.length).toBeLessThanOrEqual(650)
    expect(t.endsWith(".")).toBe(true)
  })

  it("nota de voz: si mandó audio o primer contacto de un taller", () => {
    expect(esAudio("🎤 necesito 50 piezas")).toBe(true)
    expect(esAudio("necesito 50 piezas")).toBe(false)
    expect(motivoVoz({ ultimoCliente: "🎤 hola" })).toBe("contesta_audio")
    expect(motivoVoz({ ultimoCliente: "hola", quien: "taller" })).toBe("bienvenida_taller")
    expect(motivoVoz({ ultimoCliente: "hola", quien: "taller", yaBienvenida: true })).toBe(null)
    expect(motivoVoz({ ultimoCliente: "hola", quien: "necesita_pieza" })).toBe(null)
  })

  it("elige ElevenLabs si tiene llave y voz; si no, RunPod; si no, nada", () => {
    for (const k of ["ELEVENLABS_API_KEY", "ELEVENLABS_VOZ", "RUNPOD_API_KEY", "RUNPOD_FABRICA_ENDPOINT_ID"]) delete process.env[k]
    expect(proveedorVoz()).toBe(null)
    expect(proveedorOido()).toBe(null)
    process.env.RUNPOD_API_KEY = "x"
    process.env.RUNPOD_FABRICA_ENDPOINT_ID = "y"
    expect(proveedorVoz()).toBe("kokoro")
    expect(proveedorOido()).toBe("whisper")
    process.env.ELEVENLABS_API_KEY = "k"
    expect(proveedorOido()).toBe("elevenlabs")
    expect(proveedorVoz()).toBe("kokoro") // falta la voz
    process.env.ELEVENLABS_VOZ = "voz"
    expect(proveedorVoz()).toBe("elevenlabs")
  })
})
