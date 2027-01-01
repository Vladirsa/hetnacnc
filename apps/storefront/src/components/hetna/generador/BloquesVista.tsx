"use client"

import { useEffect, useRef } from "react"
import * as THREE from "three"
import { crearRendererSeguro } from "@/lib/hetna/webgl-seguro"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import { useT } from "@/components/hetna/i18n/Idioma"
import type { Bloque, Union } from "@/lib/generador/bloques3d"
import { alCambiarTema, pintarEscena } from "@/lib/hetna/tema-escena"

// El modelo armado con bloques. Cada tamaño se dibuja una sola vez y se repite (InstancedMesh): así
// aguanta miles. Los de aquí son sencillos; los que se imprimen salen de bloques3dPiezas.ts.
type Props = {
  bloques: Bloque[]
  nx: number
  ny: number
  /** alto de un bloque entre su ancho */
  k: number
  union: Union
  tapas: boolean
  /** colores en hexadecimal, por índice */
  colores: string[]
  placa: string | null
  /** hasta qué capa se ve */
  capa: number
  alTocar?: (i: number) => void
}
/** Vacía el grupo y suelta lo que ocupa en la tarjeta de video. */
function vaciar(g: THREE.Group) {
  for (const o of g.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); if (o instanceof THREE.InstancedMesh) o.dispose() }
  g.clear()
}
const ROJO = new THREE.Color(0xff2020)

/** Bloque de a × b con la esquina en el origen, Z hacia arriba. */
function forma(a: number, b: number, k: number, union: Union, conBoton: boolean): THREE.BufferGeometry {
  const partes: THREE.BufferGeometry[] = [new THREE.BoxGeometry(a - 0.05, b - 0.05, k - 0.03).toNonIndexed().translate(a / 2, b / 2, k / 2)]
  if (conBoton) for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
    const x = i + 0.5, y = j + 0.5
    if (union === "botones") partes.push(new THREE.CylinderGeometry(0.3, 0.3, 0.225, 14).toNonIndexed().rotateX(Math.PI / 2).translate(x, y, k + 0.1))
    else if (union === "espiga") partes.push(new THREE.BoxGeometry(0.5, 0.5, 0.3).toNonIndexed().translate(x, y, k + 0.13))
  }
  const total = partes.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(total * 3), nor = new Float32Array(total * 3)
  let n = 0
  for (const g of partes) { pos.set(g.attributes.position.array as Float32Array, n); nor.set(g.attributes.normal.array as Float32Array, n); n += g.attributes.position.array.length; g.dispose() }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
  return g
}

