"use client"

// Marcalugares (2D Studio › Mesa y casa): placa de pie, nombre calado, servilletero
// y marcacopas, uno por invitado, o números de mesa. Motor: lib/generador/marcalugares.ts.
import { useDeferredValue, useMemo, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { ProbarEjemplo } from "@/components/hetna/estudio/ProbarEjemplo"
import { Aviso, CampoNum, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { LADO_FIGURA, hacerFigura } from "@/lib/generador/figuraImagen"
import { FUENTES } from "@/lib/generador/fuentes"
import {
  FORMAS_COPA, FORMAS_PLACA, MARCALUGAR_INICIO as I, MAX_MARCALUGARES, MOTIVOS_MESA, type ModeloMarcalugar, type MotivoMesa, type OpcionesMarcalugar,
  TAM_MARCALUGAR, hacerMarcalugares, vistaMarcalugares,
} from "@/lib/generador/marcalugares"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"
import { useImagenSubida } from "./useImagenSubida"
import { VistaArmada } from "./VistaArmada"

const campo = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const lista = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"

const MODELOS: { id: ModeloMarcalugar; nombre: string }[] = [
  { id: "placa", nombre: "Placa de pie" },
  { id: "letras", nombre: "Nombre calado" },
  { id: "servilletero", nombre: "Servilletero" },
  { id: "copa", nombre: "Marcacopas" },
]
const NOTA: Record<ModeloMarcalugar, string> = {
  placa: "Una placa con el nombre o el número de mesa, que se para en su base.",
  letras: "El nombre recortado, con las letras unidas, parado en su base.",
  servilletero: "Con el nombre, o con la figura de tu temática y el nombre abajo.",
  copa: "Un disco con el nombre que entra de lado en el tallo de la copa.",
}
const INICIALES = Object.fromEntries(Object.entries(TAM_MARCALUGAR).map(([m, t]) => [m, String(t.inicio)])) as Record<keyof typeof TAM_MARCALUGAR, string>

export function GeneradorMarcalugares({ cabecera, inicial = I.modelo }: { cabecera?: React.ReactNode; inicial?: ModeloMarcalugar }) {
  const t = useT()
  const [modelo, setModelo] = useState<ModeloMarcalugar>(inicial)
  const maquina = useMaquina(`marcalugar-${modelo}`)
  const { proceso, espesor, reglas, metal } = maquina
  const [quiereMesas, setMesas] = useState(I.mesas)
  const [nombres, setNombres] = useState(I.nombres.join("\n"))
  const [desde, setDesde] = useState(String(I.desde))
  const [hasta, setHasta] = useState(String(I.hasta))
  const [palabra, setPalabra] = useState(I.palabra)
  const [forma, setForma] = useState(I.forma)
  const [formaCopa, setFormaCopa] = useState(I.formaCopa)
  const [motivo, setMotivo] = useState<MotivoMesa>(I.motivo)
  const [tams, setTams] = useState(INICIALES)
  const [hueco, setHueco] = useState(String(I.hueco))
  const [tallo, setTallo] = useState(String(I.tallo))
  const [copias, setCopias] = useState(String(I.copias))
  // servilletero: la imagen de la temática
  const [conImagen, setConImagen] = useState(true)
  const [umbral, setUmbral] = useState<number | null>(null)
  const [detalles, setDetalles] = useState(I.detalles)
  const [argolla, setArgolla] = useState(I.argolla)
  const [orilla, setOrilla] = useState(String(I.orilla))
  const { subida, error: errorImagen, abrir } = useImagenSubida(LADO_FIGURA, () => {
    setUmbral(null)
    setConImagen(true)
  })
  const umbralLento = useDeferredValue(umbral)
  const trazada = useMemo(() => (subida ? hacerFigura(subida.im, { umbral: umbralLento }) : null), [subida, umbralLento])
  const figura = modelo === "servilletero" && conImagen ? trazada?.figura ?? null : null
  const [quiereCalado, setCalado] = useState(I.calado)
  const [fresa, setFresa] = useState("3.175")
  const [letra, setLetra] = useState("lobster")
  const { fuente, error } = useFuente(letra)

  const mesas = modelo === "placa" && quiereMesas
  const cual = mesas ? "mesas" : modelo
  const calado = modelo !== "letras" && (quiereCalado || !reglas.graba)
  const opciones: OpcionesMarcalugar = {
    modelo, nombres: nombres.split("\n"), mesas, desde: numero(desde), hasta: numero(hasta), palabra, forma, formaCopa, motivo,
    tam: numero(tams[cual]), hueco: numero(hueco), tallo: numero(tallo), copias: Math.round(numero(copias)),
    orilla: numero(orilla), detalles: detalles && reglas.graba, argolla, calado, espesor,
    holgura: reglas.holgura, minimo: reglas.minimoMm(espesor), fresa: proceso === "router" ? Math.min(12, Math.max(0.5, numero(fresa) || 3.175)) : 0,
  }
  const clave = useDeferredValue(JSON.stringify(opciones))
  const r = useMemo(() => (fuente ? hacerMarcalugares(fuente, { ...JSON.parse(clave), figura }) : null), [fuente, clave, figura])
  const vista = useMemo(() => (r ? vistaMarcalugares(r, JSON.parse(clave)) : null), [r, clave])
  const listo = !!r && !r.errores.length
  const n = r?.piezas.length ?? 0
  const juegos = r?.frentes.length ?? 0

  const vacio = <span className="text-center text-[13px] text-[#8A97AB]"><T>{error ? "No se pudo cargar la letra. Revisa tu conexión o elige otra." : !r ? "Cargando la letra…" : "Ajusta los valores del panel."}</T></span>

  const panel = (
    <div className="flex flex-col gap-4">
      {cabecera}
      <Seccion titulo="Modelo" nota={NOTA[modelo]}>
        <Opciones opciones={MODELOS.map((m) => ({ id: m.id, nombre: <T>{m.nombre}</T> }))} valor={modelo} cambiar={setModelo} columnas={2} />
      </Seccion>
      {modelo === "placa" && (
        <Seccion titulo="¿Qué lleva?">
          <Opciones opciones={[{ id: "nombres", nombre: <T>Nombres</T> }, { id: "mesas", nombre: <T>Números de mesa</T> }]} valor={mesas ? "mesas" : "nombres"} cambiar={(v) => setMesas(v === "mesas")} />
          {mesas && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <CampoNum etiqueta="De la mesa" valor={desde} cambiar={setDesde} sufijo="" />
                <CampoNum etiqueta="A la mesa" valor={hasta} cambiar={setHasta} sufijo="" />
              </div>
              <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
                <T>Palabra arriba del número (opcional)</T>
                <input value={palabra} onChange={(e) => setPalabra(e.target.value)} maxLength={14} className={campo} />
              </label>
            </>
          )}
        </Seccion>
      )}
      {!mesas && (
        <Seccion titulo={`Nombres (uno por renglón, hasta ${MAX_MARCALUGARES})`} nota={modelo === "letras" ? "Pega tu lista de invitados: sale una pieza por nombre." : "Pega tu lista de invitados: sale una pieza por nombre. Con / sale en dos renglones (Ana / Mesa 4)."}>
          <textarea value={nombres} onChange={(e) => setNombres(e.target.value)} rows={5} maxLength={3000} aria-label={t("Nombres")} className={`${campo} resize-y`} />
        </Seccion>
      )}
      {modelo === "servilletero" && (
        <Seccion titulo="Figura de la temática (opcional)" nota="Un dibujo con fondo blanco o un PNG transparente: se vectoriza solo. No sale de tu equipo.">
          <label className="flex cursor-pointer items-center justify-center rounded-[10px] border-2 border-dashed border-[#2A3546] px-3 py-4 text-center text-[13px] text-[#C9D2E0] focus-within:border-[#C2560A] hover:border-[#C2560A]">
            <T>{subida ? "Cambiar imagen" : "Subir imagen (JPG, PNG o WEBP)"}</T>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { abrir(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          <ProbarEjemplo slug="servilleteros" abrir={abrir} oscuro />
          {(errorImagen || trazada?.error) && <Aviso tipo="error"><T>{errorImagen || trazada!.error!}</T></Aviso>}
          {subida && trazada?.figura && (
            <>
              <Interruptor etiqueta="Usar la figura" activo={conImagen} cambiar={setConImagen} />
              {conImagen && (
                <>
                  {trazada.aviso && <Aviso><T>{trazada.aviso}</T></Aviso>}
                  <Opciones opciones={[{ id: "si", nombre: <T>Argolla atrás</T> }, { id: "no", nombre: <T>Una sola pieza</T> }]} valor={argolla ? "si" : "no"} cambiar={(v) => setArgolla(v === "si")} />
                  <CampoNum etiqueta="Orilla alrededor de la figura" valor={orilla} cambiar={setOrilla} />
                  {reglas.graba && <Interruptor etiqueta="Grabar los detalles de la imagen" activo={detalles} cambiar={setDetalles} />}
                  {reglas.graba && detalles && (
                    <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
                      <T>Cuánto se graba (de menos a más)</T>
                      <input type="range" min={10} max={245} value={umbral ?? trazada.umbral} onChange={(e) => setUmbral(Number(e.target.value))} className="accent-[#C2560A]" />
                    </label>
                  )}
                </>
              )}
            </>
          )}
        </Seccion>
      )}
      <Seccion titulo="Forma y tamaño">
        {modelo === "placa" && <Opciones opciones={FORMAS_PLACA.map((x) => ({ id: x.id, nombre: <T>{x.nombre}</T> }))} valor={forma} cambiar={setForma} />}
        {modelo === "copa" && <Opciones opciones={FORMAS_COPA.map((x) => ({ id: x.id, nombre: <T>{x.nombre}</T> }))} valor={formaCopa} cambiar={setFormaCopa} />}
        <CampoNum etiqueta={modelo === "letras" ? "Alto de la letra" : "Ancho"} valor={tams[cual]} cambiar={(v) => setTams((x) => ({ ...x, [cual]: v }))} />
        {modelo === "servilletero" && <CampoNum etiqueta="Hueco para la servilleta" valor={hueco} cambiar={setHueco} />}
        <CampoNum etiqueta={mesas ? "¿Cuántos de cada número?" : "¿Cuántos de cada nombre?"} valor={copias} cambiar={setCopias} sufijo="" />
        {modelo === "copa" && <CampoNum etiqueta="Grueso del tallo de la copa" valor={tallo} cambiar={setTallo} />}
      </Seccion>
      {modelo !== "copa" && !figura && (
        <Seccion titulo="Adorno">
          <select value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoMesa)} aria-label={t("Adorno")} className={lista}>
            {MOTIVOS_MESA.map((m) => <option key={m.id} value={m.id}>{t(m.nombre)}</option>)}
          </select>
        </Seccion>
      )}
      <SelectorMaquina m={maquina}>
        {proceso === "router" && <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />}
      </SelectorMaquina>
      <Seccion titulo="Letra">
        {modelo !== "letras" && reglas.graba && <Opciones opciones={[{ id: "no", nombre: <T>Grabada</T> }, { id: "si", nombre: <T>Calada</T> }]} valor={calado ? "si" : "no"} cambiar={(v) => setCalado(v === "si")} />}
        <select value={letra} onChange={(e) => setLetra(e.target.value)} aria-label={t("Letra")} className={lista}>
          {(["Cursiva", "Molde"] as const).map((g) => (
            <optgroup key={g} label={t(g === "Molde" ? "De molde" : "Cursiva")}>
              {FUENTES.filter((f) => f.grupo === g).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </optgroup>
          ))}
        </select>
      </Seccion>
    </div>
  )

  return (
    <Estudio2D
      titulo={inicial === "servilletero" ? "Servilleteros" : "Marcalugares"}
      acento="2D"
      subtitulo={inicial === "servilletero" ? "Con la figura de tu temática y el nombre" : "Uno por invitado: pega tu lista y salen todos"}
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H4zM8 10.5h8M2 20h20" /></svg>}
      panel={panel}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      vista3D={vista ? <VistaArmada v={vista} metal={metal} etiqueta="Los marcalugares armados" /> : <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>}
      nombre3D="Armado"
      archivo={`${mesas ? "numeros-de-mesa" : `marcalugares-${modelo}`}-${juegos}`}
      pieza={mesas ? `${juegos} números de mesa` : `${juegos} marcalugares (${MODELOS.find((m) => m.id === modelo)!.nombre.toLowerCase()})`}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[["Piezas", String(n)], ["Máquina", maquina.nombre]]}
      vacio={vacio}
    />
  )
}
