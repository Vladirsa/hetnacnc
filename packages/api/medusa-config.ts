import { loadEnv } from '@medusajs/framework/utils'
import { randomBytes } from 'crypto'
import { withMercur } from '@mercurjs/core'
import fs from 'fs'
import path from 'path'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const dashboardAppDir = (name: string) => {
  const bundled = path.join(__dirname, 'dashboards', name)
  return fs.existsSync(bundled) ? bundled : path.join(__dirname, `../../apps/${name}`)
}

// Entrar con Google, Facebook y LinkedIn (sólo clientes de la tienda). Cada red se
// activa si existen sus llaves; sin ellas el servidor arranca igual y el botón no sale.
// La red regresa a la tienda (/api/auth/social/<red>/regreso), que termina el registro.
const tiendaUrl = (process.env.STOREFRONT_URL || 'https://hetnacnc.com').replace(/\/$/, '')
const regreso = (red: string) => `${tiendaUrl}/api/auth/social/${red}/regreso`
const proveedoresSociales: Record<string, unknown>[] = []
if (process.env.GOOGLE_LOGIN_ID && process.env.GOOGLE_LOGIN_SECRET) {
  proveedoresSociales.push({
    resolve: '@medusajs/medusa/auth-google',
    id: 'google',
    options: { clientId: process.env.GOOGLE_LOGIN_ID, clientSecret: process.env.GOOGLE_LOGIN_SECRET, callbackUrl: regreso('google') },
  })
}
if (process.env.FACEBOOK_LOGIN_ID && process.env.FACEBOOK_LOGIN_SECRET) {
  proveedoresSociales.push({
    resolve: './src/modules/auth-facebook',
    id: 'facebook',
    options: { clientId: process.env.FACEBOOK_LOGIN_ID, clientSecret: process.env.FACEBOOK_LOGIN_SECRET, callbackUrl: regreso('facebook') },
  })
}
if (process.env.LINKEDIN_LOGIN_ID && process.env.LINKEDIN_LOGIN_SECRET) {
  proveedoresSociales.push({
    resolve: './src/modules/auth-linkedin',
    id: 'linkedin',
    options: { clientId: process.env.LINKEDIN_LOGIN_ID, clientSecret: process.env.LINKEDIN_LOGIN_SECRET, callbackUrl: regreso('linkedin') },
  })
}
const redesActivas = proveedoresSociales.map((p) => p.id as string)

// Cada forma de pago solo se activa si existen sus llaves; así el servidor arranca aunque falten.
// Todas van dentro de UN solo módulo de pagos (Medusa no admite dos).
const proveedoresPago: Record<string, unknown>[] = []

if (process.env.MERCADOPAGO_ACCESS_TOKEN) {
  proveedoresPago.push({
    resolve: './src/modules/mercadopago',
    id: 'mercadopago',
    options: {
      accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN,
      storefrontUrl: process.env.STOREFRONT_URL || 'https://hetnacnc.com',
      statementDescriptor: 'HETNA CNC',
    },
  })
}

if (process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET) {
  proveedoresPago.push({
    resolve: './src/modules/paypal',
    id: 'paypal',
    options: {
      clientId: process.env.PAYPAL_CLIENT_ID,
      clientSecret: process.env.PAYPAL_CLIENT_SECRET,
      // PAYPAL_SANDBOX=true usa el modo de pruebas de PayPal (sin dinero real)
      sandbox: process.env.PAYPAL_SANDBOX === 'true',
      storefrontUrl: process.env.STOREFRONT_URL || 'https://hetnacnc.com',
      marca: 'HETNA CNC',
    },
  })
}

// Tarjeta, Apple Pay y Google Pay con Stripe Checkout (clientes de EE. UU. y México).
// Misma llave que el Cotizador; la página de pago es la de Stripe.
if (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_TIENDA !== 'false') {
  proveedoresPago.push({
    resolve: './src/modules/tarjeta',
    id: 'stripe',
    options: { storefrontUrl: process.env.STOREFRONT_URL || 'https://hetnacnc.com' },
  })
}

