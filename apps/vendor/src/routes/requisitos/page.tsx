// @ts-nocheck
// Panel del taller > Activa tu cuenta (decisión del 4 nov 2026, cambiada el
// 17 nov 2026 para que publicar sea más fácil):
//   1. Aceptar el contrato vigente (Términos para vendedores): para publicar.
//      Aquí también se descargan los contratos ya aceptados.
//   2. Verificar una tarjeta de débito o crédito con Mercado Pago o PayPal
//      (cargo de $10 que se devuelve al momento; HETNA no ve ni guarda el
//      número): para cotizar licitaciones y para cobrar tus ventas.
// Backend: /vendor/hetna-requisitos (packages/api/src/lib/requisitos-vendedor.ts)
import { T, useT } from "../../lib/idioma"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Badge, Button, Container, Heading, Input, Text, toast } from "@medusajs/ui"
import { ShieldCheck } from "@medusajs/icons"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

import { LLAVE_TERMINOS, aceptarTerminos, fechaMx, leerRequisitos } from "../../lib/requisitos"
import { leerTrabajo } from "../../lib/trabajo-pendiente"

export const config: RouteConfig = {
  label: "Activa tu cuenta",
  // Nombre traducido con src/i18n/{es,en}.json (llave = texto en español)
  translationNs: "translation",
  icon: ShieldCheck,
  rank: 2,
}

const ORIGEN_TIENDA = "https://hetnacnc.com"
const TIENDA = `${ORIGEN_TIENDA}/mx`
const fecha = (s) => (s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "")

