import { HttpTypes } from '@medusajs/types';
import { NextRequest, NextResponse } from 'next/server';

import { PROTECTED_ROUTES } from './lib/constants';
import { pedirTokenNuevo, tocaRenovar } from './lib/helpers/renovar-sesion';
import { isTokenExpired } from './lib/helpers/token';
import { GALLETA_PASO, PAGINA_PASO, pideFiltrosEnFrio } from './lib/hetna/puerta-filtros';
import { slugDirectorio } from './lib/hetna/slug-directorio';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL;
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || 'us';

const makeAuthRedirect = (
  req: NextRequest,
  locale: string,
  reason: 'sessionRequired' | 'sessionExpired'
) => {
  const redirectUrl = new URL(`/${locale}/login`, req.url);

  redirectUrl.searchParams.set(reason, 'true');

  const response = NextResponse.redirect(redirectUrl);

  if (reason === 'sessionExpired') {
    response.cookies.delete('_medusa_jwt');
  }

  return response;
};

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now()
};

async function getRegionMap(cacheId: string): Promise<Map<string, HttpTypes.StoreRegion> | null> {
  const { regionMap, regionMapUpdated } = regionMapCache;

  if (!BACKEND_URL) {
    throw new Error(
      'Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL.'
    );
  }

  if (!regionMap.keys().next().value || regionMapUpdated < Date.now() - 3600 * 1000) {
    // We can't use the JS client here because middleware is running on Edge and the client needs a Node environment.
    //
    // Si la API no contesta (se está reiniciando en un despliegue, por ejemplo),
    // NO tiramos la página: seguimos con el mapa que ya teníamos y, si no hay
    // ninguno, devolvemos null y el middleware deja pasar la petición tal cual.
    // Antes cada visita durante esos segundos terminaba en un error 500.
    try {
      const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
        headers: {
          'x-publishable-api-key': PUBLISHABLE_API_KEY!
        },
        next: {
          revalidate: 3600,
          tags: [`regions-${cacheId}`]
        },
        // Corre en cada visita: si el API tarda, mejor seguir sin región
        // (el catch de abajo ya lo hace) que dejar la página esperando.
        signal: AbortSignal.timeout(3000),
        cache: 'force-cache'
      }).then(async response => {
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.message);
        }

        return json;
      });

      if (!regions?.length) {
        throw new Error('No regions found. Please set up regions in your Medusa Admin.');
      }

      regions.forEach((region: HttpTypes.StoreRegion) => {
        region.countries?.forEach(c => {
          regionMapCache.regionMap.set(c.iso_2 ?? '', region);
        });
      });

      regionMapCache.regionMapUpdated = Date.now();
    } catch (error) {
      if (!regionMap.keys().next().value) {
        console.warn('Middleware.ts: la API no contestó al pedir las regiones; se deja pasar la petición sin región.', (error as Error)?.message);
        return null;
      }
      // Hay mapa viejo: se usa y se reintenta en la siguiente visita.
    }
  }

  return regionMapCache.regionMap;
}

async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode;

    const vercelCountryCode = request.headers.get('x-vercel-ip-country')?.toLowerCase();

    const urlCountryCode = request.nextUrl.pathname.split('/')[1]?.toLowerCase();

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode;
    } else if (vercelCountryCode && regionMap.has(vercelCountryCode)) {
      countryCode = vercelCountryCode;
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION;
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value;
    }

    return countryCode;
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error(
        'Middleware.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL.'
      );
    }
  }
}

// Idioma: /us se sirve en inglés a quien no ha elegido idioma (así Google lo
// indexa en inglés). Quien navega en otra región sin haber elegido, se queda
// en español aunque luego cambie la moneda a USD.
const COOKIE_IDIOMA = 'hetna_lang';
const COOKIE_REF = 'hetna_ref';

// Carga completa de una página (no navegación interna de Next ni formularios)
const esCargaCompleta = (request: NextRequest) => request.method === 'GET' && !request.headers.get('rsc');

