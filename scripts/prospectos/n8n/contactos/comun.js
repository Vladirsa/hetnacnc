// Común a los nodos Code del flujo «Prospectos HETNA - Contacto directo
// (WhatsApp y llamadas)». generar_flujo.py lo pega al inicio de cada nodo.
// Plan "primeros 100 talleres pagando el Cotizador" (27 nov 2026), etapa 2.
const NL = String.fromCharCode(10);
const ZONA = 'America/Mexico_City';
const BASE = 'https://n8n.hetnacnc.com/webhook/hetna-contacto';
const SITIO = 'https://hetnacnc.com';
const LIGA_APP = SITIO + '/cotizador?utm_source=whatsapp&utm_campaign=primeros100';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Fecha y hora de México sin depender del reloj del servidor
const AHORA = new Date().toLocaleString('sv-SE', { timeZone: ZONA }); // "AAAA-MM-DD HH:MM:SS"
const HOY = AHORA.slice(0, 10);
const DIA_SEMANA = new Date(HOY + 'T12:00:00Z').getUTCDay(); // 0 domingo … 6 sábado
const diasDesde = (f) => Math.round((Date.parse(HOY + 'T12:00:00Z') - Date.parse(f + 'T12:00:00Z')) / 86400000);
const corta = (f) => (f && f.length >= 10 ? f.slice(8, 10) + '/' + f.slice(5, 7) : '');
// Lunes de esta semana (AAAA-MM-DD)
const LUNES = new Date(Date.parse(HOY + 'T12:00:00Z') - ((DIA_SEMANA + 6) % 7) * 86400000).toISOString().slice(0, 10);

// Firma de la liga de cada ficha. La sal sólo vive en n8n (no está en el repo),
// así nadie puede abrir ni anotar una ficha adivinando la liga.
function firma(id) {
  const s = String(id) + '|' + String($env.MEDUSA_ADMIN_SECRET_KEY || 'hetna-contacto-directo');
  let out = '';
  for (const semilla of [2166136261, 40503, 2654435761, 97531]) {
    let h = semilla >>> 0;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
      h = (h ^ (h >>> 13)) >>> 0;
    }
    out += ('0000000' + h.toString(16)).slice(-8);
  }
  return out;
}
const ligaFicha = (id) => BASE + '?id=' + encodeURIComponent(id) + '&t=' + firma(id);

// Teléfono de México para wa.me (52 + 10 dígitos); '' si no lo parece.
// La hoja guarda a veces dos números ("222 123 4567 / 222 765 4321"): va el primero.
function numeroMx(v) {
  const primero = String(v == null ? '' : v).split(/[\/,;]| y | o /)[0];
  let d = primero.replace(/[^0-9]/g, '');
  if (d.length === 13 && d.startsWith('521')) d = '52' + d.slice(3);
  if (d.length === 12 && d.startsWith('01')) d = d.slice(2);
  if (d.length === 12 && d.startsWith('52')) return d;
  if (d.length === 10 && !d.startsWith('1') && !d.startsWith('0')) return '52' + d;
  return '';
}
const bonito = (n) => (n ? n.slice(2, 5) + ' ' + n.slice(5, 8) + ' ' + n.slice(8) : '');
const esMexico = (r) => {
  const p = String(r.pais || '').toLowerCase();
  return !p || p.indexOf('xico') >= 0 || p === 'mx';
};

// Lo que el contacto directo deja anotado en "notas" (separado por " | ").
// El resumen del lunes cuenta estas marcas; no cambies el texto sin cambiarlo allá.
const MARCAS = {
  wa: 'WhatsApp enviado el',
  llamada: 'Llamada contestada el',
  sin_respuesta: 'Llamada sin respuesta el',
  interesado: 'Le interesa (contacto directo) el',
  demo_agendada: 'Demo agendada para el',
  demo_hecha: 'Demo hecha el',
  registrado: 'Se registró en la app el',
  no_interesa: 'No le interesa (contacto directo) el',
  no_contactar: 'Pidió no ser contactado el',
  numero_malo: 'Número equivocado el',
};
const esFecha = (f) => /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(f);
// Todas las fechas (AAAA-MM-DD) que siguen a una marca
function fechasDe(notas, marca) {
  const out = [];
  const n = String(notas || '');
  let i = n.indexOf(marca);
  while (i >= 0) {
    const f = n.slice(i + marca.length).trim().slice(0, 10);
    if (esFecha(f)) out.push(f);
    i = n.indexOf(marca, i + marca.length);
  }
  return out;
}
const ultima = (notas, marca) => fechasDe(notas, marca).sort().pop() || '';
const tiene = (notas, marca) => String(notas || '').indexOf(marca) >= 0;
const clicCorreo = (notas) => ultima(notas, 'Abrió una liga del correo el');

