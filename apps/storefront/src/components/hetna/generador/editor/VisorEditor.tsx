"use client"

// El mueble armado en 3D con sus controles y la barra de atajos.
// Todo el estado viene de useEditorMueble.
import { duplicar, empujar, quitar } from "@/lib/generador/editorTableros"
import { Visor3D } from "../Visor3D"

import { Mueble3D, cajaVista, VISTAS, BTN_ATAJO } from "./base"
import { MedidaJalada } from "./MedidaJalada"
import type { EditorMueble } from "./useEditorMueble"

export function VisorEditor({ g }: { g: EditorMueble }) {
  const { setPestanaCel, jalado, corregirJalon, cerrarJalon, cuadroMedida, alJalar, jalar, siguen, setSiguen, agregarComp, agregarTablero, ajustar, aplicar, base, conEscena, controles, deshacer, enHabitacion, esHabitacion, explotar, futuro, habVista, m, marca3D, menuAgregar, moverSel, pasado, piezas3D, punto, rayosX, rehacer, sel, setAjustar, setControles, setExplotar, setMenuAgregar, setPunto, setRayosX, setSel, setVerCotas, setVerHab, setVista, verCotas, verHab, vista } = g
  return (
    <Visor3D oscuro fijo alto="h-full min-h-0 lg:min-h-[260px]">
      {m.piezas.length ? (
        <Mueble3D
          piezas={piezas3D}
          accesorios={m.accesorios}
          sueltos={m.sueltos.map(cajaVista)}
          seleccion={sel}
          explotar={explotar}
          rayosX={rayosX}
          cotas={verCotas}
          editable={!enHabitacion}
          ajustar={ajustar}
          vista={vista}
          colocacion={enHabitacion ? habVista!.colocacion : undefined}
          ambiente={enHabitacion || (conEscena && !esHabitacion) ? habVista!.ambiente : undefined}
          punto={punto}
          alSeleccionar={(i, p) => {
            setSel(i)
            setPunto(p)
            if (i !== null) setPestanaCel("editar") // celular: ahí están sus botones
          }}
          alEmpujar={jalar}
          alJalar={alJalar}
          cajaDe={(i) => (m.tablerosFinales[i] ? cajaVista(m.tablerosFinales[i]) : null)}
        />
      ) : (
        <div className="grid h-full place-items-center text-[14px] text-[#8A97AB]">{m.errores[0] || "Sube la imagen de un mueble."}</div>
      )}
      {/* los controles tapaban el mueble en el celular: se pueden ocultar (Vlado, 28 nov 2026) */}
      {!controles ? (
        <button type="button" onClick={() => setControles(true)} className="absolute top-2 left-2 rounded-[10px] bg-[#0B0F15]/85 px-3 py-2 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431]">
          ⚙ Mostrar controles
        </button>
      ) : (
      <div className="absolute top-2 left-2 right-36 flex flex-wrap items-center gap-2 rounded-[10px] bg-[#0B0F15]/85 px-3 py-2 text-[12px] text-[#C9D2E0] sm:right-auto">
        <button type="button" onClick={() => setControles(false)} className="rounded-[7px] bg-[#1C2431] px-2 py-1 font-semibold hover:bg-[#243045]" aria-label="Ocultar controles">
          ✕ Ocultar
        </button>
        <label className="flex items-center gap-2">
          Explotar
          <input type="range" min={0} max={1} step={0.05} value={explotar} onChange={(e) => setExplotar(Number(e.target.value))} className="w-24 accent-[#C2560A]" aria-label="Separar piezas" />
        </label>
        <button type="button" aria-pressed={rayosX} onClick={() => setRayosX((x) => !x)} className={`rounded-[7px] px-2 py-1 font-semibold ${rayosX ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
          Rayos X
        </button>
        <button type="button" aria-pressed={verCotas} onClick={() => setVerCotas((x) => !x)} className={`rounded-[7px] px-2 py-1 font-semibold ${verCotas ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
          Cotas
        </button>
        <button type="button" onClick={() => { setVista(undefined); setAjustar((n) => n + 1) }} className="rounded-[7px] bg-[#1C2431] px-2 py-1 font-semibold hover:bg-[#243045]">
          Ajustar vista
        </button>
        {esHabitacion && (
          <button type="button" aria-pressed={verHab} onClick={() => { setVerHab((x) => !x); setAjustar((n) => n + 1) }} className={`rounded-[7px] px-2 py-1 font-semibold ${verHab ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`} title="En el cuarto se ve; recto se edita pared por pared">
            {verHab ? "Ver recto (editar)" : "Ver en la habitación"}
          </button>
        )}
        <span className="flex flex-wrap items-center gap-1" role="group" aria-label="Vistas">
          {VISTAS.map(([id, n]) => (
            <button key={id} type="button" onClick={() => setVista((x) => ({ cual: id, n: (x?.n || 0) + 1 }))} title={`Vista ${n.toLowerCase()}`} className={`rounded-[6px] px-1.5 py-1 text-[11.5px] font-semibold ${vista?.cual === id ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
              {n}
            </button>
          ))}
        </span>
        {m.sueltos.length > 0 && <span className="text-[#FF9A9A]">En rojo: tableros que no tocan al mueble</span>}
      </div>
      )}
      {jalado && !enHabitacion && <MedidaJalada key={jalado.vez} cuadro={cuadroMedida} jalado={jalado} corregir={corregirJalon} cerrar={cerrarJalon} />}
      {/* Barra de atajos (dic 2026): agregar, mover, duplicar y quitar sin bajar al panel,
          como la barra de herramientas de un programa de dibujo. Sólo en computadora. */}
      {m.piezas.length > 0 && !enHabitacion && <span ref={marca3D} hidden />}
      {m.piezas.length > 0 && !enHabitacion && (
        <div className="absolute right-2 top-[96px] z-10 hidden lg:block">
          <div role="toolbar" aria-label="Atajos de edición" aria-orientation="vertical" className="flex w-[92px] flex-col gap-1 rounded-[12px] bg-[#0B0F15]/90 p-1.5 text-[11.5px] text-[#C9D2E0] shadow-lg ring-1 ring-[#1F2937]">
            <div className="grid grid-cols-2 gap-1">
              <button type="button" disabled={!pasado.length} onClick={deshacer} title="Deshacer (Ctrl+Z)" aria-label="Deshacer" className={BTN_ATAJO}>↶</button>
              <button type="button" disabled={!futuro.length} onClick={rehacer} title="Rehacer (Ctrl+Y)" aria-label="Rehacer" className={BTN_ATAJO}>↷</button>
            </div>
            <button type="button" aria-expanded={menuAgregar} onClick={() => setMenuAgregar((x) => !x)} title="Agregar repisa, puerta, cajón…" className={`rounded-[8px] px-1 py-1.5 font-semibold ${menuAgregar ? "bg-[#C2560A] text-white" : "bg-[#243045] text-white hover:bg-[#2C3A52]"}`}>
              ＋ Agregar
            </button>
            <button type="button" role="switch" aria-checked={siguen} data-testid="vecinas-siguen" onClick={() => setSiguen(!siguen)} title={siguen ? "Al mover un tablero, las piezas que llegan a él lo siguen. Toca para mover sólo la pieza." : "Se mueve sólo la pieza. Toca para que las vecinas la sigan."} className={`rounded-[8px] px-1 py-1.5 text-[11px] font-semibold leading-tight ${siguen ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
              {siguen ? "🔗 Vecinas siguen" : "Sólo la pieza"}
            </button>
            <span className="mt-1 px-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#8A97AB]">Mover</span>
            {sel === null ? (
              <span className="px-0.5 text-[10.5px] leading-tight text-[#8A97AB]">Toca una pieza del mueble</span>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1" role="group" aria-label="Mover la pieza 10 mm">
                  <span />
                  <button type="button" onClick={() => moverSel(2, 10)} title="Subir 10 mm (↑)" aria-label="Subir" className={BTN_ATAJO}>↑</button>
                  <span />
                  <button type="button" onClick={() => moverSel(0, -10)} title="A la izquierda 10 mm (←)" aria-label="A la izquierda" className={BTN_ATAJO}>←</button>
                  <button type="button" onClick={() => moverSel(2, -10)} title="Bajar 10 mm (↓)" aria-label="Bajar" className={BTN_ATAJO}>↓</button>
                  <button type="button" onClick={() => moverSel(0, 10)} title="A la derecha 10 mm (→)" aria-label="A la derecha" className={BTN_ATAJO}>→</button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => moverSel(1, -10)} title="Al frente 10 mm (Alt+↓)" className={BTN_ATAJO}>Frente</button>
                  <button type="button" onClick={() => moverSel(1, 10)} title="Atrás 10 mm (Alt+↑)" className={BTN_ATAJO}>Atrás</button>
                </div>
                <button type="button" onClick={() => aplicar((ts) => duplicar(ts, sel), base().length)} title="Duplicar (Ctrl+D)" className={BTN_ATAJO}>⧉ Duplicar</button>
                <button type="button" onClick={() => aplicar((ts) => quitar(ts, sel), null)} title="Quitar (Supr)" className="rounded-[8px] bg-[#2A1C1C] px-1 py-1.5 font-semibold text-[#F6B8AE] hover:bg-[#3A2222]">✕ Quitar</button>
              </>
            )}
          </div>
          {menuAgregar && (
            <div role="menu" aria-label="Agregar al mueble" className="absolute right-[100px] top-0 w-[180px] rounded-[12px] bg-[#0B0F15]/95 p-2 text-[12px] text-[#C9D2E0] shadow-lg ring-1 ring-[#1F2937]">
              <span className="block px-1 pb-1 text-[11px] text-[#8A97AB]">{punto ? "Se agrega en el punto azul" : "Toca el mueble donde lo quieres; si no, va al centro"}</span>
              <div className="grid grid-cols-2 gap-1">
                {([["repisa", "Repisa"], ["division", "División"], ["respaldo", "Respaldo"], ["travesano", "Travesaño"]] as const).map(([t, n]) => (
                  <button key={t} type="button" role="menuitem" onClick={() => { agregarTablero(t); setMenuAgregar(false) }} className="rounded-[7px] bg-[#243045] px-1.5 py-1.5 font-semibold text-white hover:ring-1 hover:ring-[#C2560A]">{n}</button>
                ))}
                {([["puerta", "Puerta"], ["puertas", "2 puertas"], ["cajon", "Cajón"], ["fondo", "Fondo"], ["cubierta", "Cubierta"]] as const).map(([t, n]) => (
                  <button key={t} type="button" role="menuitem" onClick={() => { agregarComp(t); setMenuAgregar(false) }} className="rounded-[7px] bg-[#2A1C12] px-1.5 py-1.5 font-semibold text-white hover:ring-1 hover:ring-[#C2560A]">{n}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Visor3D>
  )
}
