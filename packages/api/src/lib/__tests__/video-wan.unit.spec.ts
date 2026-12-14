import { clipEscena, escenaWan, modeloWan, normalizarVideo, proveedorVideo, FAL_WAN_POR_OMISION } from "../fabrica/video-wan"

describe("modelo de video (Wan 2.2 con respaldo Seedance)", () => {
  const antes = { ...process.env }
  const fetchAntes = global.fetch
  afterEach(() => {
    process.env = { ...antes }
    global.fetch = fetchAntes
  })
  const log = () => { const m: string[] = []; return { m, warn: (x: string) => m.push(x) } }

  it("config vieja sin campo video se lee como seedance", () => {
    expect(normalizarVideo(undefined)).toBe("seedance")
    expect(normalizarVideo("raro")).toBe("seedance")
    expect(normalizarVideo("wan")).toBe("wan")
    expect(normalizarVideo("auto")).toBe("auto")
  })

  it("elige según config y FAL_KEY", () => {
    delete process.env.FAL_KEY
    expect(proveedorVideo("wan")).toBe("seedance")
    expect(proveedorVideo("auto")).toBe("seedance")
    process.env.FAL_KEY = "x"
    expect(proveedorVideo("wan")).toBe("wan")
    expect(proveedorVideo("auto")).toBe("wan")
    expect(proveedorVideo(undefined)).toBe("seedance")
    expect(proveedorVideo("seedance")).toBe("seedance")
  })

  it("id del modelo configurable", () => {
    delete process.env.FAL_WAN_MODELO
    expect(modeloWan()).toBe(FAL_WAN_POR_OMISION)
    process.env.FAL_WAN_MODELO = "otro/modelo"
    expect(modeloWan()).toBe("otro/modelo")
  })

  it("config vieja no toca Wan", async () => {
    process.env.FAL_KEY = "x"
    let wan = 0
    const r = await clipEscena(undefined, { prompt: "p", imagen: "i" }, async () => "seed.mp4", undefined, async () => { wan++; return "wan.mp4" })
    expect(r).toEqual({ url: "seed.mp4", modelo: "seedance" })
    expect(wan).toBe(0)
  })

  it("usa Wan cuando funciona", async () => {
    process.env.FAL_KEY = "x"
    const r = await clipEscena("wan", { prompt: "p", imagen: "i" }, async () => "seed.mp4", undefined, async () => "wan.mp4")
    expect(r).toEqual({ url: "wan.mp4", modelo: "wan" })
  })

  it("si Wan falla, la escena va con Seedance y queda en el log", async () => {
    process.env.FAL_KEY = "x"
    const l = log()
    const r = await clipEscena("wan", { prompt: "p", imagen: "i" }, async () => "seed.mp4", l, async () => { throw new Error("tiempo agotado") })
    expect(r).toEqual({ url: "seed.mp4", modelo: "seedance" })
    expect(l.m[0]).toContain("tiempo agotado")
  })

  it("escenaWan con fetch simulado: error de fal cae a Seedance, sin red", async () => {
    process.env.FAL_KEY = "x"
    const urls: string[] = []
    global.fetch = (async (u: string) => { urls.push(String(u)); return new Response("no", { status: 500 }) }) as any
    const l = log()
    const r = await clipEscena("auto", { prompt: "p", imagen: "i" }, async () => "seed.mp4", l)
    expect(r.modelo).toBe("seedance")
    expect(urls[0]).toContain(FAL_WAN_POR_OMISION)
    expect(l.m.length).toBe(1)
  })

  it("escenaWan sin llave lanza error", async () => {
    delete process.env.FAL_KEY
    await expect(escenaWan("p", "i")).rejects.toThrow("FAL_KEY")
  })
})