// Nombre para saludar: sin "S.A. de C.V." ni colas largas
function nombreCorto(e) {
  let s = String(e || '').trim();
  s = s.replace(/[,.]?\s*(s\.?\s?a\.?\s?(p\.?\s?i\.?\s?)?de\s?c\.?\s?v\.?|s\.?\s?de\s?r\.?\s?l\.?(\s?de\s?c\.?\s?v\.?)?|s\.?\s?a\.?\s?s\.?|s\.?\s?c\.?)\s*\.?\s*$/i, '');
  s = s.split(' | ')[0].split(' - ')[0].trim();
  return s.length > 42 ? s.slice(0, 42).trim() : s;
}

// Mensajes de WhatsApp. Tres versiones del primero (según el id) para que no
// salgan 25 textos idénticos el mismo día: WhatsApp castiga los mensajes en serie.
function mensajes(r) {
  const emp = nombreCorto(r.empresa);
  const ciudad = String(r.ciudad || r.region || '').trim();
  const deCiudad = ciudad ? ' de ' + ciudad : '';
  const enCiudad = ciudad ? ' en ' + ciudad : '';
  let h = 0;
  const id = String(r.id || '');
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  const primeros = [
    'Hola, buen día. Soy Vlado, tengo un taller de router y láser CNC en Tlaxcala (HetNa CNC). Encontré ' + (emp || 'su taller') + ' buscando talleres de CNC' + enCiudad + '. Hicimos una app para cotizar trabajos en 2 minutos con tus costos reales y mandar el PDF por WhatsApp; además te llegan solicitudes de clientes de tu zona. Es gratis para empezar. ¿Te la enseño en una videollamada de 10 minutos?',
    'Hola, ¿qué tal? Te saluda Vlado, de HetNa CNC (taller de router, láser y plasma en Tlaxcala). Vi el trabajo de ' + (emp || 'su taller') + ' y quería preguntarte: ¿cómo cotizan hoy sus trabajos? Nosotros hicimos una app que saca el precio en 2 minutos con tus costos reales, manda el PDF por WhatsApp y te pasa solicitudes de clientes de tu zona. Empezar es gratis. Si te interesa, te la muestro en 10 minutos por videollamada.',
    'Buen día. Soy Vlado, de HetNa CNC en Tlaxcala; también tengo taller. Estoy invitando a talleres' + deCiudad + ' a probar nuestra app para cotizar: pones tus costos una vez y cada cotización sale en 2 minutos, en PDF y por WhatsApp. Además recibes solicitudes de clientes de tu zona. Es gratis para empezar. ¿Tienes 10 minutos esta semana para enseñártela?',
  ];
  const conCorreo = 'Hola, buen día. Soy Vlado, de HetNa CNC (taller de router y láser en Tlaxcala). Hace unos días le mandé un correo a ' + (emp || 'su taller') + ' sobre nuestra app para cotizar trabajos de CNC en 2 minutos, con tus costos reales y el PDF por WhatsApp. Te escribo por aquí porque es más fácil: ¿te la enseño en una videollamada de 10 minutos? Es gratis para empezar.';
  // El primer mensaje cambia según lo que ya pasó con el correo
  const est = String(r.estatus || '').trim().toUpperCase();
  const yaLeLlego = ['CONTACTADO', 'PAUSA', 'FINALIZADO'].indexOf(est) >= 0 && Number(r.paso || 0) >= 1;
  let primero = primeros[h % primeros.length];
  if (est === 'REGISTRADO') primero = 'Hola, soy Vlado de HetNa CNC. Vi que ya te registraste en HETNA, ¡gracias! ¿Te ayudo a dejar lista tu cuenta? Si quieres lo vemos en 10 minutos por videollamada.';
  else if (est === 'RESPONDIO' || clicCorreo(r.notas)) primero = 'Hola, buen día. Soy Vlado, de HetNa CNC. Vi que ' + (est === 'RESPONDIO' ? 'respondiste' : 'abriste') + ' el correo que te mandé sobre HETNA. ¿Te quedó alguna duda? Con gusto te lo explico en 10 minutos por videollamada, o por aquí mismo.';
  else if (yaLeLlego) primero = conCorreo;
  return {
    primero,
    seguimiento: 'Hola, soy Vlado de HetNa CNC otra vez. Para no dejarlo en el aire: aquí puedes ver la app y entrar gratis: ' + LIGA_APP + NL + 'Si te sirve, con gusto te la enseño en 10 minutos. Y si no es para ustedes, dime y ya no te molesto.',
    liga: '¡Gracias por contestar! Aquí puedes entrar gratis: ' + LIGA_APP + NL + 'Tienes 14 días con todo abierto. ¿Qué día te queda bien para la videollamada de 10 minutos?',
    recordatorio: 'Hola, soy Vlado de HetNa CNC. Te recuerdo nuestra videollamada de hoy para enseñarte la app de cotizaciones. ¿Sigue en pie?',
  };
}
const wa = (num, texto) => 'https://wa.me/' + num + '?text=' + encodeURIComponent(texto);
