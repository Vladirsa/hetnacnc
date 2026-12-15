// @ts-nocheck
import { T, traducir } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Building = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
  </svg>
)

export const config: RouteConfig = {
  label: "Perfil público",
  // Nombre traducido con src/i18n/{es,en}.json (llave = texto en español)
  translationNs: "translation",
  icon: Building,
}

const SERVICIOS = [
  "Corte CNC",
  "Corte láser",
  "Corte plasma",
  "Grabado",
  "Fresado de madera",
  "Fresado de metal",
  "Maquinado",
  "Impresión 3D",
  "Diseño CAD/CAM",
  "Pintura y acabados",
  "Instalación de máquinas",
  "Reparación y mantenimiento",
  // Servicios de oficio: misma lista que apps/storefront/src/lib/hetna/oficios.ts (SERVICIOS_OFICIO)
  "Carpintería",
  "Herrería",
  "Talla en madera",
  "Albañilería",
  "Maquinado convencional (torno y fresa)",
  "Soldadura",
  "Cantería",
  "Tapicería",
  "Artesanías por encargo",
  "Diseño gráfico y vectores",
]

// Oficios del artesano: misma lista que apps/storefront/src/lib/hetna/oficios.ts (OFICIOS)
const OFICIOS = [
  "Artesanías",
  "Tallador en madera",
  "Carpintero",
  "Ebanista",
  "Herrero",
  "Forja artística",
  "Albañil",
  "Cantero",
  "Maquinista (torno y fresa)",
  "Soldador",
  "Alfarero o ceramista",
  "Talabartero (piel)",
  "Vidriero",
  "Platero u orfebre",
  "Tapicero",
  "Hojalatero",
  "Diseñador gráfico",
]

const MATERIALES = [
  "MDF",
  "Madera",
  "Triplay",
  "Acrílico",
  "Aluminio",
  "Acero",
  "Acero inoxidable",
  "Latón",
  "Cobre",
  "PVC",
  "Foami",
  "Vidrio",
]

// Lo que el taller ofrece además de maquinar: aparece como "todo incluido"
// en la lista de talleres cerca del cliente.
const OFRECE = [
  ["diseno", "Diseño: ajusto o hago el archivo del cliente"],
  ["entrega_local", "Entrega local: en mi taller o a domicilio en mi zona"],
  ["envio", "Envío por paquetería a todo México"],
]

// Acabados y procesos extra (estrategia 2.1): las solicitudes que los piden
// les llegan primero a los talleres que los marcan. Misma lista que
// packages/api/src/lib/acabados.ts.
const ACABADOS = [
  ["pintura_electrostatica", "Pintura electrostática"],
  ["pintura", "Pintura o barniz"],
  ["lijado", "Lijado y pulido"],
  ["doblez", "Doblez de lámina"],
  ["roscado", "Roscado / machuelado"],
  ["grabado", "Grabado (láser o fresa)"],
  ["anodizado", "Anodizado / galvanizado"],
  ["soldadura", "Soldadura"],
  ["ensamble", "Ensamble"],
]

// Procesos con tarifa para el estimado rápido de "Fabrícamelo" (mismo nombre
// que en SERVICIOS). El cliente ve "~$X" junto al taller antes de pedir.
const PROCESOS_TARIFA = ["Corte láser", "Corte CNC", "Corte plasma"]
const TARIFA_VACIA = { m2: "", metro: "", minimo: "" }
// Piezas 3D (dic 2026): el cotizador rápido estima con el volumen del archivo
const PROCESOS_TARIFA_3D = [
  { k: "Maquinado CNC", campos: [["hora", "$ por hora de máquina", "Ej. 650"], ["preparacion", "Preparación por lote $", "Ej. 800"], ["minimo", "Pedido mínimo $", "Ej. 1500"]] },
  { k: "Torno CNC", campos: [["hora", "$ por hora de máquina", "Ej. 550"], ["preparacion", "Preparación por lote $", "Ej. 600"], ["minimo", "Pedido mínimo $", "Ej. 1000"]] },
  { k: "Impresión 3D", campos: [["cm3", "$ por cm³ de pieza", "Ej. 6"], ["gramo", "o $ por gramo", "Ej. 4"], ["minimo", "Pedido mínimo $", "Ej. 150"]] },
]
const CAMPOS_3D = ["hora", "preparacion", "cm3", "gramo", "minimo"]

// Ficha técnica (1 dic 2026): mismas listas que apps/storefront/src/lib/hetna/taller-tecnico.ts
const VOLUMENES = [
  ["prototipo", "Prototipos y piezas únicas"],
  ["lote_corto", "Lotes cortos (10 a 100 piezas)"],
  ["produccion", "Producción en serie (100 o más)"],
]
const INSPECCION = [
  "Vernier / calibrador", "Micrómetro", "Altímetro (height gauge)", "Comparador / indicador de carátula",
  "Calibradores pasa / no pasa", "Rugosímetro", "Comparador óptico", "Máquina de medición por coordenadas (CMM)", "Escáner 3D",
]
const FORMATOS = ["DXF", "DWG", "STEP / STP", "IGES", "STL", "3MF", "SVG", "AI / PDF vectorial", "Parasolid (X_T)", "Código G"]
const INDUSTRIAS = [
  "Automotriz", "Aeroespacial", "Médica", "Alimentos y bebidas", "Minería", "Agrícola", "Construcción",
  "Muebles y carpintería", "Publicidad y señalética", "Electrónica", "Educación", "Arte y decoración",
  "Moldes y troqueles", "Mantenimiento industrial",
]
const DOCUMENTOS = [
  "Factura CFDI", "Reporte de medición (dimensional)", "Inspección de primera pieza (FAI)",
  "Certificado de material", "Certificado de conformidad", "Fotos del avance",
]
const TECNICA_VACIA = {
  tolerancia: "", pieza_max: "", espesor_max: "", lote_min: "", capacidad_mes: "", empleados: "", turnos: "",
  superficie_m2: "", software: "", volumenes: [], inspeccion: [], formatos: [], industrias: [], documentos: [],
  urgentes: false, confidencialidad: false,
}

const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla",
  "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]

