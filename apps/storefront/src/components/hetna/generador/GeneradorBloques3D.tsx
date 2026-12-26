"use client"

// De STL a bloques para armar (hetnacnc.com/mx/disenar/stl-a-bloques): un modelo 3D o una imagen se
// convierte en bloques que se imprimen, con su tamaño, su unión y sus colores. Se descargan las camas
// listas, un STL por tipo de bloque y el instructivo capa por capa. Todo en el navegador.
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { ProbarEjemplo } from "@/components/hetna/estudio/ProbarEjemplo"
import { descargar, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { mandarArchivosAFabricar } from "@/lib/generador/aCotizador"
import { ALTOS, type AltoBloque, type Armado, BLOQUES_BASE, type OpcionesBloques, type Union, cabeEnCama, listaDePiezas } from "@/lib/generador/bloques3d"
import type { Juego, MedidasUnion } from "@/lib/generador/bloques3dPiezas"
import type { Fuente, ImagenRGBA, PedidoBloques } from "@/lib/generador/bloques3dTrabajo"
import { PALETA } from "@/lib/generador/multicolor"
import { tomarModelo } from "@/lib/generador/pasarModelo"
import { leerOBJ, leerSTL, type Malla } from "@/lib/generador/vectores"
import { camaGuardada } from "@/lib/hetna/cama-elegida"

const Vista = dynamic(() => import("./BloquesVista"), { ssr: false, loading: () => <div className="h-[380px] w-full rounded-[12px] bg-[#F4F2EC] lg:h-[560px]" /> })

const LIMITE = 60 * 1024 * 1024
const HEX = PALETA.map((c) => c.hex)
const c = (id: string) => Math.max(0, PALETA.findIndex((p) => p.id === id))
const TAMANOS = [8, 10, 12, 16, 20]
const UNIONES: { id: Union; nombre: string; nota: string }[] = [
  { id: "botones", nombre: "Botones a presión", nota: "Botones arriba y tubos por dentro. Con 8 mm es la medida estándar; de 12 mm en adelante es más fácil de imprimir." },
  { id: "espiga", nombre: "Espiga cuadrada", nota: "Bloque macizo con espigas cuadradas. Lo más fácil de imprimir y muy firme." },
  { id: "pernos", nombre: "Pernos sueltos", nota: "Agujeros en las dos caras y pernos que imprimes aparte: por fuera casi no se ve la unión." },
  { id: "imanes", nombre: "Imanes", nota: "Cajas para imanes redondos en las dos caras. No es para niños." },
  { id: "liso", nombre: "Lisos para pegar", nota: "Bloques sin unión, con las seis caras planas." },
]
const ALTURAS: { id: AltoBloque; nombre: string }[] = [{ id: "normal", nombre: "Normal" }, { id: "cubo", nombre: "Cubo" }, { id: "bajo", nombre: "Bajo (un tercio)" }]
const COLORES_INICIO = [c("rojo"), c("amarillo"), c("azul"), c("verde")]
const FRANJAS_INICIO = [c("rojo"), c("blanco"), c("azul"), c("amarillo"), c("verde"), c("naranja")]

/** La imagen achicada: con esto sobra para sacar un color por bloque. */
async function leerImagen(f: File): Promise<ImagenRGBA> {
  const im = await createImageBitmap(f), k = Math.min(1, 480 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k))
  const lienzo = document.createElement("canvas")
  lienzo.width = w
  lienzo.height = h
  const x = lienzo.getContext("2d", { willReadFrequently: true })!
  x.drawImage(im, 0, 0, w, h)
  im.close()
  return { data: x.getImageData(0, 0, w, h).data, width: w, height: h }
}