const continuar = (request: NextRequest, locale: string | null) => {
  const cabeceras = new Headers(request.headers);
  if (locale) cabeceras.set('x-hetna-locale', locale.toLowerCase());
  cabeceras.set('x-hetna-ruta', request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers: cabeceras } });
  // Páginas completas (no la navegación interna de Next): "no-transform" le dice
  // a Cloudflare que no meta su script de detección de bots (JS detections),
  // que en el plan gratis no se puede apagar y le costaba ~400 ms a cada página.
  // Lo demás queda igual que lo que Next ya mandaba (sin guardar copia).
  if (esCargaCompleta(request)) {
    response.headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate, no-transform');
  }
  // Carritos creados antes de la cookie hetna_carrito (lib/data/cookies.ts):
  // se les pone la bandera una vez para que el navegador sepa pedirlos.
  if (request.cookies.get('_medusa_cart_id')?.value && !request.cookies.get('hetna_carrito')) {
    response.cookies.set('hetna_carrito', '1', { path: '/', maxAge: 60 * 60 * 24 * 7, sameSite: 'lax' });
  }
  // En la carga completa de una página la pone el navegador (SCRIPT_GALLETAS en
  // i18n/idioma.ts): una respuesta con Set-Cookie nunca entra a la microcaché de
  // nginx, y así el visitante nuevo (anuncios) tampoco la llenaba.
  if (!esCargaCompleta(request) && locale && locale.toLowerCase() !== 'us' && !request.cookies.get(COOKIE_IDIOMA)) {
    response.cookies.set(COOKIE_IDIOMA, 'es', { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  }
  // Recomienda y gana: la liga de un cliente (?ref=CODIGO) se recuerda 30 días;
  // al registrarse, la cuenta nueva queda ligada a quien lo recomendó
  // (lib/data/customer.ts → signup, packages/api/src/lib/cupones.ts).
  const ref = (request.nextUrl.searchParams.get('ref') || '').trim().toUpperCase();
  if (/^[A-Z0-9-]{4,20}$/.test(ref)) {
    response.cookies.set(COOKIE_REF, ref, { path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'lax', httpOnly: true });
  }
  return response;
};

// Perfiles del directorio con slug viejo (24 nov 2026): las ligas de Facebook
// dejaban diagonales y acentos en el slug ("facebook-com/p/dispro-impresión-…")
// y la ruta [slug] respondía 404. Ahora el slug se normaliza
// (lib/hetna/slug-directorio.ts); la dirección vieja manda con 301 a la nueva
// para no perder lo que Google ya tenía.
const DIRECTORIO_VIEJO = /^\/([a-z]{2})\/talleres\/directorio\/(.+?)\/?$/;

function redirigirSlugViejo(request: NextRequest): NextResponse | null {
  const m = DIRECTORIO_VIEJO.exec(request.nextUrl.pathname);
  if (!m) return null;
  let crudo = m[2];
  try {
    crudo = decodeURIComponent(crudo);
  } catch {
    // %-codificación rota: se normaliza tal cual
  }
  const nuevo = slugDirectorio(crudo);
  if (!nuevo || nuevo === crudo) return null;
  const url = request.nextUrl.clone();
  url.pathname = `/${m[1]}/talleres/directorio/${nuevo}`;
  return NextResponse.redirect(url, 301);
}

// Contenido que no cambia por país (plan SEO del 27 nov 2026, riesgo 3): el
// foro, el blog, las guías, las herramientas de diseño y el directorio existían
// igual en /do/, /pe/, /sv/… y Google repartía la fuerza entre las copias (el
// artículo «Cuánto cobrar por un trabajo de corte CNC» salía como /do/ y no como
// /mx/). El canonical ya apuntaba a /mx, pero es sólo una sugerencia: el 301 hace
// que Google junte las copias en una. /us no se toca: es la versión en inglés.
// La tienda, los productos y el cotizador sí cambian por país (moneda, envío) y
// conservan su versión con hreflang (lib/helpers/hreflang.ts).
const SECCIONES_SIN_PAIS = new Set([
  'foro-cnc', 'aprendizaje-cnc', 'cnc', 'disenar', 'talleres', 'herramientas-cnc', 'calculadora-cnc',
  'laboratorio-cam', 'planos', 'programas', 'quienes-somos', 'preguntas-frecuentes', 'licencias-disenos',
  'aviso-de-privacidad', 'terminos-y-condiciones', 'terminos-vendedores',
  // 27 dic 2026: tampoco cambian por país
  'licitaciones-gobierno', 'maquinas', 'trabajos', 'modelos-3d-gratis',
]);
const LOCALES_PROPIOS = new Set(['mx', 'us']);

function redirigirContenidoAMexico(request: NextRequest): NextResponse | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const [, locale, seccion] = request.nextUrl.pathname.split('/');
  const loc = (locale || '').toLowerCase();
  if (!/^[a-z]{2}$/.test(loc) || LOCALES_PROPIOS.has(loc) || !SECCIONES_SIN_PAIS.has(seccion || '')) return null;
  const url = request.nextUrl.clone();
  url.pathname = '/mx' + request.nextUrl.pathname.slice(1 + loc.length);
  return NextResponse.redirect(url, 301);
}

