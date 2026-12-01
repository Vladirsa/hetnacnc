// @ts-nocheck
// Editor de "Producto personalizable" (como en AliExpress): el taller elige qué
// le pide al cliente antes de comprar: textos con máximo de caracteres, subir
// una imagen (logo o foto) y opciones para elegir (tipo de letra, color), cada
// uno con su explicación y una imagen de referencia opcional. Lo usan "Publicar
// producto" (routes/publicar) y la página del producto (widgets/personalizacion-producto).
// El servidor limpia y acota todo (packages/api/src/lib/personalizacion.ts).
import { T } from "./idioma"

export const MAX_CAMPOS = 8
export const PERSONALIZACION_VACIA = { activa: false, dias: "", campos: [], cargo: "" }

let contador = 0
const nuevoId = () => `c${Date.now().toString(36)}${(contador++).toString(36)}`

export const PLANTILLAS_CAMPO = [
  { nombre: "Nombre o texto", campo: { tipo: "texto", etiqueta: "Texto a grabar", ayuda: "Nombre, fecha o frase.", max: "20", obligatorio: true } },
  { nombre: "Logo o foto", campo: { tipo: "imagen", etiqueta: "Tu logo o imagen", ayuda: "JPEG o PNG de hasta 10 MB. Mejor en alta resolución.", obligatorio: true } },
  { nombre: "Tipo de letra", campo: { tipo: "opcion", etiqueta: "Tipo de letra", ayuda: "", obligatorio: true, opciones: [{ nombre: "Arial" }, { nombre: "Script" }, { nombre: "Old English" }] } },
  { nombre: "Texto opcional", campo: { tipo: "texto", etiqueta: "Texto interior", ayuda: "Opcional.", max: "12", obligatorio: false } },
]

/** Lo que le falta para guardarse ("" = completa). */
export function faltaEnPersonalizacion(p) {
  if (!p?.activa) return ""
  if (!p.campos?.length) return "Agrega al menos un campo para personalizar, o desactiva la personalización."
  if (String(p.cargo || "").trim() && !(Number(p.cargo) >= 0)) return "Revisa el cargo por personalizar: escribe sólo el monto en pesos."
  for (const [i, c] of p.campos.entries()) {
    if (!String(c.etiqueta || "").trim()) return `Ponle nombre al campo ${i + 1}.`
    if (c.tipo === "texto" && !(Number(c.max) >= 1)) return `Pon el máximo de caracteres de "${c.etiqueta}".`
    if (c.tipo === "opcion" && (c.opciones || []).filter((o) => String(o.nombre || "").trim()).length < 2) return `"${c.etiqueta}" necesita al menos dos opciones.`
  }
  return ""
}

/** Para mandar al servidor (null = sin personalización). */
export function aServidor(p) {
  if (!p?.activa || !p.campos?.length) return null
  return {
    ...(Number(p.dias) > 0 ? { dias: Number(p.dias) } : {}),
    campos: p.campos.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      etiqueta: c.etiqueta,
      ayuda: c.ayuda || undefined,
      obligatorio: c.obligatorio !== false,
      imagen: c.imagen || undefined,
      ...(c.tipo === "texto" ? { max: Number(c.max) || 20, ...(c.caracteres ? { caracteres: c.caracteres } : {}) } : {}),
      ...(c.tipo === "opcion" ? { opciones: (c.opciones || []).filter((o) => String(o.nombre || "").trim()).map((o) => ({ nombre: o.nombre, imagen: o.imagen || undefined })) } : {}),
    })),
  }
}

/** Lo que regresa el servidor → estado del editor. */
export function deServidor(config) {
  if (!config?.campos?.length) return { ...PERSONALIZACION_VACIA }
  return {
    activa: true,
    dias: config.dias ? String(config.dias) : "",
    campos: config.campos.map((c) => ({ ...c, max: c.max ? String(c.max) : "", opciones: c.opciones ? c.opciones.map((o) => ({ ...o })) : undefined })),
  }
}

