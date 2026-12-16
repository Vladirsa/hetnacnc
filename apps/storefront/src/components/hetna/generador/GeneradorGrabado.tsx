"use client"

import { ProbarEjemplo } from "@/components/hetna/estudio/ProbarEjemplo"
import { ColumnaExportar, REJILLA_ESTUDIO } from "@/components/hetna/estudio/ColumnaExportar"
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import { useParams } from "next/navigation"

import { mandarAFabricar } from "@/lib/generador/aCotizador"
import { cupoDibujoIA, pedirDibujoIA } from "@/lib/generador/grabado-ia"

import { type Difusion, type Estilo, type OpcionesGrabado, aGris, cobertura, grabar, pngConDPI } from "@/lib/generador/grabado"

const LIMITE = 20 * 1024 * 1024
const MAX_PX = 25_000_000 // imagen final
const MAX_PX_BOCETO = 12_000_000 // el boceto a lápiz usa varias capas: con más, el navegador se queda sin memoria
const MAX_VISTA = 1_200_000 // vista previa
const DPIS = [127, 254, 318, 423, 508]
const ESTILOS: { id: Estilo; nombre: string }[] = [
  { id: "tramado", nombre: "Tramado" },
  { id: "semitono", nombre: "Semitono" },
  { id: "grises", nombre: "Escala de grises" },
  { id: "boceto", nombre: "Boceto" },
  { id: "umbral", nombre: "Blanco y negro" },
]
const DIFUSIONES: { id: Difusion; nombre: string }[] = [
  { id: "jarvis", nombre: "Jarvis" },
  { id: "stucki", nombre: "Stucki" },
  { id: "floyd", nombre: "Floyd" },
  { id: "atkinson", nombre: "Atkinson" },
]
type Ajustes = Pick<OpcionesGrabado, "brillo" | "contraste" | "gamma" | "nitidez" | "invertir" | "espejo">
const MATERIALES: { nombre: string; a: Ajustes }[] = [
  { nombre: "Madera", a: { brillo: 0, contraste: 10, gamma: 1.2, nitidez: 30, invertir: false, espejo: false } },
  { nombre: "MDF", a: { brillo: 5, contraste: 15, gamma: 1.3, nitidez: 30, invertir: false, espejo: false } },
  { nombre: "Piel", a: { brillo: 0, contraste: 5, gamma: 1.1, nitidez: 20, invertir: false, espejo: false } },
  { nombre: "Pizarra", a: { brillo: 0, contraste: 15, gamma: 1, nitidez: 30, invertir: true, espejo: false } },
  { nombre: "Anodizado", a: { brillo: 0, contraste: 10, gamma: 1, nitidez: 40, invertir: true, espejo: false } },
  { nombre: "Acrílico por detrás", a: { brillo: 0, contraste: 10, gamma: 1, nitidez: 30, invertir: true, espejo: true } },
]

const numero = (s: string) => parseFloat((s || "").replace(",", "."))
const r1 = (x: number) => Math.round(x * 10) / 10

function bajar(nombre: string, datos: Blob) {
  const url = URL.createObjectURL(datos)
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Foto reducida al tamaño pedido, en gris
function grisDe(img: HTMLImageElement, w: number, h: number): Float32Array | null {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, 0, 0, w, h)
  return aGris(ctx.getImageData(0, 0, w, h).data, w, h)
}

function pintar(c: HTMLCanvasElement, r: Uint8Array, w: number, h: number) {
  c.width = w
  c.height = h
  const ctx = c.getContext("2d")
  if (!ctx) return
  const im = ctx.createImageData(w, h)
  for (let i = 0; i < r.length; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = r[i]
    im.data[i * 4 + 3] = 255
  }
  ctx.putImageData(im, 0, 0)
}

