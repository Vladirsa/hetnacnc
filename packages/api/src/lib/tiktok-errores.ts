// Errores de TikTok (Content Posting API) dichos claro, en español e inglés.
// Los códigos y su significado salen de la documentación de TikTok (Direct Post,
// Query Creator Info y Get Post Status). Ojo: varios llegan con HTTP 200.

export type Mensaje = { es: string; en: string }

const LIMITE: Mensaje = {
  es: "Esta cuenta ya llegó al máximo de publicaciones que TikTok permite en 24 horas desde otras apps. Intenta mañana o publica desde la app de TikTok.",
  en: "This account has reached the maximum number of posts TikTok allows in 24 hours from other apps. Try again tomorrow or post from the TikTok app.",
}
const BLOQUEADA: Mensaje = {
  es: "TikTok no le permite publicar a esta cuenta por ahora. Revisa los avisos en la app de TikTok e intenta más tarde.",
  en: "TikTok is not allowing this account to post right now. Check your notifications in the TikTok app and try again later.",
}
const RECONECTAR: Mensaje = {
  es: "La conexión con TikTok venció o se canceló. Vuelve a conectar la cuenta.",
  en: "The TikTok connection has expired or was removed. Please connect the account again.",
}
const DATOS: Mensaje = {
  es: "TikTok no aceptó los datos de la publicación. Revisa el texto y las opciones.",
  en: "TikTok did not accept the post details. Check the caption and the options.",
}
const SU_LADO: Mensaje = {
  es: "TikTok tuvo un problema de su lado. Intenta más tarde.",
  en: "TikTok had a problem on its side. Try again later.",
}

export const ERRORES_TIKTOK: Record<string, Mensaje> = {
  // Al preparar o enviar
  invalid_param: DATOS,
  invalid_params: DATOS,
  access_token_invalid: RECONECTAR,
  invalid_grant: RECONECTAR,
  sin_conexion: { es: "TikTok no está conectado. Conecta la cuenta primero.", en: "TikTok is not connected. Connect the account first." },
  scope_not_authorized: { es: "Falta el permiso para publicar. Vuelve a conectar TikTok y acepta todos los permisos.", en: "The posting permission is missing. Connect TikTok again and accept all the permissions." },
  privacy_level_option_mismatch: { es: "Esa opción de «Quién puede ver este video» no está disponible para esta cuenta. Elige otra.", en: "That “Who can view this video” option is not available for this account. Choose another one." },
  reached_active_user_cap: { es: "Por hoy se llenó el cupo de cuentas que pueden publicar con esta app. Intenta más tarde.", en: "This app has reached its daily limit of accounts that can post. Try again later." },
  spam_risk_too_many_posts: LIMITE,
  spam_risk_too_many_pending_share: {
    es: "Ya tienes 5 borradores sin publicar en TikTok, que es el máximo en 24 horas. Publica o descarta los pendientes (están en la bandeja de entrada de la app) y mándalo otra vez.",
    en: "You already have 5 unposted drafts in TikTok, the maximum in 24 hours. Post or discard the pending ones (they are in the app’s inbox) and send it again.",
  },
  spam_risk_user_banned_from_posting: BLOQUEADA,
  unaudited_client_can_only_post_to_private_accounts: {
    es: "Mientras TikTok termina de aprobar esta app, sólo se puede publicar en cuentas privadas. En TikTok: Configuración y privacidad › Privacidad › Cuenta privada; luego intenta otra vez.",
    en: "Until TikTok finishes approving this app, it can only post to private accounts. In TikTok: Settings and privacy › Privacy › Private account; then try again.",
  },
  url_ownership_unverified: {
    es: "TikTok todavía no reconoce el dominio donde está guardado el video. HETNA debe verificarlo en el portal de TikTok for Developers (URL properties).",
    en: "TikTok does not recognize the domain where the video is stored yet. HETNA must verify it in the TikTok for Developers portal (URL properties).",
  },
  rate_limit_exceeded: { es: "Son demasiadas solicitudes seguidas a TikTok. Espera un minuto e intenta otra vez.", en: "Too many requests to TikTok in a row. Wait a minute and try again." },
  internal_error: SU_LADO,
  // Motivos de falla después de enviar (fail_reason)
  auth_removed: { es: "Se quitó el permiso de la app en TikTok mientras se enviaba el video. Vuelve a conectar la cuenta.", en: "The app’s permission was removed in TikTok while the video was being sent. Connect the account again." },
  duration_check_failed: { es: "La duración del video no cumple lo que pide TikTok.", en: "The video’s duration does not meet TikTok’s requirements." },
  file_format_check_failed: { es: "TikTok no acepta el formato del video. Expórtalo como MP4 (H.264).", en: "TikTok does not support this video format. Export it as MP4 (H.264)." },
  frame_rate_check_failed: { es: "TikTok no acepta los cuadros por segundo del video. Expórtalo a 30.", en: "TikTok does not support this video’s frame rate. Export it at 30 fps." },
  picture_size_check_failed: { es: "TikTok no acepta el tamaño de imagen del video.", en: "TikTok does not support this video’s picture size." },
  internal: SU_LADO,
  video_pull_failed: { es: "TikTok no pudo descargar el video. Intenta otra vez; si sigue, avísale a HETNA.", en: "TikTok could not download the video. Try again; if it keeps happening, contact HETNA." },
  publish_cancelled: { es: "La publicación se canceló.", en: "The post was cancelled." },
  spam_risk: { es: "TikTok detuvo la publicación por considerarla riesgosa. No la envíes otra vez igual.", en: "TikTok stopped the post because it considered it risky. Do not send it again as is." },
  spam_risk_text: { es: "TikTok detuvo la publicación por su texto. Cámbialo antes de intentar otra vez.", en: "TikTok stopped the post because of its caption. Change it before trying again." },
}

export const mensajeTikTok = (codigo: string, original = ""): Mensaje => {
  if (Object.prototype.hasOwnProperty.call(ERRORES_TIKTOK, codigo)) return ERRORES_TIKTOK[codigo]
  const t = `TikTok: ${original || codigo || "error"}`.slice(0, 250)
  return { es: t, en: t }
}

/** Error con código, textos en los dos idiomas y el estado HTTP que contesta la ruta. */
export class ErrorTikTok extends Error {
  en: string
  constructor(
    public codigo: string,
    m: Mensaje,
    public estado = 400,
    /** true: no se sabe si TikTok recibió la solicitud (red cortada o error 5xx). Nunca se reintenta solo. */
    public dudoso = false
  ) {
    super(m.es)
    this.en = m.en
  }
}
export const errorDe = (codigo: string, original = "", dudoso = false) => new ErrorTikTok(codigo, mensajeTikTok(codigo, original), codigo === "rate_limit_exceeded" ? 429 : 400, dudoso)
