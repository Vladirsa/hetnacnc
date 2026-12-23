import { workflow, node, trigger, sticky, ifElse, expr } from '@n8n/workflow-sdk';

// Generado por scripts/prospectos/n8n/invitaciones/generar_flujo.py — no editar a mano.
const HOJA = { __rl: true, mode: 'id', value: '1ZgZPQ4ZqsbneZpZCueNY4c1iBy0MnQJQ7Y8qb2v3KQo', cachedResultName: 'HETNA · Prospectos CNC' };
const PESTANA = { __rl: true, mode: 'list', value: 480734981, cachedResultName: 'Untitled' };
const GSHEETS = { googleSheetsOAuth2Api: { id: 'NVIJb4C1M9pp6Pp5', name: 'Google Sheets account' } };
const SMTP = { smtp: { id: '6IssBAMil5xjjgPf', name: 'SMTP account' } };
const TELEGRAM = { telegramApi: { id: 'bEA8sRVfpQBpl4py', name: 'Telegram account' } };
const C_id = { id: 'id', displayName: 'id', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_estatus = { id: 'estatus', displayName: 'estatus', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_paso = { id: 'paso', displayName: 'paso', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_ultimo = { id: 'ultimo_contacto', displayName: 'ultimo_contacto', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_proximo = { id: 'proximo_contacto', displayName: 'proximo_contacto', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };
const C_notas = { id: 'notas', displayName: 'notas', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true };

const diario = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.2,
  config: {
    name: 'L-V 11:10 (hora de México)',
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '10 11 * * 1-5' }] } },
  },
});

const deVerdad = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Envío de verdad', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: 'return [{ json: { simular: false } }];' } },
});

// A mano sólo simula: no manda correos ni Telegram ni toca la hoja
const aMano = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Simular a mano (no manda nada)' } });
const simulacion = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Simulación', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: 'return [{ json: { simular: true } }];' } },
});

const modo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: '¿Es simulación?', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: 'return [{ json: { simular: $input.first().json.simular !== false } }];' } },
});

const trabajos = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Trabajos abiertos',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    parameters: {
      method: 'GET',
      url: expr('{{ $env.STOREFRONT_URL || "https://hetnacnc.com" }}/api/taller/trabajos-abiertos'),
      options: { timeout: 30000 },
    },
  },
});

const leer = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Leer prospectos',
    executeOnce: true,
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 5000,
    parameters: { resource: 'sheet', operation: 'read', authentication: 'oAuth2', documentId: HOJA, sheetName: PESTANA },
    credentials: GSHEETS,
  },
});

const elegir = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Elegir a quién invitar', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: __JS_INVITAR__ } },
});

const enviar = ifElse({
  version: 2.2,
  config: {
    name: '¿Mandar de verdad?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [
          { leftValue: expr('{{ $json.simular }}'), operator: { type: 'boolean', operation: 'false', singleValue: true } },
          { leftValue: expr('{{ $json.hay }}'), operator: { type: 'boolean', operation: 'true', singleValue: true } },
        ],
        combinator: 'and',
      },
      options: {},
    },
  },
});

const resultado = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Resultado de la simulación', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: 'return [{ json: $input.first().json.resumen }];' } },
});

// Rama de correos: primero se anota en la hoja y luego se manda. Si algo falla a la
// mitad, un taller se queda sin invitación, pero nunca la recibe dos veces.
const separarCorreos = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Un renglón por correo', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: 'return $input.first().json.correos.map((c) => ({ json: c }));' } },
});
const anotarCorreo = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Anotar invitación',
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
          paso: expr('{{ $json.paso }}'),
          ultimo_contacto: expr('{{ $json.ultimo_contacto }}'),
          proximo_contacto: expr('{{ $json.proximo_contacto }}'),
          notas: expr('{{ $json.notas }}'),
        },
        schema: [C_id, C_estatus, C_paso, C_ultimo, C_proximo, C_notas],
      },
      options: {},
    },
    credentials: GSHEETS,
  },
});
const correo = node({
  type: 'n8n-nodes-base.emailSend',
  version: 2.1,
  config: {
    name: 'Correo con el trabajo',
    onError: 'continueRegularOutput',
    parameters: {
      operation: 'send',
      fromEmail: 'Vladimir de HETNA CNC <avisos@hetnacnc.com>',
      toEmail: expr("{{ $('Un renglón por correo').item.json.email }}"),
      subject: expr("{{ $('Un renglón por correo').item.json.asunto }}"),
      emailFormat: 'both',
      text: expr("{{ $('Un renglón por correo').item.json.texto }}"),
      html: expr("{{ $('Un renglón por correo').item.json.html }}"),
      options: { appendAttribution: false, replyTo: 'contacto@hetnacnc.com' },
    },
    credentials: SMTP,
  },
});

const telegram = node({
  type: 'n8n-nodes-base.telegram',
  version: 1.2,
  config: {
    name: 'Telegram: lista con WhatsApp listo',
    onError: 'continueRegularOutput',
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
const separarLista = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: { name: 'Un renglón por teléfono', parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return $('Elegir a quién invitar').first().json.anotar.map((a) => ({ json: a }));" } },
});
const anotarLista = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Anotar que salió en la lista',
    parameters: {
      resource: 'sheet',
      operation: 'update',
      authentication: 'oAuth2',
      documentId: HOJA,
      sheetName: PESTANA,
      columns: {
        mappingMode: 'defineBelow',
        matchingColumns: ['id'],
        value: { id: expr('{{ $json.id }}'), notas: expr('{{ $json.notas }}') },
        schema: [C_id, C_notas],
      },
      options: {},
    },
    credentials: GSHEETS,
  },
});

const nota = sticky(
  '## Invitar talleres con un trabajo real\n' +
  'Cada día hábil toma los trabajos abiertos de hetnacnc.com/mx/trabajos con menos de 3 propuestas y busca en la hoja talleres de ese servicio en el estado, luego vecinos.\n\n' +
  '- **Correo**: máx. 10 al día, 5 por trabajo; una empresa no recibe otra invitación en 14 días.\n' +
  '- **Telegram**: máx. 5 talleres con sólo teléfono, con el WhatsApp ya escrito.\n' +
  '- **A mano sólo simula**: no manda ni anota nada.\n\n' +
  'Código: scripts/prospectos/n8n/invitaciones',
  [diario, trabajos, leer, elegir],
  { color: 4 }
);

export default workflow('hetna-invitar-trabajo-real', 'HETNA - Invitar talleres con un trabajo real')
  .add(diario)
  .to(deVerdad)
  .to(modo)
  .add(aMano)
  .to(simulacion)
  .to(modo)
  .add(modo)
  .to(trabajos)
  .to(leer)
  .to(elegir)
  .to(enviar
    .onTrue([separarCorreos.to(anotarCorreo.to(correo)), telegram.to(separarLista.to(anotarLista))])
    .onFalse(resultado))
  .add(nota);
