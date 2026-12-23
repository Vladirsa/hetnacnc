"use client"

// Alta y edición de una máquina con su ficha completa: clase (aficionado,
// semi industrial, industrial), cantidad de ejes (3 a 6) y cómo están
// configurados, mesa, husillo y cambiador de herramientas.
import { T } from "@/components/hetna/i18n/Idioma"
import { useState } from "react"

import { Aviso, Boton, CampoNum, Interruptor, numero } from "@/components/hetna/estudio3d/Controles"
import { CINEMATICAS, CLASES, TIPICOS, avisosDeMaquina, cinematicaDe, cinematicasDeEjes, rotativosDe } from "@/lib/cam/maquinas-ejes"
import { AL_TERMINAR, avisosAlturasFin, type AlTerminar } from "@/lib/cam/alturas-fin"
import type { CinematicaId, ClaseMaquina, EjeRotativo, MaquinaCam } from "@/lib/data/cam-maquinas"

const campoTexto = "w-full rounded-[8px] bg-[#1C2431] px-2.5 py-2 text-[13px] text-white outline-none placeholder:text-[#8A97AB] focus:ring-1 focus:ring-[#C2560A]"
const s = (v?: number) => (v && v > 0 ? String(v) : "")

export const MAQUINA_NUEVA: MaquinaCam = { id: "", nombre: "", tipo: "router", post: "mach3", tarifa: 300, smax: 1000 }

function Lista({ etiqueta, valor, cambiar, children }: { etiqueta: string; valor: string; cambiar: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12.5px] text-[#C9D2E0]"><T>{etiqueta}</T></span>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className="w-full rounded-[8px] bg-[#1C2431] px-2 py-2 text-[13px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
        {children}
      </select>
    </label>
  )
}

