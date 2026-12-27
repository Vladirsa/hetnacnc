import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

// Generado por scripts/prospectos/n8n/contactos/generar_flujo.py — no editar a mano;
// cambia los archivos de esa carpeta y vuelve a generar.
// Flujo «Prospectos HETNA - Contacto directo (WhatsApp y llamadas)».

const HOJA = { __rl: true, mode: 'id', value: '1ZgZPQ4ZqsbneZpZCueNY4c1iBy0MnQJQ7Y8qb2v3KQo', cachedResultName: 'HETNA · Prospectos CNC' };
const PESTANA = { __rl: true, mode: 'list', value: 480734981, cachedResultName: 'Untitled' };
const GSHEETS = { googleSheetsOAuth2Api: { id: 'NVIJb4C1M9pp6Pp5', name: 'Google Sheets account' } };
const TELEGRAM = { telegramApi: { id: 'bEA8sRVfpQBpl4py', name: 'Telegram account' } };
const C_id = { id: 'id', displayName: 'id', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_proximo = { id: 'proximo_contacto', displayName: 'proximo_contacto', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_estatus = { id: 'estatus', displayName: 'estatus', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_notas = { id: 'notas', displayName: 'notas', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };

const JS_LISTA = __JS_LISTA__;
const JS_RESOLVER = __JS_RESOLVER__;

// ───────── 1) Lista del día por Telegram ─────────
const diario = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.2,
  config: {
    name: 'L-V 9:20 (hora de México)',
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '20 9 * * 1-5' }] } },
  },
});

const pedirAhora = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.1,
  config: {
    name: 'Pedir la lista ahora',
    parameters: { httpMethod: 'POST', path: 'hetna-contactos-hoy', authentication: 'headerAuth', responseMode: 'onReceived', options: {} },
  },
});

const leerHoja = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Leer prospectos',
    executeOnce: true,
    parameters: { resource: 'sheet', operation: 'read', authentication: 'oAuth2', documentId: HOJA, sheetName: PESTANA },
    credentials: GSHEETS,
  },
});

const header = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Header de acceso',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { authHeader: 'Basic ' + Buffer.from($env.MEDUSA_ADMIN_SECRET_KEY + ':').toString('base64') } }];" },
  },
});

// Talleres de la app (plan, días de prueba, cotizaciones): para la llamada del día 3 y del día 10.
// Si la tienda no responde, la lista sale igual sin esa parte.
const pedirApp = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Pedir talleres de la app',
    executeOnce: true,
    onError: 'continueRegularOutput',
    retryOnFail: true,
    maxTries: 2,
    waitBetweenTries: 3000,
    parameters: {
      method: 'GET',
      url: expr('{{ $env.MEDUSA_BACKEND_URL }}/admin/hetna-cotizador'),
      sendHeaders: true,
      headerParameters: { parameters: [{ name: 'Authorization', value: expr("{{ $('Header de acceso').first().json.authHeader }}") }] },
      options: { timeout: 120000 },
    },
  },
});

const armar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Armar lista del día',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: JS_LISTA },
  },
});

const mandar = node({
  type: 'n8n-nodes-base.telegram',
  version: 1.2,
  config: {
    name: 'Mandar a Telegram',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 2000,
    parameters: {
      resource: 'message',
      operation: 'sendMessage',
      chatId: expr('{{ $env.TELEGRAM_ADMIN_CHAT_ID }}'),
      text: expr('{{ $json.texto }}'),
      additionalFields: { appendAttribution: false, parse_mode: 'HTML', disable_web_page_preview: true },
    },
    credentials: TELEGRAM,
  },
});

// ───────── 2) Ficha de cada taller y anotar el resultado ─────────
const abrirFicha = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.1,
  config: {
    name: 'Abrir ficha',
    parameters: { httpMethod: 'GET', path: 'hetna-contacto', responseMode: 'responseNode', options: { ignoreBots: true } },
  },
});

const anotarResultado = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.1,
  config: {
    name: 'Anotar resultado',
    parameters: { httpMethod: 'POST', path: 'hetna-contacto', responseMode: 'responseNode', options: {} },
  },
});

// Sólo la fila de ese id. alwaysOutputData: si no existe, «Resolver» responde 404
// (sin esto el webhook se quedaría esperando).
const leerFila = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Leer la fila',
    alwaysOutputData: true,
    parameters: {
      resource: 'sheet',
      operation: 'read',
      authentication: 'oAuth2',
      documentId: HOJA,
      sheetName: PESTANA,
      filtersUI: { values: [{ lookupColumn: 'id', lookupValue: expr("{{ $json.query.id || $json.body.id || 'sin-id' }}") }] },
      options: {},
    },
    credentials: GSHEETS,
  },
});

const resolver = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Resolver',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: JS_RESOLVER },
  },
});

const hayQueAnotar = ifElse({
  version: 2.2,
  config: {
    name: '¿Hay que anotar?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr('{{ $json.anotar }}'), operator: { type: 'boolean', operation: 'true', singleValue: true }, rightValue: '' }],
        combinator: 'and',
      },
    },
  },
});

const anotarHoja = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Anotar en la hoja',
    parameters: {
      resource: 'sheet',
      operation: 'update',
      authentication: 'oAuth2',
      documentId: HOJA,
      sheetName: PESTANA,
      columns: {
        mappingMode: 'defineBelow',
        matchingColumns: ['id'],
        value: {
          id: expr('{{ $json.id }}'),
          estatus: expr('{{ $json.estatus }}'),
          proximo_contacto: expr('{{ $json.proximo }}'),
          notas: expr('{{ $json.notas }}'),
        },
        schema: [C_id, C_estatus, C_proximo, C_notas],
      },
      options: {},
    },
    credentials: GSHEETS,
  },
});

// Responde lo que armó «Resolver» (la hoja devuelve sus propios datos, por eso no se usa $json)
const responder = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Responder',
    parameters: {
      respondWith: 'text',
      responseBody: expr("{{ $('Resolver').first().json.cuerpo }}"),
      options: {
        responseCode: expr("{{ $('Resolver').first().json.status }}"),
        responseHeaders: { entries: [{ name: 'Content-Type', value: expr("{{ $('Resolver').first().json.tipo }}") }, { name: 'Cache-Control', value: 'no-store' }, { name: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      },
    },
  },
});

export default workflow('contacto-directo', 'Prospectos HETNA - Contacto directo (WhatsApp y llamadas)')
  .add(diario)
  .to(leerHoja)
  .to(header)
  .to(pedirApp)
  .to(armar)
  .to(mandar)
  .add(pedirAhora)
  .to(leerHoja)
  .add(abrirFicha)
  .to(leerFila)
  .to(resolver)
  .to(hayQueAnotar.onTrue(anotarHoja.to(responder)).onFalse(responder))
  .add(anotarResultado)
  .to(leerFila);