const Opcion = ({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={activa} onClick={onClick} className={`rounded-[8px] border px-3 py-2 text-[13px] font-semibold ${activa ? "border-[#142033] bg-[#142033] text-white" : "border-[#E7E4DC] bg-white text-[#1B1B18] hover:border-[#C2560A]"}`}>{children}</button>
)
const Numero = ({ etiqueta, valor, cambiar, sufijo = "mm" }: { etiqueta: string; valor: string; cambiar: (v: string) => void; sufijo?: string }) => (
  <label className="flex min-w-0 flex-col gap-1">
    <span className="text-[12px] font-semibold text-[#6B6A63]"><T>{etiqueta}</T></span>
    <span className="flex items-center rounded-[10px] border border-[#E7E4DC] bg-white focus-within:border-[#C2560A]">
      <input type="text" inputMode="decimal" value={valor} onChange={(e) => cambiar(e.target.value)} className="w-full min-w-0 bg-transparent px-2.5 py-2 text-[15px] text-[#1B1B18] outline-none" />
      <span className="pr-2.5 text-[12px] text-[#6B6A63]">{sufijo}</span>
    </span>
  </label>
)
const Grupo = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-2 border-t border-[#E7E4DC] pt-4 first:border-0 first:pt-0">
    <span className="text-[13px] font-semibold text-[#1B1B18]"><T>{titulo}</T></span>
    {children}
  </div>
)
const Casilla = ({ activa, cambiar, children }: { activa: boolean; cambiar: (v: boolean) => void; children: string }) => (
  <label className="flex cursor-pointer items-start gap-2 text-[13.5px] text-[#1B1B18]">
    <input type="checkbox" checked={activa} onChange={(e) => cambiar(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#C2560A]" />
    <span><T>{children}</T></span>
  </label>
)
function Muestra({ i, activa, onClick }: { i: number; activa: boolean; onClick: () => void }) {
  const tr = useT()
  return <button type="button" title={tr(PALETA[i].nombre)} aria-label={tr(PALETA[i].nombre)} aria-pressed={activa} onClick={onClick} className={`h-8 w-8 rounded-full border-2 ${activa ? "border-[#C2560A] ring-2 ring-[#C2560A]/40" : "border-[#D8D4C9]"}`} style={{ background: PALETA[i].hex }} />
}

type Hecho = { armado: Armado; juego: Juego; pedido: PedidoBloques }

export function GeneradorBloques3D() {
  const tr = useT()
  const { locale } = useParams<{ locale: string }>()
  const [fuente, setFuente] = useState<Fuente | null>(null)
  const [nombre, setNombre] = useState("")
  const [error, setError] = useState("")
  const [cargando, setCargando] = useState("")
  const [aviso, setAviso] = useState("")
  const [medida, setMedida] = useState("160")
  const [arriba, setArriba] = useState<OpcionesBloques["arriba"]>("z")
  const [paso, setPaso] = useState("12")
  const [alto, setAlto] = useState<AltoBloque>("normal")
  const [largoMax, setLargoMax] = useState(6)
  const [anchos, setAnchos] = useState(true)
  const [union, setUnion] = useState<Union>("botones")
  const [holgura, setHolgura] = useState("0.1")
  const [imanD, setImanD] = useState("6")
  const [imanH, setImanH] = useState("2")
  const [pared, setPared] = useState(2)
  const [apoyos, setApoyos] = useState(true)
  const [placa, setPlaca] = useState(true)
  const [tapas, setTapas] = useState(false)
  const [modo, setModo] = useState<"franjas" | "azar">("franjas")
  const [franjas, setFranjas] = useState<{ color: number; hasta: number }[]>([{ color: c("rojo"), hasta: 1 }])
  const [colores, setColores] = useState<number[]>(COLORES_INICIO)
  const [colorPlaca, setColorPlaca] = useState(c("gris"))
  const [cama, setCama] = useState(["220", "220"])
  const [hecho, setHecho] = useState<Hecho | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [capa, setCapa] = useState(9999)
  const [pincel, setPincel] = useState<number | null>(null)
  const [pintados, setPintados] = useState<Record<number, number>>({})
  const [armandoZip, setArmandoZip] = useState(false)
  const deImagen = !!fuente && "imagen" in fuente

  useEffect(() => { const p = camaGuardada().propia; if (p && p.x >= 30 && p.y >= 30) setCama([String(p.x), String(p.y)]) }, [])

  const abriendo = useRef(0)
  const abrir = async (f: File | undefined) => {
    const vez = ++abriendo.current
    setError("")
    setAviso("")
    if (!f) return
    if (f.size > LIMITE) return setError("El archivo pesa más de 60 MB.")
    const ext = (f.name.split(".").pop() || "").toLowerCase()
    setCargando(ext === "step" || ext === "stp" ? "Abriendo el STEP con el motor CAD (la primera vez baja ~23 MB)..." : "Leyendo archivo...")
    try {
      let nueva: Fuente
      if (["png", "jpg", "jpeg", "webp"].includes(ext)) nueva = { imagen: await leerImagen(f) }
      else {
        let m: Malla
        if (ext === "stl") m = leerSTL(await f.arrayBuffer())
        else if (ext === "obj") m = leerOBJ(await f.text())
        else if (ext === "step" || ext === "stp") m = (await (await import("@/lib/generador/step")).leerSTEP(f, "normal")).malla
        else return setError("Formato no compatible. Sube un STL, OBJ, STEP o una imagen.")
        if (m.tris.length < 36) return setError("El archivo no trae un modelo 3D.")
        nueva = { malla: m }
      }
      // mientras tanto subieron otro
      if (vez !== abriendo.current) return
      const imagen = "imagen" in nueva
      if (imagen !== deImagen) {
        // un cuadro es plano: bloques bajos, sin placa y con todos los colores
        setAlto(imagen ? "bajo" : "normal")
        setPlaca(!imagen)
        setMedida(imagen ? "256" : "160")
        setPaso(imagen ? "8" : "12") // 32 bloques por lado: se distingue y no gasta tanto
        if (imagen) { setUnion("botones"); setColores(PALETA.map((_, i) => i)) } else setColores(COLORES_INICIO)
      }
      setNombre(f.name.replace(/\.[^.]+$/, ""))
      setHecho(null)
      setFuente(nueva)
    } catch (e) {
      if (vez === abriendo.current) setError(ext === "step" || ext === "stp" ? (e as Error).message : "No pude leer el archivo. Revisa que no esté dañado.")
    } finally {
      if (vez === abriendo.current) setCargando("")
    }
  }
  // lo que mandó otra herramienta con "Convertir en bloques"
  const abrirRef = useRef(abrir)
  abrirRef.current = abrir
  useEffect(() => { const f = tomarModelo("stl-a-bloques"); if (f) void abrirRef.current(f) }, [])

  const medidas = useMemo<MedidasUnion>(() => ({ union, paso: numero(paso), alto, holgura: numero(holgura), imanD: numero(imanD), imanH: numero(imanH) }), [union, paso, alto, holgura, imanD, imanH])
  const pedido = useMemo<PedidoBloques>(() => ({
    op: { ...BLOQUES_BASE, paso: numero(paso), alto, medida: numero(medida), arriba, pared, largoMax, anchos, apoyos, placa, union, tapas },
    medidas, modo, franjas, colores,
  }), [paso, alto, medida, arriba, pared, largoMax, anchos, apoyos, placa, union, tapas, medidas, modo, franjas, colores])

  const trabajador = useRef<Worker | null>(null)
  const ocupado = useRef(false)
  const enviada = useRef<Fuente | null>(null)
  const turno = useRef(0)
  useEffect(() => () => trabajador.current?.terminate(), [])
  useEffect(() => {
    const id = ++turno.current
    if (!fuente) return
    if (!(pedido.op.medida >= 20 && pedido.op.medida <= 2000)) { setCalculando(false); return setError("La medida final va de 20 a 2000 mm.") }
    setCalculando(true)
    const reloj = setTimeout(() => {
      const listo = (d: { armado?: Armado; juego?: Juego; error?: string }) => {
        if (id !== turno.current) return
        setCalculando(false)
        if (d.armado && d.juego) { setHecho({ armado: d.armado, juego: d.juego, pedido }); setPintados({}); setCapa(9999); setError("") } else { setHecho(null); setError(d.error || "No se pudo convertir el modelo.") }
      }
      const aqui = () => import("@/lib/generador/bloques3dTrabajo").then((m) => m.trabajarBloques(fuente, pedido)).then(listo).catch((e) => listo({ error: (e as Error).message }))
      // si va atrasado con un pedido viejo, se empieza de nuevo en vez de esperarlo
      if (ocupado.current) { trabajador.current?.terminate(); trabajador.current = null }
      try { if (!trabajador.current) { trabajador.current = new Worker(new URL("../../../lib/generador/bloques3d.worker.ts", import.meta.url)); enviada.current = null } } catch { return void aqui() }
      const w = trabajador.current
      ocupado.current = true
      const sinTrabajador = () => { w.terminate(); trabajador.current = null; ocupado.current = false; if (id === turno.current) void aqui() }
      w.onmessage = (e) => { if (e.data.id !== id) return; if (e.data.motor) return sinTrabajador(); ocupado.current = false; listo(e.data) }
      w.onerror = sinTrabajador
      if (enviada.current === fuente) return w.postMessage({ id, pedido })
      enviada.current = fuente
      if ("imagen" in fuente) return w.postMessage({ id, fuente, pedido })
      // los números juntos pasan sin copiarse uno por uno: con un STL pesado, la página se trababa
      const tris = Float64Array.from(fuente.malla.tris)
      w.postMessage({ id, fuente: { malla: { tris, avisos: [] } }, pedido }, [tris.buffer])
    }, 300)
    return () => clearTimeout(reloj)
  }, [fuente, pedido])

  const armado = useMemo<Armado | null>(() => (hecho ? { ...hecho.armado, bloques: Object.keys(pintados).length ? hecho.armado.bloques.map((b, i) => (pintados[i] === undefined ? b : { ...b, color: pintados[i] })) : hecho.armado.bloques } : null), [hecho, pintados])
  const lista = useMemo(() => (armado && hecho ? listaDePiezas(armado.bloques, hecho.pedido.op.tapas) : []), [armado, hecho])
  const alDia = !!hecho && hecho.pedido === pedido && !calculando
  const real = hecho && { x: hecho.armado.rejilla.nx * hecho.pedido.op.paso, y: hecho.armado.rejilla.ny * hecho.pedido.op.paso, z: hecho.armado.rejilla.nz * hecho.pedido.op.paso * ALTOS[hecho.pedido.op.alto] }
  const nz = hecho?.armado.rejilla.nz ?? 1
  const camaN = [Math.max(30, numero(cama[0]) || 220), Math.max(30, numero(cama[1]) || 220), 250] as [number, number, number]

  const noCaben = hecho ? Object.entries(hecho.juego.solidos).filter(([, s]) => !cabeEnCama(s.tam, camaN)).map(([id]) => id) : []

  const armarZip = async () => {
    if (!hecho || !armado) return null
    const [{ archivosDelJuego, zipDelJuego }, { pruebaDeAjuste }] = await Promise.all([import("@/lib/generador/bloques3dArchivos"), import("@/lib/generador/bloques3dPiezas")])
    const v = await archivosDelJuego({ nombre: nombre || "bloques", armado, juego: hecho.juego, medidas: hecho.pedido.medidas, tapas: hecho.pedido.op.tapas, colorPlaca, cama: camaN, prueba: await pruebaDeAjuste(hecho.pedido.medidas) }, tr)
    return zipDelJuego(v) as unknown as ArrayBuffer
  }
  const conZip = async (hacer: (z: ArrayBuffer) => void) => {
    setArmandoZip(true)
    setAviso("")
    try { const z = await armarZip(); if (z) hacer(z) } catch { setAviso("No se pudo armar el ZIP. Prueba con menos bloques.") } finally { setArmandoZip(false) }
  }
  const bajarPrueba = async () => {
    setAviso("")
    const [{ pruebaDeAjuste, revisarUnion }, { mallaSTL }, { zipSync }] = await Promise.all([import("@/lib/generador/bloques3dPiezas"), import("@/lib/generador/vectores"), import("fflate")])
    const mal = revisarUnion(medidas)
    if (mal) return setAviso(mal)
    const p = await pruebaDeAjuste(medidas)
    descargar("prueba-de-ajuste.zip", zipSync(Object.fromEntries(p.map((x) => [`bloque-2x2-holgura-${x.holgura.toFixed(2)}.stl`, new Uint8Array(mallaSTL(x.malla))]))) as unknown as ArrayBuffer, "application/zip")
  }
  const fabricar = () => conZip((z) => {
    if (!armado || !real) return
    const ok = mandarArchivosAFabricar([{ nombre: `${nombre}-bloques.zip`, contenido: new Blob([z], { type: "application/zip" }) }], locale, {
      pieza: `${nombre}: ${armado.bloques.length} bloques para armar`, medidas: `${[real.x, real.y, real.z].map(Math.round).join(" × ")} mm (armado)`, proceso: "Impresión 3D", cantidad: "1 juego",
      nota: `Imprimir el juego de ${armado.bloques.length} bloques (botón de ${paso} mm, ${UNIONES.find((u) => u.id === union)?.nombre.toLowerCase()}). El ZIP trae las camas por color, un STL por bloque, la prueba de ajuste y el instructivo. ${lista.map((p) => `${p.cuantos} de ${p.id} ${PALETA[p.color].nombre}`).join(", ")}.`.slice(0, 1400),
    })
    if (!ok) setAviso("El proyecto es muy grande para mandarlo. Descarga el ZIP y súbelo en la solicitud.")
  })
  const ponerFranjas = (n: number) => setFranjas((f) => Array.from({ length: n }, (_, i) => ({ color: f[i]?.color ?? FRANJAS_INICIO[i], hasta: (i + 1) / n })))

  return (
    <main className="flex-1 bg-[#FFFFFF]">
      <section className="px-4 pb-4 pt-6 lg:px-8">
        <span className="inline-block rounded-full bg-[#E6F4EC] px-3 py-1 text-[12px] font-bold tracking-wide text-[#16794F]"><T>GRATIS · SIN MARCA DE AGUA</T></span>
        <h1 className="m-0 mt-2 font-display text-[26px] font-bold text-[#1B1B18] lg:text-[34px]"><T>Convierte tu STL en bloques para armar</T></h1>
        <p className="m-0 mt-1 max-w-[760px] text-[15px] text-[#6B6A63]">
          <T>Sube un modelo 3D o una imagen y sale convertido en bloques que se imprimen y se arman. Tú eliges el tamaño del bloque, cómo se unen y los colores. Descargas las camas listas y el instructivo capa por capa. Tu archivo no sale de tu navegador.</T>
        </p>
      </section>

      <div className="grid items-start gap-5 px-4 pb-12 lg:grid-cols-[380px_1fr] lg:px-8">
        <section className="flex flex-col gap-4 rounded-[14px] border border-[#E7E4DC] bg-white p-4 lg:p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-[#E7E4DC] p-5 text-center hover:border-[#C2560A] hover:bg-[#FFF8F1]">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#C2560A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" /></svg>
            <span className="text-[14px] font-semibold text-[#1B1B18]"><T>{nombre || "Sube tu modelo o tu imagen"}</T></span>
            <span className="text-[12px] text-[#6B6A63]"><T>STL, OBJ, STEP, JPG o PNG · hasta 60 MB</T></span>
            <input type="file" accept=".stl,.obj,.step,.stp,.png,.jpg,.jpeg,.webp" className="sr-only" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          <ProbarEjemplo slug="stl-a-bloques" abrir={abrir} />
          {cargando && <p className="m-0 text-[13px] text-[#6B6A63]"><T>{cargando}</T></p>}
          {error && <p role="alert" className="m-0 text-[13.5px] text-[#8A1C1C]"><T>{error}</T></p>}

          <Grupo titulo="Tamaño del modelo armado">
            <Numero etiqueta={deImagen ? "Lado más largo del cuadro" : "Lado más largo"} valor={medida} cambiar={setMedida} />
            {!deImagen && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12.5px] text-[#6B6A63]"><T>Hacia arriba va el eje</T></span>
                {(["z", "y", "x"] as const).map((e) => <Opcion key={e} activa={arriba === e} onClick={() => setArriba(e)}>{e.toUpperCase()}</Opcion>)}
              </div>
            )}
          </Grupo>

          <Grupo titulo="Tamaño del bloque">
            <div className="flex flex-wrap gap-1.5">{TAMANOS.map((t) => <Opcion key={t} activa={numero(paso) === t} onClick={() => setPaso(String(t))}>{t} mm</Opcion>)}</div>
            <div className="grid grid-cols-2 gap-2">
              <Numero etiqueta="Lado de un botón" valor={paso} cambiar={setPaso} />
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#6B6A63]"><T>Bloque más largo</T></span>
                <select value={largoMax} onChange={(e) => setLargoMax(Number(e.target.value))} className="rounded-[10px] border border-[#E7E4DC] bg-white px-2.5 py-2.5 text-[14px] text-[#1B1B18]">
                  {[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{tr(`${n} botones`)}</option>)}
                </select>
              </label>
            </div>
            <span className="text-[12px] font-semibold text-[#6B6A63]"><T>Altura</T></span>
            <div className="flex flex-wrap gap-1.5">{ALTURAS.map((a) => <Opcion key={a.id} activa={alto === a.id} onClick={() => { setAlto(a.id); if (a.id === "bajo" && union !== "liso") setUnion("botones") }}><T como="Bloque">{a.nombre}</T></Opcion>)}</div>
            <Casilla activa={anchos} cambiar={setAnchos}>Usar también bloques de 2 de ancho</Casilla>
          </Grupo>

          <Grupo titulo="Cómo se unen los bloques">
            <div className="flex flex-wrap gap-1.5">{UNIONES.map((u) => <Opcion key={u.id} activa={union === u.id} onClick={() => { setUnion(u.id); if (alto === "bajo" && u.id !== "botones" && u.id !== "liso") setAlto("normal") }}><T como="Bloque">{u.nombre}</T></Opcion>)}</div>
            <span className="text-[12.5px] text-[#6B6A63]"><T>{UNIONES.find((u) => u.id === union)!.nota}</T></span>
            <div className="grid grid-cols-3 gap-2">
              {union !== "liso" && <Numero etiqueta="Holgura" valor={holgura} cambiar={setHolgura} />}
              {union === "imanes" && <><Numero etiqueta="Imán Ø" valor={imanD} cambiar={setImanD} /><Numero etiqueta="Imán alto" valor={imanH} cambiar={setImanH} /></>}
            </div>
            {union !== "liso" && (
              <button type="button" onClick={() => void bajarPrueba().catch((e) => setAviso((e as Error).message))} className="self-start text-[13px] font-semibold text-[#A84A08] underline"><T>Descargar la prueba de ajuste</T></button>
            )}
            {!hecho && aviso && <p role="alert" className="m-0 text-[13px] text-[#8A1C1C]"><T>{aviso}</T></p>}
            {(union === "botones" || union === "espiga") && <Casilla activa={tapas} cambiar={setTapas}>Sin botones en los bloques que quedan arriba</Casilla>}
          </Grupo>

          {!deImagen && (
            <Grupo titulo="Por dentro">
              <div className="flex flex-wrap gap-1.5">{[0, 1, 2, 3].map((n) => <Opcion key={n} activa={pared === n} onClick={() => setPared(n)}><T>{n ? `Pared de ${n}` : "Macizo"}</T></Opcion>)}</div>
              <Casilla activa={placa} cambiar={setPlaca}>Con placa abajo</Casilla>
              <Casilla activa={apoyos} cambiar={setApoyos}>Poner bloques de apoyo a lo que quede en el aire</Casilla>
            </Grupo>
          )}

          <Grupo titulo="Colores">
            {!deImagen && (
              <div className="flex flex-wrap gap-1.5">
                <Opcion activa={modo === "franjas"} onClick={() => setModo("franjas")}><T>Por franjas</T></Opcion>
                <Opcion activa={modo === "azar"} onClick={() => setModo("azar")}><T>Revueltos</T></Opcion>
              </div>
            )}
            {!deImagen && modo === "franjas" ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12.5px] text-[#6B6A63]"><T>Cuántas franjas</T></span>
                  {[1, 2, 3, 4, 5, 6].map((n) => <Opcion key={n} activa={franjas.length === n} onClick={() => ponerFranjas(n)}>{n}</Opcion>)}
                </div>
                {franjas.map((f, i) => (
                  <div key={i} className="flex flex-col gap-1.5 rounded-[10px] bg-[#F7F5EF] p-2.5">
                    <span className="text-[12px] font-semibold text-[#6B6A63]"><T>{franjas.length === 1 ? "Color" : i === 0 ? "Franja de abajo" : i === franjas.length - 1 ? "Franja de arriba" : `Franja ${i + 1}`}</T></span>
                    <div className="flex flex-wrap gap-1.5">{PALETA.map((_, k) => <Muestra key={k} i={k} activa={f.color === k} onClick={() => setFranjas((q) => q.map((x, j) => (j === i ? { ...x, color: k } : x)))} />)}</div>
                    {i < franjas.length - 1 && <input type="range" min={5} max={95} value={Math.round(f.hasta * 100)} aria-label={tr("Hasta dónde llega la franja")} onChange={(e) => { const v = Number(e.target.value) / 100; setFranjas((q) => q.map((x, j) => (j === i ? { ...x, hasta: Math.min((q[i + 1]?.hasta ?? 1) - 0.02, Math.max((q[i - 1]?.hasta ?? 0) + 0.02, v)) } : x))) }} className="accent-[#C2560A]" />}
                  </div>
                ))}
              </>
            ) : (
              <>
                <span className="text-[12.5px] text-[#6B6A63]"><T>{deImagen ? "Marca los colores de filamento que tienes: la imagen se hace con ésos." : "Marca los colores que se van a revolver."}</T></span>
                <div className="flex flex-wrap gap-1.5">{PALETA.map((_, k) => <Muestra key={k} i={k} activa={colores.includes(k)} onClick={() => setColores((q) => (q.includes(k) ? (q.length > 1 ? q.filter((x) => x !== k) : q) : [...q, k].sort((a, b) => a - b)))} />)}</div>
              </>
            )}
            {placa && !deImagen && <><span className="text-[12px] font-semibold text-[#6B6A63]"><T>Color de la placa</T></span><div className="flex flex-wrap gap-1.5">{PALETA.map((_, k) => <Muestra key={k} i={k} activa={colorPlaca === k} onClick={() => setColorPlaca(k)} />)}</div></>}
          </Grupo>

          <Grupo titulo="Cama de tu impresora">
            <div className="grid grid-cols-2 gap-2">{["X", "Y"].map((e, i) => <Numero key={e} etiqueta={`Cama ${e}`} valor={cama[i]} cambiar={(v) => setCama((q) => q.map((x, j) => (j === i ? v : x)))} />)}</div>
          </Grupo>
        </section>

        <section className="flex min-w-0 flex-col gap-4">
          {!fuente && (
            <div className="flex flex-col gap-3 rounded-[14px] border border-[#E7E4DC] bg-[#F7F5EF] p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/estudio/3d/stl-a-bloques.svg" alt={tr("Corazón armado con bloques impresos en 3D")} width={640} height={420} className="mx-auto h-[300px] w-full object-contain lg:h-[400px]" />
              <ol className="m-0 flex flex-col gap-1.5 pl-5 text-[14.5px] text-[#40403A]">
                <li><T>Sube tu modelo, o prueba con un ejemplo.</T></li>
                <li><T>Elige el tamaño del bloque, la unión y los colores.</T></li>
                <li><T>Imprime la prueba de ajuste, y luego las camas.</T></li>
                <li><T>Arma con el instructivo, capa por capa.</T></li>
              </ol>
            </div>
          )}
          {fuente && !hecho && <div className="flex h-[380px] items-center justify-center rounded-[12px] border border-[#E7E4DC] bg-[#F7F5EF] text-[14px] text-[#6B6A63] lg:h-[560px]"><T>{calculando ? "Convirtiendo en bloques..." : "Ajusta los valores del panel."}</T></div>}
          {hecho && armado && real && (
            <>
              <div className="relative">
                <Vista bloques={armado.bloques} nx={armado.rejilla.nx} ny={armado.rejilla.ny} k={ALTOS[hecho.pedido.op.alto]} union={hecho.pedido.op.union} tapas={hecho.pedido.op.tapas} colores={HEX} placa={hecho.pedido.op.placa ? HEX[colorPlaca] : null} capa={capa} alTocar={pincel === null ? undefined : (i) => setPintados((q) => ({ ...q, [i]: pincel }))} />
                {calculando && <span className="absolute left-3 top-3 rounded-full border border-[#E7E4DC] bg-white/90 px-2.5 py-1 text-[12.5px] font-semibold text-[#6B6A63]"><T>Convirtiendo en bloques...</T></span>}
              </div>
              <label className="flex items-center gap-3 text-[13px] text-[#6B6A63]">
                <span className="w-[120px] shrink-0 font-semibold text-[#1B1B18]"><T>{`Capa ${Math.min(capa, nz)} de ${nz}`}</T></span>
                <input type="range" min={1} max={nz} value={Math.min(capa, nz)} onChange={(e) => setCapa(Number(e.target.value))} className="flex-1 accent-[#C2560A]" />
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <Opcion activa={pincel !== null} onClick={() => setPincel((p) => (p === null ? c("rojo") : null))}><T>Pintar bloque por bloque</T></Opcion>
                {pincel !== null && PALETA.map((_, k) => <Muestra key={k} i={k} activa={pincel === k} onClick={() => setPincel(k)} />)}
                {pincel !== null && <span className="text-[12.5px] text-[#6B6A63]"><T>Toca un bloque para cambiarle el color.</T></span>}
                {Object.keys(pintados).length > 0 && <button type="button" onClick={() => setPintados({})} className="text-[13px] font-semibold text-[#A84A08] underline"><T>Quitar lo pintado</T></button>}
              </div>
              <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Bloques", String(armado.bloques.length)],
                  ["Armado mide", `${[real.x, real.y, real.z].map(Math.round).join(" × ")} mm`],
                  ["Filamento", `≈ ${Math.max(1, Math.round(hecho.juego.gramos))} g de PLA`],
                  hecho.juego.perno ? ["Pernos", String(hecho.juego.perno.cuantos)] : hecho.juego.imanes ? ["Imanes", String(hecho.juego.imanes)] : ["Tipos de bloque", String(new Set(lista.map((p) => p.id)).size)],
                ].map(([t, v]) => (
                  <div key={t} className="rounded-[12px] border border-[#E7E4DC] bg-white px-3 py-2.5">
                    <dt className="text-[12px] text-[#6B6A63]"><T como="Bloque">{t}</T></dt>
                    <dd className="m-0 text-[14px] font-semibold text-[#1B1B18]"><T>{v}</T></dd>
                  </div>
                ))}
              </dl>
              {armado.avisos.map((a) => <p key={a} className="m-0 text-[13.5px] text-[#B34D07]"><T>{a}</T></p>)}
              {noCaben.includes("base") && <p className="m-0 text-[13.5px] text-[#B34D07]"><T>La placa no cabe en la cama de tu impresora: haz el modelo más chico o quítale la placa.</T></p>}
              {noCaben.some((id) => id !== "base") && <p className="m-0 text-[13.5px] text-[#B34D07]"><T>Hay bloques que no caben en la cama de tu impresora: baja el «Bloque más largo».</T></p>}
              {aviso && <p role="alert" className="m-0 text-[13px] text-[#8A1C1C]"><T>{aviso}</T></p>}
              <p className="m-0 rounded-[10px] bg-[#FFF3E6] px-3 py-2 text-[13px] text-[#7A3A06]"><T>{hecho.pedido.op.union === "imanes" ? "Con imanes es sólo para adultos: si un niño se los traga es una emergencia." : "Son piezas chicas: no es para niños menores de 3 años."}</T> <T>Imprime primero la prueba de ajuste: cada impresora aprieta distinto.</T></p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" disabled={!alDia || armandoZip} onClick={() => void conZip((z) => descargar(`${nombre || "bloques"}-bloques.zip`, z, "application/zip"))} className="rounded-[10px] bg-[#142033] py-3.5 text-[15px] font-semibold text-white hover:bg-[#0F1826] disabled:opacity-50"><T>{armandoZip ? "Armando el ZIP..." : "Descargar todo (ZIP)"}</T></button>
                <button type="button" disabled={!alDia || armandoZip} onClick={() => void fabricar()} className="rounded-[10px] bg-[#FF6A1A] py-3.5 text-[15px] font-extrabold text-[#1B1B18] hover:bg-[#E65C12] disabled:opacity-50"><T>Fabrícamelo: que un taller lo imprima</T></button>
              </div>
              <span className="text-[14px] font-semibold text-[#1B1B18]"><T>Lista de piezas</T></span>
              <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-4">
                {lista.map((p) => (
                  <li key={`${p.id}-${p.color}`} className="flex items-center gap-2 rounded-[10px] border border-[#E7E4DC] bg-white px-2.5 py-2 text-[13px] text-[#1B1B18]">
                    <span className="h-5 w-5 shrink-0 rounded-[5px] border border-[#D8D4C9]" style={{ background: PALETA[p.color].hex }} />
                    <b>{p.cuantos}</b> <span>{p.a} × {p.b}{p.tapa && <> <T como="Bloque">liso</T></>}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