const S = {
  page: { maxWidth: 820, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 26, fontWeight: 800, margin: 0, color: "#142033", letterSpacing: "-0.02em" },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 20px" },
  card: { background: "rgba(255,255,255,0.78)", WebkitBackdropFilter: "blur(14px) saturate(1.2)", backdropFilter: "blur(14px) saturate(1.2)", border: "1px solid rgba(20,32,51,0.06)", boxShadow: "0 8px 24px -12px rgba(20,32,51,0.18)", borderRadius: 16, padding: 20, marginBottom: 16 },
  h2: { fontSize: 16, fontWeight: 800, margin: "0 0 12px", color: "#142033" },
  label: { display: "block", fontSize: 13, fontWeight: 600, marginBottom: 4 },
  input: { width: "100%", height: 40, border: "1px solid #D9D5C9", borderRadius: 10, padding: "0 10px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  area: { width: "100%", minHeight: 96, border: "1px solid #D9D5C9", borderRadius: 10, padding: 10, fontSize: 14, boxSizing: "border-box", fontFamily: "inherit" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 },
  chips: { display: "flex", flexWrap: "wrap", gap: 8 },
  hint: { color: "#6B675C", fontSize: 12, marginTop: 4 },
  btn: { background: "linear-gradient(180deg,#D9600B,#C2560A)", color: "#fff", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer", boxShadow: "0 6px 16px -8px rgba(217,96,11,0.7)" },
  btn2: { background: "transparent", color: "#C2560A", border: "1px solid rgba(217,96,11,0.5)", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" },
}

const chip = (on) => ({
  border: "1px solid " + (on ? "#C2560A" : "#D9D5C9"),
  background: on ? "#C2560A" : "#fff",
  color: on ? "#fff" : "#142033",
  borderRadius: 999,
  padding: "6px 12px",
  fontSize: 13,
  cursor: "pointer",
})

const parseMeta = (m) => {
  if (typeof m === "string") {
    try { return JSON.parse(m) || {} } catch { return {} }
  }
  return m && typeof m === "object" ? m : {}
}

const lineas = (t) => t.split("\n").map((x) => x.trim()).filter(Boolean)

const MAX_MB = 5
const subir = async (archivo) => {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) throw new Error("Usa JPG, PNG o WEBP.")
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`La imagen pesa más de ${MAX_MB} MB.`)
  const fd = new FormData()
  fd.append("files", archivo)
  const r = await fetch("/vendor/uploads", { method: "POST", credentials: "include", body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.files?.[0]?.url) throw new Error(d.message || "No se pudo subir la imagen.")
  return d.files[0].url
}

function CampoImagen({ titulo, ayuda, valor, alCambiar, ancho = 160, alto = 160 }) {
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState("")
  return (
    <div>
      <label style={S.label}><T>{titulo}</T></label>
      <div style={{ width: ancho, height: alto, maxWidth: "100%", borderRadius: 10, border: "1px dashed #D9D5C9", background: valor ? `center/cover no-repeat url(${valor})` : "#F3F1EA", display: "grid", placeItems: "center", color: "#6B675C", fontSize: 12 }}>
        {!valor && "Sin imagen"}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
        <label style={{ ...S.btn2, display: "inline-block" }}>
          <T>{subiendo ? "Subiendo..." : valor ? "Cambiar" : "Subir imagen"}</T>
          <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} disabled={subiendo}
            onChange={async (e) => {
              const a = e.target.files?.[0]
              e.target.value = ""
              if (!a) return
              setError(""); setSubiendo(true)
              try { alCambiar(await subir(a)) } catch (err) { setError(err.message) } finally { setSubiendo(false) }
            }} />
        </label>
        {valor && <button type="button" style={S.btn2} onClick={() => alCambiar("")}><T>Quitar</T></button>}
      </div>
      <p style={S.hint}><T>{ayuda}</T></p>
      {error && <p style={{ ...S.hint, color: "#B3261E" }}><T>{error}</T></p>}
    </div>
  )
}

// Tipos de máquina (mismos valores que apps/storefront/src/lib/hetna/talleres.ts)
const TIPOS_MAQUINA = [
  ["router", "Router CNC"],
  ["laser_co2", "Láser CO2"],
  ["laser_fibra", "Láser de fibra"],
  ["plasma", "Plasma CNC"],
  ["fresadora", "Fresadora / centro de maquinado"],
  ["torno", "Torno CNC"],
  ["impresora_3d", "Impresora 3D"],
  ["waterjet", "Chorro de agua"],
  ["dobladora", "Dobladora / plegadora"],
  ["otra", "Otra"],
]
const CONTROLADORES = ["Mach3", "Mach4", "DSP (RichAuto)", "Ruida", "Syntec", "GRBL", "LinuxCNC", "Weihong / NcStudio", "Fanuc", "Haas", "Siemens", "Heidenhain", "Otro"]

export default function PerfilTallerPage() {
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState(null)
  const [metaBase, setMetaBase] = useState({})
  const [nombre, setNombre] = useState("")
  const [handle, setHandle] = useState("")
  const [logo, setLogo] = useState("")
  const [banner, setBanner] = useState("")
  const [galeria, setGaleria] = useState([])
  const [subiendoGal, setSubiendoGal] = useState(false)
  const [f, setF] = useState({
    lema: "", ciudad: "", estado: "", cp: "", ofrece: [], entrega: "", horario: "", anos: "", factura: "",
    imp_activo: false, imp_pais: "", imp_min: "", imp_max: "", paypal: "",
    servicios: [], materiales: [], otrosMateriales: "", capacidades: "", maquinas: [],
    tarifas: {}, descuentos: [{ desde: "", pct: "" }, { desde: "", pct: "" }, { desde: "", pct: "" }], tipo_cuenta: "taller", marcas: "", oficios: [],
    // { clave: "precio desde" (texto libre, opcional) } de los acabados que hace
    acabados: {},
    tecnica: TECNICA_VACIA,
  })

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const setT = (k, v) => setF((p) => ({ ...p, tecnica: { ...p.tecnica, [k]: v } }))
  const alternarT = (k, v) =>
    setF((p) => ({ ...p, tecnica: { ...p.tecnica, [k]: p.tecnica[k].includes(v) ? p.tecnica[k].filter((x) => x !== v) : [...p.tecnica[k], v] } }))
  const alternar = (k, v) =>
    setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }))

  useEffect(() => {
    fetch("/vendor/sellers/me?fields=id,name,handle,metadata,logo,banner", { credentials: "include" })
      .then((r) => r.json())
      .then(({ seller }) => {
        const meta = parseMeta(seller?.metadata)
        const p = meta.perfil || {}
        setNombre(seller?.name || "")
        setHandle(seller?.handle || "")
        setLogo(seller?.logo || "")
        setBanner(seller?.banner || "")
        setGaleria(Array.isArray(p.galeria) ? p.galeria : [])
        setMetaBase(meta)
        const mats = Array.isArray(p.materiales) ? p.materiales : []
        setF({
          lema: p.lema || "",
          ciudad: p.ciudad || "",
          estado: p.estado || "",
          cp: p.cp || "",
          ofrece: Array.isArray(p.ofrece) ? p.ofrece : [],
          entrega: p.entrega || "",
          factura: ["si", "no"].includes(p.factura) ? p.factura : "",
          // Vende desde otro país (envío puerta a puerta con impuestos pagados; se le paga por PayPal)
          imp_activo: !!(p.importacion && p.importacion.pais),
          imp_pais: (p.importacion && p.importacion.pais) || "",
          imp_min: (p.importacion && p.importacion.entrega_min) || "",
          imp_max: (p.importacion && p.importacion.entrega_max) || "",
          paypal: typeof meta.cuenta_paypal === "string" ? meta.cuenta_paypal : "",
          horario: p.horario || "",
          anos: p.anos ?? "",
          servicios: Array.isArray(p.servicios) ? p.servicios : [],
          // Licitaciones 3.0: taller (fabrica), proveedor (vende productos) o ambos
          tipo_cuenta: ["taller", "proveedor", "ambos", "artesano"].includes(p.tipo_cuenta) ? p.tipo_cuenta : "taller",
          oficios: (Array.isArray(p.oficios) ? p.oficios : []).filter((o) => OFICIOS.includes(o)),
          marcas: (Array.isArray(p.marcas) ? p.marcas : []).join(", "),
          materiales: mats.filter((m) => MATERIALES.includes(m)),
          otrosMateriales: mats.filter((m) => !MATERIALES.includes(m)).join(", "),
          capacidades: (Array.isArray(p.capacidades) ? p.capacidades : []).join("\n"),
          acabados: Object.fromEntries(
            (Array.isArray(p.acabados) ? p.acabados : [])
              .map((a) => (typeof a === "string" ? { clave: a } : a))
              .filter((a) => a && ACABADOS.some(([c]) => c === a.clave))
              .map((a) => [a.clave, a.precio || ""])
          ),
          tecnica: (() => {
            const t = p.tecnica || {}
            const arr = (v, lista) => (Array.isArray(v) ? v.filter((x) => !lista || lista.includes(x)) : [])
            return {
              ...TECNICA_VACIA,
              tolerancia: t.tolerancia || "", pieza_max: t.pieza_max || "", espesor_max: t.espesor_max || "",
              lote_min: t.lote_min ?? "", capacidad_mes: t.capacidad_mes || "", empleados: t.empleados ?? "",
              turnos: t.turnos ?? "", superficie_m2: t.superficie_m2 ?? "",
              software: (Array.isArray(t.software) ? t.software : []).join(", "),
              volumenes: arr(t.volumenes, VOLUMENES.map(([k]) => k)), inspeccion: arr(t.inspeccion, INSPECCION),
              formatos: arr(t.formatos, FORMATOS), industrias: arr(t.industrias, INDUSTRIAS), documentos: arr(t.documentos, DOCUMENTOS),
              urgentes: t.urgentes === true, confidencialidad: t.confidencialidad === true,
            }
          })(),
          // Las máquinas de antes sólo traían el área en texto ("1500 x 3000 mm")
          maquinas: (Array.isArray(p.maquinas) ? p.maquinas : []).map((m) => {
            // Sólo si parecen milímetros (en metros o cm se deja para que lo capture)
            const a0 = String(m.area || "").match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
            const a = a0 && Number(a0[1]) >= 50 && Number(a0[2]) >= 50 && !/\b(m|cm)\b/i.test(String(m.area)) ? a0 : null
            return { ...m, x: m.x ?? (a ? Math.round(Number(a[1])) : ""), y: m.y ?? (a ? Math.round(Number(a[2])) : ""), z: m.z ?? "" }
          }),
          // Descuentos por volumen: son del taller; se guardan en cada tarifa y se leen de la primera que los tenga
          descuentos: (() => {
            const con = Object.values(p.tarifas || {}).find((t) => Array.isArray(t && t.descuentos) && t.descuentos.length)
            const ds = con ? con.descuentos.slice(0, 3).map((d) => ({ desde: String(d.desde || ""), pct: String(d.pct || "") })) : []
            while (ds.length < 3) ds.push({ desde: "", pct: "" })
            return ds
          })(),
          tarifas: Object.fromEntries(
            PROCESOS_TARIFA.map((k) => {
              const t = (p.tarifas && p.tarifas[k]) || {}
              return [k, { m2: t.m2 ? String(t.m2) : "", metro: t.metro ? String(t.metro) : "", minimo: t.minimo ? String(t.minimo) : "" }]
            }).concat(
              PROCESOS_TARIFA_3D.map(({ k }) => {
                const t = (p.tarifas && p.tarifas[k]) || {}
                return [k, Object.fromEntries(CAMPOS_3D.map((c) => [c, t[c] ? String(t[c]) : ""]))]
              })
            )
          ),
        })
      })
      .catch(() => setMsg({ ok: false, t: "No se pudo cargar tu perfil. Recarga la página." }))
      .finally(() => setCargando(false))
  }, [])

  const guardar = async () => {
    setGuardando(true)
    setMsg(null)
    const otros = f.otrosMateriales.split(",").map((x) => x.trim()).filter(Boolean)
    const perfil = {
      ...(metaBase.perfil || {}),
      lema: f.lema.trim(),
      ciudad: f.ciudad.trim(),
      estado: f.estado,
      cp: /^\d{5}$/.test(f.cp.trim()) ? f.cp.trim() : "",
      ofrece: f.ofrece,
      lat: undefined,
      lng: undefined,
      entrega: f.entrega.trim(),
      // Ficha universal: la nota junto al precio ("IVA incluido · emite factura")
      factura: ["si", "no"].includes(f.factura) ? f.factura : undefined,
      importacion:
        f.imp_activo && f.imp_pais.trim()
          ? {
              pais: f.imp_pais.trim().slice(0, 40),
              entrega_min: Number(f.imp_min) > 0 ? Math.round(Number(f.imp_min)) : undefined,
              entrega_max: Number(f.imp_max) > 0 ? Math.round(Number(f.imp_max)) : undefined,
            }
          : undefined,
      horario: (f.horario || "").trim().slice(0, 120),
      anos: f.anos === "" ? undefined : Number(f.anos),
      whatsapp: undefined,
      servicios: f.servicios,
      tipo_cuenta: f.tipo_cuenta,
      oficios: f.oficios.filter((o) => OFICIOS.includes(o)),
      marcas: f.marcas.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20),
      materiales: [...f.materiales, ...otros],
      capacidades: lineas(f.capacidades),
      acabados: Object.entries(f.acabados).map(([clave, precio]) => ({ clave, ...(String(precio || "").trim() ? { precio: String(precio).trim().slice(0, 40) } : {}) })),
      // Con X e Y se arma el área en texto (la usan las páginas que ya existían)
      maquinas: f.maquinas
        .filter((m) => (m.nombre || "").trim() || m.tipo)
        .map((m) => {
          const n = (v) => (Number(v) > 0 ? Math.round(Number(v)) : undefined)
          const x = n(m.x), y = n(m.y), z = n(m.z)
          const nombre = (m.nombre || "").trim() || (TIPOS_MAQUINA.find(([v]) => v === m.tipo)?.[1] ?? "Máquina")
          return {
            tipo: m.tipo || undefined,
            nombre,
            marca: (m.marca || "").trim() || undefined,
            x, y, z,
            area: x && y ? `${x} x ${y} mm` : (m.area || "").trim() || undefined,
            potencia: (m.potencia || "").trim() || undefined,
            controlador: (m.controlador || "").trim() || undefined,
            detalle: (m.detalle || "").trim() || undefined,
          }
        }),
      galeria,
      tecnica: (() => {
        const t = f.tecnica
        const tx = (v, max = 80) => String(v || "").trim().slice(0, max) || undefined
        const n = (v, max) => (Number(v) > 0 ? Math.min(Math.round(Number(v)), max) : undefined)
        return {
          tolerancia: tx(t.tolerancia, 40), pieza_max: tx(t.pieza_max), espesor_max: tx(t.espesor_max),
          lote_min: n(t.lote_min, 1000000), capacidad_mes: tx(t.capacidad_mes), empleados: n(t.empleados, 100000),
          turnos: n(t.turnos, 3), superficie_m2: n(t.superficie_m2, 1000000),
          software: String(t.software || "").split(",").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 10),
          volumenes: t.volumenes, inspeccion: t.inspeccion, formatos: t.formatos, industrias: t.industrias, documentos: t.documentos,
          urgentes: !!t.urgentes, confidencialidad: !!t.confidencialidad,
        }
      })(),
      tarifas: ((tar) => {
        // Escalones válidos: desde ≥ 2 piezas y 1–50 % menos, ordenados y sin repetir
        const ds = []
        for (const d of f.descuentos || []) {
          const desde = Math.floor(Number(String(d.desde ?? "").replace(/[^\d.]/g, "")) || 0)
          const pct = Number(String(d.pct ?? "").replace(/[^\d.]/g, "")) || 0
          if (desde >= 2 && pct >= 1 && pct <= 50 && !ds.some((x) => x.desde === desde)) ds.push({ desde, pct })
        }
        ds.sort((a, b) => a.desde - b.desde)
        return ds.length ? Object.fromEntries(Object.entries(tar).map(([k, v]) => [k, { ...v, descuentos: ds }])) : tar
      })(Object.fromEntries(
        PROCESOS_TARIFA.flatMap((k) => {
          const t = f.tarifas[k] || TARIFA_VACIA
          const n = (v) => Math.max(0, Number(String(v).replace(/[^\d.]/g, "")) || 0)
          const m2 = n(t.m2), metro = n(t.metro), minimo = n(t.minimo)
          return m2 > 0 || metro > 0 ? [[k, { m2, metro: metro || undefined, minimo }]] : []
        }).concat(
          PROCESOS_TARIFA_3D.flatMap(({ k }) => {
            const t = f.tarifas[k] || {}
            const n = (v) => Math.max(0, Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0)
            const v = Object.fromEntries(CAMPOS_3D.map((c) => [c, n(t[c])]))
            if (!(v.hora > 0 || v.cm3 > 0 || v.gramo > 0)) return []
            return [[k, { m2: 0, minimo: v.minimo, ...Object.fromEntries(CAMPOS_3D.filter((c) => c !== "minimo" && v[c] > 0).map((c) => [c, v[c]])) }]]
          })
        )
      )),
    }
    try {
      const r = await fetch("/vendor/sellers/me", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        // cuenta_paypal: privada (la API pública quita las llaves cuenta*), sólo para pagarle
        body: JSON.stringify({ logo: logo || null, banner: banner || null, metadata: { ...metaBase, perfil, cuenta_paypal: (f.paypal || "").trim().slice(0, 120) || undefined } }),
      })
      if (!r.ok) throw new Error(String(r.status))
      setMetaBase({ ...metaBase, perfil, cuenta_paypal: (f.paypal || "").trim() || undefined })
      setMsg({ ok: true, t: "Perfil guardado. Se verá en tu página pública en unos minutos." })
    } catch (e) {
      setMsg({ ok: false, t: "No se pudo guardar (" + e.message + "). Intenta de nuevo." })
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <div style={S.page}><T>Cargando...</T></div>

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Perfil público del taller</T></h1>
      <p style={S.sub}>
        <T>Esto es lo que ven los clientes en tu página de taller</T><T>{nombre ? ` (${nombre})` : ""}</T> <T>y en el mapa de HETNA.</T>
      </p>

      <VistaPrevia nombre={nombre} handle={handle} logo={logo} banner={banner} f={f} galeria={galeria} />
      {handle && (
        <div style={{ ...S.card, display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <img src="https://hetnacnc.com/sello-hetna.svg" alt="Taller en la red HETNA CNC" width={150} height={48} />
          <div style={{ flex: "1 1 260px", fontSize: 14 }}>
            <b><T>Sello para tu página web</T></b>
            <div style={{ color: "#6B675C" }}><T>Pégalo en tu página o tu Facebook: tus clientes llegan a tu perfil y Google te encuentra mejor.</T></div>
          </div>
          <a href={`https://hetnacnc.com/mx/talleres/sello?taller=${handle}`} target="_blank" rel="noreferrer" style={{ ...S.btn2, textDecoration: "none" }}>
            <T>Copiar el código del sello</T>
          </a>
        </div>
      )}

      <section style={S.card}>
        <h2 style={S.h2}><T>Imagen de tu taller</T></h2>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <CampoImagen titulo="Logo" ayuda="Cuadrado, mínimo 400 x 400 px." valor={logo} alCambiar={setLogo} />
          <CampoImagen titulo="Portada (banner)" ayuda="Horizontal, ideal 1600 x 400 px. Muestra tu taller o tus trabajos." valor={banner} alCambiar={setBanner} ancho={420} alto={110} />
        </div>
        <label style={{ ...S.label, marginTop: 16 }}><T>Galería de trabajos (</T><T>{galeria.length}</T>/12)</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {galeria.map((u) => (
            <div key={u} style={{ position: "relative", width: 96, height: 96, borderRadius: 8, background: `center/cover no-repeat url(${u})` }}>
              <button type="button" aria-label={traducir("Quitar foto")} onClick={() => setGaleria(galeria.filter((x) => x !== u))}
                style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, border: 0, background: "rgba(0,0,0,.65)", color: "#fff", cursor: "pointer" }}>×</button>
            </div>
          ))}
          {galeria.length < 12 && (
            <label style={{ width: 96, height: 96, borderRadius: 8, border: "1px dashed #D9D5C9", display: "grid", placeItems: "center", cursor: "pointer", fontSize: 12, color: "#6B675C", textAlign: "center" }}>
              <T>{subiendoGal ? "Subiendo..." : "+ Agregar fotos"}</T>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} disabled={subiendoGal}
                onChange={async (e) => {
                  const archivos = Array.from(e.target.files || []).slice(0, 12 - galeria.length)
                  e.target.value = ""
                  if (!archivos.length) return
                  setSubiendoGal(true)
                  const nuevas = []
                  for (const a of archivos) {
                    try { nuevas.push(await subir(a)) } catch (err) { setMsg({ ok: false, t: err.message }) }
                  }
                  setGaleria((g) => [...g, ...nuevas].slice(0, 12))
                  setSubiendoGal(false)
                }} />
            </label>
          )}
        </div>
        <p style={S.hint}><T>Fotos de piezas terminadas, tu taller y tus máquinas. No pongas teléfonos ni datos de contacto en las imágenes. Recuerda guardar.</T></p>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Ubicación</T></h2>
        <div style={S.grid}>
          <div>
            <label style={S.label}><T>Municipio o ciudad</T></label>
            <input style={S.input} value={f.ciudad} onChange={(e) => set("ciudad", e.target.value)} placeholder={traducir("Ej. Apizaco")} />
          </div>
          <div>
            <label style={S.label}><T>Estado</T></label>
            <select style={S.input} value={f.estado} onChange={(e) => set("estado", e.target.value)}>
              <option value="">Selecciona</option>
              {ESTADOS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}><T>Código postal del taller</T></label>
            <input style={S.input} value={f.cp} onChange={(e) => set("cp", e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder={traducir("5 dígitos")} inputMode="numeric" />
            <p style={{ ...S.hint, marginTop: 6 }}><T>No se publica. Sirve para que los clientes de tu zona te vean primero como "taller cerca de ti".</T></p>
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={S.label}><T>¿Qué más ofreces? (sale como "todo incluido" al cliente)</T></label>
          {OFRECE.map(([v, t]) => (
            <label key={v} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginTop: 6 }}>
              <input type="checkbox" checked={f.ofrece.includes(v)} onChange={() => alternar("ofrece", v)} />
              <T>{t}</T>
            </label>
          ))}
        </div>
        <p style={{ ...S.hint, marginTop: 12 }}>
          <T>En el mapa público solo se muestra cuántos talleres hay por estado y municipio. Tu dirección y teléfono no se publican:
          los clientes te contactan por HETNA.</T>
        </p>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Presentación</T></h2>
        <label style={S.label}><T>Frase corta</T></label>
        <input style={S.input} value={f.lema} onChange={(e) => set("lema", e.target.value)} placeholder={traducir("Ej. Corte y grabado CNC con entrega rápida")} maxLength={120} />
        <div style={{ ...S.grid, marginTop: 12 }}>
          <div>
            <label style={S.label}><T>Tiempo de entrega típico</T></label>
            <input style={S.input} value={f.entrega} onChange={(e) => set("entrega", e.target.value)} placeholder={traducir("Ej. 3 a 7 días")} />
          </div>
          <div>
            <label style={S.label}><T>Años de experiencia</T></label>
            <input style={S.input} type="number" min="0" value={f.anos} onChange={(e) => set("anos", e.target.value)} />
          </div>
        </div>
        <label style={{ ...S.label, marginTop: 12 }}><T>¿Emites factura (CFDI)?</T></label>
        <select style={S.input} value={f.factura || ""} onChange={(e) => set("factura", e.target.value)}>
          <option value="">Prefiero no decirlo</option>
          <option value="si">Sí: mis precios ya incluyen IVA y doy factura</option>
          <option value="no">No emito factura</option>
        </select>
        <p style={{ fontSize: 12, color: "#6B675C", margin: "4px 0 0" }}>
          <T>Por ley el precio que publicas es el precio final que paga el cliente. Esto sólo agrega la nota en tus productos.</T>
        </p>
        <label style={{ ...S.label, marginTop: 12 }}><T>Horario de atención</T></label>
        <input style={S.input} value={f.horario || ""} onChange={(e) => set("horario", e.target.value)} placeholder={traducir("Ej. Lunes a viernes 9:00 a 18:00, sábado 9:00 a 14:00")} maxLength={120} />
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Vendo desde otro país (importación) · I sell from abroad</T></h2>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" checked={!!f.imp_activo} onChange={(e) => set("imp_activo", e.target.checked)} />
          <T>Mis productos se envían desde otro país / My products ship from outside Mexico</T>
        </label>
        {f.imp_activo && (
          <>
            <p style={{ fontSize: 13, color: "#40403A", margin: "8px 0" }}>
              <T>Envías</T> <b><T>puerta a puerta con impuestos de importación pagados (DDP)</T></b> <T>por DHL, FedEx, UPS o similar: el cliente no paga nada al recibir.
              Tus productos se marcan «De importación» con el país y el tiempo de entrega. HETNA te paga por</T> <b><T>PayPal</T></b>.
              <br />
              <i><T>Ship door to door with import duties paid (DDP). Your products show an «Imported» label with the country and delivery time. HETNA pays you via PayPal.</T></i>
            </p>
            <div style={S.grid}>
              <div>
                <label style={S.label}><T>País desde donde envías / Ship-from country</T></label>
                <input style={S.input} value={f.imp_pais} onChange={(e) => set("imp_pais", e.target.value)} placeholder={traducir("China, Taiwán, Estados Unidos…")} maxLength={40} />
              </div>
              <div>
                <label style={S.label}><T>Entrega en días hábiles / Delivery (business days)</T></label>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input style={{ ...S.input, width: 80 }} type="number" min="1" value={f.imp_min} onChange={(e) => set("imp_min", e.target.value)} placeholder="10" />
                  <T>a / to</T>
                  <input style={{ ...S.input, width: 80 }} type="number" min="1" value={f.imp_max} onChange={(e) => set("imp_max", e.target.value)} placeholder="20" />
                </div>
              </div>
            </div>
            <label style={{ ...S.label, marginTop: 12 }}><T>Correo de tu cuenta PayPal (para pagarte) / PayPal email (for payouts)</T></label>
            <input style={S.input} type="email" value={f.paypal || ""} onChange={(e) => set("paypal", e.target.value)} placeholder={traducir("sales@yourcompany.com")} maxLength={120} />
            <p style={{ fontSize: 12, color: "#6B675C", margin: "4px 0 0" }}><T>Privado: sólo lo ve HETNA para pagarte. / Private: only HETNA sees it.</T></p>
          </>
        )}
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Tipo de cuenta</T></h2>
        <p style={{ margin: "0 0 8px", fontSize: 13, color: "#6B675C" }}>
          <T>Taller: fabricas piezas y recibes licitaciones. Proveedor: vendes productos e insumos (materiales, herramientas, máquinas) y recibirás licitaciones de suministro. Ambos: las dos cosas. Artesano u oficio: vendes artesanías o trabajos hechos a mano (carpintería, herrería, talla, albañilería…) y recibes solicitudes de tu oficio; no necesitas máquinas CNC.</T>
        </p>
        <div style={S.chips}>
          {[["taller", "🏭 Taller"], ["proveedor", "📦 Proveedor"], ["ambos", "🏭📦 Ambos"], ["artesano", "🛠️ Artesano u oficio"]].map(([v, l]) => (
            <button type="button" key={v} style={chip(f.tipo_cuenta === v)} onClick={() => set("tipo_cuenta", v)}><T>{l}</T></button>
          ))}
        </div>
        <label style={{ ...S.label, marginTop: 12 }}><T>Tus oficios</T></label>
        <p style={{ margin: "0 0 8px", fontSize: 12, color: "#6B675C" }}>
          <T>Salen en tu página y en el directorio de artesanos. Un taller CNC también puede marcarlos si los hace.</T>
        </p>
        <div style={S.chips}>
          {OFICIOS.map((o) => (
            <button type="button" key={o} style={chip(f.oficios.includes(o))} onClick={() => alternar("oficios", o)}><T>{o}</T></button>
          ))}
        </div>
        {(f.tipo_cuenta === "proveedor" || f.tipo_cuenta === "ambos") && (
          <>
            <label style={{ ...S.label, marginTop: 12 }}><T>Marcas que distribuyes (separadas por coma)</T></label>
            <input style={S.input} value={f.marcas} onChange={(e) => set("marcas", e.target.value)} placeholder={traducir("Ej. Onsrud, Amana Tool, Ruida")} />
            <p style={{ margin: "6px 0 0", fontSize: 12, color: "#6B675C" }}>
              <T>Para mostrar "Distribuidor autorizado" pide la verificación con la carta de la marca en Verificación.</T>
            </p>
          </>
        )}
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Servicios que ofreces</T></h2>
        <div style={S.chips}>
          {SERVICIOS.map((x) => (
            <button type="button" key={x} style={chip(f.servicios.includes(x))} onClick={() => alternar("servicios", x)}><T>{x}</T></button>
          ))}
        </div>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Acabados que haces</T></h2>
        <p style={S.hint}>
          <T>Las solicitudes que piden estos acabados te llegan primero, y los clientes los ven en tu perfil. El precio es opcional
          (ej. "desde $150 por pieza", "$15 por doblez").</T>
        </p>
        {ACABADOS.map(([clave, nombre]) => {
          const activo = Object.prototype.hasOwnProperty.call(f.acabados, clave)
          return (
            <div key={clave} style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, minWidth: 220 }}>
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={() => {
                    const a = { ...f.acabados }
                    if (activo) delete a[clave]
                    else a[clave] = ""
                    set("acabados", a)
                  }}
                />
                <T>{nombre}</T>
              </label>
              {activo && (
                <input
                  style={{ ...S.input, maxWidth: 260 }}
                  value={f.acabados[clave]}
                  onChange={(e) => set("acabados", { ...f.acabados, [clave]: e.target.value })}
                  placeholder={traducir("Precio desde (opcional)")}
                  maxLength={40}
                />
              )}
            </div>
          )
        })}
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Capacidades</T></h2>
        <textarea style={S.area} value={f.capacidades} onChange={(e) => set("capacidades", e.target.value)} placeholder={"Una por línea. Ej.\nCorte de MDF hasta 30 mm\nProducción por lotes"} />
        <p style={S.hint}><T>Escribe una capacidad por línea.</T></p>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Máquinas</T></h2>
        <p style={S.hint}>
          <T>Con el tipo y el área de trabajo, los clientes te encuentran en el directorio y te llegan las solicitudes que sí puedes hacer.</T>
        </p>
        {f.maquinas.map((m, i) => {
          const cambiar = (k, v) => set("maquinas", f.maquinas.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
          return (
            <div key={i} style={{ border: "1px solid #E7E4DC", borderRadius: 10, padding: 12, marginBottom: 10 }}>
              <div style={{ ...S.grid, alignItems: "end" }}>
                <div>
                  <label style={S.label}><T>Tipo</T></label>
                  <select style={S.input} value={m.tipo || ""} onChange={(e) => cambiar("tipo", e.target.value)}>
                    <option value="">Elige el tipo</option>
                    {TIPOS_MAQUINA.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={S.label}><T>Nombre o modelo</T></label>
                  <input style={S.input} value={m.nombre || ""} onChange={(e) => cambiar("nombre", e.target.value)} placeholder={traducir("Router CNC 1530")} />
                </div>
                <div>
                  <label style={S.label}><T>Marca</T></label>
                  <input style={S.input} value={m.marca || ""} onChange={(e) => cambiar("marca", e.target.value)} placeholder={traducir("Opcional")} />
                </div>
              </div>
              <div style={{ ...S.grid, alignItems: "end", marginTop: 8 }}>
                <div>
                  <label style={S.label}><T>Área X (mm)</T></label>
                  <input style={S.input} inputMode="numeric" value={m.x ?? ""} onChange={(e) => cambiar("x", e.target.value.replace(/[^\d]/g, ""))} placeholder="1500" />
                </div>
                <div>
                  <label style={S.label}><T>Área Y (mm)</T></label>
                  <input style={S.input} inputMode="numeric" value={m.y ?? ""} onChange={(e) => cambiar("y", e.target.value.replace(/[^\d]/g, ""))} placeholder="3000" />
                </div>
                <div>
                  <label style={S.label}><T>Altura Z (mm)</T></label>
                  <input style={S.input} inputMode="numeric" value={m.z ?? ""} onChange={(e) => cambiar("z", e.target.value.replace(/[^\d]/g, ""))} placeholder={traducir("Opcional")} />
                </div>
                <div>
                  <label style={S.label}><T>Potencia</T></label>
                  <input style={S.input} value={m.potencia || ""} onChange={(e) => cambiar("potencia", e.target.value)} placeholder={traducir("Spindle 3 kW, tubo 100 W…")} />
                </div>
                <div>
                  <label style={S.label}><T>Controlador</T></label>
                  <input style={S.input} list="controladores-cnc" value={m.controlador || ""} onChange={(e) => cambiar("controlador", e.target.value)} placeholder={traducir("Mach3, DSP, Ruida…")} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "end", marginTop: 8 }}>
                <div style={{ flex: 1 }}>
                  <label style={S.label}><T>Detalle</T></label>
                  <input style={S.input} value={m.detalle || ""} onChange={(e) => cambiar("detalle", e.target.value)} placeholder={traducir("4° eje, cambiador de herramienta, mesa de vacío…")} />
                </div>
                <button type="button" style={S.btn2} onClick={() => set("maquinas", f.maquinas.filter((_, j) => j !== i))}><T>Quitar</T></button>
              </div>
            </div>
          )
        })}
        <datalist id="controladores-cnc">
          {CONTROLADORES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="button" style={S.btn2} onClick={() => set("maquinas", [...f.maquinas, { tipo: "", nombre: "", marca: "", x: "", y: "", z: "", potencia: "", controlador: "", detalle: "" }])}><T>+ Agregar máquina</T></button>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Tarifas para estimado rápido</T></h2>
        <p style={{ ...S.hint, marginTop: 0, marginBottom: 12 }}>
          <T>Cuando un cliente diseña una pieza en HETNA y pide "Fabrícamelo", ve junto a tu taller un precio estimado calculado con estas
          tarifas y las medidas de su archivo. Es orientativo: el precio formal lo pones tú en la propuesta. Deja en blanco los procesos que no haces.</T>
        </p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
            <thead>
              <tr style={{ color: "#6B675C", textAlign: "left" }}>
                <th style={{ padding: "4px 8px 4px 0", fontWeight: 600 }}><T>Proceso</T></th>
                <th style={{ padding: "4px 8px", fontWeight: 600 }}><T>$ por m² de material</T></th>
                <th style={{ padding: "4px 8px", fontWeight: 600 }}><T>$ por metro de corte (opcional)</T></th>
                <th style={{ padding: "4px 8px", fontWeight: 600 }}><T>Pedido mínimo $</T></th>
              </tr>
            </thead>
            <tbody>
              {PROCESOS_TARIFA.map((k) => {
                const t = f.tarifas[k] || TARIFA_VACIA
                const pon = (campo) => (e) => setF((x) => ({ ...x, tarifas: { ...x.tarifas, [k]: { ...(x.tarifas[k] || TARIFA_VACIA), [campo]: e.target.value } } }))
                return (
                  <tr key={k}>
                    <td style={{ padding: "4px 8px 4px 0", fontWeight: 600, whiteSpace: "nowrap" }}><T>{k}</T></td>
                    <td style={{ padding: 4 }}><input style={S.input} inputMode="decimal" placeholder={traducir("Ej. 650")} value={t.m2} onChange={pon("m2")} /></td>
                    <td style={{ padding: 4 }}><input style={S.input} inputMode="decimal" placeholder={traducir("Ej. 12")} value={t.metro} onChange={pon("metro")} /></td>
                    <td style={{ padding: 4 }}><input style={S.input} inputMode="decimal" placeholder={traducir("Ej. 150")} value={t.minimo} onChange={pon("minimo")} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p style={S.hint}>
          <T>Estimado = (área de la pieza × $/m²) + (metros de corte × $/m), por la cantidad; nunca menor al pedido mínimo. Incluye material si lo pones tú.</T>
        </p>
        <h3 style={{ fontSize: 14, fontWeight: 600, margin: "18px 0 6px" }}><T>Piezas 3D: maquinado, torno e impresión 3D</T></h3>
        <p style={{ ...S.hint, marginTop: 0, marginBottom: 12 }}>
          <T>Cuando el cliente sube un STL, OBJ o STEP, el cotizador rápido mide la pieza y calcula con estas tarifas. Deja en blanco lo que no haces.</T>
        </p>
        <div style={{ display: "grid", gap: 12 }}>
          {PROCESOS_TARIFA_3D.map(({ k, campos }) => {
            const t = f.tarifas[k] || {}
            const pon = (campo) => (e) => setF((x) => ({ ...x, tarifas: { ...x.tarifas, [k]: { ...(x.tarifas[k] || {}), [campo]: e.target.value } } }))
            return (
              <div key={k}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}><T>{k}</T></div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
                  {campos.map(([c, etiqueta, ej]) => (
                    <label key={c} style={{ fontSize: 12, color: "#6B675C" }}>
                      <T>{etiqueta}</T>
                      <input style={S.input} inputMode="decimal" placeholder={traducir(ej)} value={t[c] ?? ""} onChange={pon(c)} />
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <p style={S.hint}>
          <T>Maquinado y torno: tiempo de máquina estimado por HETNA según el tamaño de la pieza × tu $/hora, por la cantidad, más la preparación; pon un $/hora que ya incluya tu material promedio. Impresión 3D: volumen de la pieza × $/cm³ (o gramos de PLA × $/g). Nunca menor al pedido mínimo.</T>
        </p>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Descuentos por volumen</T></h2>
        <p style={S.hint}><T>Se aplican solos en el cotizador; el pedido mínimo sigue contando.</T></p>
        {(f.descuentos || []).map((d, i) => {
          const pon = (campo) => (e) => setF((x) => ({ ...x, descuentos: x.descuentos.map((y, j) => (j === i ? { ...y, [campo]: e.target.value } : y)) }))
          const pct = Number(d.pct) || 0
          const malo = String(d.pct).trim() !== "" && (pct < 1 || pct > 50)
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <span><T>Desde</T></span>
              <input style={{ ...S.input, width: 110 }} inputMode="numeric" value={d.desde} onChange={pon("desde")} placeholder={traducir("Ej. 100")} />
              <span><T>piezas →</T></span>
              <input style={{ ...S.input, width: 80 }} inputMode="decimal" value={d.pct} onChange={pon("pct")} placeholder={traducir("Ej. 10")} />
              <span><T>% menos</T></span>
              {malo ? <span style={{ color: "#B42318", fontSize: 12 }}><T>Entre 1 y 50 %</T></span> : null}
            </div>
          )
        })}
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Materiales que trabajas</T></h2>
        <div style={S.chips}>
          {MATERIALES.map((x) => (
            <button type="button" key={x} style={chip(f.materiales.includes(x))} onClick={() => alternar("materiales", x)}><T>{x}</T></button>
          ))}
        </div>
        <label style={{ ...S.label, marginTop: 12 }}><T>Otros materiales (separados por coma)</T></label>
        <input style={S.input} value={f.otrosMateriales} onChange={(e) => set("otrosMateriales", e.target.value)} placeholder={traducir("Corcho, hule")} />
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><T>Ficha técnica</T></h2>
        <p style={{ ...S.hint, marginTop: -6, marginBottom: 12 }}>
          <T>Lo que revisa un comprador antes de mandarte su plano. Sale en tu página pública; llena sólo lo que puedas cumplir.</T>
        </p>
        <div style={S.grid}>
          {[
            ["tolerancia", "Tolerancia que sostienes", "±0.05 mm"],
            ["pieza_max", "Pieza más grande que haces", "1220 x 2440 x 100 mm"],
            ["espesor_max", "Espesor máximo de corte", "Acero 12 mm · MDF 30 mm"],
            ["capacidad_mes", "Capacidad aproximada", "2,000 piezas al mes"],
          ].map(([k, l, ph]) => (
            <div key={k}>
              <label style={S.label}><T>{l}</T></label>
              <input style={S.input} value={f.tecnica[k]} onChange={(e) => setT(k, e.target.value)} placeholder={traducir(ph)} />
            </div>
          ))}
          {[
            ["lote_min", "Pedido mínimo (piezas)", "1"],
            ["empleados", "Personas en el taller", "5"],
            ["turnos", "Turnos (1 a 3)", "1"],
            ["superficie_m2", "Superficie del taller (m²)", "120"],
          ].map(([k, l, ph]) => (
            <div key={k}>
              <label style={S.label}><T>{l}</T></label>
              <input style={S.input} type="number" min="0" value={f.tecnica[k]} onChange={(e) => setT(k, e.target.value)} placeholder={ph} />
            </div>
          ))}
        </div>
        <label style={{ ...S.label, marginTop: 12 }}><T>Software CAD/CAM (separados por coma)</T></label>
        <input style={S.input} value={f.tecnica.software} onChange={(e) => setT("software", e.target.value)} placeholder="Fusion 360, Aspire, SolidWorks" />
        {[
          ["volumenes", "Volúmenes que aceptas", VOLUMENES],
          ["inspeccion", "Equipo de medición e inspección", INSPECCION.map((x) => [x, x])],
          ["formatos", "Formatos de archivo que recibes", FORMATOS.map((x) => [x, x])],
          ["industrias", "Industrias que atiendes", INDUSTRIAS.map((x) => [x, x])],
          ["documentos", "Documentos que entregas", DOCUMENTOS.map((x) => [x, x])],
        ].map(([k, l, opciones]) => (
          <div key={k} style={{ marginTop: 14 }}>
            <label style={S.label}><T>{l}</T></label>
            <div style={S.chips}>
              {opciones.map(([v, n]) => (
                <button type="button" key={v} style={chip(f.tecnica[k].includes(v))} onClick={() => alternarT(k, v)}><T>{n}</T></button>
              ))}
            </div>
          </div>
        ))}
        <div style={{ ...S.chips, marginTop: 14 }}>
          <button type="button" style={chip(f.tecnica.urgentes)} onClick={() => setT("urgentes", !f.tecnica.urgentes)}><T>Acepto trabajos urgentes</T></button>
          <button type="button" style={chip(f.tecnica.confidencialidad)} onClick={() => setT("confidencialidad", !f.tecnica.confidencialidad)}><T>Firmo acuerdo de confidencialidad (NDA)</T></button>
        </div>
      </section>

      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <button type="button" style={{ ...S.btn, opacity: guardando ? 0.6 : 1 }} disabled={guardando} onClick={guardar}>
          <T>{guardando ? "Guardando..." : "Guardar perfil"}</T>
        </button>
        {msg && <span style={{ fontSize: 14, color: msg.ok ? "#1E7B3A" : "#B3261E" }}><T>{msg.t}</T></span>}
      </div>
    </div>
  )
}

// Vista previa de cómo te ven los clientes y qué tan completo está tu perfil
// (rediseño nov 2026). Se actualiza mientras llenas el formulario.
function VistaPrevia({ nombre, handle, logo, banner, f, galeria }) {
  const pasos = [
    ["Logo", !!logo],
    ["Portada", !!banner],
    ["Lema", !!(f.lema || "").trim()],
    ["Ubicación", !!(f.ciudad && f.estado)],
    ["Horario", !!(f.horario || "").trim()],
    ["Servicios", (f.servicios || []).length > 0],
    ["Materiales", (f.materiales || []).length > 0],
    ["Máquinas", (f.maquinas || []).length > 0],
    ["Galería", (galeria || []).length >= 3],
    ["Ficha técnica", !!(f.tecnica && (f.tecnica.tolerancia || f.tecnica.formatos.length || f.tecnica.inspeccion.length))],
  ]
  const hechos = pasos.filter(([, ok]) => ok).length
  const pct = Math.round((hechos / pasos.length) * 100)
  const faltan = pasos.filter(([, ok]) => !ok).map(([n]) => n)
  return (
    <section style={{ ...S.card, padding: 0, overflow: "hidden" }}>
      <div style={{ height: 120, background: banner ? `center/cover no-repeat url(${banner})` : "linear-gradient(120deg,#142033,#22334F 60%,#C2560A)" }} />
      <div style={{ padding: "0 20px 18px", marginTop: -34, display: "flex", gap: 14, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div style={{ width: 72, height: 72, borderRadius: 18, background: logo ? `center/cover no-repeat url(${logo})` : "#C2560A", border: "3px solid #fff", boxShadow: "0 6px 16px -8px rgba(20,32,51,0.4)", display: "grid", placeItems: "center", color: "#fff", fontSize: 28, fontWeight: 800 }}>
          {!logo && (nombre || "T").charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 200, paddingTop: 40, paddingBottom: 4 }}>
          <p style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#142033" }}><T>{nombre || "Tu taller"}</T></p>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "#55544D" }}>
            <T>{f.lema || "Escribe un lema corto que diga qué haces mejor"}</T>
            <T>{f.ciudad ? ` · 📍 ${[f.ciudad, f.estado].filter(Boolean).join(", ")}` : ""}</T>
          </p>
        </div>
        {handle && (
          <a href={`https://hetnacnc.com/mx/talleres/${handle}`} target="_blank" rel="noreferrer" style={{ ...S.btn2, textDecoration: "none", marginBottom: 4 }}>
            <T>Ver mi página ↗</T>
          </a>
        )}
      </div>
      {(f.servicios || []).length > 0 && (
        <div style={{ padding: "0 20px 14px", display: "flex", flexWrap: "wrap", gap: 6 }}>
          {f.servicios.slice(0, 8).map((x) => (
            <span key={x} style={{ background: "#F3F1EA", color: "#40403A", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600 }}><T>{x}</T></span>
          ))}
        </div>
      )}
      <div style={{ borderTop: "1px solid rgba(20,32,51,0.06)", padding: "12px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: "#142033" }}>
          <span><T>Tu perfil está</T> <T>{pct}</T><T>% completo</T></span>
          <span style={{ color: pct === 100 ? "#1E7B3A" : "#C2560A" }}><T>{hechos}</T> <T>de</T> <T>{pasos.length}</T></span>
        </div>
        <div style={{ height: 8, background: "#EFECE4", borderRadius: 99, marginTop: 6, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: pct === 100 ? "#1E7B3A" : "linear-gradient(90deg,#D9600B,#C2560A)" }} />
        </div>
        {faltan.length > 0 && <p style={{ margin: "6px 0 0", fontSize: 12, color: "#6B675C" }}><T>Te falta:</T> <T>{faltan.join(", ")}</T><T>. Los perfiles completos reciben más solicitudes.</T></p>}
      </div>
    </section>
  )
}
