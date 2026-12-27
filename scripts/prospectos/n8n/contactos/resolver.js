// Nodo Code "Resolver" (Run Once for All Items). Siempre sale 1 item:
//   { status, tipo, cuerpo, anotar, id, notas, estatus, proximo }
// GET  /webhook/hetna-contacto?id=&t=        -> la ficha (página)
// GET  /webhook/hetna-contacto?id=&t=&r=wa   -> anota "WhatsApp enviado" (liga ✅ del Telegram)
// POST /webhook/hetna-contacto {id,t,r,nota} -> anota el resultado (botones de la ficha)
// La liga va firmada (firma(id)); sin firma válida responde 404 y no dice si el id existe.
// PAGINA (ficha.html) la pega generar_flujo.py antes de este código.
const HTML = 'text/html; charset=utf-8';
const JSON_T = 'application/json; charset=utf-8';
const esGet = $('Abrir ficha').isExecuted;
const pet = esGet ? $('Abrir ficha').first().json : $('Anotar resultado').first().json;
const q = (esGet ? pet.query : pet.body) || {};
const id = String(q.id || '').trim();
const t = String(q.t || '').trim();
const res = String(q.r || '').trim();

const pagina = (titulo, texto, extra) =>
  '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">' +
  '<title>' + esc(titulo) + ' · HETNA</title><body style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:48px auto;padding:0 20px;color:#142033">' +
  '<h1 style="font-size:22px">' + esc(titulo) + '</h1><p style="font-size:16px;line-height:1.5">' + esc(texto) + '</p>' + (extra || '') + '</body></html>';
const sale = (o) => [{ json: Object.assign({ status: 200, tipo: HTML, cuerpo: '', anotar: false, id: '', notas: '', estatus: '', proximo: '' }, o) }];
const error = (status, mensaje) =>
  sale({ status, tipo: esGet ? HTML : JSON_T, cuerpo: esGet ? pagina('Liga no válida', mensaje) : JSON.stringify({ ok: false, error: mensaje }) });

const r = $input.all().map((i) => i.json).filter((x) => x && id && String(x.id || '') === id)[0];
if (!id || !t || t !== firma(id) || !r) return error(404, 'Esta liga no es válida o ya no existe. Abre la ficha desde tu lista de Telegram.');

const notasDe = (texto) => String(texto || '').split(' | ').map((x) => x.trim()).filter(Boolean);
const limpio = (v, max) => String(v || '').replace(/[|<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ── Anotar un resultado ──
function anotacion(resultado) {
  const marca = MARCAS[resultado];
  if (!marca) return { error: 'Resultado desconocido.' };
  const texto = marca + ' ' + HOY;
  const nota = limpio(q.nota, 200);
  const actuales = notasDe(r.notas);
  // La misma marca del mismo día no se repite (dos toques al botón)
  const yaEsta = actuales.some((n) => n.indexOf(texto) === 0);
  const nuevas = yaEsta ? actuales : actuales.concat(texto + (nota ? ': ' + nota : ''));
  let proximo = String(r.proximo_contacto || '').slice(0, 10);
  let estatus = String(r.estatus || '').trim() || 'NUEVO';
  // Sólo "no contactar" corta también los correos (BAJA); lo demás no toca el estatus
  if (resultado === 'no_contactar' && estatus.toUpperCase() !== 'REGISTRADO') estatus = 'BAJA';
  // Primer «no»: descansa 45 días (tampoco le llegan correos). Segundo «no»: baja.
  if (resultado === 'no_interesa' && !yaEsta && ['REGISTRADO', 'BAJA'].indexOf(estatus.toUpperCase()) < 0) {
    if (tiene(r.notas, MARCA_OTRA)) estatus = 'BAJA';
    else {
      proximo = masDias(DESCANSO);
      nuevas.push(MARCA_OTRA + ' ' + proximo);
      if (['NUEVO', 'RESPONDIO'].indexOf(estatus.toUpperCase()) >= 0) estatus = 'PAUSA';
    }
  }
  return { texto, notas: nuevas, estatus, proximo };
}

if (!esGet || res) {
  // Por GET sólo se acepta la liga rápida ✅ "Ya le escribí"
  if (esGet && res !== 'wa') return error(400, 'Esta liga sólo sirve para anotar un WhatsApp enviado.');
  const a = anotacion(res);
  if (a.error) return error(400, a.error);
  const cuerpo = esGet
    ? pagina('✓ Anotado', a.texto + ' · ' + String(r.empresa || ''), '<p><a href="' + esc(ligaFicha(id)) + '" style="color:#A84303;font-weight:600">Abrir la ficha completa</a></p><p style="color:#6B675C;font-size:14px">Ya puedes cerrar esta pestaña.</p>')
    : JSON.stringify({ ok: true, marca: a.texto, notas: a.notas });
  return sale({ tipo: esGet ? HTML : JSON_T, cuerpo, anotar: true, id, notas: a.notas.join(' | '), estatus: a.estatus, proximo: a.proximo });
}

// ── La ficha ──
const num = numeroMx(r.whatsapp) || numeroMx(r.telefono);
const est = String(r.estatus || 'NUEVO').trim().toUpperCase();
const clic = clicCorreo(r.notas);
const chips = [];
if (est === 'SIN_EMAIL') chips.push('Sólo teléfono');
if (est === 'CONTACTADO' || est === 'PAUSA' || est === 'FINALIZADO') chips.push('Ya le llegó tu correo');
if (est === 'RESPONDIO') chips.push('Respondió tu correo');
if (est === 'REGISTRADO') chips.push('Registrado en HETNA');
if (est === 'BAJA') chips.push('Pidió no recibir correos');
if (clic) chips.push('Abrió tu correo el ' + corta(clic));
const m = mensajes(r);
chips.unshift('Ofrécele: ' + m.nombrePerfil);
const url = (v) => {
  const s = String(v || '').trim();
  if (!s) return '';
  const u = /^https?:\/\//i.test(s) ? s : 'https://' + s;
  return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
};
const ligas = [['Sitio web', r.web], ['Facebook', r.facebook], ['Instagram', r.instagram], ['LinkedIn', r.linkedin], ['YouTube', r.youtube], ['TikTok', r.tiktok]]
  .map((x) => ({ nombre: x[0], url: url(x[1]) }))
  .filter((x) => x.url);
const datos = {
  id,
  t,
  empresa: String(r.empresa || id),
  corto: nombreCorto(r.empresa) || String(r.empresa || id),
  tipo: String(r.tipo || ''),
  lugar: [r.ciudad, r.region].filter(Boolean).join(', '),
  chips,
  numero: num,
  telefono: bonito(num),
  telefono_crudo: [r.telefono, r.whatsapp].filter(Boolean).join(' / '),
  servicios: limpio(r.productos_servicios, 600),
  ligas,
  notas: notasDe(r.notas),
  mensajes: m,
};
const b64 = Buffer.from(JSON.stringify(datos), 'utf8').toString('base64');
return sale({ cuerpo: PAGINA.replace('__DATA_PLACEHOLDER__', b64) });
