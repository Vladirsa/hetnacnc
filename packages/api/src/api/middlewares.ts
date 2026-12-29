import { defineMiddlewares } from "@medusajs/medusa";
import { authenticate } from "@medusajs/framework/http";
import { MAX_MB_LIBRO } from "../lib/publicar-libro";
import { MAX_MB_ARCHIVO as MAX_MB_ARCHIVO_CLOUD } from "../lib/cloud";
import { adminLearningArticlesMiddlewares } from "./admin/learning-articles/middlewares";
import { storeLearningArticlesMiddlewares } from "./store/learning-articles/middlewares";
import { adminCoursesMiddlewares } from "./admin/courses/middlewares";
import { storeCoursesMiddlewares } from "./store/courses/middlewares";
import { vendorCoursesMiddlewares } from "./vendor/courses/middlewares";
import { storeCreditos3dMiddlewares } from "./store/creditos-3d/middlewares";
import { storeMueblesMiddlewares } from "./store/muebles/middlewares";
import { storeEscaneosMiddlewares } from "./store/escaneos/middlewares";
import { storeResenasMiddlewares } from "./store/resenas/middlewares";
import { storeDescargasGratisMiddlewares } from "./store/descargas-gratis/middlewares";
import { vendorFondoBlancoMiddlewares } from "./vendor/fondo-blanco/middlewares";
import { camMiddlewares } from "./cam-middlewares";
import { vendorVerificacionMiddlewares } from "./vendor/hetna-verificacion/middlewares";
import { vendorReclamosMiddlewares } from "./vendor/hetna-reclamos/middlewares";
import { vendorPaquetesMiddlewares } from "./vendor/hetna-paquetes/middlewares";
import { vendorProductoProtegidoMiddlewares } from "./vendor/hetna-producto-protegido/middlewares";
import { storeSolicitudArchivosMiddlewares } from "./store/solicitud-archivos/middlewares";
import { leerMultipart } from "./cam-multipart";
import { storeForoMiddlewares } from "./store/foro/middlewares";
import { storeRastreoMiddlewares } from "./store/hetna-rastreo/middlewares";
import { storeCotizadorVinculoMiddlewares } from "./store/cotizador-vinculo/middlewares";
import { storeEnvioPerfilMiddlewares } from "./store/envio-perfil/middlewares";
import { storePagosActivosMiddlewares } from "./store/pagos-activos/middlewares";
import { storeVerificacionMiddlewares } from "./store/verificacion/middlewares";
import { storeHetnaSocialMiddlewares } from "./store/hetna-social/middlewares";
import { storeCustomersMiddlewares } from "./store/customers/proteger-metadata";
import { storeVendedoresMiddlewares } from "./store/proteger-vendedores";
import { storeTextoPersonalizadoMiddlewares } from "./store/carts/texto-personalizado";
import { storePaquetesMiddlewares } from "./store/carts/paquetes";
import { storeOfertaFijaMiddlewares } from "./store/carts/oferta-fija";
import { storeHetnaPedidosMiddlewares } from "./store/hetna-pedidos/middlewares";
import { vendorAltaMiddlewares } from "./vendor/hetna-alta/middlewares";
import { vendorProtegerInvitacionesMiddlewares } from "./vendor/proteger-invitaciones/middlewares";
import { vendorProductoDuenoMiddlewares } from "./vendor/hetna-producto-dueno/middlewares";
import { vendorLotesDuenoMiddlewares } from "./vendor/hetna-lotes-dueno/middlewares";
import { vendorAlmacenDuenoMiddlewares } from "./vendor/hetna-almacen-dueno/middlewares";
import { vendorSubidasTopeMiddlewares } from "./vendor/hetna-subidas-tope/middlewares";
import { vendorCambiosDuenoMiddlewares } from "./vendor/hetna-cambios-dueno/middlewares";
import { vendorCatalogoDuenoMiddlewares } from "./vendor/hetna-catalogo-dueno/middlewares";
import { storePedidoDuenoMiddlewares } from "./store/hetna-pedido-dueno/middlewares";
import { storeReviewsCerradasMiddlewares } from "./store/hetna-reviews-cerradas/middlewares";
import { vendorAltaCuentaMiddlewares } from "./vendor/hetna-alta-cuenta/middlewares";
import { adminSubirDisenosMiddlewares } from "./admin/hetna-subir-disenos/middlewares";
import { storeCuponesMiddlewares } from "./store/hetna-cupones/middlewares";
import { corsAppMiddlewares } from "./api/cors-app";
import { storeContratoMiddlewares } from "./store/hetna-contrato/middlewares";
import { storeRecomiendaMiddlewares } from "./store/hetna-recomienda/middlewares";
import { storeOpinionMiddlewares } from "./store/hetna-opinion/middlewares";
import { storeAfiliacionMiddlewares } from "./store/hetna-afiliacion/middlewares";
import { storeSolicitudesTallerMiddlewares } from "./store/solicitudes-taller/middlewares";
import { sinContacto } from "../lib/clientes-taller";
import { ipCliente } from "../lib/ip-cliente";
import { bitacoraAdmin, bitacoraLogin } from "../lib/bitacora-seguridad";
import { panelRolesAdmin } from "../lib/panel-roles-middleware";
import { observarLlaves } from "../lib/llaves-uso";
import { vigiaApi } from "../lib/vigia-api";