const Opcion = ({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-2 rounded-[8px] text-[13px] font-semibold border ${
      activa ? "bg-[#142033] text-white border-[#142033]" : "bg-white text-[#1B1B18] border-[#E7E4DC] hover:border-[#C2560A]"
    }`}
  >
    {children}
  </button>
)

const Deslizador = ({ etiqueta, valor, min, max, paso = 1, cambiar }: { etiqueta: string; valor: number; min: number; max: number; paso?: number; cambiar: (v: number) => void }) => (
  <label className="flex flex-col gap-1">
    <span className="flex justify-between text-[13px] font-semibold text-[#1B1B18]">
      <T>{etiqueta}</T>
      <span className="font-normal text-[#6B6A63]">{valor}</span>
    </span>
    <input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => cambiar(Number(e.target.value))} className="w-full accent-[#C2560A]" />
  </label>
)

export function GeneradorGrabado({ cabecera }: { cabecera?: React.ReactNode }) {
  const imgRef = useRef<HTMLImageElement | null>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const [nombre, setNombre] = useState("")
  const [version, setVersion] = useState(0) // cambia con cada foto nueva
  const [proporcion, setProporcion] = useState(1) // alto / ancho de la foto
  const [error, setError] = useState("")
  const [ancho, setAncho] = useState("150")
  const [dpi, setDpi] = useState(254)
  const [material, setMaterial] = useState("Madera")
  const [aj, setAj] = useState<Ajustes>(MATERIALES[0].a)
  const [estilo, setEstilo] = useState<Estilo>("tramado")
  const [difusion, setDifusion] = useState<Difusion>("jarvis")
  const [celda, setCelda] = useState("0.6")
  const [umbral, setUmbral] = useState(128)
  const [procesando, setProcesando] = useState(false)
  const [preparando, setPreparando] = useState(false)
  const [info, setInfo] = useState<{ cobertura: number; reducida: boolean } | null>(null)
  const { locale } = useParams<{ locale: string }>()
  const [avisoFabricar, setAvisoFabricar] = useState("")
  const [acercar, setAcercar] = useState(false)
  // dibujo a lápiz con IA (gratis, 3 al día por cuenta; la foto va a la IA y no se guarda)
  const originalRef = useRef<HTMLImageElement | null>(null)
  const [conIA, setConIA] = useState(false)
  const [aceptaIA, setAceptaIA] = useState(false)
  const [dibujando, setDibujando] = useState(false)
  const [cupoIA, setCupoIA] = useState<{ quedan: number; limite: number; disponible: boolean } | null>(null)
  const [avisoIA, setAvisoIA] = useState("")
  useEffect(() => {
    cupoDibujoIA().then(setCupoIA)
  }, [])

  const anchoMM = numero(ancho)
  const altoMM = anchoMM * proporcion
  const pxmm = dpi / 25.4
  const W = Math.max(1, Math.round(anchoMM * pxmm))
  const H = Math.max(1, Math.round(altoMM * pxmm))
  const tamOk = anchoMM > 0 && anchoMM <= 2000
  const muyGrande = W * H > (estilo === "boceto" ? MAX_PX_BOCETO : MAX_PX)

  const opciones = (escala: number): OpcionesGrabado => ({
    ...aj,
    estilo,
    difusion,
    semitono: Math.max(2, (numero(celda) || 0.6) * pxmm * escala),
    umbral,
  })

  const abrir = (f?: File | null) => {
    setError("")
    if (!f) return
    if (!/^image\/(png|jpe?g|webp|gif|bmp)$/.test(f.type)) return setError("Sube una foto JPG, PNG, WebP, GIF o BMP.")
    if (f.size > LIMITE) return setError("La foto pesa más de 20 MB.")
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      if (originalRef.current && originalRef.current !== imgRef.current) URL.revokeObjectURL(originalRef.current.src)
      if (imgRef.current?.src.startsWith("blob:")) URL.revokeObjectURL(imgRef.current.src)
      imgRef.current = img
      originalRef.current = img
      setConIA(false)
      setAvisoIA("")
      setProporcion(img.naturalHeight / img.naturalWidth)
      setNombre(f.name.replace(/\.[^.]+$/, "") || "foto")
      setVersion((v) => v + 1)
    }
    img.onerror = () => setError("No se pudo abrir la foto.")
    img.src = url
  }

  // La foto, reducida (abajo de ~650 KB: las server actions de Next aceptan 1 MB), va a la IA; el dibujo
  // que regresa toma su lugar en la vista previa
  const dibujarIA = async () => {
    const img = originalRef.current
    if (!img || dibujando) return
    setAvisoIA("")
    setDibujando(true)
    let foto = ""
    for (const [lado, calidad] of [[1024, 0.85], [900, 0.75], [768, 0.7]] as const) {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(img.naturalWidth * k))
      c.height = Math.max(1, Math.round(img.naturalHeight * k))
      const g = c.getContext("2d")
      if (!g) break
      g.fillStyle = "#fff"
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0, c.width, c.height)
      foto = c.toDataURL("image/jpeg", calidad)
      if (foto.length < 900_000) break
      foto = ""
    }
    if (!foto) {
      setAvisoIA("No se pudo preparar la foto para la IA. Prueba con otra.")
      setDibujando(false)
      return
    }
    try {
      const r = await pedirDibujoIA(foto)
      if (!r.ok) {
        setAvisoIA(r.mensaje)
        cupoDibujoIA().then(setCupoIA)
        return
      }
      setCupoIA((c0) => (c0 ? { ...c0, quedan: r.quedan } : c0))
      // si mientras tanto subió otra foto, este dibujo ya no le corresponde
      if (originalRef.current !== img) return
      const dibujo = new Image()
      dibujo.onload = () => {
        if (originalRef.current !== img) return
        imgRef.current = dibujo
        setProporcion(dibujo.naturalHeight / dibujo.naturalWidth)
        setConIA(true)
        // el dibujo ya trae los trazos: se graba tramado, no como boceto otra vez
        setEstilo((e) => (e === "boceto" ? "tramado" : e))
        setVersion((v) => v + 1)
      }
      dibujo.onerror = () => setAvisoIA("No se pudo abrir el dibujo. Prueba de nuevo.")
      dibujo.src = r.imagen
    } catch {
      // se cayó la conexión con la tienda: el intento pudo contarse
      setAvisoIA("Se perdió la conexión. Revisa tu internet y prueba de nuevo; tu cupo de hoy se actualiza abajo.")
      cupoDibujoIA().then(setCupoIA)
    } finally {
      setDibujando(false)
    }
  }
  const volverAFoto = () => {
    const img = originalRef.current
    if (!img) return
    imgRef.current = img
    setProporcion(img.naturalHeight / img.naturalWidth)
    setConIA(false)
    setVersion((v) => v + 1)
  }

  // pegar con Ctrl+V
  useEffect(() => {
    const pegar = (e: ClipboardEvent) => {
      const it = Array.from(e.clipboardData?.items || []).find((x) => x.type.startsWith("image/"))
      if (it) abrir(it.getAsFile())
    }
    window.addEventListener("paste", pegar)
    return () => window.removeEventListener("paste", pegar)
  })

  const clave = JSON.stringify([version, W, H, aj, estilo, difusion, celda, umbral])
  useEffect(() => {
    const img = imgRef.current
    if (!img || !tamOk || muyGrande || !lienzo.current) return
    setProcesando(true)
    const t = window.setTimeout(() => {
      const k = Math.min(1, Math.sqrt(MAX_VISTA / (W * H)))
      const w = Math.max(1, Math.round(W * k))
      const h = Math.max(1, Math.round(H * k))
      const g = grisDe(img, w, h)
      if (g && lienzo.current) {
        const r = grabar(g, w, h, opciones(k), String(version))
        pintar(lienzo.current, r, w, h)
        setInfo({ cobertura: cobertura(r), reducida: k < 1 })
      }
      setProcesando(false)
    }, 200)
    return () => window.clearTimeout(t)
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps

  const archivo = `${nombre || "foto"}-grabado-${r1(anchoMM)}x${r1(altoMM)}mm-${dpi}dpi`

  // la imagen final se calcula completa al descargar
  const final = (listo: (png: Uint8Array) => void) => {
    const img = imgRef.current
    if (!img || !tamOk || muyGrande) return
    setPreparando(true)
    window.setTimeout(() => {
      try {
        const g = grisDe(img, W, H)
        if (!g) return setPreparando(false)
        const c = document.createElement("canvas")
        pintar(c, grabar(g, W, H, opciones(1)), W, H)
        c.toBlob(async (b) => {
          if (b) listo(pngConDPI(new Uint8Array(await b.arrayBuffer()), dpi))
          setPreparando(false)
        }, "image/png")
      } catch {
        // (sin memoria con una imagen muy grande: que los botones no se queden apagados)
        setPreparando(false)
        setError("No alcanzó la memoria del navegador para esta imagen. Baja el tamaño o la resolución.")
      }
    }, 50)
  }
  const bajarPNG = () => final((png) => bajar(`${archivo}.png`, new Blob([png.buffer as ArrayBuffer], { type: "image/png" })))
  const bajarSVG = () =>
    final((png) => {
      let s = ""
      for (let i = 0; i < png.length; i += 0x8000) s += String.fromCharCode(...png.subarray(i, i + 0x8000))
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${r1(anchoMM)}mm" height="${r1(altoMM)}mm" viewBox="0 0 ${r1(anchoMM)} ${r1(altoMM)}"><image width="${r1(anchoMM)}" height="${r1(altoMM)}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${btoa(s)}"/></svg>\n`
      bajar(`${archivo}.svg`, new Blob([svg], { type: "image/svg+xml" }))
    })

  // Del grabado a la solicitud de fabricación, con el PNG ya adjunto
  const fabricar = () =>
    final((png) => {
      const ok = mandarAFabricar(`${archivo}.png`, png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer, locale, {
        pieza: "Grabado láser de foto",
        medidas: `${r1(anchoMM)} × ${r1(altoMM)} mm`,
        material,
        proceso: "Grabado",
      })
      if (!ok) setAvisoFabricar("La imagen es muy grande para mandarla así. Descarga el PNG y súbelo en la solicitud.")
    })

  return (
    <div className="w-full bg-[#FFFFFF]">
      <section className="px-4 lg:px-8 pt-4 pb-3">
        <span className="inline-block text-[12px] font-bold tracking-wide uppercase bg-[#E6F4EC] text-[#16794F] px-3 py-1 rounded-full"><T>Gratis</T></span>
        <h1 className="font-display text-[26px] lg:text-[34px] font-bold m-0 mt-2 text-[#1B1B18]"><T>Foto para grabado láser</T></h1>
        <p className="m-0 mt-1 text-[15px] text-[#6B6A63] max-w-[720px]">
          <T>Convierte una foto en una imagen lista para grabar en madera, MDF, piel, pizarra o acrílico, al tamaño y la resolución de tu láser. Tu foto no se sube a ningún servidor, salvo que elijas el dibujo con IA.</T>
        </p>
      </section>

      <div className={`px-4 lg:px-4 xl:px-8 pb-12 ${REJILLA_ESTUDIO}`}>
        <section className="bg-white border border-[#E7E4DC] rounded-[14px] p-4 lg:p-5 flex flex-col gap-4">
          {cabecera}
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); abrir(e.dataTransfer.files?.[0]) }}
            className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-[#E7E4DC] rounded-[12px] cursor-pointer hover:border-[#C2560A] hover:bg-[#FFF8F1] text-center"
          >
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#C2560A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M3 16l5-5 4 4 3-3 6 6M15.5 9h.01" />
            </svg>
            <span className="text-[14px] font-semibold text-[#1B1B18]"><T>{nombre ? `${nombre} (cambiar)` : "Sube tu foto"}</T></span>
            <span className="text-[12px] text-[#6B6A63]"><T>JPG, PNG o WebP · hasta 20 MB · también con Ctrl+V</T></span>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="hidden" onChange={(e) => abrir(e.target.files?.[0])} />
          </label>
          <ProbarEjemplo slug="grabado-foto" abrir={abrir} />
          {error && <p className="m-0 text-[13.5px] text-[#8A1C1C]"><T>{error}</T></p>}

          {nombre && cupoIA?.disponible && (
            <div className="flex flex-col gap-2 rounded-[12px] border border-[#F2C98F] bg-[#FDEEE1] p-3" data-testid="dibujo-ia">
              <span className="text-[14px] font-semibold text-[#1B1B18]"><T>Dibujo a lápiz con IA</T></span>
              <span className="text-[12.5px] text-[#4A4943]">
                <T>La IA redibuja tu foto como un dibujo a lápiz con fondo blanco, ideal para grabar caras y fotos familiares.</T>{" "}
                <T>{`Gratis: te quedan ${cupoIA.quedan} de ${cupoIA.limite} hoy.`}</T>
              </span>
              {conIA ? (
                <button type="button" onClick={volverAFoto} className="self-start text-[13px] font-semibold text-[#B34D07] hover:underline">
                  <T>Volver a mi foto original</T>
                </button>
              ) : (
                <>
                  <label className="flex items-start gap-2 text-[12.5px] text-[#4A4943]">
                    <input type="checkbox" checked={aceptaIA} onChange={(e) => setAceptaIA(e.target.checked)} className="mt-0.5" />
                    <span><T>Acepto que mi foto se envíe a un servicio externo de inteligencia artificial (fal.ai) para dibujarla. HETNA no la guarda.</T></span>
                  </label>
                  <button
                    type="button"
                    onClick={() => void dibujarIA()}
                    disabled={!aceptaIA || dibujando || cupoIA.quedan <= 0}
                    className="rounded-[10px] bg-[#C2560A] px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-50"
                  >
                    {dibujando ? <T>Dibujando… (hasta 2 minutos)</T> : <T>Dibujar con IA</T>}
                  </button>
                </>
              )}
              {avisoIA && <span role="alert" className="text-[12.5px] text-[#8A1C1C]"><T>{avisoIA}</T></span>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Ancho del grabado</T></span>
              <span className="flex items-center bg-white border border-[#E7E4DC] rounded-[10px] focus-within:border-[#C2560A]">
                <input type="text" inputMode="decimal" value={ancho} onChange={(e) => setAncho(e.target.value)} className="w-full min-w-0 px-3 py-2.5 text-[16px] text-[#1B1B18] bg-transparent outline-none" />
                <span className="pr-3 text-[13px] text-[#9A978C]"><T>mm</T></span>
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Resolución</T></span>
              <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="px-3 py-2.5 text-[16px] text-[#1B1B18] bg-white border border-[#E7E4DC] rounded-[10px] outline-none focus:border-[#C2560A]">
                {DPIS.map((d) => <option key={d} value={d}>{d} DPI</option>)}
              </select>
            </label>
          </div>
          {!tamOk && <p className="m-0 text-[12.5px] text-[#8A1C1C]"><T>Escribe un ancho entre 1 y 2000 mm.</T></p>}
          {muyGrande && <p className="m-0 text-[12.5px] text-[#8A1C1C]"><T>Es demasiado grande para el navegador. Baja el tamaño o la resolución.</T></p>}

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Material</T></span>
            <div className="flex flex-wrap gap-2">
              {MATERIALES.map((m) => (
                <Opcion key={m.nombre} activa={material === m.nombre} onClick={() => { setMaterial(m.nombre); setAj(m.a) }}>{m.nombre}</Opcion>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Estilo</T></span>
            <div className="flex flex-wrap gap-2">
              {ESTILOS.map((e) => <Opcion key={e.id} activa={estilo === e.id} onClick={() => setEstilo(e.id)}>{e.nombre}</Opcion>)}
            </div>
          </div>
          {estilo === "tramado" && (
            <div className="flex flex-wrap gap-1.5">
              {DIFUSIONES.map((d) => (
                <button key={d.id} type="button" onClick={() => setDifusion(d.id)} className={`text-[12px] font-semibold border px-2.5 py-1 rounded-full ${difusion === d.id ? "bg-[#142033] text-white border-[#142033]" : "bg-[#FFFFFF] text-[#1B1B18] border-[#E7E4DC] hover:border-[#C2560A]"}`}>
                  {d.nombre}
                </button>
              ))}
            </div>
          )}
          {estilo === "semitono" && (
            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Tamaño del punto</T></span>
              <span className="flex items-center bg-white border border-[#E7E4DC] rounded-[10px] focus-within:border-[#C2560A]">
                <input type="text" inputMode="decimal" value={celda} onChange={(e) => setCelda(e.target.value)} className="w-full min-w-0 px-3 py-2.5 text-[16px] text-[#1B1B18] bg-transparent outline-none" />
                <span className="pr-3 text-[13px] text-[#9A978C]"><T>mm</T></span>
              </span>
            </label>
          )}
          {estilo === "umbral" && <Deslizador etiqueta="Umbral" valor={umbral} min={1} max={254} cambiar={setUmbral} />}

          <Deslizador etiqueta="Brillo" valor={aj.brillo} min={-100} max={100} cambiar={(v) => setAj({ ...aj, brillo: v })} />
          <Deslizador etiqueta="Contraste" valor={aj.contraste} min={-100} max={100} cambiar={(v) => setAj({ ...aj, contraste: v })} />
          <Deslizador etiqueta="Medios tonos (gamma)" valor={aj.gamma} min={0.3} max={3} paso={0.05} cambiar={(v) => setAj({ ...aj, gamma: v })} />
          <Deslizador etiqueta="Nitidez" valor={aj.nitidez} min={0} max={100} cambiar={(v) => setAj({ ...aj, nitidez: v })} />
          <label className="flex items-center gap-2 text-[14px] text-[#1B1B18]">
            <input type="checkbox" checked={aj.invertir} onChange={(e) => setAj({ ...aj, invertir: e.target.checked })} className="w-4 h-4 accent-[#C2560A]" />
            <T>Invertir (el grabado sale claro)</T>
          </label>
          <label className="flex items-center gap-2 text-[14px] text-[#1B1B18]">
            <input type="checkbox" checked={aj.espejo} onChange={(e) => setAj({ ...aj, espejo: e.target.checked })} className="w-4 h-4 accent-[#C2560A]" />
            <T>Espejo (grabar por detrás o sellos)</T>
          </label>
        </section>

        <section className="flex flex-col gap-4 min-w-0">
          {!nombre && (
            <div className="bg-white border border-[#E7E4DC] rounded-[14px] p-6 text-[14.5px] text-[#6B6A63] flex flex-col gap-2">
              <p className="m-0 font-semibold text-[#1B1B18]"><T>Para que salga bien</T></p>
              <ul className="m-0 pl-5 flex flex-col gap-1">
                <li><T>Usa una foto nítida, con buena luz y fondo sencillo.</T></li>
                <li><T>El tramado Jarvis es el más usado para madera; en pizarra y anodizado se invierte.</T></li>
                <li><T>Graba primero una prueba pequeña para ajustar potencia y velocidad.</T></li>
              </ul>
            </div>
          )}
          <div className={nombre ? "flex flex-col gap-4" : "hidden"}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Opcion activa={acercar} onClick={() => setAcercar(!acercar)}><T>{acercar ? "Ver completa" : "Acercar"}</T></Opcion>
              <span className="text-[13px] text-[#6B6A63]" aria-live="polite">
                <T>{procesando ? "Procesando..." : info?.reducida ? "Vista previa reducida; el archivo sale completo" : ""}</T>
              </span>
            </div>
            <div className={`bg-white border border-[#E7E4DC] rounded-[14px] p-3 ${acercar ? "overflow-auto max-h-[560px]" : "flex items-center justify-center"}`}>
              <canvas
                ref={lienzo}
                className={acercar ? "max-w-none [image-rendering:pixelated]" : "max-w-full max-h-[520px] h-auto"}
                style={acercar ? { width: "auto" } : undefined}
              />
            </div>
            {tamOk && (
              <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2 m-0">
                {[
                  ["Tamaño", `${r1(anchoMM)} × ${r1(altoMM)} mm`],
                  ["Píxeles", `${W} × ${H}`],
                  ["Resolución", `${dpi} DPI`],
                  ["Se quema", info ? `${Math.round(info.cobertura * 100)}% del área` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-white border border-[#E7E4DC] rounded-[12px] px-3 py-2.5">
                    <dt className="text-[12px] text-[#6B6A63]">{k}</dt>
                    <dd className="m-0 text-[14px] font-semibold text-[#1B1B18]">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        <ColumnaExportar listo={!!nombre}>
          <div className={nombre ? "flex flex-col gap-4" : "hidden"}>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              <button type="button" disabled={preparando || !tamOk || muyGrande} onClick={bajarPNG} className="bg-[#142033] hover:bg-[#0F1826] disabled:opacity-50 text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>{preparando ? "Preparando..." : "Descargar PNG"}</T>
              </button>
              <button type="button" disabled={preparando || !tamOk || muyGrande} onClick={bajarSVG} className="bg-[#142033] hover:bg-[#0F1826] disabled:opacity-50 text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Descargar SVG</T>
              </button>
              <button type="button" disabled={preparando || !tamOk || muyGrande} onClick={fabricar} className="bg-[#C2560A] hover:bg-[#A84A08] disabled:opacity-50 text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Fabrícamelo</T>
              </button>
            </div>
            {avisoFabricar && <p className="m-0 text-[12.5px] text-[#B3261E]">{avisoFabricar}</p>}
            <p className="m-0 text-[12.5px] text-[#6B6A63]">
              <T>El PNG lleva guardada la resolución: LightBurn y otros programas lo abren al tamaño exacto. En el programa usa el modo «pasar» (threshold o pass-through) para que no vuelva a tramar la imagen.</T>
            </p>
          </div>
        </ColumnaExportar>
      </div>
    </div>
  )
}
