// Nodo Code "Decidir respuesta" del flujo «Prospectos HETNA - Respuestas por WhatsApp».
// Decide qué contestar a un taller que escribió por WhatsApp.
// Sólo contesta solo a prospectos de la hoja a los que ya les escribiste o llamaste.
// Si está en la hoja pero no hay nada anotado, no contesta: te avisa por Telegram.
// Lo que no entiende, no lo contesta: te lo manda a Telegram.
const NL = String.fromCharCode(10);
const m = $('Leer mensaje').first().json;
const filas = $input.all().map((i) => i.json);
const diez = (v) => {
  const d = String(v || '').replace(/[^0-9]/g, '');
  if (d.length === 10) return d;
  if (d.length === 12 && d.startsWith('52')) return d.slice(2);
  if (d.length === 13 && d.startsWith('521')) return d.slice(3);
  return '';
};
const tel = diez(m.numero);
if (!tel) return [];
const r = filas.find((f) => diez(f.whatsapp) === tel || diez(f.telefono) === tel);
if (!r) return [];
const notas = String(r.notas || '');
// Marcas de «Contacto directo» (contactos/comun.js) y de la lista vieja
const contactado = ['WhatsApp enviado el', 'Llamada contestada el', 'Llamada sin respuesta el', 'Le interesa (contacto directo) el', 'Le mandé la liga de la app el', 'Lista de llamadas'].some((x) => notas.indexOf(x) >= 0);
const est = String(r.estatus || '').toUpperCase();
const hoy = $now.setZone('America/Mexico_City');
const hoyISO = hoy.toISODate();
const esc = (v) => String(v || '').split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;');
const LIGA_CONOCER = 'https://hetnacnc.com/mx/servicios/cotizador-cnc';
const LIGA_ALTA = 'https://hetnacnc.com/mx/register?volver=%2Fapi%2Fapp%2Fentrar-cotizador';
let t = String(m.texto || '').toLowerCase();
[['á','a'],['é','e'],['í','i'],['ó','o'],['ú','u'],['ü','u']].forEach((p) => { t = t.split(p[0]).join(p[1]); });
t = ' ' + t.replace(/[^a-z0-9ñ]+/g, ' ').trim() + ' ';
const tiene = (lista) => lista.some((w) => t.indexOf(' ' + w + ' ') >= 0);
let cat = 'otro';
const yaOfrecido = notas.indexOf('Ofrecer otra herramienta') >= 0;
if (tiene(['no me escribas', 'no me escriba', 'no molestes', 'no moleste', 'baja', 'borrar mi numero', 'eliminar mi numero', 'no vuelvas', 'no vuelva', 'spam'])) cat = 'baja';
else if (tiene(['no me interesa', 'no interesa', 'no gracias', 'no estoy interesado', 'no estoy interesada', 'no lo necesito', 'no necesito', 'ahorita no'])) cat = yaOfrecido ? 'baja' : 'no_ahora';
else if (tiene(['factura', 'facturas', 'cfdi', 'facturar'])) cat = 'factura';
else if (tiene(['precio', 'precios', 'cuanto', 'costo', 'costos', 'cuesta', 'cobran', 'planes', 'plan', 'mensualidad'])) cat = 'precio';
else if (tiene(['info', 'informacion', 'como funciona', 'detalles', 'mas datos', 'de que se trata', 'que es'])) cat = 'info';
else if (tiene(['si', 'claro', 'me interesa', 'interesa', 'interesado', 'interesada', 'ok', 'va', 'dale', 'perfecto', 'sale', 'de acuerdo', 'registrarme', 'darme de alta', 'probar'])) cat = 'interesado';
if (cat === 'interesado' && tiene(['no', 'pero', 'todavia', 'despues', 'luego', 'ahorita no'])) cat = 'otro';
const RESP = {
  precio: ['Hay plan gratis con 5 cotizaciones al mes. El plan Taller cuesta $299 al mes (cotizaciones sin límite y PDF con tu logo); también hay Pro de $599 e Industrial de $1,199.', '', 'Tienes 14 días para probar todo, sin tarjeta: ' + LIGA_ALTA].join(NL),
  info: ['Claro. Aquí ves cómo funciona: ' + LIGA_CONOCER, '', 'Y aquí te das de alta (14 días gratis, sin tarjeta): ' + LIGA_ALTA, '', 'Si te atoras al configurarla, escríbeme y te ayudo.'].join(NL),
  interesado: ['¡Qué bueno! Date de alta aquí, toma 1 minuto: ' + LIGA_ALTA, '', 'Cuando entres, avísame y te ayudo a cargar tus precios para que tu primera cotización salga con tus costos.'].join(NL),
  factura: ['La factura electrónica (CFDI) dentro de la app viene próximamente; por ahora tus facturas las haces como siempre.', '', 'Puedes probar todo 14 días gratis, sin tarjeta: ' + LIGA_ALTA].join(NL),
  no_ahora: ['Entendido, gracias por responder. Te dejo algo que no cuesta nada y te puede traer trabajo:', '', 'Registra tu taller gratis en el directorio de HETNA y te llegan por correo las solicitudes de clientes que buscan lo que tú haces: https://hetnacnc.com/mx/talleres#para-talleres', '', 'Y si te gusta compartir o resolver dudas de CNC, está el foro: https://hetnacnc.com/mx/foro-cnc', '', 'No te escribo en un buen rato. ¡Éxito con tu taller!'].join(NL),
  baja: 'Entendido, gracias por tu tiempo. No te vuelvo a escribir. ¡Mucho éxito con tu taller!',
};
const marca = 'WA bot ' + hoyISO + ' ';
const yaHoy = notas.split(marca).length - 1;
const repetida = notas.indexOf(marca + cat) >= 0;
const pausado = est === 'BAJA' || est === 'REGISTRADO' || notas.indexOf('WA bot pausado') >= 0;
const responder = contactado && cat !== 'otro' && !pausado && !repetida && yaHoy < 3;
let estatus = est || String(r.estatus || '');
let proximo = String(r.proximo_contacto || '');
if (cat === 'baja') estatus = 'BAJA';
const descansa = cat === 'no_ahora' && !['REGISTRADO', 'BAJA'].includes(estatus);
if (descansa) { estatus = 'PAUSA'; proximo = hoy.plus({ days: 45 }).toISODate(); }
if (cat === 'interesado' && !['REGISTRADO', 'BAJA'].includes(estatus)) { estatus = 'RESPONDIO'; proximo = hoy.plus({ days: 2 }).toISODate(); }
if ((cat === 'precio' || cat === 'info' || cat === 'factura' || cat === 'otro') && !['REGISTRADO', 'BAJA'].includes(estatus)) estatus = 'RESPONDIO';
let nota = responder ? marca + cat : 'WA recibido ' + hoyISO + ' (' + cat + ', sin respuesta automática)';
if (descansa) nota += ' | No le interesa (contacto directo) el ' + hoyISO + ' | Ofrecer otra herramienta ' + proximo;
const QUE = { precio: 'preguntó el precio', info: 'pidió información', interesado: 'está interesado', factura: 'preguntó por factura', no_ahora: 'no le interesa por ahora (descansa 45 días y vuelve a tu lista con el directorio gratis)', baja: 'pidió que no le escribas (dado de baja)', otro: 'escribió algo que el bot no entiende' };
const aviso = [
  '💬 <b>WhatsApp de ' + esc(r.empresa || r.id) + '</b> · ' + esc(r.ciudad || ''),
  '<i>' + esc(String(m.texto || '').slice(0, 500)) + '</i>',
  '',
  responder ? '🤖 Le contesté solo (' + QUE[cat] + ').' : (cat === 'otro' ? '👉 Contéstale tú: ' + QUE[cat] + '.' : '👉 No le contesté solo (' + QUE[cat] + (contactado ? '; ya se le respondió hoy o está en pausa' : '; no tenías anotado haberle escrito') + '). Revísalo tú.'),
].join(NL);
return [{ json: {
  id: r.id,
  numero: m.numero,
  responder,
  respuesta: responder ? RESP[cat] : '',
  estatus,
  proximo_contacto: proximo,
  notas: (notas ? notas + ' | ' : '') + nota,
  aviso,
  wa: 'https://wa.me/52' + tel,
} }];