// Escudo de privacidad: el taller no ve correo ni teléfono de sus clientes en
// las pantallas de Mercur (Clientes, Pedidos). Los tratos van por el chat.
const escudoContacto = (req: any, res: any, next: any) => {
    const original = res.json.bind(res);
    res.json = (cuerpo: unknown) => original(sinContacto(cuerpo));
    next();
};

// Ligas públicas de cotización (/c/<token>): sin sesión, así que se limitan
// por IP para que nadie pueda probar tokens a ciegas (auditoría del 14 nov 2026).
const LIGA_POR_MINUTO = 60;
const visitasLiga = new Map<string, number[]>();
const limitarLiga = (req: any, res: any, next: any) => {
    const ip = ipCliente(req);
    const ahora = Date.now();
    const lista = (visitasLiga.get(ip) || []).filter((t) => ahora - t < 60_000);
    if (lista.length >= LIGA_POR_MINUTO) {
        res.status(429).json({ message: "Demasiadas consultas seguidas. Intenta de nuevo en un minuto." });
        return;
    }
    lista.push(ahora);
    visitasLiga.set(ip, lista);
    if (visitasLiga.size > 5000) {
        for (const [k, v] of visitasLiga) if (!v.some((t) => ahora - t < 60_000)) visitasLiga.delete(k);
    }
    next();
};

// Aviso de productos nuevos (/store/hetna-push/novedades): sin sesión, así que
// pocas altas por IP para que nadie llene la tabla de suscripciones.
const NOVEDADES_POR_HORA = 10;
const altasNovedades = new Map<string, number[]>();
const limitarNovedades = (req: any, res: any, next: any) => {
    const ip = ipCliente(req);
    const ahora = Date.now();
    const lista = (altasNovedades.get(ip) || []).filter((t) => ahora - t < 3_600_000);
    if (lista.length >= NOVEDADES_POR_HORA) {
        res.status(429).json({ message: "Demasiados intentos. Intenta más tarde." });
        return;
    }
    lista.push(ahora);
    altasNovedades.set(ip, lista);
    if (altasNovedades.size > 5000) {
        for (const [k, v] of altasNovedades) if (!v.some((t) => ahora - t < 3_600_000)) altasNovedades.delete(k);
    }
    next();
};

