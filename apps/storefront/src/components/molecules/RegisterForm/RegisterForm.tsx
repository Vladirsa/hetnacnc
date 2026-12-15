"use client"
import { T } from "@/components/hetna/i18n/Idioma"
import {
  FieldError,
  FieldValues,
  FormProvider,
  useForm,
  useFormContext,
} from "react-hook-form"
import { Button } from "@/components/atoms/Button/Button"
import { zodResolver } from "@/lib/helpers/zod-resolver"
import { LabeledInput } from "@/components/cells/LabeledInput/LabeledInput"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { registerFormSchema, RegisterFormData, separarNombre } from "./schema"
import { login, signup } from "@/lib/data/customer"
import { enviarAltaCuandoSePueda, guardarAltaCliente } from "@/lib/analytics/events"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { CampoCodigo } from "@/components/hetna/cuenta/CampoCodigo"
import { BotonesSociales } from "@/components/hetna/cuenta/BotonesSociales"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { Container } from "@medusajs/ui"
import Link from "next/link"
import { toast } from "@/lib/helpers/toast"
import { copiarAutollenado } from "@/lib/helpers/autollenado"
import { destinoSeguro } from "@/lib/seguridad/destino-seguro"

// HETNA: a donde regresar despues de crear la cuenta (?volver=/mx/servicios/cotizador-cnc)
const leerVolver = () => {
  if (typeof window === "undefined") return null
  const v = new URLSearchParams(window.location.search).get("volver")
  return v ? destinoSeguro(v, "") || null : null
}

// HETNA: plan del Cotizador que el taller eligió en la página de planes
// (?plan=taller). Sólo se muestra: la prueba es igual para todos.
const PLANES_REGISTRO: Record<string, string> = { gratis: "Gratis", prueba: "", taller: "Taller", pro: "Pro", industrial: "Industrial" }
const leerPlan = () => {
  if (typeof window === "undefined") return null
  const p = new URLSearchParams(window.location.search).get("plan") || ""
  return p in PLANES_REGISTRO ? p : null
}

// Lada por país. México primero (casi todos los clientes); EE. UU. y Canadá
// comparten +1.
const LADAS: [string, string][] = [
  ["+52", "🇲🇽 MX"],
  ["+1", "🇺🇸 EE. UU."],
  ["+1", "🇨🇦 Canadá"],
  ["+502", "🇬🇹 GT"],
  ["+503", "🇸🇻 SV"],
  ["+504", "🇭🇳 HN"],
  ["+506", "🇨🇷 CR"],
  ["+507", "🇵🇦 PA"],
  ["+57", "🇨🇴 CO"],
  ["+51", "🇵🇪 PE"],
  ["+56", "🇨🇱 CL"],
  ["+54", "🇦🇷 AR"],
  ["+593", "🇪🇨 EC"],
  ["+591", "🇧🇴 BO"],
  ["+598", "🇺🇾 UY"],
  ["+595", "🇵🇾 PY"],
  ["+1", "🇩🇴 RD"],
  ["+34", "🇪🇸 ES"],
]

// Ronda 19: el campo pedía «10 dígitos» aunque eligieras España (+34, 9 dígitos).
const DIGITOS: Record<string, string> = {
  "+52": "10 dígitos", "+1": "10 dígitos", "+57": "10 dígitos", "+54": "10 dígitos",
  "+34": "9 dígitos", "+51": "9 dígitos", "+56": "9 dígitos", "+593": "9 dígitos", "+595": "9 dígitos",
  "+502": "8 dígitos", "+503": "8 dígitos", "+504": "8 dígitos", "+506": "8 dígitos", "+507": "8 dígitos", "+591": "8 dígitos", "+598": "8 dígitos",
}

export const RegisterForm = () => {
  const methods = useForm<RegisterFormData>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      nombre: "",
      lada: "+52",
      phone: "",
      email: "",
      password: "",
    },
  })

  return (
    <FormProvider {...methods}>
      <Form />
    </FormProvider>
  )
}