const pagos = proveedoresPago.length
  ? [
      {
        resolve: '@medusajs/medusa/payment',
        options: { providers: proveedoresPago },
      },
    ]
  : []

// Envíos HETNA (Skydropx) solo se activa si existen las llaves. Se registra junto al
// proveedor manual para no quitar los envíos que ya usan los talleres.
const envios = process.env.SKYDROPX_CLIENT_ID && process.env.SKYDROPX_CLIENT_SECRET
  ? [
      {
        resolve: '@medusajs/medusa/fulfillment',
        options: {
          providers: [
            { resolve: '@medusajs/medusa/fulfillment-manual', id: 'manual' },
            {
              resolve: './src/modules/skydropx',
              id: 'envios-hetna',
              options: {
                clientId: process.env.SKYDROPX_CLIENT_ID,
                clientSecret: process.env.SKYDROPX_CLIENT_SECRET,
                sandbox: process.env.SKYDROPX_SANDBOX === 'true',
                margenPct: Number(process.env.ENVIO_MARGEN_PCT || 0),
                origenCp: process.env.ENVIO_ORIGEN_CP || '',
                origenEstado: process.env.ENVIO_ORIGEN_ESTADO || '',
                origenMunicipio: process.env.ENVIO_ORIGEN_MUNICIPIO || '',
                origenColonia: process.env.ENVIO_ORIGEN_COLONIA || '',
              },
            },
          ],
        },
      },
    ]
  : []


