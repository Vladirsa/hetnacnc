// Revisión de HETNA de las máquinas nuevas (dashboard › Maquinaria): publicar, rechazar
// con motivo (le llega al vendedor por correo) y marcar «Fabricado en México» verificado.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

import { sendEmail } from "../resend"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "../licitacion"
import { CATEGORIAS, MIN_FOTOS, handleCategoria, validarMaquina } from "./catalogo"
import { limpiarCacheMaquinas } from "./datos"

export async function listaRevision(container: MedusaContainer, estado: "draft" | "published" | "rejected" = "draft") {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id"], filters: { handle: CATEGORIAS.map((c) => handleCategoria(c.slug)) } as any })
  const ids = (cats as any[]).map((c) => c.id)
  if (!ids.length) return []
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "status", "thumbnail", "description", "metadata", "created_at", "images.url"],
    filters: { status: estado, categories: { id: ids } } as any,
  })
  const prods = (data as any[]).filter((p) => p.metadata?.maquina)
  const { data: ofertas } = prods.length
    ? await query.graph({ entity: "offer", fields: ["id", "product_id", "metadata", "prices.amount", "prices.currency_code", "seller.id", "seller.name", "seller.email"], filters: { product_id: prods.map((p) => p.id) } as any })
    : { data: [] }
  return prods.map((p) => {
    const m = p.metadata.maquina
    const v = validarMaquina({ categoria: m.categoria, ficha: m.ficha || {}, etiquetas: m.etiquetas, fotos: (p.images || []).length })
    return {
      id: p.id, titulo: p.title, handle: p.handle, estado: p.status, categoria: m.categoria, thumbnail: p.thumbnail,
      imagenes: (p.images || []).map((i: any) => i.url), descripcion: p.description || "", ficha: m.ficha || {}, etiquetas: m.etiquetas || [],
      fabricado_mexico_verificado: m.fabricado_mexico_verificado === true, motivo_rechazo: m.motivo_rechazo || null,
      problemas: v.problemas, creado: p.created_at,
      ofertas: (ofertas as any[]).filter((o) => o.product_id === p.id).map((o) => ({
        id: o.id, vendedor: o.seller?.name, correo: o.seller?.email, datos: o.metadata?.maquina || {},
        precio: Number((o.prices || []).find((x: any) => String(x.currency_code).toLowerCase() === "mxn")?.amount) || null,
      })),
    }
  }).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))
}

export class ErrorRevision extends Error {
  constructor(public status: number, m: string) { super(m) }
}

export async function revisarMaquina(container: MedusaContainer, id: string, d: { accion: "publicar" | "rechazar" | "fabricado_mexico"; motivo?: string; valor?: boolean }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "handle", "status", "metadata", "images.url"], filters: { id } as any })
  const p = (data as any[])[0]
  if (!p?.metadata?.maquina) throw new ErrorRevision(404, "No es una máquina del catálogo.")
  const m = p.metadata.maquina
  let update: Record<string, unknown> = {}
  if (d.accion === "publicar") {
    const v = validarMaquina({ categoria: m.categoria, ficha: m.ficha || {}, etiquetas: m.etiquetas, fotos: (p.images || []).length })
    if (!v.ok) throw new ErrorRevision(400, `No se puede publicar: ${v.problemas.join(" · ")}`)
    update = { status: "published", metadata: { ...p.metadata, maquina: { ...m, motivo_rechazo: null } } }
  } else if (d.accion === "rechazar") {
    const motivo = String(d.motivo || "").trim().slice(0, 600)
    if (motivo.length < 5) throw new ErrorRevision(400, "Escribe el motivo para que el vendedor lo pueda corregir.")
    update = { status: "rejected", metadata: { ...p.metadata, maquina: { ...m, motivo_rechazo: motivo } } }
  } else {
    update = { metadata: { ...p.metadata, maquina: { ...m, fabricado_mexico_verificado: d.valor !== false } } }
  }
  await updateProductsWorkflow(container).run({ input: { selector: { id }, update: update as any } })
  limpiarCacheMaquinas()

  // Aviso al vendedor que la dio de alta
  if (d.accion !== "fabricado_mexico" && m.creado_por) {
    const { data: s } = await query.graph({ entity: "seller", fields: ["email", "name"], filters: { id: m.creado_por } as any }).catch(() => ({ data: [] }))
    const correo = String((s as any[])[0]?.email || "")
    if (correo.includes("@")) {
      const liga = `${STORE_URL}/mx/maquinas/${m.categoria}/${p.handle}`
      await sendEmail({
        to: correo,
        subject: d.accion === "publicar" ? `Tu máquina ya está publicada: ${p.title}` : `Tu máquina necesita cambios: ${p.title}`,
        html: d.accion === "publicar"
          ? marco("Tu máquina ya está en el catálogo", `<p><b>${esc(p.title)}</b> ya aparece en el catálogo de maquinaria de HETNA, con su ficha técnica, filtros y comparador.</p>${boton("Ver mi máquina", liga)}`)
          : marco("Tu máquina necesita cambios", `<p>Revisamos <b>${esc(p.title)}</b> y antes de publicarla hace falta:</p><p style="white-space:pre-wrap;background:#FFF6E0;padding:10px;border-radius:8px">${esc(String(d.motivo || ""))}</p><p>Vuelve a darla de alta con los cambios desde tu panel (Mis máquinas). Las fotos deben ser al menos ${MIN_FOTOS}, con fondo blanco.</p>${boton("Ir a Mis máquinas", `${VENDOR_URL}/maquinas`)}`),
      }).catch((e) => logger.warn(`[maquinas] correo de revisión falló: ${(e as Error).message}`))
    }
  }
  return { ok: true }
}
