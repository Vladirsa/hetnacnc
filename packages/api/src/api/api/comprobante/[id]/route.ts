// La liga que le llega al taller cuando su cliente sube un comprobante de
// transferencia o depósito (lib/cotizacion-comprobante.ts).
//   GET  https://hetnacnc.com/api/comprobante/<id>?f=<firma>  -> página para revisarlo
//   POST https://hetnacnc.com/api/comprobante/<id>?f=<firma>  { accion: "confirmar" | "rechazar", monto }
// La firma (HMAC con el secreto de ligas) es la llave: sin ella no se ve ni se cambia nada.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { resolverComprobante, verComprobante } from "../../../../lib/cotizacion-comprobante"
import { dinero } from "../../../../lib/cotizacion-liga"
import { ErrorSuscripcion } from "../../../../lib/cotizador-suscripciones"

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)

const pagina = (titulo: string, cuerpo: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(titulo)} · HETNA CNC</title>
<style>
body{margin:0;background:#F6F4EF;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#142033}
main{max-width:560px;margin:0 auto;padding:20px 16px 48px}
.marca{font-weight:800;color:#C2560A;margin:0 0 12px}
.card{background:#fff;border:1px solid #E7E4DC;border-radius:16px;padding:18px;margin-bottom:12px}
h1{font-size:21px;margin:0 0 6px}p{line-height:1.5;margin:6px 0}
.dato{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #EFECE4;padding:8px 0;font-size:15px}
.dato b{font-weight:700}
img.comp{width:100%;border-radius:12px;border:1px solid #E7E4DC;margin-top:10px}
label{display:block;font-size:13px;font-weight:600;margin:12px 0 4px}
input{width:100%;box-sizing:border-box;height:46px;border:1px solid #D9D5CB;border-radius:10px;padding:0 12px;font-size:17px}
.btns{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}
button{flex:1;min-width:140px;height:48px;border-radius:12px;border:0;font-size:15.5px;font-weight:700;cursor:pointer}
.si{background:#1E7A52;color:#fff}.no{background:#fff;color:#9B3225;border:1px solid #E6C4BE}
.ok{background:#EAF7EF;border-color:#BFE3CD;color:#17603A}.mal{background:#FBF0EE;border-color:#E6C4BE;color:#9B3225}
.nota{font-size:12.5px;color:#6B6A63}
a{color:#B34D07}
</style></head><body><main><p class="marca">HETNA CNC · Cotizador</p>${cuerpo}</main></body></html>`

function enviar(res: MedusaResponse, codigo: number, html: string) {
  res.status(codigo)
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Referrer-Policy", "no-referrer")
  res.send(html)
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const id = String(req.params.id || "")
  const firma = String((req.query as any)?.f || "")
  try {
    const d = await verComprobante(id, firma)
    const estado =
      d.estado === "approved"
        ? `<div class="card ok"><p><b>✓ Ya confirmaste este pago.</b> El anticipo quedó registrado.</p></div>`
        : d.estado === "rejected"
          ? `<div class="card mal"><p><b>Marcaste que este depósito no te llegó.</b> Tu cliente lo ve en su liga.</p></div>`
          : ""
    const archivo = d.archivo
      ? d.esPdf
        ? `<p><a href="${esc(d.archivo)}" target="_blank" rel="noopener">Abrir el comprobante (PDF)</a></p>`
        : `<a href="${esc(d.archivo)}" target="_blank" rel="noopener"><img class="comp" src="${esc(d.archivo)}" alt="Comprobante"></a>`
      : `<p class="nota">No se pudo abrir el archivo. Pídeselo a tu cliente por WhatsApp.</p>`
    const acciones =
      d.estado === "en_revision"
        ? `<div class="card"><p><b>Revisa tu banco antes de confirmar.</b> Al confirmar se marca el anticipo y, si ya está completo, se crea el pedido.</p>
<label for="monto">¿Cuánto te llegó?</label>
<input id="monto" inputmode="decimal" value="${esc(d.monto)}">
<div class="btns"><button class="si" data-accion="confirmar">Sí, lo recibí</button><button class="no" data-accion="rechazar">No me ha llegado</button></div>
<p id="msg" class="nota" role="status"></p></div>
<script>
document.querySelectorAll("button[data-accion]").forEach(function(b){b.addEventListener("click",function(){
  var accion=b.getAttribute("data-accion");
  if(accion==="rechazar"&&!confirm("¿Seguro que el depósito no te llegó?"))return;
  document.querySelectorAll("button").forEach(function(x){x.disabled=true});
  document.getElementById("msg").textContent="Guardando…";
  fetch(location.href,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accion:accion,monto:document.getElementById("monto").value})})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||"No se pudo guardar");return j})})
    .then(function(){location.reload()})
    .catch(function(e){document.getElementById("msg").textContent=e.message;document.querySelectorAll("button").forEach(function(x){x.disabled=false})});
})});
</script>`
        : ""
    enviar(
      res,
      200,
      pagina(
        `Comprobante ${d.folio}`,
        `<div class="card"><h1>Comprobante de pago</h1>
<p>Tu cliente${d.nombre ? ` <b>${esc(d.nombre)}</b>` : ""} dice que te depositó por la cotización <b>${esc(d.folio)}</b>.</p>
<div class="dato"><span>Monto que dice</span><b>${esc(dinero(d.monto, d.moneda))}</b></div>
<div class="dato"><span>Anticipo de la cotización</span><b>${esc(dinero(d.anticipo, d.moneda))}</b></div>
<div class="dato"><span>Ya pagado</span><b>${esc(dinero(d.pagado, d.moneda))}</b></div>
${d.nota ? `<p class="nota">Nota del cliente: “${esc(d.nota)}”</p>` : ""}
${archivo}</div>${estado}${acciones}
<p class="nota">HETNA no ve tu cuenta de banco: sólo tú puedes confirmar que el dinero llegó. <a href="${esc(d.liga)}">Ver la cotización</a></p>`
      )
    )
  } catch (e) {
    const msg = e instanceof ErrorSuscripcion ? e.message : "No se pudo abrir. Intenta de nuevo en un momento."
    if (!(e instanceof ErrorSuscripcion)) (req.scope.resolve("logger") as any)?.error?.(`[comprobante] ver ${id}: ${(e as Error).message}`)
    enviar(res, e instanceof ErrorSuscripcion ? e.status : 502, pagina("Comprobante", `<div class="card mal"><p>${esc(msg)}</p></div>`))
  }
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const id = String(req.params.id || "")
  const firma = String((req.query as any)?.f || "")
  try {
    const b = (req.body || {}) as Record<string, unknown>
    res.json(await resolverComprobante(id, firma, String(b.accion || ""), b.monto, req.scope.resolve("logger")))
  } catch (e) {
    if (e instanceof ErrorSuscripcion) return res.status(e.status).json({ error: e.message })
    ;(req.scope.resolve("logger") as any)?.error?.(`[comprobante] resolver ${id}: ${(e as Error).message}`)
    res.status(502).json({ error: "No se pudo guardar. Intenta de nuevo en un momento." })
  }
}
