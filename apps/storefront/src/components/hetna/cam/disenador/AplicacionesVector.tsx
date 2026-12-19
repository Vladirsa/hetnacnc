"use client"

// "Desplazar y posicionar" del Diseñar: paneles con botón Aplicar, como los de Vectric.
// Compensar vectores · Copiar en matriz · Copiar en malla circular · Anidar piezas · Reparador de vectores.
// Aquí sólo está la pantalla; las cuentas viven en lib/disenador/aplicaciones.ts y reparador.ts (con pruebas).
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import {
  type OpcionesCircular,
  type OpcionesMatriz,
  anidarPiezas,
  circularPorOmision,
  compensarVectores,
  copiarMallaCircular,
  copiarMatriz,
  matrizPorOmision,
} from "@/lib/disenador/aplicaciones"
import { type Caja, type Forma, type P, centro } from "@/lib/disenador/geometria"
import { type CriterioSeleccion, type Marca, identificarProblemas, repararVectores, seleccionarVectores } from "@/lib/disenador/reparador"

export type AppVector = "compensar" | "matriz" | "circular" | "anidar" | "reparador"

export const APPS_VECTOR: { id: AppVector; nombre: string; nota: string; color: string; icono: string }[] = [
  { id: "compensar", nombre: "Compensar vectores", nota: "contorno paralelo por fuera, por dentro o ambos", color: "#22C55E", icono: "M4 4h16v16H4zM8 8h8v8H8z" },
  { id: "matriz", nombre: "Copiar matriz", nota: "filas y columnas", color: "#3B82F6", icono: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" },
  { id: "circular", nombre: "Copiar en malla circular", nota: "copias alrededor de un centro", color: "#A855F7", icono: "M12 3a2 2 0 100 4 2 2 0 000-4zM12 17a2 2 0 100 4 2 2 0 000-4zM3 12a2 2 0 104 0 2 2 0 00-4 0zM17 12a2 2 0 104 0 2 2 0 00-4 0z" },
  { id: "anidar", nombre: "Anidar piezas", nota: "acomodar en la hoja", color: "#F59E0B", icono: "M3 3h18v18H3zM6 6h5v7H6zM13 6h5v4h-5zM13 12h5v6h-5zM6 15h5v3H6z" },
  { id: "reparador", nombre: "Reparador de vectores", nota: "buscar y arreglar problemas", color: "#EC4899", icono: "M14 6l4 4-9 9H5v-4zM12 8l4 4" },
]

export type Contexto = {
  /** todos los vectores visibles y las formas elegidas */
  todas: Forma[]
  elegidas: Forma[]
  caja: Caja | null
  hoja: { ancho: number; alto: number }
  /** mm por unidad que se ve en pantalla (1 o 25.4) y su nombre */
  u: number
  sufijo: string
  capaActiva: string
  capasIds: string[]
  /** agrega formas nuevas (y opcionalmente quita otras); `elegir`: dejarlas elegidas */
  poner: (nuevas: Forma[], o?: { quitar?: string[]; elegir?: boolean }) => void
  /** cambia formas que ya existen (mismo id) */
  sustituir: (formas: Forma[]) => void
  elegir: (ids: string[]) => void
  aviso: (texto: string) => void
  marcas: Marca[]
  ponerMarcas: (m: Marca[]) => void
}

const num = (v: string) => {
  const x = parseFloat(v.replace(",", "."))
  return Number.isFinite(x) ? x : 0
}
const red = (v: number, d = 3) => String(Math.round(v * 10 ** d) / 10 ** d)

// ---------------------------------------------------------------- piezas de pantalla
function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 border-t border-[#1F2937] pt-2">
      <h4 className="m-0 text-[12px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>{titulo}</T></h4>
      {children}
    </section>
  )
}
function Campo({ etiqueta, valor, cambiar, sufijo, soloLectura }: { etiqueta: string; valor: string; cambiar?: (v: string) => void; sufijo?: string; soloLectura?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
      <span className="min-w-0 leading-tight"><T>{etiqueta}</T></span>
      <span className="flex w-[110px] shrink-0 items-center rounded-[6px] border border-[#2B3648] bg-[#151B27] focus-within:ring-1 focus-within:ring-[#F07A1A]">
        <input
          type="text"
          inputMode="decimal"
          value={valor}
          readOnly={soloLectura}
          onChange={(e) => cambiar?.(e.target.value)}
          className="w-full min-w-0 bg-transparent px-2 py-1 font-mono text-[13px] text-white outline-none read-only:opacity-60"
        />
        {sufijo && <span className="pr-2 text-[11.5px] text-[#8A97AB]">{sufijo}</span>}
      </span>
    </label>
  )
}
function Casilla({ activa, cambiar, children, bloqueada }: { activa: boolean; cambiar: (v: boolean) => void; children: React.ReactNode; bloqueada?: boolean }) {
  return (
    <label className={`flex items-start gap-2 text-[12.5px] ${bloqueada ? "opacity-50" : ""} text-[#C9D2E0]`}>
      <input type="checkbox" checked={activa} disabled={bloqueada} onChange={(e) => cambiar(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#F07A1A]" />
      <span className="leading-tight">{children}</span>
    </label>
  )
}
function Opcion({ activa, cambiar, children }: { activa: boolean; cambiar: () => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-[12.5px] text-[#C9D2E0]">
      <input type="radio" checked={activa} onChange={cambiar} className="mt-0.5 h-4 w-4 accent-[#F07A1A]" />
      <span className="leading-tight">{children}</span>
    </label>
  )
}
function Boton({ onClick, children, primario, chico }: { onClick: () => void; children: React.ReactNode; primario?: boolean; chico?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[8px] font-semibold ${chico ? "px-2 py-1 text-[12px]" : "px-3 py-1.5 text-[12.5px]"} ${primario ? "bg-[#F07A1A] text-white hover:brightness-110" : "bg-[#2B3648] text-white hover:bg-[#344158]"}`}
    >
      {children}
    </button>
  )
}
const Medida = ({ c, u, sufijo }: { c: Caja | null; u: number; sufijo: string }) => (
  <div className="grid grid-cols-2 gap-2">
    <Campo etiqueta="X" valor={c ? red((c.x1 - c.x0) / u, 2) : ""} soloLectura sufijo={sufijo} />
    <Campo etiqueta="Y" valor={c ? red((c.y1 - c.y0) / u, 2) : ""} soloLectura sufijo={sufijo} />
  </div>
)

// ---------------------------------------------------------------- el panel
export function PanelAplicacion({ app, cerrar, ctx }: { app: AppVector; cerrar: () => void; ctx: Contexto }) {
  const info = APPS_VECTOR.find((a) => a.id === app)!
  return (
    <div
      role="dialog"
      aria-label={info.nombre}
      className="absolute left-2 top-2 z-20 flex max-h-[calc(100%-1rem)] w-[292px] max-w-[calc(100%-1rem)] flex-col rounded-[12px] border border-[#2B3648] bg-[#0F141C] text-white shadow-2xl"
    >
      <header className="flex items-center gap-2 border-b border-[#1F2937] px-3 py-2">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={info.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={info.icono} /></svg>
        <h3 className="m-0 flex-1 text-[14px] font-bold"><T>{info.nombre}</T></h3>
        <button type="button" onClick={cerrar} aria-label="Cerrar" className="rounded-[6px] px-2 py-0.5 text-[16px] leading-none text-[#8A97AB] hover:bg-white/10 hover:text-white">×</button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-3 py-2">
        {app === "compensar" && <Compensar ctx={ctx} cerrar={cerrar} />}
        {app === "matriz" && <Matriz ctx={ctx} cerrar={cerrar} />}
        {app === "circular" && <Circular ctx={ctx} cerrar={cerrar} />}
        {app === "anidar" && <Anidar ctx={ctx} cerrar={cerrar} />}
        {app === "reparador" && <Reparador ctx={ctx} cerrar={cerrar} />}
      </div>
    </div>
  )
}

const Pie = ({ aplicar, cerrar, texto = "Aplicar" }: { aplicar: () => void; cerrar: () => void; texto?: string }) => (
  <div className="sticky bottom-0 mt-1 flex gap-2 border-t border-[#1F2937] bg-[#0F141C] pt-2">
    <Boton primario onClick={aplicar}><T>{texto}</T></Boton>
    <Boton onClick={cerrar}><T>Cerrar</T></Boton>
  </div>
)

// ---------------------------------------------------------------- Compensar vectores
function Compensar({ ctx, cerrar }: { ctx: Contexto; cerrar: () => void }) {
  const [lado, setLado] = useState<"exterior" | "interior" | "ambos">("exterior")
  const [dist, setDist] = useState(red(1 / ctx.u))
  const [agudas, setAgudas] = useState(false)
  const [borrar, setBorrar] = useState(false)
  const [nuevo, setNuevo] = useState(true)
  const aplicar = () => {
    if (!ctx.elegidas.length) return ctx.aviso("Elige los vectores que quieres compensar.")
    const d = num(dist) * ctx.u
    if (!(d > 0)) return ctx.aviso("Pon la distancia de la compensación.")
    const r = compensarVectores(ctx.elegidas, { lado, distancia: d, esquinasAgudas: agudas })
    if (!r.length) return ctx.aviso("Con esa distancia hacia adentro la forma desaparece.")
    ctx.poner(r, { quitar: borrar ? ctx.elegidas.map((f) => f.id) : [], elegir: nuevo })
    ctx.aviso(`${r.length} ${r.length === 1 ? "vector nuevo" : "vectores nuevos"}.`)
  }
  return (
    <>
      <Opcion activa={lado === "exterior"} cambiar={() => setLado("exterior")}><T>Exterior / Derecha</T></Opcion>
      <Opcion activa={lado === "interior"} cambiar={() => setLado("interior")}><T>Interior / Izquierda</T></Opcion>
      <Opcion activa={lado === "ambos"} cambiar={() => setLado("ambos")}><T>Ambos</T></Opcion>
      <Campo etiqueta="Distancia" valor={dist} cambiar={setDist} sufijo={ctx.sufijo} />
      <Casilla activa={agudas} cambiar={setAgudas}><T>Crear esquinas agudas</T></Casilla>
      <Casilla activa={borrar} cambiar={setBorrar}><T>Borrar original</T></Casilla>
      <Casilla activa={nuevo} cambiar={setNuevo}><T>Seleccionar nuevo</T></Casilla>
      <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>En una línea abierta el contorno rodea la línea por los dos lados.</T></p>
      <Pie aplicar={aplicar} cerrar={cerrar} />
    </>
  )
}

// ---------------------------------------------------------------- Copiar matriz
function Matriz({ ctx, cerrar }: { ctx: Contexto; cerrar: () => void }) {
  const [filas, setFilas] = useState("1")
  const [cols, setCols] = useState("3")
  const [modo, setModo] = useState<OpcionesMatriz["modo"]>("hueco")
  const [x, setX] = useState("0")
  const [y, setY] = useState("0")
  const [sim, setSim] = useState<"nada" | "x" | "y" | "xy">("nada")
  const [ex, setEx] = useState("0")
  const [ey, setEy] = useState("0")
  const [agrupar, setAgrupar] = useState(false)
  const aplicar = () => {
    if (!ctx.elegidas.length) return ctx.aviso("Elige lo que quieres repetir.")
    const f = Math.round(num(filas)) || 1
    const c = Math.round(num(cols)) || 1
    if (f * c > 500) return ctx.aviso("Una matriz puede tener hasta 500 piezas. Baja las columnas o las filas.")
    if (f * c < 2) return ctx.aviso("Pon al menos 2 piezas entre filas y columnas.")
    const o: OpcionesMatriz = { ...matrizPorOmision, filas: f, columnas: c, modo, x: num(x) * ctx.u, y: num(y) * ctx.u, simetriaX: sim === "x" || sim === "xy", simetriaY: sim === "y" || sim === "xy", escalonX: num(ex) * ctx.u, escalonY: num(ey) * ctx.u, agrupar }
    const r = copiarMatriz(ctx.elegidas, o)
    ctx.poner(r, { elegir: true })
    ctx.aviso(`${f * c - 1} copias.`)
  }
  return (
    <>
      <Seccion titulo="Tamaño de lo elegido">
        <Medida c={ctx.caja} u={ctx.u} sufijo={ctx.sufijo} />
      </Seccion>
      <div className="grid grid-cols-2 gap-2">
        <Campo etiqueta="Filas (Y)" valor={filas} cambiar={setFilas} />
        <Campo etiqueta="Columnas (X)" valor={cols} cambiar={setCols} />
      </div>
      <Seccion titulo="Espaciado">
        <div className="flex gap-4">
          <Opcion activa={modo === "hueco"} cambiar={() => setModo("hueco")}><T>Hueco</T></Opcion>
          <Opcion activa={modo === "desplazamiento"} cambiar={() => setModo("desplazamiento")}><T>Desplazamiento</T></Opcion>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="X" valor={x} cambiar={setX} sufijo={ctx.sufijo} />
          <Campo etiqueta="Y" valor={y} cambiar={setY} sufijo={ctx.sufijo} />
        </div>
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Hueco: espacio libre entre piezas. Desplazamiento: distancia de centro a centro.</T></p>
      </Seccion>
      <Seccion titulo="Simetría">
        <div className="grid grid-cols-2 gap-1.5">
          {([["nada", "Sin simetría"], ["x", "Voltear columnas"], ["y", "Voltear filas"], ["xy", "Ambas"]] as const).map(([id, n]) => (
            <button key={id} type="button" aria-pressed={sim === id} onClick={() => setSim(id)} className={`rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${sim === id ? "bg-[#F07A1A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#252F3F]"}`}>
              <T>{n}</T>
            </button>
          ))}
        </div>
      </Seccion>
      <Seccion titulo="Desplazamiento de fila / columna">
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="X" valor={ex} cambiar={setEx} sufijo={ctx.sufijo} />
          <Campo etiqueta="Y" valor={ey} cambiar={setEy} sufijo={ctx.sufijo} />
        </div>
      </Seccion>
      <Casilla activa={agrupar} cambiar={setAgrupar}><T>Agrupar copias</T></Casilla>
      <Pie aplicar={aplicar} cerrar={cerrar} texto="Copiar" />
    </>
  )
}

// ---------------------------------------------------------------- Copiar en malla circular
function Circular({ ctx, cerrar }: { ctx: Contexto; cerrar: () => void }) {
  const mitad = (c: Caja | null): P => (c ? centro(c) : [ctx.hoja.ancho / 2, ctx.hoja.alto / 2])
  const [cx, setCx] = useState(() => red(mitad(ctx.caja)[0] / ctx.u, 2))
  const [cy, setCy] = useState(() => red(mitad(ctx.caja)[1] / ctx.u, 2))
  const [rotar, setRotar] = useState(true)
  const [total, setTotal] = useState("6")
  const [modo, setModo] = useState<OpcionesCircular["modo"]>("total")
  const [grados, setGrados] = useState("360")
  const [agrupar, setAgrupar] = useState(false)
  const poner = (p: P) => {
    setCx(red(p[0] / ctx.u, 2))
    setCy(red(p[1] / ctx.u, 2))
  }
  const aplicar = () => {
    if (!ctx.elegidas.length) return ctx.aviso("Elige lo que quieres repetir.")
    const n = Math.round(num(total))
    if (n < 2) return ctx.aviso("Pon al menos 2 piezas.")
    if (n > 500) return ctx.aviso("Hasta 500 piezas. Baja el número de objetos.")
    const g = num(grados)
    if (!g) return ctx.aviso("Pon el ángulo.")
    const r = copiarMallaCircular(ctx.elegidas, { ...circularPorOmision, total: n, centro: [num(cx) * ctx.u, num(cy) * ctx.u], rotar, modo, grados: g, agrupar })
    ctx.poner(r, { elegir: true })
    ctx.aviso(`${n - 1} copias.`)
  }
  return (
    <>
      <Seccion titulo="Tamaño de lo elegido">
        <Medida c={ctx.caja} u={ctx.u} sufijo={ctx.sufijo} />
      </Seccion>
      <Seccion titulo="Centro de rotación">
        <div className="grid grid-cols-2 gap-2">
          <Campo etiqueta="X" valor={cx} cambiar={setCx} sufijo={ctx.sufijo} />
          <Campo etiqueta="Y" valor={cy} cambiar={setCy} sufijo={ctx.sufijo} />
        </div>
        <div className="flex gap-1.5">
          <Boton chico onClick={() => poner(mitad(ctx.caja))}><T>Centro de lo elegido</T></Boton>
          <Boton chico onClick={() => poner([ctx.hoja.ancho / 2, ctx.hoja.alto / 2])}><T>Centro de la hoja</T></Boton>
        </div>
      </Seccion>
      <Casilla activa={rotar} cambiar={setRotar}><T>Rotar las copias</T></Casilla>
      <Campo etiqueta="Número de objetos" valor={total} cambiar={setTotal} />
      <Seccion titulo="Ángulo">
        <Opcion activa={modo === "total"} cambiar={() => setModo("total")}><T>Ángulo total</T></Opcion>
        <Opcion activa={modo === "paso"} cambiar={() => setModo("paso")}><T>Pasada de ángulo</T></Opcion>
        <Campo etiqueta="Grados" valor={grados} cambiar={setGrados} sufijo="°" />
      </Seccion>
      <Casilla activa={agrupar} cambiar={setAgrupar}><T>Agrupar copias</T></Casilla>
      <Pie aplicar={aplicar} cerrar={cerrar} texto="Copiar" />
    </>
  )
}

// ---------------------------------------------------------------- Anidar piezas
function Anidar({ ctx, cerrar }: { ctx: Contexto; cerrar: () => void }) {
  const [diam, setDiam] = useState(red(6 / ctx.u))
  const [holg, setHolg] = useState("0")
  const [margen, setMargen] = useState(red(8 / ctx.u))
  const [girar, setGirar] = useState(true)
  const [quitar, setQuitar] = useState(true)
  const base = ctx.elegidas.length ? ctx.elegidas : ctx.todas
  const aplicar = () => {
    if (!base.length) return ctx.aviso("No hay nada que acomodar.")
    const r = anidarPiezas(base, {
      hoja: ctx.hoja,
      diametro: num(diam) * ctx.u,
      holgura: num(holg) * ctx.u,
      margen: num(margen) * ctx.u,
      girar,
      capaPorOmision: ctx.capaActiva,
      capasConocidas: ctx.capasIds,
    })
    if (!r.nuevas.length) return ctx.aviso("Ninguna pieza cabe en la hoja con esa separación.")
    ctx.poner(r.nuevas, { quitar: quitar ? base.map((f) => f.id) : [], elegir: true })
    ctx.aviso(`Acomodado: ${r.hojas} ${r.hojas === 1 ? "hoja" : "hojas"}, ${Math.round(r.aprovechamiento * 100)} % aprovechado${r.noCaben ? ` · no caben: ${r.noCaben}` : ""}.`)
  }
  return (
    <>
      <p className="m-0 text-[12px] leading-snug text-[#8A97AB]">
        <T>Acomoda lo elegido (o todo, si no hay nada elegido) dentro de la hoja del proyecto:</T> <b className="text-white">{red(ctx.hoja.ancho / ctx.u, 1)} × {red(ctx.hoja.alto / ctx.u, 1)} {ctx.sufijo}</b>
      </p>
      <Seccion titulo="Ajustes de desbaste">
        <Campo etiqueta="Diámetro de la fresa" valor={diam} cambiar={setDiam} sufijo={ctx.sufijo} />
        <Campo etiqueta="Holgura extra entre piezas" valor={holg} cambiar={setHolg} sufijo={ctx.sufijo} />
        <Campo etiqueta="Espacio al borde" valor={margen} cambiar={setMargen} sufijo={ctx.sufijo} />
      </Seccion>
      <Seccion titulo="Opciones">
        <Casilla activa={girar} cambiar={setGirar}><T>Girar las piezas 90° para que quepan mejor</T></Casilla>
        <Casilla activa={quitar} cambiar={setQuitar}><T>Quitar las piezas originales</T></Casilla>
      </Seccion>
      <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Acomoda por la caja de cada pieza (no por su contorno), así que una pieza redonda ocupa su cuadro completo.</T></p>
      <Pie aplicar={aplicar} cerrar={cerrar} />
    </>
  )
}

// ---------------------------------------------------------------- Reparador de vectores
function Reparador({ ctx, cerrar }: { ctx: Contexto; cerrar: () => void }) {
  const [tolCurva, setTolCurva] = useState("0.01")
  const [soloSel, setSoloSel] = useState(false)
  const [desagrupar, setDesagrupar] = useState(false)
  const [menArea, setMenArea] = useState("0")
  const [mayArea, setMayArea] = useState("0")
  const [corto, setCorto] = useState("0")
  const [largo, setLargo] = useState("0")
  const [coinc, setCoinc] = useState(true)
  const [tolPuntos, setTolPuntos] = useState("0.01")
  const [cruces, setCruces] = useState(true)
  const [bucles, setBucles] = useState(false)
  const pool = soloSel ? ctx.elegidas : ctx.todas
  const tc = Math.max(0.001, num(tolCurva) * ctx.u)

  const elegirPor = (c: CriterioSeleccion, nada: string) => {
    const ids = seleccionarVectores(pool, c, tc)
    if (!ids.length) {
      ctx.elegir([])
      return ctx.aviso(nada)
    }
    if (desagrupar) {
      const fuera = pool.filter((f) => ids.includes(f.id) && f.grupo).map((f) => ({ ...f, grupo: undefined }))
      if (fuera.length) ctx.sustituir(fuera)
    }
    ctx.elegir(ids)
    ctx.aviso(`${ids.length} ${ids.length === 1 ? "vector elegido" : "vectores elegidos"}.`)
  }
  const conValor = (texto: string, valor: string, set: (v: string) => void, c: (v: number) => CriterioSeleccion, unidad: string, factor: number) => (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => { const v = num(valor) * factor; if (!(v > 0)) return ctx.aviso("Pon un valor mayor que 0."); elegirPor(c(v), "Ningún vector cumple eso.") }} className="min-w-0 flex-1 rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-left text-[12px] font-semibold leading-tight text-white hover:bg-[#344158]">
        <T>{texto}</T>
      </button>
      <span className="flex w-[84px] shrink-0 items-center rounded-[6px] border border-[#2B3648] bg-[#151B27] focus-within:ring-1 focus-within:ring-[#F07A1A]">
        <input type="text" inputMode="decimal" value={valor} onChange={(e) => set(e.target.value)} className="w-full min-w-0 bg-transparent px-1.5 py-1 font-mono text-[12.5px] text-white outline-none" />
        <span className="pr-1.5 text-[11px] text-[#8A97AB]">{unidad}</span>
      </span>
    </div>
  )
  const identificar = () => {
    if (!coinc && !cruces) return ctx.aviso("Marca qué problemas buscar: puntos coincidentes o cruces.")
    const r = identificarProblemas(pool, { puntosCoincidentes: coinc, tolerancia: Math.max(0.0001, num(tolPuntos) * ctx.u), cruces, tolCurva: tc })
    ctx.ponerMarcas(r.marcas)
    const pts = r.marcas.filter((m) => m.tipo === "coincidente").length
    const cr = r.marcas.length - pts
    ctx.aviso(r.marcas.length ? `Problemas: ${pts} puntos coincidentes, ${cr} cruces (marcados en rojo).${r.limitado ? " Hay muchos vectores: sólo se buscaron cruces dentro de cada uno." : ""}` : `No encontré problemas.${r.limitado ? " Hay muchos vectores: sólo se buscaron cruces dentro de cada uno." : ""}`)
  }
  const reparar = () => {
    const r = repararVectores(pool, { tolerancia: Math.max(0.0001, num(tolPuntos) * ctx.u), quitarBucles: bucles, tolCurva: tc })
    if (!r.tocadas) {
      ctx.ponerMarcas([])
      return ctx.aviso(bucles ? "No había nada que reparar." : "No había puntos coincidentes. Si hay cruces, marca «Eliminar bucles».")
    }
    ctx.sustituir(r.formas.filter((f, i) => f !== pool[i]))
    ctx.ponerMarcas([])
    ctx.aviso(`Reparado: ${r.puntosQuitados} puntos juntados, ${r.buclesQuitados} bucles quitados en ${r.tocadas} vectores.`)
  }
  // las marcas viejas ya no valen cuando el panel se cierra
  useEffect(() => () => ctx.ponerMarcas([]), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Seccion titulo="Tolerancia">
        <Campo etiqueta="Tolerancia de la curva" valor={tolCurva} cambiar={setTolCurva} sufijo={ctx.sufijo} />
      </Seccion>
      <Seccion titulo="Seleccionar vectores específicos">
        <Casilla activa={soloSel} cambiar={setSoloSel}><T>Seleccionar sólo de la selección actual</T></Casilla>
        <Casilla activa={desagrupar} cambiar={setDesagrupar}><T>Desagrupar vectores cuando sea necesario</T></Casilla>
        <div className="grid grid-cols-3 gap-1.5">
          <Boton chico onClick={() => elegirPor({ tipo: "abiertos" }, "No hay vectores abiertos.")}><T>Abierto</T></Boton>
          <Boton chico onClick={() => elegirPor({ tipo: "cerrados" }, "No hay vectores cerrados.")}><T>Cerrado</T></Boton>
          <Boton chico onClick={() => elegirPor({ tipo: "duplicados" }, "No hay vectores repetidos.")}><T>Duplicados</T></Boton>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Boton chico onClick={() => elegirPor({ tipo: "horario" }, "No hay vectores en sentido horario.")}><T>Sentido horario</T></Boton>
          <Boton chico onClick={() => elegirPor({ tipo: "antihorario" }, "No hay vectores en sentido antihorario.")}><T>Antihorario</T></Boton>
        </div>
        {conValor("Cerrados con área menor que", menArea, setMenArea, (v) => ({ tipo: "cerradosMenoresQue", valor: v }), `${ctx.sufijo}²`, ctx.u * ctx.u)}
        {conValor("Cerrados con área mayor que", mayArea, setMayArea, (v) => ({ tipo: "cerradosMayoresQue", valor: v }), `${ctx.sufijo}²`, ctx.u * ctx.u)}
        {conValor("Vectores más cortos que", corto, setCorto, (v) => ({ tipo: "masCortosQue", valor: v }), ctx.sufijo, ctx.u)}
        {conValor("Vectores más largos que", largo, setLargo, (v) => ({ tipo: "masLargosQue", valor: v }), ctx.sufijo, ctx.u)}
      </Seccion>
      <Seccion titulo="Identificar el problema">
        <Casilla activa={coinc} cambiar={setCoinc}><T>Puntos coincidentes</T></Casilla>
        <Campo etiqueta="Tolerancia" valor={tolPuntos} cambiar={setTolPuntos} sufijo={ctx.sufijo} />
        <Casilla activa={cruces} cambiar={setCruces}><T>Intersección de vectores</T></Casilla>
        <div className="flex gap-1.5">
          <Boton chico onClick={identificar}><T>Identificar</T></Boton>
          <Boton chico onClick={() => ctx.ponerMarcas([])}><T>Borrar marcas</T></Boton>
        </div>
      </Seccion>
      <Seccion titulo="Reparar el problema">
        <Casilla activa={bucles} cambiar={setBucles}><T>Eliminar bucles de vectores</T></Casilla>
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Siempre junta los puntos coincidentes. Al quitar bucles, el vector se vuelve de líneas rectas (las curvas de ESE vector se aplanan a la tolerancia).</T></p>
        <Boton primario onClick={reparar}><T>Reparar el problema</T></Boton>
      </Seccion>
      <div className="sticky bottom-0 mt-1 flex border-t border-[#1F2937] bg-[#0F141C] pt-2">
        <Boton onClick={cerrar}><T>Cerrar</T></Boton>
      </div>
    </>
  )
}
