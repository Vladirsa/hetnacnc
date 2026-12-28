# Prospectos HETNA CNC (correo automatizado)

Busca empresas del nicho CNC (talleres, proveedores, manufactureras, instructores)
en México, EE.UU. y Sudamérica, las guarda **sin duplicados** en una hoja de Google
Sheets y un flujo de n8n les escribe todos los días hasta que **se registran en
HETNA** o **se dan de baja**.

## Piezas

| Pieza | Dónde |
|---|---|
| Hoja de prospectos | Google Sheets «HETNA · Prospectos CNC» (id `1ZgZPQ4ZqsbneZpZCueNY4c1iBy0MnQJQ7Y8qb2v3KQo`) |
| Flujo de n8n | «Prospectos HETNA - Campaña de correo CNC» (`https://n8n.hetnacnc.com/workflow/KsYUdRyd9fcbmYys`) |
| Aviso de registro | `packages/api/src/subscribers/prospecto-registrado-n8n.ts` |
| Raspador (ScrapeGraphAI) | `buscar_prospectos.py` + `consultas.txt` |
| Limpieza / unión | `unir_y_limpiar.py` |
| Código de los nodos de n8n | `n8n/*.js` (plantillas de correo en `n8n/preparar_correos.js`) |

## Columnas de la hoja

`id` (dominio, llave única) · empresa · tipo · tamano · pais · region · ciudad · web ·
dominio · email · telefono · whatsapp · facebook · instagram · linkedin · youtube ·
tiktok · productos_servicios · idioma (es/en/pt) · segmento · fuente_url ·
**control:** fecha_alta · estatus · paso · ultimo_contacto · proximo_contacto · token · notas

**estatus**

| Valor | Qué pasa |
|---|---|
| `NUEVO` | Recibe el correo 1 en el siguiente envío |
| `CONTACTADO` | En secuencia (pasos 1–2) |
| `PAUSA` | Recibió el paso 3; en 60 días recibe un último aviso |
| `FINALIZADO` | Terminó la secuencia |
| `REGISTRADO` | Se dio de alta en HETNA → **no se le vuelve a escribir** |
| `BAJA` | Usó el enlace de baja → no se le vuelve a escribir |
| `RESPONDIO` | Ponlo a mano cuando alguien conteste: sale de la secuencia |
| `SIN_EMAIL` | Sólo tiene teléfono/redes: queda para WhatsApp o contacto manual |
| `REBOTE` / `ERROR` | Correo inválido o falló el envío |

## Secuencia (L-V 9:00, hora de México, 25 s entre cada correo)

**Calentamiento del remitente:** 20 correos al día hasta el 25 de noviembre de 2026;
desde el 26 de noviembre el nodo «Límite del día» sube solo a 40.

1. Presentación según el tipo:
   - **Talleres y proveedores** → vender en HETNA: publicar gratis y 1% de comisión los
     primeros meses (luego 5%) contra Mercado Libre (12.5–20.5%) y Amazon (8–20% + $600/mes).
     Aclara que **cada vendedor factura (CFDI) a su cliente**.
   - **Instructores** → publicar cursos en la Academia HETNA.
   - **Compradores / servicios** → cotizar y publicar licitaciones de fabricación.
   - **Talleres de servicio en México** (corte láser, router, plasma, maquinado, según
     `productos_servicios`) → en lugar de los correos 1 a 4 de vendedor reciben los de
     **licitaciones sin pago por contacto** (`TALLER_SERVICIO`; desde el 13 dic 2026 los
     trabajos ganados pagan 1% los primeros 3 meses y luego 5%), con liga a la
     página «<servicio> en <estado>» de su estado. Se miden con `utm_campaign=vendedor_p1l…`.
2. +4 días: seguimiento corto.
3. +6 días (día 10): último aviso (talleres fundadores) → `PAUSA`.
4. +60 días: un recordatorio final → `FINALIZADO`.

Todos los correos llevan **enlace de baja** (abre una página con el botón «Confirmar baja»; sólo al presionarlo se marca `BAJA`, así los antivirus que abren enlaces no dan de baja a nadie) y el domicilio de HETNA
(Col. Centro, Apizaco, Tlaxcala, México). Sólo se usan correos de empresa
publicados por la propia empresa; no se recolectan datos personales.

## Puesta en marcha (una vez)

