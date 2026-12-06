// Cliente de la cola de fal.ai (se manda el trabajo, se espera y se recoge). Llave: FAL_KEY.
const FAL = () => (process.env.FAL_KEY || "").trim()
export const falListo = () => !!FAL()

// devolver: fal no aceptó el trabajo o dijo que falló (no se cobra). Si venció el tiempo o falló algo
// después de terminar, el trabajo pudo cobrarse y devolver queda en false.
export class FalError extends Error {
  constructor(mensaje: string, public devolver: boolean) {
    super(mensaje)
  }
}

export async function fal(modelo: string, input: any, topeMin = 12) {
  const h = { Authorization: `Key ${FAL()}`, "Content-Type": "application/json" }
  const r = await fetch(`https://queue.fal.run/${modelo}`, { method: "POST", headers: h, body: JSON.stringify(input), signal: AbortSignal.timeout(60_000) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.request_id) throw new FalError(`fal ${modelo}: ${d.detail ? JSON.stringify(d.detail).slice(0, 200) : r.status}`, true)
  const fin = Date.now() + topeMin * 60_000
  while (Date.now() < fin) {
    await new Promise((ok) => setTimeout(ok, 4000))
    const s = await fetch(d.status_url, { headers: h, signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null)
    if (s?.status === "COMPLETED") {
      const out = await fetch(d.response_url, { headers: h, signal: AbortSignal.timeout(60_000) }).then((x) => x.json())
      if (out?.detail) throw new FalError(`fal ${modelo}: ${JSON.stringify(out.detail).slice(0, 200)}`, true)
      return out
    }
    if (s?.status && !["IN_QUEUE", "IN_PROGRESS"].includes(s.status)) throw new FalError(`fal ${modelo}: ${s.status}`, true)
  }
  // que no siga en la cola (y no se cobre) si ya nadie lo espera
  if (d.cancel_url) await fetch(d.cancel_url, { method: "PUT", headers: h, signal: AbortSignal.timeout(15_000) }).catch(() => null)
  throw new FalError(`fal ${modelo}: tardó más de ${topeMin} min`, false)
}
