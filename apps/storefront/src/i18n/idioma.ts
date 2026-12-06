// Ajustes del idioma de la tienda (se usan en servidor y en navegador)
export const COOKIE_IDIOMA = "hetna_lang"

// Se ejecuta antes de pintar: si la pagina va a salir en ingles (el cliente
// eligio ingles, o entro a /us sin haber elegido idioma), la oculta un instante
// para que no vea el espanol parpadear (maximo 0.3 s: más tiempo retrasaba lo primero que ve el cliente; si la traducción tarda más, se ve el español un momento).
export const SCRIPT_VELO =
  "try{var c=document.cookie;if(c.indexOf('" +
  COOKIE_IDIOMA +
  "=en')>-1||(c.indexOf('" +
  COOKIE_IDIOMA +
  "=')<0&&/^\\/us(\\/|$)/.test(location.pathname))){document.documentElement.lang='en-US';var s=document.createElement('style');s.id='hetna-en-velo';" +
  "s.textContent='body{opacity:0!important}';document.head.appendChild(s);" +
  "setTimeout(function(){var v=document.getElementById('hetna-en-velo');if(v)v.remove()},300)}}catch(e){}"

// Cookies que antes ponía el middleware en cada carga completa (se ponen aquí,
// en el navegador, para que esa respuesta no lleve Set-Cookie y nginx pueda
// guardarla en la microcaché, infra/nginx/CACHE-PAGINAS.md):
//   - _medusa_cache_id: identificador para las etiquetas de caché (1 día)
//   - hetna_lang=es: fija el español a quien no eligió idioma fuera de /us
export const SCRIPT_GALLETAS =
  "try{var c=document.cookie;" +
  "if(c.indexOf('_medusa_cache_id=')<0){var u=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);" +
  "document.cookie='_medusa_cache_id='+u+';path=/;max-age=86400;samesite=lax'}" +
  "var m=/^\\/([a-z]{2})(\\/|$)/.exec(location.pathname);" +
  "if(c.indexOf('" + COOKIE_IDIOMA + "=')<0&&m&&m[1]!=='us'){document.cookie='" + COOKIE_IDIOMA + "=es;path=/;max-age=31536000;samesite=lax'}" +
  "}catch(e){}"