1. ✅ Credencial «Google Sheets account» asignada a los 8 nodos de Google Sheets.
2. ✅ Envío con la credencial **SMTP account** (Hostinger). Esa cuenta sólo permite
   enviar como `avisos@hetnacnc.com`; las respuestas llegan a `contacto@hetnacnc.com`
   (Reply-To). Para enviar como `contacto@` crea otra credencial SMTP con ese usuario.
3. En el backend (`packages/api`, variables de entorno):
   ```
   N8N_PROSPECTOS_REGISTRO_URL=https://n8n.hetnacnc.com/webhook/hetna-prospecto-registrado
   ```
   y vuelve a desplegar.
4. ✅ Probado de punta a punta (importar, envío, baja y registro) y publicado.

## Más prospectos con ScrapeGraphAI

```bash
cd scripts/prospectos
pip install -r requirements.txt && playwright install chromium
export LLM_MODEL="openai/gpt-4o-mini"      # o groq/..., anthropic/..., ollama/llama3.1
export LLM_API_KEY="..."                   # no hace falta con ollama
source token_n8n.sh                        # contraseña del webhook (sale del .env de la API)
python buscar_prospectos.py --max-por-consulta 15 \
  --enviar https://n8n.hetnacnc.com/webhook/hetna-prospectos-importar
```

Edita `consultas.txt` para cambiar ciudades, países o tipos. El script descarta
correos que no aparecen literalmente en la página y n8n vuelve a quitar
duplicados (por dominio y por correo) antes de agregarlos a la hoja.

## Contraseña de los webhooks

Los webhooks que reciben datos (`hetna-cazador`, `hetna-cazador-talleres`,
`hetna-prospectos-importar`, `hetna-prospecto-registrado`, `cotizacion-lead`)
piden la cabecera `x-hetna-token` con `N8N_REDES_TOKEN`, el mismo valor del
`.env` de la API. Los `correr_*.sh` lo leen solos con `token_n8n.sh`; en n8n es
la credencial «Header Auth account 4». Si un envío responde 403, falta ese valor.
Las ligas de baja, opinión, clics y fichas siguen abiertas: van en correos y Telegram.

## El primer «no» no es baja

En «Contacto directo» y en «Respuestas por WhatsApp» (`n8n/respuestas_whatsapp.js`,
nodo «Decidir respuesta»), el primer «no me interesa» descansa 45 días y vuelve
una sola vez a la lista con el directorio gratis o el foro. El segundo «no», o
pedir que no le escriban, es `BAJA`. «Llamadas del día» quedó apagada: todo sale
en la lista de «Contacto directo».

## Cambiar las plantillas de correo

Edita `n8n/preparar_correos.js` y pega su contenido en el nodo
«Preparar correos del día». `n8n/generar_flujo.py` arma el flujo completo
(`n8n/flujo.sdk.js`) para el Workflow SDK de n8n si hay que recrearlo.

## Respuestas automáticas (flujo «Prospectos HETNA - Respuestas del correo»)

n8n revisa el buzón de la credencial **IMAP account** (`contacto@hetnacnc.com`,
Hostinger) cada vez que llega un correo, sin marcarlo como leído:

| Llega… | En la hoja queda | Aviso |
|---|---|---|
| Respuesta de un prospecto (mismo correo o dominio) | `RESPONDIO` | Telegram |
| Respuesta que pide no recibir más («no me interesa», «baja», «unsubscribe»…) | `BAJA` | Telegram |
| Rebote del servidor (mailer-daemon) con un correo de la hoja | `REBOTE` | Telegram |

Tú sólo supervisas en Telegram y contestas desde `contacto@hetnacnc.com`.
Código: `n8n/clasificar_respuesta.js`.

## Búsqueda automática de prospectos (ScrapeGraphAI + Groq, todas las noches)

**Buscador (18 nov 2026):** DuckDuckGo bloqueaba casi todas las búsquedas desde el
VPS (`DDGSException`).

**Desde dic 2026 el buscador principal es Tavily.** Brave dejó de dar búsquedas
gratis (respondía `402 CREDIT_EXHAUSTED`) y la API de Google para buscar en toda la
web ya no acepta clientes nuevos. `buscar_web()` prueba en este orden:

1. **Tavily**, si en `.env` hay `TAVILY_API_KEY=tvly-...`. El plan gratis da 1,000
   créditos al mes, sin tarjeta: https://app.tavily.com. Cada búsqueda gasta 1 crédito.
