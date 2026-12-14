import fs from "fs"
import os from "os"
import path from "path"

import { normalizarVoz, palabrasDeAlineacion, proveedorVozVideo, vozFrase, vozVideoId } from "../fabrica/voz-eleven"

describe("voz de los videos (ElevenLabs con respaldo MiniMax)", () => {
  const antes = { ...process.env }
  const fetchAntes = global.fetch
  afterEach(() => {
    process.env = { ...antes }
    global.fetch = fetchAntes
  })
  const conEleven = () => {
    process.env.ELEVENLABS_API_KEY = "x"
    process.env.ELEVENLABS_VOZ = "voz-wa"
  }

  it("config vieja sin campo voz se lee como automática", () => {
    expect(normalizarVoz(undefined)).toBe("auto")
    expect(normalizarVoz("raro")).toBe("auto")
    expect(normalizarVoz("minimax")).toBe("minimax")
    expect(normalizarVoz("elevenlabs")).toBe("elevenlabs")
  })

  it("elige proveedor según config y llaves", () => {
    delete process.env.ELEVENLABS_API_KEY
    expect(proveedorVozVideo("auto")).toBe("minimax")
    expect(proveedorVozVideo("elevenlabs")).toBe("minimax")
    conEleven()
    expect(proveedorVozVideo(undefined)).toBe("elevenlabs")
    expect(proveedorVozVideo("elevenlabs")).toBe("elevenlabs")
    expect(proveedorVozVideo("minimax")).toBe("minimax")
  })

  it("voz de video: propia, si no la del WhatsApp; inglés aparte", () => {
    conEleven()
    expect(vozVideoId()).toBe("voz-wa")
    process.env.ELEVENLABS_VOZ_VIDEO = "voz-video"
    process.env.ELEVENLABS_VOZ_VIDEO_EN = "voz-en"
    expect(vozVideoId("es")).toBe("voz-video")
    expect(vozVideoId("en")).toBe("voz-en")
  })

  it("convierte la alineación por letra a tiempos por palabra", () => {
    const p = palabrasDeAlineacion({
      characters: ["H", "o", "l", "a", " ", "C", "N", "C"],
      character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
      character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
    })
    expect(p).toEqual([
      { palabra: "Hola", inicio: 0, fin: 0.4 },
      { palabra: "CNC", inicio: 0.5, fin: 0.8 },
    ])
  })

  it("usa ElevenLabs y escribe el mp3", async () => {
    conEleven()
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "voz-")), "a.mp3")
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ audio_base64: Buffer.from("mp3").toString("base64"), alignment: { characters: ["a"], character_start_times_seconds: [0], character_end_times_seconds: [0.5] } }),
    })) as any
    const minimax = jest.fn(async () => ({ costo: 0.01 }))
    const r = await vozFrase("hola", f, { proveedor: "elevenlabs", minimax })
    expect(r.proveedor).toBe("elevenlabs")
    expect(minimax).not.toHaveBeenCalled()
    expect(fs.readFileSync(f, "utf8")).toBe("mp3")
  })

  it("si ElevenLabs falla, esa frase usa MiniMax y lo avisa", async () => {
    conEleven()
    global.fetch = jest.fn(async () => ({ ok: false, status: 401 })) as any
    const minimax = jest.fn(async () => ({ costo: 0.01 }))
    const logger = { warn: jest.fn() }
    const r = await vozFrase("hola", "/tmp/no-se-usa.mp3", { proveedor: "elevenlabs", minimax, logger })
    expect(r).toEqual({ costo: 0.01, proveedor: "minimax" })
    expect(logger.warn).toHaveBeenCalled()
  })

  it("con MiniMax no llama a ElevenLabs", async () => {
    conEleven()
    global.fetch = jest.fn() as any
    const r = await vozFrase("hola", "/tmp/x.mp3", { proveedor: "minimax", minimax: async () => ({ costo: 0.02 }) })
    expect(r.proveedor).toBe("minimax")
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