const Form = () => {
  const [verClave, setVerClave] = useState(false)
  const [volver, setVolver] = useState<string | null>(null)
  useEffect(() => setVolver(leerVolver()), [])
  const [plan, setPlan] = useState<string | null>(null)
  useEffect(() => setPlan(leerPlan()), [])
  // Cuenta creada: falta confirmar el correo (no hay sesión hasta entonces)
  const [revisa, setRevisa] = useState<string | null>(null)
  // Trampa para robots (campo escondido que una persona nunca llena)
  const trampa = useRef<HTMLInputElement>(null)

  const {
    handleSubmit,
    register,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useFormContext<RegisterFormData>()

  // Algo falta o está mal: además del texto en rojo bajo el campo (y el cursor
  // en el primero), un aviso arriba para que no parezca que el botón no sirve.
  const faltan = () => {
    toast.error({ title: "Revisa los campos marcados en rojo." })
  }

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    copiarAutollenado(e.currentTarget, getValues, setValue)
    return handleSubmit(submit, faltan)(e)
  }

  const submit = async (data: RegisterFormData) => {
    const formData = new FormData()
    formData.append("email", data.email)
    formData.append("password", data.password)
    const { first_name, last_name } = separarNombre(data.nombre)
    formData.append("first_name", first_name)
    formData.append("last_name", last_name)
    // Con la lada del país: "+52 2217076014". Así se distingue México de
    // EE. UU. (+1) y de otros países al llamar o mandar WhatsApp.
    formData.append("phone", `${data.lada} ${data.phone}`)
    formData.append("sitio_web", trampa.current?.value || "")

    let res: Awaited<ReturnType<typeof signup>>
    try {
      res = await signup(formData)
    } catch {
      // Casi siempre: la página se abrió antes de una actualización del sitio
      toast.error({ title: "No se pudo crear la cuenta. Recarga la página e intenta de nuevo." })
      return
    }

    // Cuenta nueva (no la trampa para robots ni un correo que ya existía): a Analytics
    if (res && typeof res === "object" && "alta" in res && res.alta) {
      guardarAltaCliente("correo")
      // Si se queda en esta página («revisa tu correo») se manda ya; si cambia, lo manda la siguiente
      if ("verificar" in res) enviarAltaCuandoSePueda(permiteRastreo)
    }

    if (res && typeof res === "object" && "verificar" in res) {
      setRevisa(res.verificar)
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    if (res && typeof res === "object" && "id" in res && res.id) {
      window.location.href = leerVolver() || "/user"
      return
    }

    if (res) {

      toast.error({ title: String(res) })
    }
  }

  // Con el código ya confirmado: entra solo con el correo y la contraseña que acaba de escribir
  const entrarTrasConfirmar = async () => {
    const fd = new FormData()
    fd.append("email", getValues("email"))
    fd.append("password", getValues("password"))
    const r = await login(fd).catch(() => null)
    const destino = leerVolver() || "/user"
    window.location.href = r && r.success ? destino : `/login?volver=${encodeURIComponent(destino)}`
  }

  if (revisa) {
    return (
      <main className="container" data-testid="register-page">
        <Container className="border max-w-xl mx-auto mt-8 p-6 text-center" data-testid="register-revisa-correo">
          <p className="text-[44px] leading-none m-0" aria-hidden="true">📧</p>
          <h1 className="heading-md text-primary uppercase mt-4 mb-3"><T>Revisa tu correo</T></h1>
          <p className="text-md m-0">
            <T>Te mandamos una liga y un código a</T> <b>{revisa}</b> <T>para confirmar tu cuenta. Abre la liga, o escribe aquí el código.</T>
          </p>
          <CampoCodigo email={revisa} alConfirmar={entrarTrasConfirmar} />
          <p className="text-md text-secondary mt-3 mb-0">
            <T>Si no llega en unos minutos, revisa spam o promociones. Desde &quot;Iniciar sesión&quot; puedes pedir que te la
            mandemos otra vez.</T>
          </p>
          <Link href={volver ? `/login?volver=${encodeURIComponent(volver)}` : "/login"} className="block mt-6">
            <Button className="w-full flex justify-center uppercase"><T>Ir a iniciar sesión</T></Button>
          </Link>
        </Container>
      </main>
    )
  }

  return (
    <main className="container" data-testid="register-page">
      <Container className="border max-w-xl mx-auto mt-8 p-4" data-testid="register-form-container">
        <h1 className={`heading-md text-primary uppercase ${plan ? "mb-3" : "mb-8"}`}>
          {plan ? <T>Crea la cuenta de tu taller</T> : <T>Crear cuenta</T>}
        </h1>
        {plan && (
          <p className="mb-6 rounded-[10px] border border-[#F3C9A8] bg-[#FFF3EA] px-3 py-2.5 text-[14px] text-[#1B1B18]" data-testid="register-plan">
            {plan === "gratis" ? (
              <T>Vas a crear tu cuenta con el plan Gratis del Cotizador: empiezas con 14 días con todo abierto, sin tarjeta, y después sigues en Gratis para siempre.</T>
            ) : plan === "prueba" ? (
              <T>Vas a crear tu cuenta del Cotizador con 14 días de prueba con todo abierto, sin tarjeta. Al terminar eliges tu plan o sigues en Gratis.</T>
            ) : (
              <>
                <T>Vas a crear tu cuenta con el plan</T> <strong>{PLANES_REGISTRO[plan]}</strong> <T>del Cotizador: empiezas con 14 días con todo abierto, sin tarjeta. Al terminar lo activas desde la app o sigues en Gratis.</T>
              </>
            )}
          </p>
        )}
        <BotonesSociales destino={volver || "/user"} />
        <form onSubmit={enviar} noValidate data-testid="register-form">
          {/* Trampa para robots: fuera de la vista y del teclado; si llega llena, no se crea la cuenta */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label>
              <T>Sitio web</T>
              <input ref={trampa} type="text" name="sitio_web" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
          </div>
          <LabeledInput
            className="mb-4"
            label="Tu nombre"
            placeholder="Ej. Juan Pérez"
            autoComplete="name"
            error={errors.nombre as FieldError}
            data-testid="register-name-input"
            {...register("nombre")}
          />
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <LabeledInput
              className="md:w-1/2"
              label="Correo electrónico"
              placeholder="Tu correo electrónico"
              type="email"
              inputMode="email"
              autoComplete="email"
              error={errors.email as FieldError}
              data-testid="register-email-input"
              {...register("email")}
            />
            <label className="label-sm block md:w-1/2">
              <p className={errors.phone || errors.lada ? "text-negative" : undefined}><T>Teléfono (WhatsApp)</T></p>
              <div className="mt-2 flex gap-2">
                <select
                  aria-label="Lada del país"
                  className={`w-[118px] shrink-0 rounded-sm border bg-component-secondary px-2 py-[12px] focus:border-primary focus:outline-none ${errors.lada ? "border-negative" : ""}`}
                  data-testid="register-lada-select"
                  {...register("lada")}
                >
                  {LADAS.map(([lada, pais]) => (
                    <option key={pais} value={lada}>
                      {pais} {lada}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder={DIGITOS[watch("lada")] ?? "Tu número"}
                  className={`w-full min-w-0 rounded-sm border bg-component-secondary px-[16px] py-[12px] focus:border-primary focus:outline-none ${errors.phone ? "border-negative" : ""}`}
                  data-testid="register-phone-input"
                  {...register("phone")}
                />
              </div>
              {(errors.phone || errors.lada) && (
                <p className="label-sm text-negative">{(errors.phone || errors.lada)?.message as string}</p>
              )}
            </label>
          </div>
          <label className="label-sm block">
            <p className={errors.password ? "text-negative" : undefined}><T>Contraseña</T></p>
            <div className="relative mt-2">
              <input
                type={verClave ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                className={`w-full rounded-sm border bg-component-secondary py-[12px] pl-[16px] pr-[88px] focus:border-primary focus:outline-none ${errors.password ? "border-negative" : ""}`}
                data-testid="register-password-input"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                aria-pressed={verClave}
                className="absolute inset-y-0 right-0 px-3 text-[13px] font-semibold text-secondary hover:text-primary"
                data-testid="register-password-toggle"
              >
                <T>{verClave ? "Ocultar" : "Ver"}</T>
              </button>
            </div>
            {errors.password && <p className="label-sm text-negative">{errors.password.message as string}</p>}
          </label>

          <Button
            className="w-full flex justify-center mt-8 uppercase"
            disabled={isSubmitting}
            loading={isSubmitting}
            data-testid="register-submit-button"
          >
            <T>Crear cuenta</T>
          </Button>
          {/* Aviso de privacidad simplificado (LFPDPPP art. 16): responsable, finalidades y dónde leer el integral */}
          <p className="mt-4 text-xs leading-relaxed text-secondary">
            <T>Al crear tu cuenta aceptas los</T>{" "}
            <LocalizedClientLink href="/terminos-y-condiciones" className="underline"><T>Términos y condiciones</T></LocalizedClientLink><T>.
            HETNA CNC usa tus datos para administrar tu cuenta, tus compras y cotizaciones, y para darte soporte. Consulta
            el</T>{" "}
            <LocalizedClientLink href="/aviso-de-privacidad" className="underline"><T>Aviso de privacidad</T></LocalizedClientLink>{" "}
            <T>para conocer tus derechos y cómo negarte a recibir promociones.</T>
          </p>
        </form>
      </Container>
      <Container className="border max-w-xl mx-auto mt-8 p-4">
        <h2 className="heading-md text-primary uppercase mb-8">
          <T>¿Ya tienes cuenta?</T>
        </h2>
        <Link href={volver ? `/login?volver=${encodeURIComponent(volver)}` : "/login"} data-testid="register-login-link">
          <Button
            variant="tonal"
            className="w-full flex justify-center mt-8 uppercase"
          >
            <T>Iniciar sesión</T>
          </Button>
        </Link>
      </Container>
      {/* Clientes que además fabrican o venden: se registran allá con este mismo correo y contraseña */}
      <p className="max-w-xl mx-auto mt-4 px-4 text-center text-sm text-[#6B675C]">
        <T>¿Tienes taller o vendes material?</T>{" "}
        <LocalizedClientLink href="/talleres/unete#registro" className="font-semibold text-[#C2560A] underline">
          <T>Regístrate como taller o proveedor</T>
        </LocalizedClientLink>
        <T>. Si ya eres cliente, usa el mismo correo y contraseña.</T>
      </p>
    </main>
  )
}