2. **Brave**, si hay `BRAVE_API_KEY=` y le queda saldo.
3. Los motores gratis de `ddgs` (auto, Bing, Brave, Mojeek, Yahoo), que casi siempre
   fallan desde el VPS.

Para no quedarse sin créditos a medio mes, se cuentan las búsquedas en
`datos/tavily_uso.json`. Los cazadores (solicitudes y talleres) pueden usar hasta
`TAVILY_TOPE_MES` (950 por defecto). El scraper nocturno y los precios sólo pueden usar
hasta `TAVILY_TOPE_BAJA` (450 por defecto), para que siempre quede cupo para los
cazadores (los cazadores ponen solos `TAVILY_PRIORIDAD=alta`; no la pongas en `.env`).
Si se llega al tope, Tavily responde 401, 432 o 433, o no contesta en 3 búsquedas
seguidas, se deja de usar en esa corrida. En los cazadores el aviso llega a Telegram; en
la búsqueda nocturna y los precios sólo queda en su log.

**Que corra sola:** revisa con `crontab -l | grep prospectos`. Si no sale nada, instálala:
`( crontab -l 2>/dev/null; echo "30 2 * * * $HOME/hetnacnc/scripts/prospectos/correr_diario.sh" ) | crontab -`

`plan_busqueda.json` tiene 1,447 búsquedas (segmentos × ciudades de México, EE.UU.,
Sudamérica y Brasil), incluidos carpinterías con router, rotulistas, grabado láser,
herrerías con plasma, impresión 3D y torno, y desde el 18 nov 2026 **compradores**
(mueblerías, arquitectos e interioristas, constructoras, exhibidores y stands,
mantenimiento industrial y fabricantes de maquinaria), que reciben el correo de
comprador con ejemplos de su giro (`ejemplosComprador` en `n8n/preparar_correos.js`). Por cada búsqueda en español o portugués
también busca **perfiles de negocio en Instagram y Facebook**: no entra a esas redes
(piden sesión y sus reglas lo prohíben), sólo lee lo que el buscador muestra del perfil
y lo guarda únicamente si el negocio publica ahí su correo o teléfono (id `ig-usuario`
o `fb-pagina`). Nunca se manda mensaje por la red. LinkedIn no se busca: no muestra
contactos sin sesión y prohíbe la extracción; los LinkedIn que aparecen en los sitios
web de las empresas sí se guardan. Para apagar las redes: `REDES_SOCIALES=0` en `.env`.

Lo nuevo se manda a n8n directo en el servidor (`http://127.0.0.1:5678`), sin pasar por
Cloudflare (que bloqueaba el envío con 403). Cada noche se corren las siguientes `TANDA` (15 por defecto);
al terminar todas, empieza otra vuelta y los sitios ya vistos se saltan. Lo nuevo
se manda al webhook «Importar prospectos», que sólo agrega lo que no esté en la hoja.

Instalación en el servidor (una sola vez):

```bash
cd ~/hetnacnc && bash scripts/prospectos/instalar_servidor.sh
nano scripts/prospectos/.env        # pega tu llave de Groq en LLM_API_KEY
scripts/prospectos/correr_diario.sh && tail -n 40 scripts/prospectos/datos/busqueda.log
```

`.env`, `.venv/` y `datos/` no se suben a git (el despliegue sigue limpio).

## WhatsApp (pendiente)

Número que se usará: **+52 221 707 6014**. Las empresas con estatus `SIN_EMAIL`
(sólo teléfono/WhatsApp) quedan para esa campaña cuando se conecte el sistema de
WhatsApp.

## Resumen semanal (flujo «Prospectos HETNA - Resumen semanal»)

Cada lunes a las 8:30 (hora de México) llega a Telegram: correos enviados, leads
nuevos, quién respondió, quién se registró, bajas, rebotes y cuántas empresas
faltan por contactar. Código: `n8n/resumen_semanal.js`. Para pedirlo en cualquier
momento: `POST https://n8n.hetnacnc.com/webhook/hetna-prospectos-resumen`.

## Lista de llamadas

Las empresas con estatus `SIN_EMAIL` (sólo teléfono) están en la hoja de Google
«HETNA · Lista de llamadas (prospectos sin correo)», ordenadas por país y estado,
con un guion corto por tipo de empresa y columnas para anotar el resultado.