const S = {
  label: { display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 },
  input: { width: "100%", height: 40, border: "1px solid #D9D5C9", borderRadius: 10, padding: "0 12px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  btn2: { background: "#fff", color: "#142033", border: "1px solid #D9D5C9", borderRadius: 10, padding: "8px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  quitar: { background: "none", border: 0, color: "#9B3225", fontSize: 13, cursor: "pointer", fontWeight: 600 },
  campo: { border: "1px solid #E7E4DC", borderRadius: 12, padding: 14, marginTop: 12, background: "#FCFBF8" },
  ayuda: { color: "#6B675C", fontSize: 13, margin: "0 0 12px", lineHeight: 1.5 },
}

function SubirImagen({ url, subir, cambiar, texto }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
      {url ? <img src={url} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8, border: "1px solid #E7E4DC" }} /> : null}
      <label style={{ ...S.btn2, display: "inline-block" }}>
        <T>{url ? "Cambiar imagen" : texto}</T>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: "none" }}
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (!f) return
            try {
              cambiar(await subir(f))
            } catch (err) {
              alert(err.message || "No se pudo subir la imagen.")
            }
          }}
        />
      </label>
      {url ? (
        <button type="button" style={S.quitar} onClick={() => cambiar("")}>
          <T>Quitar</T>
        </button>
      ) : null}
    </div>
  )
}

