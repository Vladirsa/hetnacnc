# Solicitud a TikTok: publicar directo (Content Posting API)

Los textos en inglés están listos para copiar y pegar. Lo marcado con **[DUEÑO]** lo tiene que llenar o confirmar el dueño: no se inventaron cifras.

## 1. Antes de mandar la solicitud (portal developers.tiktok.com)

- [ ] **Productos de la app: sólo dos.** Login Kit y Content Posting API.
- [ ] En Content Posting API, encender **Direct Post**.
- [ ] **Permisos (scopes): sólo tres.** `user.info.basic`, `video.upload` y `video.publish`.
- [ ] **Quitar todo lo demás.** El código no usa Share Kit, Display API, Webhooks, Research API, Data Portability ni Green Screen; tampoco los permisos `user.info.profile`, `user.info.stats` y `video.list`. TikTok pide que el video enseñe todo lo que esté seleccionado: lo que sobre es motivo de rechazo.
- [ ] **Redirect URI** (Login Kit): `https://hetnacnc.com/r/tiktok-callback`
- [ ] **Verificar la dirección de los videos** (URL properties): el dominio `hetnacnc.com` o el prefijo `https://hetnacnc.com/static/`. Sin esto, TikTok contesta `url_ownership_unverified`.
- [ ] **Website URL**: `https://hetnacnc.com` (debe ser el mismo dominio que se ve en el video).
- [ ] **Términos y Privacidad**: las ligas del sitio, visibles sin abrir un menú. Primero hay que agregar al aviso de privacidad el párrafo de cuentas de TikTok conectadas (pendiente de aprobar).
- [ ] El nombre y el icono de la app no mencionan a TikTok ni a otra red social.
- [ ] Video demostrativo grabado con `guion-video.md` (MP4 o MOV, hasta 50 MB por archivo y 5 archivos).

La auditoría de Direct Post se pide en https://developers.tiktok.com/application/content-posting-api (hay que iniciar sesión). No pudimos leer ese formulario: si pregunta algo que no está aquí, no lo contestes a la carrera.

## 2. Descripción de la app (App description)

> HETNA CNC is an online marketplace in Mexico where independent CNC, laser cutting and manufacturing workshops sell their products and services. Each workshop has its own account and seller panel. From that panel, a workshop owner can connect their own TikTok account and post the videos of their work that they upload.

## 3. Cómo se usa cada producto y permiso

Texto para el campo "Explain how each product and scope works within your app":

> **Login Kit / user.info.basic.** In the seller panel (hetnacnc.com/seller/tiktok) the workshop owner clicks "Connect TikTok", signs in on TikTok and grants permission. We use user.info.basic to show the name of the connected account, so the user always knows which account they are posting to. The user can disconnect at any time from the same page; we then revoke the token and delete it.
>
> **Content Posting API / video.upload.** The user uploads their own video, confirms that they have the rights to it, and clicks "Send as draft". The video is sent to their TikTok inbox, where they finish editing and post it from the TikTok app.
>
> **Content Posting API (Direct Post) / video.publish.** The user uploads their own video and previews it. We request the latest creator info and show the account nickname. The user writes the caption, chooses who can view the video (there is no default value), chooses whether to allow comments, duets and stitches (all off by default, and disabled when the creator has turned them off), and discloses commercial content and AI-generated content when it applies. The declaration with the Music Usage Confirmation, and the Branded Content Policy when it applies, is shown right before the "Post to TikTok" button. Nothing is posted until the user clicks that button. We then show the processing status.
>
> We do not add watermarks, logos or text to the videos that workshops upload, and we do not post automatically or on a schedule through Direct Post.

Si preguntan para quién es (Intended users):

> Any workshop or supplier registered as a seller on HETNA CNC. Each seller connects and manages only their own TikTok account.

HETNA también usa la misma pantalla para su propia cuenta desde su panel de administración. Si preguntan, dilo así:

> The HETNA CNC team uses the same screen, with the same rules, for the marketplace's own TikTok account.

## 4. Datos que sólo sabe el dueño

- **[DUEÑO]** Cuántos talleres se espera que conecten TikTok y cuántos videos al día. El sistema permite hasta 15 videos subidos al día por cuenta; eso es un límite, no una estimación.
- **[DUEÑO]** Razón social, país y persona de contacto.
- **[DUEÑO]** Fecha en que la función estuvo disponible para los talleres.

## 5. Qué pasa mientras no aprueban

- TikTok sólo acepta publicación directa en «Sólo yo», con la cuenta **en privado** y para pocas cuentas al día. La pantalla lo explica y sólo deja elegir «Sólo yo».
- «Mandar como borrador» sigue disponible para HETNA y para los talleres.
- Las publicaciones automáticas de HETNA se siguen yendo a borrador, también después de la aprobación.

**Cuando TikTok apruebe:** poner `TIKTOK_AUDITADA=1` en el `.env` de `packages/api` y reiniciar. No antes: TikTok rechazaría las publicaciones públicas.

Esa misma variable enciende para los talleres (`packages/api/src/lib/tiktok-perfil.ts`): perfil público completo para subir videos, botón opcional «Agregar mi perfil de HETNA» y conteo de visitas desde TikTok. La liga nunca se agrega sola ni es obligatoria para publicar.