## Directorio de talleres (perfiles no reclamados)

Las empresas de la hoja aparecen en la tienda como **perfiles no reclamados**:
en el mapa de `/talleres` («Empresas por unirse», sólo números por estado), en
`/talleres/directorio` y cada una en `/talleres/directorio/<dominio-con-guiones>`.
Sólo se publican datos de empresa (nombre, tipo, ciudad, servicios); nunca correo
ni teléfono. Por ahora sólo México.

Flujo de n8n «HETNA - Directorio de talleres (perfiles no reclamados)»
(`https://n8n.hetnacnc.com/workflow/ycE6PPtdz25dc3HB`, código en `n8n/directorio/`):

| Webhook | Qué hace |
|---|---|
| `GET hetna-directorio` | Lista pública que lee la tienda (caché de 1 h). Fuera: `BAJA`, `REGISTRADO`, compradores, filas con «Descartado» en notas y las que tengan `NO` en la columna **publicar** (agrégala a la hoja si quieres ocultar alguna a mano). |
| `POST hetna-directorio-interes` | Un cliente pidió cotización desde un perfil. La solicitud va **abierta** a los talleres registrados (el cliente nunca se queda sin respuesta) y a la empresa le llega «Solicitud de cotización en tu zona» con qué y dónde, **sin datos del cliente**, invitándola a reclamar su perfil. Máximo 1 aviso por empresa cada 7 días y 25 al día. Si no tiene correo, te llega por Telegram para que le llames. Queda anotado en `notas`. |
| `POST hetna-directorio-quitar` | Botón «Quitar este perfil»: manda a la empresa su enlace de baja para que lo confirme ella misma (nadie puede quitar el perfil de otro). |

Al registrarse, el aviso de registro marca la fila `REGISTRADO` y el perfil no
reclamado desaparece: queda sólo su perfil real de HETNA.
Para recrear el flujo: `python3 n8n/directorio/generar_flujo.py` → `n8n/directorio/flujo.sdk.js`.

## Aviso de clic (Telegram)

Las ligas de los correos y las de los WhatsApp de «Invitar talleres con un trabajo real» llevan `&e=<id de la fila>` (se agrega en el nodo «Enviar
correo» del flujo de la campaña, sin tocar las plantillas). Cuando alguien abre una
liga, la tienda (`apps/storefront/src/components/hetna/RastreoCorreo.tsx` →
`/api/app/clic-correo`) avisa al webhook `hetna-prospecto-clic` del flujo
«HETNA - Directorio de talleres» (código: `n8n/directorio/clic.js`):

- Te llega a Telegram «👀 Empresa abrió tu correo y está viendo …» con su teléfono
  y correo, para llamarle mientras tiene la página abierta.
- Queda anotado en `notas` («Abrió una liga del correo el …» o «Abrió una liga de WhatsApp el …»). Un aviso por empresa, canal y día.
- No cuentan los robots de antivirus que abren ligas (sólo navegadores reales).

Si regeneras el flujo de la campaña con `generar_flujo.py`, vuelve a agregar en
«Enviar correo» el `split('utm_source=correo&').join('utm_source=correo&e=' + encodeURIComponent($json.id) + '&')`.

## Invitar talleres con un trabajo real (flujo «HETNA - Invitar talleres con un trabajo real»)

L-V 11:10 (hora de México). En la semana del 16 dic 2026 salieron 142 correos que hablaban de la
plataforma y llegó 1 registro, mientras 3 solicitudes de clientes seguían sin propuestas. Este flujo
manda el trabajo: toma los abiertos de `hetnacnc.com/api/taller/trabajos-abiertos` con menos de 3
propuestas y más de 36 h por delante, y busca en la hoja talleres de ese servicio en el mismo estado,
luego en los vecinos, y en el resto del país **sólo si el cliente contestó que acepta envío**.

- **Correo**: máx. 10 al día, 5 por trabajo al día y 20 por trabajo en total. Lleva servicio, material,
  lugar, propuestas y fecha de cierre (lo que ya se ve sin cuenta), nunca datos del cliente. Dice que
  la primera propuesta no pide tarjeta (sí aceptar los términos). Trae la liga de baja.
