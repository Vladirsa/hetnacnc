"use client"

// Vista previa del modelo 3D al importarlo: el modelo ya girado y a su tamaño, dentro del material
// (el bloque en placa, la barra en giratorio), igual que lo va a recibir «3 y 4 ejes». Ejes: Z hacia arriba.
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import { crearRendererSeguro } from "@/lib/hetna/webgl-seguro"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js"

import { T } from "@/components/hetna/i18n/Idioma"
import { girar, type Giro, type MaterialModelo } from "@/lib/cam/orientar-modelo"

const MAX_TRIANGULOS = 250_000

/** Triángulos del STL (como mucho MAX_TRIANGULOS: de los modelos muy pesados se enseña uno de cada tantos). */
function leerSTL(datos: ArrayBuffer): Float32Array | null {
  try {
    const geo = new STLLoader().parse(datos)
    const pos = geo.getAttribute("position").array as Float32Array
    geo.dispose()
    const n = Math.floor(pos.length / 9)
    if (n < 1) return null
    if (n <= MAX_TRIANGULOS) return new Float32Array(pos)
    const salto = Math.ceil(n / MAX_TRIANGULOS), out = new Float32Array(Math.ceil(n / salto) * 9)
    for (let i = 0, k = 0; i < n; i += salto, k++) out.set(pos.subarray(i * 9, i * 9 + 9), k * 9)
    return out
  } catch {
    return null
  }
}

export default function VistaModelo3D({ datos, giros, escala, material }: { datos: ArrayBuffer; giros: Giro[]; escala: number; material: MaterialModelo }) {
  const ref = useRef<HTMLDivElement>(null)
  const st = useRef<{ r: THREE.WebGLRenderer; escena: THREE.Scene; cam: THREE.PerspectiveCamera; ctl: OrbitControls; grupo: THREE.Group | null; pintar: () => void; encuadrado: boolean } | null>(null)
  const triangulos = useMemo(() => leerSTL(datos), [datos])
  const clave = giros.join("")
  const mat = JSON.stringify(material)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = crearRendererSeguro(el, { antialias: true, alpha: true })
    // Sin WebGL queda el aviso en el recuadro; al salir se quita (Fase 11)
    if (!r) return () => el.querySelector("[data-sin-3d]")?.remove()
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    el.appendChild(r.domElement)
    const escena = new THREE.Scene()
    escena.add(new THREE.HemisphereLight(0xffffff, 0x54514a, 1.15))
    const sol = new THREE.DirectionalLight(0xffffff, 1.4)
    sol.position.set(-0.6, -1, 1.6)
    escena.add(sol)
    const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100000)
    cam.up.set(0, 0, 1)
    const ctl = new OrbitControls(cam, r.domElement)
    let pedido = 0
    const pintar = () => {
      if (pedido) return
      pedido = requestAnimationFrame(() => {
        pedido = 0
        const w = el.clientWidth, h = el.clientHeight
        if (w < 2 || h < 2) return
        if (r.domElement.width !== Math.floor(w * r.getPixelRatio())) r.setSize(w, h, false)
        cam.aspect = w / h
        cam.updateProjectionMatrix()
        r.render(escena, cam)
      })
    }
    ctl.addEventListener("change", pintar)
    const ro = new ResizeObserver(pintar)
    ro.observe(el)
    r.domElement.style.width = "100%"
    r.domElement.style.height = "100%"
    r.domElement.style.display = "block"
    st.current = { r, escena, cam, ctl, grupo: null, pintar, encuadrado: false }
    return () => {
      cancelAnimationFrame(pedido)
      ro.disconnect()
      ctl.dispose()
      r.dispose()
      el.removeChild(r.domElement)
      st.current = null
    }
  }, [])

  useEffect(() => {
    const s = st.current
    if (!s) return
    if (s.grupo) {
      s.escena.remove(s.grupo)
      s.grupo.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
      s.grupo = null
    }
    if (!triangulos) return s.pintar()
    const g = new THREE.Group()
    // el modelo: mismos cuartos de vuelta y misma escala que recibe el laboratorio
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(triangulos), 3))
    const ex = girar([1, 0, 0], giros), ey = girar([0, 1, 0], giros), ez = girar([0, 0, 1], giros)
    geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez)))
    geo.scale(escala, escala, escala)
    geo.computeBoundingBox()
    const bb = geo.boundingBox!, c = bb.getCenter(new THREE.Vector3()), tam = bb.getSize(new THREE.Vector3())
    const m = JSON.parse(mat) as MaterialModelo
    // placa: centrado, con su parte más alta en la cara de arriba del bloque. Giratorio: centrado en el eje (X).
    if (m.tipo === "plano") geo.translate(-c.x, -c.y, -bb.max.z)
    else geo.translate(-c.x, -c.y, -c.z)
    geo.computeVertexNormals()
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2aa7c9, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })))
    // el material, transparente y con sus aristas
    const cristal = () => new THREE.MeshStandardMaterial({ color: 0xc9a26b, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
    const linea = () => new THREE.LineBasicMaterial({ color: 0xc2410c })
    let L = Math.max(tam.x, tam.y, tam.z, 1), centroZ = m.tipo === "plano" ? -tam.z / 2 : 0
    if (m.tipo === "plano" && m.ancho && m.alto && m.espesor) {
      const caja = new THREE.BoxGeometry(m.ancho, m.alto, m.espesor)
      caja.translate(0, 0, -m.espesor / 2)
      g.add(new THREE.Mesh(caja, cristal()), new THREE.LineSegments(new THREE.EdgesGeometry(caja), linea()))
      L = Math.max(L, m.ancho, m.alto)
      centroZ = -m.espesor / 2
    } else if (m.tipo === "giratorio" && (m.diametro || m.lado)) {
      const largo = m.largo && m.largo > 0 ? m.largo : tam.x, ancho = (m.lado || m.diametro)!
      // barra cuadrada: una caja; redonda: un cilindro
      const barra: THREE.BufferGeometry = m.lado ? new THREE.BoxGeometry(largo, m.lado, m.lado) : new THREE.CylinderGeometry(ancho / 2, ancho / 2, largo, 48, 1, false)
      if (!m.lado) barra.rotateZ(Math.PI / 2)
      g.add(new THREE.Mesh(barra, cristal()), new THREE.LineSegments(new THREE.EdgesGeometry(barra, 30), linea()))
      // el eje de giro
      const eje = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-largo * 0.6, 0, 0), new THREE.Vector3(largo * 0.6, 0, 0)])
      g.add(new THREE.LineSegments(eje, new THREE.LineBasicMaterial({ color: 0xdc2626 })))
      L = Math.max(L, largo, ancho)
    }
    s.grupo = g
    s.escena.add(g)
    // la cámara se acomoda al cambiar de tamaño de escena, pero respeta el giro que ya le dio el usuario
    const dir = s.encuadrado ? s.cam.position.clone().sub(s.ctl.target).normalize() : new THREE.Vector3(-0.55, -1, 0.75).normalize()
    s.ctl.target.set(0, 0, centroZ)
    s.cam.position.copy(s.ctl.target).addScaledVector(dir, L * 2.1)
    s.cam.near = Math.max(0.05, L / 500)
    s.cam.far = L * 60
    s.encuadrado = true
    s.ctl.update()
    s.pintar()
  }, [triangulos, clave, escala, mat]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative h-full w-full">
      <div ref={ref} data-testid="nt-vista-modelo" className="h-full w-full" />
      {!triangulos && <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-[12px] text-white/60"><T>No se pudo leer el modelo para la vista previa.</T></span>}
    </div>
  )
}