// Secreto de sesiones (auditoría de seguridad del 15 nov 2026). Con el valor de
// la plantilla ("supersecret") cualquiera puede fabricar sesiones de
// administrador: pasó en producción (18 nov 2026) porque pm2 tenía guardado el
// valor de ejemplo y el del .env nunca se usó (lo que ya está en el entorno del
// proceso le gana al .env).
//
// Por eso fuera de desarrollo NUNCA se arranca con un secreto débil: si falta, es
// el de ejemplo o mide menos de 32 letras, se usa uno al azar para este arranque.
// El sitio sigue funcionando y nadie puede fabricar sesiones; el costo es que las
// sesiones se cierran en cada reinicio hasta que se ponga uno propio
// (openssl rand -hex 64). Vale para un solo proceso del API, que es como corre.
const secretosDeArranque: Record<string, string> = {}
function secretoSesion(nombre: "JWT_SECRET" | "COOKIE_SECRET"): string {
  const v = process.env[nombre]
  if (v && v !== "supersecret" && v.length >= 32) return v
  // Sólo en la computadora de quien programa se acepta el valor de ejemplo
  if (["development", "test"].includes(process.env.NODE_ENV || "development")) return v || "supersecret"
  if (!secretosDeArranque[nombre]) {
    secretosDeArranque[nombre] = randomBytes(48).toString("hex")
    const motivo = !v ? "falta" : v === "supersecret" ? 'es el de ejemplo ("supersecret")' : `mide ${v.length} letras y el mínimo es 32`
    console.error(
      `[seguridad] ${nombre} ${motivo}. Se usa uno al azar para este arranque: las sesiones se cierran en cada reinicio y las ligas de correo no se firman. ` +
        "Pon uno propio (openssl rand -hex 64) y revisa con ./scripts/revisar-seguridad.sh de dónde sale el valor: pm2 y .env.production le ganan al .env."
    )
  }
  // No se escribe en process.env a propósito: las ligas de correo y de archivos
  // (lib/secreto-ligas.ts, lib/archivo-acceso.ts) siguen negándose a firmar con
  // un secreto débil, en vez de emitir ligas que morirían en el siguiente reinicio.
  return secretosDeArranque[nombre]
}
module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Sesiones en Redis (contenedor hetnacnc-redis, solo en 127.0.0.1). Sin esto
    // quedaban en la memoria de la API: cada despliegue cerraba la sesión de
    // todos y la memoria crecía sin parar. Si REDIS_URL no está, vuelve a memoria.
    ...(process.env.REDIS_URL ? { redisUrl: process.env.REDIS_URL, redisPrefix: 'hetna:' } : {}),
    // Por default Medusa cierra la sesión del panel (admin y taller) a las 10
    // horas, tengas la pestaña abierta o no. Quien entra, trabaja y regresa
    // al día siguiente tiene que volver a poner usuario y contraseña. Se
    // extiende a 7 días, lo mismo que la sesión del cliente (jwtExpiresIn, abajo).
    sessionOptions: {
      ttl: 60 * 60 * 24 * 7 * 1000,
    },
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!,
      authCors: process.env.AUTH_CORS!,
      // Las redes sociales sólo para clientes; talleres (seller, member) y administración siguen con correo y contraseña
      authMethodsPerActor: {
        customer: ['emailpass', ...redesActivas],
        seller: ['emailpass'],
        member: ['emailpass', ...redesActivas],
        user: ['emailpass'],
      },
      // La tienda guarda la llave del cliente 7 días, pero sin esto Medusa la hacía
      // vencer en 1: había que entrar otra vez cada día. La tienda la renueva sola
      // mientras la persona siga usando la página (middleware.ts).
      jwtExpiresIn: "7d",
      jwtSecret: secretoSesion("JWT_SECRET"),
      cookieSecret: secretoSesion("COOKIE_SECRET"),
    }
  },
  featureFlags: {
    seller_registration: true,
    // Los productos y ediciones de los talleres se publican sin aprobación del
    // administrador (decisión de HETNA, 28 oct 2026). La confianza se da con la
    // verificación del taller (INE y fotos), no revisando cada producto.
    product_request: false,
  },
  modules: [
    {
      resolve: "@medusajs/medusa/auth",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/auth-emailpass",
            id: "emailpass",
            options: {
              autoRegister: true,
            },
          },
          ...proveedoresSociales,
        ],
      },
    },
    {
      resolve: '@mercurjs/core/modules/admin-ui',
      options: {
        appDir: dashboardAppDir('admin'),
        path: '/dashboard',
      }
    },
    {
      resolve: '@mercurjs/core/modules/vendor-ui',
      options: {
        appDir: dashboardAppDir('vendor'),
        path: '/seller',
      }
    },
    {
      resolve: './src/modules/learning',
    },
    {
      resolve: './src/modules/course',
    },
    {
      resolve: './src/modules/enrollment',
    },
    {
      resolve: './src/modules/credit',
    },
    {
      resolve: './src/modules/escaneo',
    },
    {
      // Laboratorio CAM 3/4/5 ejes: trabajos que el cliente manda desde /cam/lab
      resolve: './src/modules/cam',
    },
    {
      // Conteo de vistas de ficha, agregado por día. Es de dónde sale "qué
      // productos visitan" en el tablero del taller: GA4 y el Pixel viven en
      // el navegador y no se pueden desglosar por vendedor.
      resolve: './src/modules/vistas',
    },
    {
      // Metas de venta que cada taller se pone para el mes, en el tablero.
      resolve: './src/modules/tablero',
    },
    {
      // Archivos gratis que baja cada cliente: de aquí sale el cupo semanal.
      resolve: './src/modules/descargas',
    },
    {
      // Verificación de talleres: INE y fotos del taller (archivos privados)
      resolve: './src/modules/verificacion',
    },
    {
      // Mercado Libre: cuenta conectada de cada taller y sus publicaciones (lib/mercadolibre.ts)
      resolve: './src/modules/mercadolibre',
    },
    {
      // Simulador CNC: resultados de los ejercicios calificados (lib/simulador)
      resolve: './src/modules/simulador',
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: [
          {
            // El file-local de Medusa con filtro: rechaza .html, .svg, scripts e
            // instaladores (lo que suben talleres y panel se sirve desde /static
            // en el dominio propio). Ver src/modules/archivo-local-seguro.
            resolve: './src/modules/archivo-local-seguro',
            id: 'local',
            options: {
              backend_url: process.env.FILE_BACKEND_URL || 'http://localhost:9000/static',
            },
          },
        ],
      },
    },
    ...pagos,
    ...envios,
  ],
})