- **Telegram**: máx. 5 talleres cercanos con sólo teléfono, con el WhatsApp escrito y su ficha.
- **Descansos**: 14 días entre invitaciones, 4 tras otro correo, 7 tras un WhatsApp o llamada; el mismo
  trabajo nunca dos veces. No escribe a BAJA, REGISTRADO, RESPONDIO, REBOTE ni a quien dijo que no.
- **En la hoja** anota `Invitado con trabajo real el AAAA-MM-DD (HET-000NN, correo)` o `En lista con
  trabajo real el …`. A los NUEVO los pasa a CONTACTADO paso 1: la campaña no les repite el primer correo.
- **Ejecutarlo a mano sólo simula**: no manda ni anota nada y deja los conteos en «Resultado de la simulación».

Código en `n8n/invitaciones/`: `invitar.js` (a quién y qué), `flujo.template.js` (los nodos) y
`generar_flujo.py`, que arma `flujo.sdk.js` y `nodo.js` (lo que se pega en n8n). Prueba:
`packages/api/src/lib/__tests__/invitar-talleres-n8n.unit.spec.ts`.

## Pruebas A/B/C, novedades mensuales y encuesta (19 nov 2026)

- **Versiones de correo:** en español, el correo 1 de talleres tiene 3 versiones (A: comisión 1% los primeros meses, luego 5%, contra
  Mercado Libre/Amazon; B: "clientes que buscan talleres en tu ciudad" + Taller fundador; C: correo corto y
  personal de Vladimir), el correo 2 de talleres 2 versiones (A: cuánto les queda de cada venta; B: Cotizador
  CNC 14 días gratis) y el correo 1 de compradores 2 versiones (A: ejemplos de su giro; B: corto y personal).
  A cada empresa le toca siempre la misma versión (según su `id`) y la liga lleva la versión en
  `utm_campaign` (`vendedor_p1b`, `comprador_p1a`…). Los clics se anotan en `notas` con esa versión
  ("Abrió una liga del correo el … (/mx/talleres/unete, vendedor_p1b)") y en Google Analytics se ven por campaña.
- **Seguimiento sin fin:** después del correo 4, una **novedad al mes** (paso 5, 6, … rotando 3 textos por
  segmento) hasta que se registre, responda o pida su baja. Todos llevan la liga de baja. Los `FINALIZADO`
  de antes entran a las novedades 30 días después de su último correo.
- **Encuesta "¿por qué no se registran?"** desde el correo 3 (en español): 7 respuestas de un clic que abren
  una página para confirmar y dejar un comentario (flujo n8n «Prospectos HETNA - Opinión», webhook
  `hetna-prospectos-opinion`; código en `n8n/opinion_pagina.js` y `n8n/opinion_registrar.js`). La opinión se
  anota en `notas` ("Opinión AAAA-MM-DD: …"), "No me interesa" da de baja, "Ahorita no tengo tiempo" pospone
  60 días y "No entiendo cómo funciona" / "No conozco la plataforma" llegan por Telegram con 🔥 para escribirles.


## Agente «Cazador de solicitudes»

Busca en la web pública (última semana) gente y empresas de México que **piden**
un servicio CNC («busco quien me corte…», «se solicita proveedor de maquinados»,
licitaciones) y las manda al flujo de n8n «Agente HETNA - Cazador de solicitudes»
(webhook `hetna-cazador`).

- La IA (la misma llave de Groq) descarta talleres que ofrecen, anuncios,
  tutoriales y bolsas de trabajo; sólo pasa solicitudes reales (calificación 3/5 o más).
- **Empresas con correo público en esa página** → entran a la hoja como «Cliente
  comprador», segmento `solicitud`: la campaña les manda primero (antes que los
  demás) un correo que habla de lo que pidieron, con la cotización ya llena y liga de baja.
- **Personas** → no se les escribe en frío: te llega a Telegram la publicación,
  la respuesta lista para pegar y la liga a /cotizar ya llena (`utm_source=cazador`).

Instalar en el servidor (una vez), corre cada día a las 7:40:

```bash
( crontab -l 2>/dev/null | grep -v correr_cazador.sh ; echo "40 7 * * * $HOME/hetnacnc/scripts/prospectos/correr_cazador.sh" ) | crontab -
```

Probar sin mandar nada: `.venv/bin/python cazar_solicitudes.py --probar --tanda 3`

## Agente «Cazador de talleres»