export default function RequisitosPage() {
  const t = useT()
  const [e, setE] = useState(null)
  const [error, setError] = useState("")
  const [acepto, setAcepto] = useState(false)
  const [nombre, setNombre] = useState("")
  const [contratos, setContratos] = useState([])
  const [ocupado, setOcupado] = useState("")

  const cargar = async () => {
    try {
      // Regreso de Mercado Pago: trae el número de pago en la dirección
      const q = new URLSearchParams(window.location.search)
      const pago = q.get("payment_id") || q.get("collection_id") || ""
      const sesion = q.get("stripe") || ""
      const d = await leerRequisitos(
        sesion.startsWith("cs_") ? `?stripe_sesion=${encodeURIComponent(sesion)}` : /^\d{5,24}$/.test(pago) ? `?mp_pago=${pago}` : ""
      )
      setE(d)
      fetch("/vendor/hetna-requisitos/contrato", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .then((r) => setContratos(r?.contratos || []))
        .catch(() => {})
      if (q.get("mp") || q.get("paypal") || q.get("stripe")) {
        if (d.tarjeta.ok) toast.success(q.get("stripe") ? "¡Tarjeta verificada! No se te cobró nada." : "¡Tarjeta verificada! El cargo de prueba ya se devolvió.")
        else if (q.get("stripe") === "cancelado") toast.info("Cancelaste la verificación.")
        else if (d.aviso) toast.error(d.aviso)
        else if (q.get("mp") === "error" || q.get("paypal") === "error") toast.error("No se pudo verificar la tarjeta. Intenta otra vez o usa otra tarjeta.")
        else if (q.get("paypal") === "cancelado") toast.info("Cancelaste el pago con PayPal.")
        else if (q.get("paypal") === "pendiente" || q.get("mp")) toast.info("El pago está en revisión. Recarga la página en unos minutos.")
        window.history.replaceState(null, "", window.location.pathname)
      }
    } catch (err) {
      setError(err.message)
    }
  }
  useEffect(() => {
    cargar()
  }, [])

  const aceptar = async () => {
    setOcupado("terminos")
    try {
      await aceptarTerminos(e.terminos.version_vigente, nombre.trim())
      try {
        localStorage.setItem(LLAVE_TERMINOS, e.terminos.version_vigente)
      } catch {}
      toast.success("Contrato aceptado. Te mandamos tu constancia por correo.")
      setAcepto(false)
      await cargar()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setOcupado("")
    }
  }

  const verificar = async (proveedor) => {
    setOcupado(proveedor)
    try {
      const r = await fetch("/vendor/hetna-requisitos/tarjeta", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proveedor }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.url) throw new Error(d.message || "No se pudo abrir el pago.")
      window.location.href = d.url
    } catch (err) {
      toast.error(err.message)
      setOcupado("")
    }
  }

  if (error) return <Container className="p-6"><Text className="text-ui-fg-error"><T>{error}</T></Text></Container>
  if (!e) return <Container className="p-6"><Text><T>Cargando…</T></Text></Container>

  // Venía de cotizar un trabajo: en cuanto termina, se le regresa a él
  const trabajo = leerTrabajo()
  return (
    <div className="flex flex-col gap-3">
      {e.puede_cotizar && trabajo && (
        <Container className="flex flex-wrap items-center justify-between gap-3 p-6">
          <Text weight="plus"><T>Listo: ya puedes enviar tu precio.</T></Text>
          <Link to={`/solicitudes?cotizar=${encodeURIComponent(trabajo)}`}><Button><T>Volver al trabajo</T> {/^HET-/.test(trabajo) ? trabajo : ""}</Button></Link>
        </Container>
      )}
      <Container className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Heading><T>Activa tu cuenta</T></Heading>
            <Text className="mt-1 text-ui-fg-subtle">
              <T>Para publicar y para mandar tu primera propuesta basta con aceptar los términos. La tarjeta se verifica desde tu segunda propuesta y antes de cobrar tus ventas. Así los clientes saben que tratan con negocios reales.</T>
            </Text>
          </div>
          <Badge color={e.completo ? "green" : "orange"}><T>{e.completo ? "Cuenta activa" : "Falta completar"}</T></Badge>
        </div>
        {e.exento && <Text className="mt-3 text-ui-fg-subtle"><T>Esta es una cuenta de HETNA: no necesita estos pasos.</T></Text>}
      </Container>

      <Container className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Heading level="h2"><T>1. Términos para vendedores</T></Heading>
            <Text className="mt-1 text-ui-fg-subtle">
              <T>Versión vigente:</T> <T>{e.terminos.version_vigente}</T><T>. Es tu contrato con HETNA: comisiones, cómo se te paga, envíos, devoluciones y la lista de precios.</T>
            </Text>
          </div>
          <Badge className="shrink-0 whitespace-nowrap" color={e.terminos.nueva ? "orange" : e.terminos.ok ? "green" : "grey"}><T>{e.terminos.nueva ? "Hay versión nueva" : e.terminos.ok ? "Aceptados" : "Pendiente"}</T></Badge>
        </div>
        {e.terminos.ok && !e.terminos.nueva ? (
          <Text size="small" className="mt-2 text-ui-fg-subtle">
            <T>Aceptaste la versión</T> <T>{e.terminos.version_aceptada}</T> <T>el</T> {fecha(e.terminos.en)}.
          </Text>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {e.terminos.version_aceptada && (
              <Text size="small" className="text-ui-fg-subtle">
                <T>Aceptaste la versión</T> <T>{e.terminos.version_aceptada}</T><T>; hay una versión nueva.</T>
                {e.terminos.nueva && <> <T>La anterior vale hasta un día antes del</T> {fechaMx(e.terminos.exigible_desde)}.</>}
              </Text>
            )}
            <label className="flex max-w-md flex-col gap-1 text-sm">
              <T>Tu nombre completo (quien acepta)</T>
              <Input value={nombre} onChange={(ev) => setNombre(ev.target.value)} autoComplete="name" maxLength={160} placeholder={t("Nombre y apellidos")} />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={acepto} onChange={(ev) => setAcepto(ev.target.checked)} className="mt-1" />
              <span>
                <T>He leído y acepto los</T><T>{" "}</T>
                <a href={`${TIENDA}/terminos-vendedores`} target="_blank" rel="noreferrer" className="text-ui-fg-interactive font-medium">
                  <T>Términos para vendedores</T>
                </a><T>{" "}</T>
                <T>(versión</T> <T>{e.terminos.version_vigente}</T><T>) y el</T><T>{" "}</T>
                <a href={`${TIENDA}/aviso-de-privacidad`} target="_blank" rel="noreferrer" className="text-ui-fg-interactive font-medium">
                  <T>Aviso de privacidad</T>
                </a>
                .
              </span>
            </label>
            <div>
              <Button onClick={aceptar} disabled={!acepto || !/\p{L}+\s+\p{L}/u.test(nombre.trim())} isLoading={ocupado === "terminos"}>
                <T>Aceptar términos</T>
              </Button>
              <a href={`${ORIGEN_TIENDA}/api/contrato/pdf?tipo=taller`} target="_blank" rel="noreferrer" className="text-ui-fg-interactive ml-4 text-sm font-medium"><T>Leerlo en PDF</T></a>
            </div>
          </div>
        )}
        {contratos.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <Text size="small" weight="plus"><T>Tus constancias</T></Text>
            {contratos.map((c) => (
              <div key={c.folio} className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                <span>{c.folio} · <T>versión</T> {c.version} · {fecha(c.aceptado)}</span>
                <a href={`/vendor/hetna-requisitos/contrato?folio=${c.folio}`} download className="text-ui-fg-interactive inline-flex min-h-[36px] items-center font-medium"><T>Descargar PDF</T></a>
              </div>
            ))}
          </div>
        )}
      </Container>

      <Container className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Heading level="h2"><T>2. Verifica tu tarjeta de débito o crédito (para seguir cotizando y cobrar)</T></Heading>
            <Text className="mt-1 text-ui-fg-subtle">
              {e.metodos.stripe ? (
                <T>Sin costo: el banco confirma que la tarjeta es real y no se te cobra nada. HETNA no ve ni guarda el número de tu tarjeta.</T>
              ) : (<>
              <T>Se hace un cargo de $</T><T>{e.monto_verificacion}</T> <T>MXN que se devuelve al momento (puede tardar unos días en verse en tu estado de cuenta). Sólo
              comprueba que la tarjeta es real: HETNA no ve ni guarda el número y no se te cobra nada más.</T>
              </>)}
            </Text>
          </div>
          <Badge color={e.tarjeta.ok ? "green" : "grey"}><T>{e.tarjeta.ok ? "Verificada" : "Pendiente"}</T></Badge>
        </div>
        {e.tarjeta.ok ? (
          <Text size="small" className="mt-2 text-ui-fg-subtle">
            <T>Verificada con</T> <T>{e.tarjeta.proveedor === "paypal" ? "PayPal" : e.tarjeta.proveedor === "stripe" ? "Stripe" : "Mercado Pago"}</T>
            <T>{e.tarjeta.detalle ? ` (${e.tarjeta.detalle})` : ""}</T> <T>el</T> {fecha(e.tarjeta.en)}.
          </Text>
        ) : (
          <div className="mt-4 flex flex-wrap gap-3">
            {e.metodos.stripe && (
              <Button onClick={() => verificar("stripe")} isLoading={ocupado === "stripe"} disabled={Boolean(ocupado)}>
                <T>Verificar tarjeta (sin costo)</T>
              </Button>
            )}
            {!e.metodos.stripe && e.metodos.mercadopago && (
              <Button onClick={() => verificar("mercadopago")} isLoading={ocupado === "mercadopago"} disabled={Boolean(ocupado)}>
                <T>Verificar con Mercado Pago (México)</T>
              </Button>
            )}
            {!e.metodos.stripe && e.metodos.paypal && (
              <Button variant="secondary" onClick={() => verificar("paypal")} isLoading={ocupado === "paypal"} disabled={Boolean(ocupado)}>
                <T>Verificar con PayPal (otros países)</T>
              </Button>
            )}
            {!e.metodos.stripe && !e.metodos.mercadopago && !e.metodos.paypal && (
              <Text className="text-ui-fg-error"><T>Los pagos no están disponibles ahora. Intenta más tarde.</T></Text>
            )}
          </div>
        )}
      </Container>

      <Container className="mt-4 flex flex-col gap-3 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Heading level="h2"><T>3. Pon tus precios (para que el cliente vea tu estimado)</T></Heading>
            <Text className="text-ui-fg-subtle">
              <T>No es obligatorio, pero es lo que hace que un cliente te elija: tu precio por material, tu pedido mínimo y tus descuentos. Trae una referencia para empezar y lo cambias cuando quieras.</T>
            </Text>
          </div>
          <Badge color="orange"><T>Recomendado</T></Badge>
        </div>
        <div>
          <Link to="/mis-precios"><Button variant="secondary"><T>Poner mis precios</T></Button></Link>
        </div>
      </Container>
    </div>
  )
}