export default defineMiddlewares({
    routes: [
        // Antes que los demás de esta lista: mide por qué el API deja de contestar (lib/vigia-api.ts)
        { matcher: "/store/*", middlewares: [vigiaApi] },
        { matcher: "/vendor/*", middlewares: [vigiaApi] },
        { matcher: "/admin/*", middlewares: [vigiaApi] },
        // Bitácora de seguridad: inicios de sesión rechazados y cambios en /admin
        { matcher: "/auth/*", middlewares: [bitacoraLogin] },
        // Roles del HETNA Panel también en el API (lib/panel-roles.ts). Va después
        // de la bitácora para que los 403 queden anotados. PANEL_ROLES_API=off lo apaga.
        // observarLlaves sólo anota qué usa cada clave API (n8n, bot); no bloquea.
        { matcher: "/admin/*", middlewares: [bitacoraAdmin, observarLlaves, panelRolesAdmin] },
        { matcher: "/api/cotizacion-liga/*", middlewares: [limitarLiga] },
        { matcher: "/api/comprobante/*", middlewares: [limitarLiga] },
        // Respuesta rápida a grupos de Facebook: puede traer la captura de la publicación
        { method: ["POST"], matcher: "/admin/hetna-grupos", bodyParser: { sizeLimit: "8mb" } },
        // Grabado con IA (lib/grabado-ia.ts): la foto viaja en base64, ya reducida en el navegador
        { method: ["POST"], matcher: "/store/grabado-ia", bodyParser: { sizeLimit: "5mb" } },
        // Solicitud desde foto (la imagen viaja en base64 dentro del JSON)
        { method: ["POST"], matcher: "/store/solicitud-foto", bodyParser: { sizeLimit: "8mb" } },
        // "Mándamelo por correo" de las herramientas: trae el DXF (tope en lib/herramienta-correo.ts)
        { method: ["POST"], matcher: "/store/herramienta-correo", bodyParser: { sizeLimit: "1mb" } },
        {
            matcher: "/api/auth/*",
            middlewares: [],
        },
        // El dashboard de admin tampoco muestra correo ni teléfono del comprador: todo va por la plataforma
        { method: ["GET"], matcher: "/admin/orders*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/admin/order-groups*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/customers*", middlewares: [escudoContacto] },
        { method: ["GET", "POST"], matcher: "/vendor/customer-groups*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/orders*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/order-groups*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/exchanges*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/claims*", middlewares: [escudoContacto] },
        { method: ["GET"], matcher: "/vendor/returns*", middlewares: [escudoContacto] },
        {
            matcher: "/api/admin/*",
            middlewares: [],
        },
        {
            matcher: "/api/store/*",
            middlewares: [],
        },
        ...adminSubirDisenosMiddlewares,
        ...adminLearningArticlesMiddlewares,
        ...storeLearningArticlesMiddlewares,
        ...adminCoursesMiddlewares,
        ...storeCoursesMiddlewares,
        // Simulador CNC: ejercicios calificados en el servidor (lib/simulador)
        {
            method: ["GET"],
            matcher: "/store/simulador/ejercicios",
            middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })],
        },
        {
            method: ["POST"],
            matcher: "/store/simulador/ejercicios/:id/calificar",
            bodyParser: { sizeLimit: "150kb" },
            middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        {
            method: ["GET"],
            matcher: "/store/simulador/certificado",
            middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        // Idioma de los correos del cliente (lib/idioma-correo.ts)
        {
            method: ["POST"],
            matcher: "/store/hetna-idioma",
            bodyParser: { sizeLimit: "2kb" },
            middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })],
        },
        {
            method: ["GET"],
            matcher: "/store/mi-membresia",
            middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })],
        },
        {
            method: ["POST", "DELETE"],
            matcher: "/store/hetna-push",
            middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        {
            // Aviso de productos nuevos: sin cuenta, limitado por IP (la tienda manda la IP firmada)
            method: ["POST", "DELETE"],
            matcher: "/store/hetna-push/novedades",
            bodyParser: { sizeLimit: "4kb" },
            middlewares: [limitarNovedades],
        },
        ...vendorCoursesMiddlewares,
        ...storeCreditos3dMiddlewares,
        ...storeMueblesMiddlewares,
        ...storeEscaneosMiddlewares,
        ...storeResenasMiddlewares,
        ...storeDescargasGratisMiddlewares,
        ...vendorFondoBlancoMiddlewares,
        ...camMiddlewares,
        ...vendorVerificacionMiddlewares,
        ...vendorReclamosMiddlewares,
        ...vendorPaquetesMiddlewares,
        ...vendorProductoProtegidoMiddlewares,
        ...vendorAltaMiddlewares,
        ...vendorProtegerInvitacionesMiddlewares,
        ...vendorProductoDuenoMiddlewares,
        ...vendorLotesDuenoMiddlewares,
        ...vendorAlmacenDuenoMiddlewares,
        ...vendorCambiosDuenoMiddlewares,
        ...vendorSubidasTopeMiddlewares,
        ...vendorCatalogoDuenoMiddlewares,
        ...storeReviewsCerradasMiddlewares,
        ...storePedidoDuenoMiddlewares,
        ...vendorAltaCuentaMiddlewares,
        ...storeSolicitudArchivosMiddlewares,
        // Factura del pedido (PDF + XML del CFDI) desde el panel del taller
        {
          method: ["POST"],
          matcher: "/vendor/hetna-facturas/:id",
          middlewares: [leerMultipart({ campos: { pdf: 1, xml: 1 }, maxMb: 10 })],
        },
        // Licitaciones 3.0 (Fase 3): certificado del taller (PDF o foto)
        // Marketing HETNA: tu video grabado para la Fábrica (hasta 95 MB, límite de Nginx 100 MB)
        // Contabilidad: facturas XML/ZIP y plantilla de movimientos
        {
          method: ["POST"],
          matcher: "/admin/hetna-conta/archivos",
          middlewares: [leerMultipart({ campos: { archivos: 20 }, maxMb: 25, forma: "lista" })],
        },
        {
          method: ["POST"],
          matcher: "/admin/hetna-conta/efirma",
          middlewares: [leerMultipart({ campos: { cer: 1, key: 1 }, maxMb: 1 })],
        },
        {
          method: ["POST"],
          matcher: "/admin/hetna-conta/semaforo",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 2, forma: "lista" })],
        },
        {
          method: ["POST"],
          matcher: "/admin/hetna-conta/movimientos",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 5, forma: "lista" })],
        },
        // "Te cargamos tu catálogo": plantilla llena del taller (lib/cotizador-catalogo.ts)
        {
          method: ["POST"],
          matcher: "/admin/hetna-catalogos/:id/cargar",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 10, forma: "lista" })],
        },
        // Importador de productos de la tienda HETNA (plantilla de Excel)
        {
          method: ["POST"],
          matcher: "/admin/hetna-productos/importar",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 10, forma: "lista" })],
        },
        // Lo mismo para los talleres (panel del taller › Publicar con Excel)
        {
          method: ["POST"],
          matcher: "/vendor/hetna-publicar/excel",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 2, forma: "lista" })],
        },
        // Catálogo de maquinaria: plantilla de Excel llena (panel del vendedor › Mis máquinas)
        {
          method: ["POST"],
          matcher: "/vendor/hetna-maquinas/excel",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 2, forma: "lista" })],
        },
        {
          method: ["POST"],
          matcher: "/admin/hetna-fabrica/video",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 95 })],
        },
        // Marketing HETNA: videos de trabajos que suben los talleres (con autorización)
        {
          method: ["POST"],
          matcher: "/vendor/hetna-promocion/videos",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 60 })],
        },
        {
          method: ["POST"],
          matcher: "/vendor/hetna-certificaciones",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 15 })],
        },
        // Licitaciones 3.0: archivos adjuntos de la propuesta del taller
        {
          method: ["POST"],
          matcher: "/vendor/hetna-solicitudes/:id/adjunto",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 25 })],
        },
        // Plano con medidas que el cliente aprueba antes de fabricar
        {
          method: ["POST"],
          matcher: "/vendor/hetna-solicitudes/:id/plano",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 15 })],
        },
        // Seguimiento: foto del avance de un hito de producción
        {
          method: ["POST"],
          matcher: "/vendor/hetna-solicitudes/:id/hito-foto",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 15 })],
        },
        // PDF de un libro de la Academia desde el panel del taller
        {
          method: ["POST"],
          matcher: "/vendor/hetna-libros/archivo",
          middlewares: [leerMultipart({ campos: { pdf: 1 }, maxMb: MAX_MB_LIBRO })],
        },
        // HetNa Cloud: archivos del taller (diseño, CAM, G-code, fotos; máx. 50 MB)
        {
          method: ["POST"],
          matcher: "/vendor/hetna-cloud/proyectos/:id/archivos",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: MAX_MB_ARCHIVO_CLOUD, forma: "lista" })],
        },
        // CAM Studio 2D → "Guardar en HetNa Cloud" (dibujo + G-code, máx. 10 MB c/u)
        {
          method: ["POST"],
          matcher: "/store/hetna-cloud/cam",
          middlewares: [authenticate("customer", ["session", "bearer"]), leerMultipart({ campos: { dxf: 1, gcode: 1 }, maxMb: 10 })],
        },
        // Panel de proveedores (lib/proveedor-panel.ts): sólo clientes con sesión
        {
          method: ["GET", "POST"],
          matcher: "/store/proveedor*",
          middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        // Grabado con IA: sólo clientes con sesión (el tope de 3 al día es por cuenta)
        {
          method: ["GET", "POST"],
          matcher: "/store/grabado-ia",
          middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        // Escanear (ingeniería inversa, lib/escanear.ts): sólo clientes con sesión;
        // escaneos STL/OBJ/PLY y fotos hasta 95 MB (Nginx corta en 100 MB)
        {
          method: ["GET", "POST"],
          matcher: "/store/escanear*",
          middlewares: [authenticate("customer", ["session", "bearer"])],
        },
        {
          method: ["POST"],
          matcher: "/store/escanear/:id/archivos",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 95, forma: "lista" })],
        },
        {
          method: ["POST"],
          matcher: "/admin/escanear/:id/archivos",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 95, forma: "lista" })],
        },
        // Fotos de evidencia del paquete desde el panel del taller (máx. 15 MB)
        {
          method: ["POST"],
          matcher: "/vendor/hetna-guias/:id/evidencia",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 15, forma: "lista" })],
        },
        ...storeForoMiddlewares,
        ...storeRastreoMiddlewares,
        ...storeCotizadorVinculoMiddlewares,
        ...storeEnvioPerfilMiddlewares,
        ...storePagosActivosMiddlewares,
        ...storeVerificacionMiddlewares,
        ...storeHetnaSocialMiddlewares,
        ...storeCustomersMiddlewares,
        ...storeVendedoresMiddlewares,
        ...storeTextoPersonalizadoMiddlewares,
        ...storePaquetesMiddlewares,
        ...storeOfertaFijaMiddlewares,
        ...storeHetnaPedidosMiddlewares,
        ...storeSolicitudesTallerMiddlewares,
        ...storeCuponesMiddlewares,
        ...storeContratoMiddlewares,
        ...storeRecomiendaMiddlewares,
        ...storeOpinionMiddlewares,
        ...storeAfiliacionMiddlewares,
        // CORS de la app del Cotizador en web (localhost:8080) para /api/cotizador-*
        ...corsAppMiddlewares,
        // Cotizador en línea de cada taller: el cliente sube su archivo (hetnacnc.com/t/<slug>)
        {
          method: ["POST"],
          matcher: "/api/taller-publico/:slug/solicitar",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: Number(process.env.COTIZADOR_SOLICITUD_MAX_MB || 50) })],
        },
        // Posventa: el cliente reporta una falla con hasta 3 fotos desde su liga (lib/cotizador-posventa.ts).
        // El GET ya pasa por limitarLiga (/api/cotizacion-liga/*).
        {
          method: ["POST"],
          matcher: "/api/cotizacion-liga/:token/posventa",
          middlewares: [leerMultipart({ campos: { fotos: 3 }, maxMb: 8 })],
        },
        // Comprobante de transferencia o depósito desde la liga (lib/cotizacion-comprobante.ts)
        {
          method: ["POST"],
          matcher: "/api/cotizacion-liga/:token/comprobante",
          middlewares: [leerMultipart({ campos: { archivo: 1 }, maxMb: 10 })],
        },
        // Relieve con profundidad IA: la foto ya reducida en el navegador (lib/relieve-ia/servicio.ts)
        {
          method: ["POST"],
          matcher: "/api/relieve-ia",
          middlewares: [leerMultipart({ campos: { rgb: 1 }, maxMb: 4 })],
        },
        // "Te cargamos tu catálogo": el taller manda su lista (lib/cotizador-catalogo.ts)
        {
          method: ["POST"],
          matcher: "/api/cotizador-catalogo",
          middlewares: [leerMultipart({ campos: { archivos: 5 }, maxMb: 20 })],
        },
        // Mandar la cotización por correo con su PDF (lib/cotizador-correo.ts)
        {
          method: ["POST"],
          matcher: "/api/cotizador-correo",
          middlewares: [leerMultipart({ campos: { pdf: 1 }, maxMb: 8 })],
        },
        // CSD del taller (.cer y .key) para la factura electrónica: va directo a Facturapi
        {
          method: ["POST"],
          matcher: "/api/cotizador-cfdi/certificado",
          middlewares: [leerMultipart({ campos: { cer: 1, key: 1 }, maxMb: 1 })],
        },
    ],
});