export async function middleware(request: NextRequest) {
  // Antes que nada, para que cueste lo mínimo (lib/hetna/puerta-filtros.ts)
  if (
    pideFiltrosEnFrio({
      metodo: request.method,
      ruta: request.nextUrl.pathname,
      busqueda: request.nextUrl.searchParams,
      rsc: !!request.headers.get('rsc'),
      conocida: ['_medusa_cache_id', '_medusa_jwt', '_medusa_cart_id', COOKIE_IDIOMA, GALLETA_PASO].some(c => request.cookies.has(c))
    })
  ) {
    return new NextResponse(PAGINA_PASO, {
      status: 403,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store, no-transform', 'X-Robots-Tag': 'noindex' }
    });
  }
  const respuesta = await atender(request);
  const token = request.cookies.get('_medusa_jwt')?.value;
  // Sólo al abrir una página completa y si esa respuesta no tocó ya la sesión
  if (esCargaCompleta(request) && !respuesta.cookies.has('_medusa_jwt') && tocaRenovar(token)) {
    const nuevo = await pedirTokenNuevo(token!, BACKEND_URL);
    if (nuevo) {
      respuesta.cookies.set('_medusa_jwt', nuevo, {
        maxAge: 60 * 60 * 24 * 7,
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production'
      });
    }
  }
  return respuesta;
}

async function atender(request: NextRequest): Promise<NextResponse> {
  if (request.nextUrl.pathname.includes('.')) {
    return NextResponse.next();
  }

  const slugViejo = redirigirSlugViejo(request);
  if (slugViejo) return slugViejo;

  const aMexico = redirigirContenidoAMexico(request);
  if (aMexico) return aMexico;

  const { pathname } = request.nextUrl;
  const cacheIdCookie = request.cookies.get('_medusa_cache_id');
  const cacheId = cacheIdCookie?.value || crypto.randomUUID();

  const urlSegment = pathname.split('/')[1];
  const looksLikeLocale = /^[a-z]{2}$/i.test(urlSegment || '');

  const pathnameWithoutLocale = looksLikeLocale ? pathname.replace(/^\/[^/]+/, '') : pathname;

  const isProtectedRoute = PROTECTED_ROUTES.some(route => pathnameWithoutLocale.startsWith(route));

  if (isProtectedRoute) {
    const jwtCookie = request.cookies.get('_medusa_jwt');
    const token = jwtCookie?.value;

    const locale = looksLikeLocale ? urlSegment : DEFAULT_REGION;

    if (!jwtCookie) {
      return makeAuthRedirect(request, locale, 'sessionRequired');
    }

    if (token && isTokenExpired(token)) {
      return makeAuthRedirect(request, locale, 'sessionExpired');
    }
  }

  if (looksLikeLocale && cacheIdCookie) {
    return continuar(request, urlSegment);
  }

  let response = continuar(request, looksLikeLocale ? urlSegment : null);

  // Igual que el idioma: en la carga completa la pone el navegador (SCRIPT_GALLETAS)
  if (!cacheIdCookie && !esCargaCompleta(request)) {
    response.cookies.set('_medusa_cache_id', cacheId, {
      maxAge: 60 * 60 * 24
    });
  }

  const regionMap = await getRegionMap(cacheId);
  if (!regionMap) return response;
  const countryCode = await getCountryCode(request, regionMap);
  const urlHasCountryCode = countryCode && pathname.split('/')[1].includes(countryCode);

  if (!urlHasCountryCode && countryCode) {
    const redirectPath = pathname === '/' ? '' : pathname;
    const queryString = request.nextUrl.search ? request.nextUrl.search : '';
    const redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`;
    // 308 (permanente): sin Vercel el país siempre es el predeterminado (mx), así que
    // /talleres/... siempre lleva a /mx/talleres/... Con 307 Google guardaba las dos
    // direcciones (110 páginas duplicadas en Search Console, nov 2026).
    return NextResponse.redirect(redirectUrl, request.headers.get('x-vercel-ip-country') ? 307 : 308);
  }

  return response;
}

export const config = {
  // Qué rutas pasan por el middleware. Se excluye TODO lo que traiga un punto,
  // que es la forma corta de decir "cualquier archivo": .webp, .svg, .js,
  // sw.js, llms.txt, robots.txt, sitemap.xml.
  //
  // La lista anterior nombraba 'png|svg|jpg|jpeg|gif|webp|assets' sueltos, y
  // eso no hace lo que parece. Esos nombres se comparan contra el INICIO de la
  // ruta, así que no excluían un archivo que TERMINA en .svg -- /Logo.svg y
  // /logo-hetna.webp pasaban por el middleware en cada visita -- y en cambio sí
  // excluían cualquier ruta que EMPEZARA con esas letras: /svg-a-dxf,
  // /pngs-de-prueba o /assets-de-marca se habrían quedado sin el redirect de
  // idioma y, peor, sin la revisión de sesión de PROTECTED_ROUTES.
  matcher: ['/((?!api|r/|_next/static|_next/image|.*\\.).*)']
};
