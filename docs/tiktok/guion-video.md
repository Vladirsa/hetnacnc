# Guion del video para TikTok

Es una **grabación real** de la pantalla, hecha por el dueño con Sandbox. No se vale simular el inicio de sesión, la página de permisos ni una publicación: TikTok lo revisa y sería información falsa.

Duración: de 2 a 3 minutos. Panel en **inglés** (botón EN).

## 1. Preparar el servidor (una vez)

En el `.env` de `packages/api`, y luego reiniciar:

| Variable | Valor |
|---|---|
| `TALLERES_PRUEBA_EMAILS` | El correo con el que se registrará el Taller Demo. **Antes** de registrarlo |
| `TIKTOK_SANDBOX_CLIENT_KEY`, `TIKTOK_SANDBOX_CLIENT_SECRET` | Las llaves del Sandbox (no las de producción) |
| `LLAVES_CIFRADO` | Debe existir ya; sin ella los talleres no pueden conectar TikTok |

Con ese correo, el taller queda marcado como de prueba: no se anuncia en redes, no sale en el directorio y usa siempre Sandbox. Ese correo no debe tener ya un taller registrado.

## 2. Preparar TikTok

- [ ] Sandbox creado dentro de la misma app.
- [ ] En el Sandbox: Login Kit y Content Posting API con **Direct Post** encendido, y los permisos `user.info.basic`, `video.upload` y `video.publish`.
- [ ] En el Sandbox: Redirect URI `https://hetnacnc.com/r/tiktok-callback`.
- [ ] Dominio o prefijo `https://hetnacnc.com/static/` verificado.
- [ ] Tu cuenta de TikTok agregada como **target user** del Sandbox.
- [ ] Esa cuenta **en privado** (Configuración y privacidad › Privacidad › Cuenta privada).

## 3. Preparar la grabación

- [ ] **Dos videos cortos distintos**, tuyos, verticales, sin logos ni marcas de agua, sin música ajena y sin personas que no dieron permiso.
- [ ] Haz un ensayo completo. Después **desconecta** la cuenta, para que el video empiece desde cero.
- [ ] Ventana de incógnito, sin marcadores ni otras pestañas. Zoom al 110 o 125 %.
- [ ] Notificaciones apagadas en la computadora y el celular.
- [ ] No deben verse llaves, el portal de desarrolladores, el `.env`, correos, teléfonos ni contraseñas. Si vas a escribir una contraseña, detén la grabación en ese momento o usa el QR.
- [ ] La barra de direcciones con **hetnacnc.com** debe verse siempre. La única excepción es la página de TikTok, que tiene su propia dirección.

## 4. Tomas

El texto en inglés se puede decir en voz alta o poner como subtítulo.

| # | Tiempo | Qué se ve y qué haces | Texto en inglés | Permiso |
|---|---|---|---|---|
| 1 | 0:00–0:10 | Portada de `https://hetnacnc.com`. Baja un poco | "HETNA CNC is a marketplace for CNC and manufacturing workshops." | — |
| 2 | 0:10–0:18 | `hetnacnc.com/seller`, ya con sesión. En el menú, clic en **TikTok**. Aprieta **EN** | "Each workshop has its own seller panel. This is the TikTok page." | — |
| 3 | 0:18–0:40 | Clic en **Connect with Sandbox**. Página real de TikTok con los permisos: detente 3 segundos para que se lean y acepta | "The workshop owner connects their own TikTok account and grants permission." | Login Kit |
| 4 | 0:40–0:48 | De regreso en HETNA: señala **Connected account** con el nombre | "We use user.info.basic to show which account is connected." | **`user.info.basic`** |
| 5 | 0:48–1:00 | Marca la casilla de derechos, **Choose video**, elige el **video 1** y espera la vista previa. Reprodúcela 2 segundos | "The user confirms the rights, uploads a video and previews it." | — |
| 6 | 1:00–1:15 | Señala el nombre en **Posting to**. Escribe el texto. Abre **Who can view this video**: que se vea que no hay nada elegido. Elige **Only me** | "The caption is editable. Privacy has no default: the user must choose." | `video.publish` |
| 7 | 1:15–1:25 | Señala **Comment**, **Duet** y **Stitch** apagados. Enciende sólo Comment | "Interactions are off by default." | `video.publish` |
| 8 | 1:25–1:45 | Enciende **Disclose video content**: el botón de publicar se apaga. Marca **Your brand**: aparece la etiqueta. Señala que **Branded content** no se puede con «Only me» | "Commercial content must be disclosed. Branded content cannot be private." | `video.publish` |
| 9 | 1:45–1:55 | Señala **AI-generated content** y la declaración con la liga a **Music Usage Confirmation** | "The declaration is shown before posting." | `video.publish` |
| 10 | 1:55–2:15 | Clic en **Post to TikTok**. Se ve el aviso de que puede tardar y, en **Your posts**, el estado hasta **Posted** (puedes cortar la espera) | "Nothing is posted until the user clicks. We show the status." | **`video.publish`** |
| 11 | 2:15–2:25 | La app de TikTok en el celular: el video en el perfil, con el candado de privado | "The video is on the user's profile, visible only to them." | **`video.publish`** |
| 12 | 2:25–2:45 | De regreso: **Post another video**, sube el **video 2** y clic en **Send as draft**. En **Your posts** se ve **In your TikTok inbox** | "The user can also send a video as a draft." | **`video.upload`** |
| 13 | 2:45–2:55 | En el celular: aviso en la bandeja de TikTok y el borrador abierto | "They finish and post it from the TikTok app." | **`video.upload`** |
| 14 | 2:55–3:00 | De regreso: clic en **Disconnect** y confirma | "The user can disconnect at any time." | Login Kit |

**Si no quieres entrar a TikTok en la computadora** (toma 3): usa **Connect from your phone** y escanea el QR. Graba también la pantalla del celular: ahí salen los permisos y una página de `hetnacnc.com` que dice a qué taller se vincula. Revisa que diga el nombre de tu Taller Demo y aprieta **Yes, link it**. La computadora se actualiza sola. Esta opción sólo existe para el taller de prueba.

Si algo falla durante la toma 10 o 12, no lo edites para que parezca que funcionó: arregla la causa y vuelve a grabar. Un video que quedó en **Check in TikTok** no se manda otra vez solo; revisa en la app y sube otro archivo.

## 5. Dejarlo abajo de 50 MB

```bash
ffmpeg -i grabacion.mov -vf "scale='min(1920,iw)':-2,fps=30" -c:v libx264 -preset slow \
  -b:v 1800k -maxrate 2000k -bufsize 4000k -pix_fmt yuv420p \
  -c:a aac -b:a 128k -movflags +faststart hetna-tiktok-demo.mp4
```

Con 3 minutos queda en unos 45 MB. Si dura más, baja `1800k` y `2000k` (por ejemplo, a `1200k` y `1400k` para 4 minutos), o divídelo: se aceptan hasta 5 archivos.

Antes de subirlo, míralo completo: ¿se leen los textos?, ¿se ve hetnacnc.com?, ¿sale algún dato privado?

## 6. Al terminar

Las llaves de Sandbox se pueden quitar del `.env`. La conexión de producción de HETNA no se toca en ningún momento.