export function FichaMaquina({
  inicial,
  guardar,
  cancelar,
  posts,
  postValido,
}: {
  inicial?: MaquinaCam
  guardar: (m: MaquinaCam) => void
  cancelar?: () => void
  posts: { id: MaquinaCam["post"]; nombre: string }[]
  postValido: (tipo: MaquinaCam["tipo"], post: MaquinaCam["post"]) => boolean
}) {
  const base = inicial ?? MAQUINA_NUEVA
  const [m, setM] = useState<MaquinaCam>({ ...base, ejes: base.ejes ?? 3, cinematica: base.cinematica ?? "xyz", rotativos: base.rotativos ?? [] })
  const [t, setT] = useState({
    tarifa: s(base.tarifa), mesaX: s(base.mesaX), mesaY: s(base.mesaY), mesaZ: s(base.mesaZ), rpmMin: s(base.rpmMin), rpmMax: s(base.rpmMax),
    avanceMax: s(base.avanceMax), rapido: s(base.rapido), posicionesAtc: s(base.posicionesAtc),
    // la espera sí enseña el 0 (sin pausa); vacío = los 3 segundos de fábrica
    esperaHusillo: base.esperaHusillo === undefined ? "" : String(base.esperaHusillo),
    zSeguro: s(base.zSeguro), zTransicion: s(base.zTransicion),
    // el punto para descargar sí enseña el 0
    estacionX: base.estacionX === undefined ? "" : String(base.estacionX), estacionY: base.estacionY === undefined ? "" : String(base.estacionY),
  })
  const pon = (k: keyof typeof t) => (v: string) => setT((x) => ({ ...x, [k]: v }))
  const n = (k: keyof typeof t) => Math.max(0, numero(t[k]) || 0)
  const router = m.tipo === "router"

  const armar = (): MaquinaCam => ({
    ...m,
    nombre: m.nombre.trim(),
    tarifa: n("tarifa"),
    mesaX: n("mesaX"), mesaY: n("mesaY"), mesaZ: n("mesaZ"),
    rpmMin: router ? n("rpmMin") : 0, rpmMax: router ? n("rpmMax") : 0,
    avanceMax: n("avanceMax"), rapido: n("rapido"),
    esperaHusillo: router && t.esperaHusillo.trim() !== "" && Number.isFinite(numero(t.esperaHusillo)) ? Math.min(30, Math.max(0, numero(t.esperaHusillo))) : undefined,
    zSeguro: router && n("zSeguro") >= 1 ? Math.min(100, n("zSeguro")) : undefined,
    zTransicion: router && n("zTransicion") >= 1 ? Math.min(100, n("zTransicion")) : undefined,
    alTerminar: m.alTerminar === "quedarse" || m.alTerminar === "estacion" ? m.alTerminar : undefined,
    estacionX: m.alTerminar === "estacion" ? numero(t.estacionX) || 0 : undefined,
    estacionY: m.alTerminar === "estacion" ? numero(t.estacionY) || 0 : undefined,
    atc: router && !!m.atc, posicionesAtc: router && m.atc ? Math.round(n("posicionesAtc")) : 0,
    ejes: router ? m.ejes : 3,
    cinematica: router ? m.cinematica : "xyz",
    rotativos: router ? m.rotativos : [],
  })
  const avisos = [...avisosDeMaquina(armar()), ...avisosAlturasFin(armar())]

  const cambiarTipo = (tipo: MaquinaCam["tipo"]) =>
    setM((x) => ({
      ...x,
      tipo,
      post: tipo === "laser" ? "laser_grbl" : postValido(tipo, x.post) ? x.post : "mach3",
      ...(tipo !== "router" ? { ejes: 3, cinematica: "xyz" as CinematicaId, rotativos: [], atc: false } : {}),
    }))
  const cambiarEjes = (ejes: number) => {
    const c = cinematicasDeEjes(ejes)[0]
    setM((x) => ({ ...x, ejes, cinematica: c.id, rotativos: rotativosDe(c.id) }))
  }
  const cambiarCinematica = (id: CinematicaId) => setM((x) => ({ ...x, cinematica: id, ejes: cinematicaDe(id).ejes, rotativos: rotativosDe(id) }))
  const ponRotativo = (i: number, cambio: Partial<EjeRotativo>) => setM((x) => ({ ...x, rotativos: (x.rotativos ?? []).map((r, j) => (j === i ? { ...r, ...cambio } : r)) }))

  const tipicos = () => {
    if (!m.clase) return
    const v = TIPICOS[m.tipo][m.clase]
    setT((x) => ({ ...x, mesaX: s(v.mesa[0]), mesaY: s(v.mesa[1]), mesaZ: s(v.mesa[2]), rpmMin: s(v.rpm[0]), rpmMax: s(v.rpm[1]), avanceMax: s(v.avance), rapido: s(v.rapido), posicionesAtc: s(v.posiciones) }))
    setM((x) => ({ ...x, atc: v.atc }))
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-[10px] border border-[#2B3648] bg-[#111722] p-3">
      <b className="text-[13px]"><T>{inicial ? "Editar máquina" : "Alta de máquina"}</T></b>
      <input value={m.nombre} onChange={(e) => setM({ ...m, nombre: e.target.value })} placeholder="Nombre (ej. Router 1530)" maxLength={40} className={campoTexto} />
      <div className="grid grid-cols-2 gap-2">
        <Lista etiqueta="Tipo" valor={m.tipo} cambiar={(v) => cambiarTipo(v as MaquinaCam["tipo"])}>
          <option value="router">Router</option>
          <option value="laser">Láser</option>
          <option value="plasma">Plasma</option>
        </Lista>
        <Lista etiqueta="Controlador" valor={m.post} cambiar={(v) => setM({ ...m, post: v as MaquinaCam["post"] })}>
          {posts.filter((p) => postValido(m.tipo, p.id) || (m.tipo === "laser" && p.id === "laser_grbl")).map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </Lista>
        <Lista etiqueta="Clase" valor={m.clase ?? ""} cambiar={(v) => setM({ ...m, clase: (v || undefined) as ClaseMaquina | undefined })}>
          <option value="">Sin definir</option>
          {CLASES.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </Lista>
        <CampoNum etiqueta="Costo por hora" valor={t.tarifa} cambiar={pon("tarifa")} sufijo="$/hora" />
      </div>
      {m.clase && (
        <span className="text-[11.5px] leading-snug text-[#8A97AB]">
          <T>{CLASES.find((c) => c.id === m.clase)?.nota ?? ""}</T>
        </span>
      )}

      {router && (
        <>
          <b className="text-[12.5px]"><T>Ejes</T></b>
          <div className="grid grid-cols-2 gap-2">
            <Lista etiqueta="Cantidad de ejes" valor={String(m.ejes ?? 3)} cambiar={(v) => cambiarEjes(Number(v))}>
              {[3, 4, 5, 6].map((e) => (
                <option key={e} value={e}>{e} ejes</option>
              ))}
            </Lista>
            <Lista etiqueta="Configuración" valor={m.cinematica ?? "xyz"} cambiar={(v) => cambiarCinematica(v as CinematicaId)}>
              {(cinematicasDeEjes(m.ejes ?? 3).length ? cinematicasDeEjes(m.ejes ?? 3) : CINEMATICAS).map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </Lista>
          </div>
          <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>{cinematicaDe(m.cinematica).nota}</T></span>
          {(m.rotativos ?? []).map((r, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-[8px] bg-[#1C2431] p-2">
              <div className="grid grid-cols-2 gap-2">
                <Lista etiqueta={`Eje rotativo ${i + 1}: letra`} valor={r.letra} cambiar={(v) => ponRotativo(i, { letra: v as EjeRotativo["letra"] })}>
                  <option value="A">A (gira alrededor de X)</option>
                  <option value="B">B (gira alrededor de Y)</option>
                  <option value="C">C (gira alrededor de Z)</option>
                </Lista>
                <div className="flex flex-col justify-end gap-2">
                  <Interruptor etiqueta="Giro libre (sin tope)" activo={r.giroLibre} cambiar={(v) => ponRotativo(i, { giroLibre: v })} />
                </div>
              </div>
              {!r.giroLibre && (
                <div className="grid grid-cols-2 gap-2">
                  <CampoNum etiqueta="Límite mínimo" valor={String(r.min)} cambiar={(v) => ponRotativo(i, { min: numero(v) || 0 })} sufijo="°" />
                  <CampoNum etiqueta="Límite máximo" valor={String(r.max)} cambiar={(v) => ponRotativo(i, { max: numero(v) || 0 })} sufijo="°" />
                </div>
              )}
              <Interruptor etiqueta="Invertir el sentido de giro" activo={r.invertido} cambiar={(v) => ponRotativo(i, { invertido: v })} />
            </div>
          ))}
        </>
      )}

      <div className="flex items-center justify-between gap-2">
        <b className="text-[12.5px]"><T>Mesa, husillo y velocidades</T></b>
        {m.clase && (
          <button type="button" onClick={tipicos} className="text-[12px] text-[#F28A3C] underline">
            <T>Usar valores típicos de la clase</T>
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CampoNum etiqueta="Mesa X" valor={t.mesaX} cambiar={pon("mesaX")} />
        <CampoNum etiqueta="Mesa Y" valor={t.mesaY} cambiar={pon("mesaY")} />
        {m.tipo !== "laser" && <CampoNum etiqueta="Recorrido Z" valor={t.mesaZ} cambiar={pon("mesaZ")} />}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {router && <CampoNum etiqueta="RPM mínimas" valor={t.rpmMin} cambiar={pon("rpmMin")} sufijo="rpm" />}
        {router && <CampoNum etiqueta="RPM máximas" valor={t.rpmMax} cambiar={pon("rpmMax")} sufijo="rpm" />}
        <CampoNum etiqueta="Avance máximo" valor={t.avanceMax} cambiar={pon("avanceMax")} sufijo="mm/min" />
        <CampoNum etiqueta="Avance rápido" valor={t.rapido} cambiar={pon("rapido")} sufijo="mm/min" />
      </div>
      {router && (
        <div>
          <CampoNum etiqueta="Espera del husillo al encender" valor={t.esperaHusillo} cambiar={pon("esperaHusillo")} sufijo="segundos" />
          <p className="m-0 mt-1 text-[11.5px] leading-snug text-[#8A97AB]">
            <T>Tiempo que el programa espera después de encender el husillo, para que tome velocidad antes de bajar a cortar. Vacío = 3 segundos; 0 = sin espera. Sube el número si tu husillo tarda en arrancar.</T>
          </p>
        </div>
      )}
      <div data-testid="alturas-fin" className="flex flex-col gap-2">
        <b className="text-[12.5px]"><T>Alturas de traslado y fin de programa</T></b>
        {router && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <CampoNum etiqueta="Altura de seguridad" valor={t.zSeguro} cambiar={pon("zSeguro")} sufijo="mm" />
              <CampoNum etiqueta="Altura de transición" valor={t.zTransicion} cambiar={pon("zTransicion")} sufijo="mm" />
            </div>
            <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
              <T>Seguridad: a la que la fresa arranca, cambia de herramienta y termina (vacío = 5 mm). Súbela si usas prensas o tornillos. Transición: a la que pasa de una figura a otra; si la dejas más baja que la de seguridad, el programa tarda menos (vacío = igual que la de seguridad).</T>
            </p>
          </>
        )}
        <Lista etiqueta="Al terminar el programa" valor={m.alTerminar ?? "origen"} cambiar={(v) => setM({ ...m, alTerminar: v as AlTerminar })}>
          {AL_TERMINAR.map((o) => (
            <option key={o.id} value={o.id}>{o.nombre}</option>
          ))}
        </Lista>
        <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>{AL_TERMINAR.find((o) => o.id === (m.alTerminar ?? "origen"))?.nota ?? ""}</T></span>
        {m.alTerminar === "estacion" && (
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Punto para descargar: X" valor={t.estacionX} cambiar={pon("estacionX")} sufijo="mm" />
            <CampoNum etiqueta="Punto para descargar: Y" valor={t.estacionY} cambiar={pon("estacionY")} sufijo="mm" />
          </div>
        )}
      </div>
      {router && (
        <>
          <Interruptor etiqueta="Cambiador automático de herramientas" activo={!!m.atc} cambiar={(v) => setM({ ...m, atc: v })} />
          {m.atc && <CampoNum etiqueta="Posiciones del cambiador" valor={t.posicionesAtc} cambiar={pon("posicionesAtc")} sufijo="herramientas" />}
        </>
      )}
      {avisos.map((a) => (
        <Aviso key={a}><T>{a}</T></Aviso>
      ))}
      <div className="flex gap-2">
        <Boton tipo="primario" onClick={() => m.nombre.trim() && guardar(armar())}>
          <T>{inicial ? "Guardar cambios" : "Agregar máquina"}</T>
        </Boton>
        {cancelar && (
          <Boton onClick={cancelar}>
            <T>Cancelar</T>
          </Boton>
        )}
      </div>
    </div>
  )
}