export default function BloquesVista({ bloques, nx, ny, k, union, tapas, colores, placa, capa, alTocar }: Props) {
  const tr = useT()
  const ref = useRef<HTMLDivElement>(null)
  const tocar = useRef(alTocar)
  tocar.current = alTocar
  const est = useRef<{ camara: THREE.PerspectiveCamera; grupo: THREE.Group; base: THREE.Group; render: () => void; mallas: { m: THREE.InstancedMesh; cuales: number[] }[]; tam: string } | null>(null)
  const nz = bloques.length ? bloques[bloques.length - 1].z + 1 : 1

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const escena = new THREE.Scene()
    pintarEscena(escena, 0x000000) // blanco o negro según el botón de la barra
    const camara = new THREE.PerspectiveCamera(38, 1, 0.1, 5000)
    const renderer = crearRendererSeguro(el, { antialias: true, preserveDrawingBuffer: true })
    // Sin WebGL queda el aviso en el recuadro; al salir se quita (Fase 11)
    if (!renderer) return () => el.querySelector("[data-sin-3d]")?.remove()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    el.appendChild(renderer.domElement)
    escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.5))
    const luz = new THREE.DirectionalLight(0xffffff, 1.9)
    luz.position.set(3, 6, 4)
    escena.add(luz)
    const grupo = new THREE.Group(), base = new THREE.Group()
    grupo.rotation.x = base.rotation.x = -Math.PI / 2
    escena.add(grupo, base)
    const control = new OrbitControls(camara, renderer.domElement)
    let pedido = 0, vivo = true
    const render = () => { if (!vivo) return; cancelAnimationFrame(pedido); pedido = requestAnimationFrame(() => { control.update(); renderer.render(escena, camara) }) }
    control.addEventListener("change", render)
    const ajustar = () => { const w = el.clientWidth || 300, h = el.clientHeight || 420; camara.aspect = w / h; camara.updateProjectionMatrix(); renderer.setSize(w, h); render() }
    const obs = new ResizeObserver(ajustar)
    obs.observe(el)
    // tocar sin arrastrar: ese bloque
    let abajo: { x: number; y: number } | null = null
    const rayo = new THREE.Raycaster()
    const baja = (e: PointerEvent) => { abajo = { x: e.clientX, y: e.clientY } }
    const sube = (e: PointerEvent) => {
      const a = abajo
      abajo = null
      if (!a || !tocar.current || !est.current || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) return
      const r = renderer.domElement.getBoundingClientRect()
      rayo.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camara)
      const h = rayo.intersectObjects(est.current.mallas.map((x) => x.m), false)[0], x = h && est.current.mallas.find((q) => q.m === h.object)
      if (x && h.instanceId !== undefined) tocar.current(x.cuales[h.instanceId])
    }
    renderer.domElement.addEventListener("pointerdown", baja)
    renderer.domElement.addEventListener("pointerup", sube)
    est.current = { camara, grupo, base, render, mallas: [], tam: "" }
    const quitar = alCambiarTema(() => { pintarEscena(escena); render() })
    return () => { vivo = false; quitar(); obs.disconnect(); cancelAnimationFrame(pedido); control.dispose(); vaciar(grupo); vaciar(base); renderer.dispose(); renderer.domElement.remove(); est.current = null }
  }, [])

  // las piezas: se rehacen con otro acomodo
  useEffect(() => {
    const s = est.current
    if (!s) return
    vaciar(s.grupo)
    const tipos = new Map<string, number[]>()
    bloques.forEach((b, i) => { const c = `${b.a},${b.b},${tapas && b.tapa ? 0 : 1}`, l = tipos.get(c); if (l) l.push(i); else tipos.set(c, [i]) })
    const M = new THREE.Matrix4()
    s.mallas = [...tipos].map(([c, cuales]) => {
      const [a, b, boton] = c.split(",").map(Number), m = new THREE.InstancedMesh(forma(a, b, k, union, !!boton), new THREE.MeshStandardMaterial({ roughness: 0.55 }), cuales.length)
      cuales.forEach((i, n) => m.setMatrixAt(n, M.makeTranslation(bloques[i].x - nx / 2, bloques[i].y - ny / 2, (bloques[i].z - nz / 2) * k)))
      m.frustumCulled = false
      s.grupo.add(m)
      return { m, cuales }
    })
    const tam = `${nx},${ny},${nz},${k}`
    if (tam !== s.tam) { const R = Math.hypot(nx + 2, ny + 2, nz * k) / 2; if (nz * k < Math.min(nx, ny) / 6) s.camara.position.set(0, R * 2.9, R * 0.9) /* un cuadro se ve de frente */; else s.camara.position.set(R * 1.5, R * 1.25, R * 2.35); s.camara.lookAt(0, 0, 0); s.tam = tam }
  }, [bloques, nx, ny, nz, k, union, tapas])

  useEffect(() => {
    const s = est.current
    if (!s) return
    vaciar(s.base)
    if (placa) s.base.add(new THREE.Mesh(new THREE.BoxGeometry(nx + 2, ny + 2, 0.2).translate(0, 0, (-nz / 2) * k - 0.12), new THREE.MeshStandardMaterial({ color: placa, roughness: 0.6 })))
    s.render()
  }, [nx, ny, nz, k, placa])

  // colores y capas: sin rehacer nada
  useEffect(() => {
    const s = est.current
    if (!s) return
    const q = colores.map((c) => new THREE.Color(c))
    for (const { m, cuales } of s.mallas) {
      cuales.forEach((i, n) => m.setColorAt(n, bloques[i].suelto ? ROJO : q[bloques[i].color] ?? q[0]))
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      // van de abajo hacia arriba: basta con dibujar los primeros
      const fin = cuales.findIndex((i) => bloques[i].z >= capa)
      m.count = fin < 0 ? cuales.length : fin
      m.boundingSphere = null
    }
    s.render()
  }, [bloques, nx, ny, nz, k, union, tapas, colores, capa])

  return <div ref={ref} role="img" aria-label={tr("Tu modelo armado con bloques")} className="h-[380px] w-full overflow-hidden rounded-[12px] border border-[#E7E4DC] lg:h-[560px]" />
}