/** conCargo: en "Publicar producto" se puede cobrar extra por personalizar (dos presentaciones). */
export function EditorPersonalizacion({ valor, cambiar, subirImagen, conCargo = false }) {
  const p = valor || PERSONALIZACION_VACIA
  const poner = (c) => cambiar({ ...p, ...c })
  const ponerCampo = (i, c) => poner({ campos: p.campos.map((x, j) => (j === i ? { ...x, ...c } : x)) })
  const agregar = (plantilla) => {
    if (p.campos.length >= MAX_CAMPOS) return
    poner({ activa: true, campos: [...p.campos, { id: nuevoId(), ...JSON.parse(JSON.stringify(plantilla)) }] })
  }
  return (
    <div>
      <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
        <input type="checkbox" checked={!!p.activa} onChange={(e) => poner({ activa: e.target.checked })} style={{ width: 18, height: 18 }} />
        <T>Este producto se personaliza (nombre, logo, tipo de letra…)</T>
      </label>
      <p style={{ ...S.ayuda, marginTop: 6 }}>
        <T>El cliente llena estos campos en la ventana "Personalizar" antes de agregarlo al carrito, y tú los ves en el pedido. El precio que pusiste ya incluye la personalización.</T>
      </p>
      {p.activa && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {PLANTILLAS_CAMPO.map((x) => (
              <button key={x.nombre} type="button" style={S.btn2} disabled={p.campos.length >= MAX_CAMPOS} onClick={() => agregar(x.campo)}>
                + <T>{x.nombre}</T>
              </button>
            ))}
          </div>
          {p.campos.map((c, i) => (
            <div key={c.id} style={S.campo}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <b style={{ fontSize: 14 }}>
                  <T>{c.tipo === "texto" ? "Texto" : c.tipo === "imagen" ? "Subir imagen" : "Elegir opción"}</T> · {i + 1}
                </b>
                <span style={{ display: "flex", gap: 10 }}>
                  {i > 0 && (
                    <button type="button" style={{ ...S.quitar, color: "#142033" }} onClick={() => poner({ campos: p.campos.map((x, j) => (j === i - 1 ? c : j === i ? p.campos[i - 1] : x)) })}>
                      ↑
                    </button>
                  )}
                  <button type="button" style={S.quitar} onClick={() => poner({ campos: p.campos.filter((_, j) => j !== i) })}>
                    <T>Quitar</T>
                  </button>
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
                <div>
                  <label style={S.label}><T>Nombre del campo</T></label>
                  <input style={S.input} maxLength={60} value={c.etiqueta || ""} onChange={(e) => ponerCampo(i, { etiqueta: e.target.value })} placeholder="Superficie del anillo" />
                </div>
                {c.tipo === "texto" && (
                  <div>
                    <label style={S.label}><T>Máximo de caracteres</T></label>
                    <input style={S.input} inputMode="numeric" value={c.max || ""} onChange={(e) => ponerCampo(i, { max: e.target.value.replace(/\D/g, "").slice(0, 3) })} placeholder="20" />
                  </div>
                )}
              </div>
              <label style={{ ...S.label, marginTop: 10 }}><T>Explicación para el cliente (opcional)</T></label>
              <input style={S.input} maxLength={200} value={c.ayuda || ""} onChange={(e) => ponerCampo(i, { ayuda: e.target.value })} placeholder="Grabado profundo en negro, centrado." />
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginTop: 10, cursor: "pointer" }}>
                <input type="checkbox" checked={c.obligatorio !== false} onChange={(e) => ponerCampo(i, { obligatorio: e.target.checked })} />
                <T>Obligatorio</T>
              </label>
              {c.tipo === "opcion" && (
                <div style={{ marginTop: 10 }}>
                  <label style={S.label}><T>Opciones (con miniatura opcional, como la muestra de cada letra)</T></label>
                  {(c.opciones || []).map((o, k) => (
                    <div key={k} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
                      <input style={{ ...S.input, flex: "1 1 160px" }} maxLength={40} value={o.nombre || ""} onChange={(e) => ponerCampo(i, { opciones: c.opciones.map((x, j) => (j === k ? { ...x, nombre: e.target.value } : x)) })} />
                      <SubirImagen url={o.imagen} subir={subirImagen} texto="Miniatura" cambiar={(url) => ponerCampo(i, { opciones: c.opciones.map((x, j) => (j === k ? { ...x, imagen: url } : x)) })} />
                      <button type="button" style={S.quitar} onClick={() => ponerCampo(i, { opciones: c.opciones.filter((_, j) => j !== k) })}>
                        ×
                      </button>
                    </div>
                  ))}
                  {(c.opciones || []).length < 12 && (
                    <button type="button" style={{ ...S.btn2, marginTop: 8 }} onClick={() => ponerCampo(i, { opciones: [...(c.opciones || []), { nombre: "" }] })}>
                      + <T>Opción</T>
                    </button>
                  )}
                </div>
              )}
              <div style={{ marginTop: 10 }}>
                <span style={{ fontSize: 13, color: "#6B675C" }}>
                  <T>Imagen de referencia (opcional): medidas, área de grabado o ejemplo.</T>
                </span>
                <SubirImagen url={c.imagen} subir={subirImagen} texto="Subir referencia" cambiar={(url) => ponerCampo(i, { imagen: url })} />
              </div>
            </div>
          ))}
          {conCargo && (
            <div style={{ maxWidth: 360, marginTop: 14 }}>
              <label style={S.label}><T>Cobrar extra por personalizar (opcional)</T></label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 700 }}>$</span>
                <input style={S.input} inputMode="decimal" value={p.cargo || ""} onChange={(e) => poner({ cargo: e.target.value.replace(/[^0-9.]/g, "").slice(0, 10) })} placeholder="50" />
              </div>
              <p style={{ ...S.ayuda, margin: "6px 0 0" }}>
                <T>Si pones un monto, el producto sale en dos presentaciones: «Sin personalizar» con tu precio y «Personalizado» con tu precio más este cargo. Sólo la personalizada pide los campos.</T>
              </p>
            </div>
          )}
          <div style={{ maxWidth: 260, marginTop: 14 }}>
            <label style={S.label}><T>Días para elaborarlo (opcional)</T></label>
            <input style={S.input} inputMode="numeric" value={p.dias || ""} onChange={(e) => poner({ dias: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="3" />
          </div>
        </>
      )}
    </div>
  )
}