El gemelo del Cazador de solicitudes, pero del lado de los talleres: busca en la web
pública (último mes) **talleres CNC de México con señales de querer más clientes** y
los manda al flujo de n8n «Agente HETNA - Cazador de talleres» (webhook
`hetna-cazador-talleres`, `https://n8n.hetnacnc.com/workflow/7QzGbR7PRzL5qP7y`).
Método adaptado de *first-customer-finder* (licencia MIT).

- **Cinco tipos de señal:** demanda (contratan vendedor de corte láser/CNC), dolor
  (preguntan cómo conseguir clientes), parche (anuncian su servicio), cambio (buscan
  dejar Mercado Libre por comisiones) y momento (abren, crecen, compran máquina).
- **Calificación 0–100** = dolor/5×25 + encaje/5×25 + momento/5×20 + contacto/5×15 +
  evidencia/5×15. Menos de 50 no pasa. La IA (la misma llave de Groq) da los puntos y
  la frase literal que los prueba.
- **Telegram:** cada taller con su prueba, por qué ahora y un primer mensaje en voz de
  Vladímir (de usted, máx. 90 palabras, sin ligas; al taller le ofrece recibir
  solicitudes, a la planta conseguirle cotizaciones). **Nunca se manda solo**: tú decides.
- **Talleres con correo de empresa publicado** → entran a la hoja como tipo `Taller`,
  segmento `senal`; la campaña les manda los correos de talleres de servicio, con liga
  de baja. Sólo si el correo es del dominio del propio taller (su web, o la página
  fuente cuando no es bolsa de trabajo, foro o marketplace). Correos gratuitos
  (gmail, hotmail…) y el resto van sólo a Telegram.
- **Plantas grandes → posibles clientes:** si la página es de una planta, fábrica o
  maquiladora grande (nueva planta, inversión en millones, nota de periódico), la IA la
  marca `es_planta` en vez de taller. Llega en su propia sección de Telegram. Si publica
  un correo **en su propio dominio** (no el del periódico de la nota), entra a la hoja
  como tipo `Cliente comprador`, segmento `planta`, y recibe los correos de compradores
  (refacciones y piezas maquinadas); si no, Telegram trae un mensaje para que tú le
  escribas a compras o mantenimiento. Al cambiar esto, actualiza primero los nodos de
  n8n y después el script: el flujo viejo ignora `plantas`.
- No repite talleres: guarda nombre y dominio de los ya avisados en
  `datos/talleres_senales.jsonl`. `--probar` no marca nada ni mueve la rotación.
- Sólo fuentes públicas; se saltan Facebook, Instagram y TikTok (no se pueden leer sin
  sesión) y directorios de marketplaces.

Instalar en el servidor (una vez), corre lunes, miércoles y viernes a las 7:55:

```bash
( crontab -l 2>/dev/null | grep -v correr_cazador_talleres.sh ; echo "55 7 * * 1,3,5 $HOME/hetnacnc/scripts/prospectos/correr_cazador_talleres.sh" ) | crontab -
```

Probar sin mandar nada: `.venv/bin/python cazar_talleres.py --probar --tanda 3`

Código de los nodos: `n8n/cazador_talleres/*.js`.

## Agente «Monitor de precios de materiales»

Lunes y jueves mide el precio público (páginas de producto de tiendas y
distribuidores de México) de 47 materiales: MDF, triplay, melamina, acrílico, PVC
espumado, ACM, policarbonato, lámina negra, galvanizada e inoxidable, aluminio,
filamentos y resina. n8n además los guarda en la base de la plataforma
(`POST /admin/hetna-materiales/importar`, `lib/materiales-precios.ts`): de ahí salen la
pestaña «Precios de materiales» de los talleres y el costo de material del precio
al instante de /cotizar. Saca la
mediana, mínimo y máximo y lo manda al flujo «Agente HETNA - Monitor de precios de
materiales» (webhook `hetna-precios`), que guarda el historial en la tabla
`precios_materiales` de n8n y te manda a Telegram los cambios de 5% o más.

```bash
( crontab -l 2>/dev/null | grep -v correr_precios.sh ; echo "50 6 * * 1,4 $HOME/hetnacnc/scripts/prospectos/correr_precios.sh" ) | crontab -
```

Probar un material: `.venv/bin/python precios_materiales.py --probar --solo mdf_15`
