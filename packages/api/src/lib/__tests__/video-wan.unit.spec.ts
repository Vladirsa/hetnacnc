import { clipEscena, escenaWan, modeloWan, normalizarVideo, proveedorVideo, resolucionPara, usdClipWan, FAL_WAN_POR_OMISION, FAL_WAN_REEMPLAZO } from "../fabrica/video-wan"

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
    expect(modeloWan(new Date("2026-12-23T12:00:00Z"))).toBe(FAL_WAN_POR_OMISION)
    process.env.FAL_WAN_MODELO = "otro/modelo"
    expect(modeloWan()).toBe("otro/modelo")
  })

  it("desde el día del retiro de Wan usa el reemplazo, salvo que se configure otro", () => {
    delete process.env.FAL_WAN_MODELO
    expect(modeloWan(new Date("2027-01-03T23:00:00Z"))).toBe(FAL_WAN_POR_OMISION)
    expect(modeloWan(new Date("2027-01-04T00:00:00Z"))).toBe(FAL_WAN_REEMPLAZO)
    process.env.FAL_WAN_MODELO = "otro/modelo"
    expect(modeloWan(new Date("2027-02-01T00:00:00Z"))).toBe("otro/modelo")
  })

  it("resolución: 480p por omisión, con la forma que acepta cada endpoint; si no se conoce, no se manda", () => {
    delete process.env.ESTUDIO_RESOLUCION_VIDEO
    expect(resolucionPara(FAL_WAN_POR_OMISION)).toBe("480p")
    expect(resolucionPara(FAL_WAN_REEMPLAZO)).toBe("480P")
    expect(resolucionPara("otro/modelo")).toBeNull()
    process.env.ESTUDIO_RESOLUCION_VIDEO = "1080p"
    expect(resolucionPara(FAL_WAN_REEMPLAZO)).toBe("1080P")
    expect(resolucionPara(FAL_WAN_POR_OMISION)).toBeNull() // Wan 2.2 no tiene 1080p
  })

  it("escenaWan manda la resolución y el gasto del clip se puede contar", async () => {
    process.env.FAL_KEY = "x"
    delete process.env.FAL_WAN_MODELO
    delete process.env.ESTUDIO_RESOLUCION_VIDEO
    delete process.env.FAL_WAN_USD_SEG
    let cuerpo: any = null
    global.fetch = (async (_u: string, o: any) => { cuerpo = JSON.parse(o.body); return new Response("no", { status: 500 }) }) as any
    await expect(escenaWan("p", "i")).rejects.toThrow()
    expect(String(cuerpo.resolution).toLowerCase()).toBe("480p")
    expect(usdClipWan(FAL_WAN_POR_OMISION)).toBe(0.4)
    expect(usdClipWan(FAL_WAN_REEMPLAZO)).toBe(0.25)
    process.env.FAL_WAN_USD_SEG = "0.1"
    expect(usdClipWan()).toBe(0.5)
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
    expect(urls[0]).toContain(modeloWan())
    expect(l.m.length).toBe(1)
  })

  it("escenaWan sin llave lanza error", async () => {
    delete process.env.FAL_KEY
    await expect(escenaWan("p", "i")).rejects.toThrow("FAL_KEY")
  })
})
