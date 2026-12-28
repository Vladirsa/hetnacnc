// Nodo Code "Armar lista del día" (Run Once for All Items).
// Entradas: «Leer prospectos» (la hoja) y «Pedir talleres de la app»
// (/admin/hetna-cotizador; si falla, la lista sale igual sin las pruebas).
// Salen los mensajes de Telegram del día, en orden: resumen,
// pruebas de la app, calientes, seguimientos y nuevos.
const MAX = 25; // WhatsApp castiga los envíos en serie: no subir de 30 al día
const POR_MENSAJE = 8;
const TIPOS_TALLER = ['Taller (cliente y vendedor)', 'Servicios CNC'];
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
// Estados por donde se empieza (plan del 27 nov 2026)
const ESTADOS = ['tlaxcala', 'puebla', 'nuevo leon', 'estado de mexico', 'mexico', 'jalisco', 'ciudad de mexico', 'queretaro'];
const ordenEstado = (r) => {
  const i = ESTADOS.indexOf(sinAcentos(r.region));
  return i < 0 ? ESTADOS.length : i;
};
const revuelto = (id) => {
  let h = 7;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) % 1000003;
  return h;
};

const filas = $('Leer prospectos').all().map((i) => i.json).filter((r) => r.id && !String(r.id).startsWith('prueba-'));
const calientes = [];
const seguimientos = [];
const segundoPaso = [];
const nuevos = [];
let base = 0;
let sinTocar = 0;
let contactadosSemana = 0;
let ligasSemana = 0;

for (const r of filas) {
  const notas = String(r.notas || '');
  const est = String(r.estatus || 'NUEVO').trim().toUpperCase();
  const fWa = fechasDe(notas, MARCAS.wa);
  const fLl = fechasDe(notas, MARCAS.llamada);
  const fSr = fechasDe(notas, MARCAS.sin_respuesta);
  if (fWa.concat(fLl, fSr).some((f) => f >= LUNES)) contactadosSemana++;
  if (fechasDe(notas, MARCAS.liga).some((f) => f >= LUNES)) ligasSemana++;

  if (!esMexico(r)) continue;
  const num = numeroMx(r.whatsapp) || numeroMx(r.telefono);
  if (!num) continue;
  // Talleres, escuelas, proveedores y diseñadores: a cada quien se le ofrece lo suyo (mensajes de comun.js)
  const esTaller = String(r.tipo || '').toLowerCase().indexOf('comprador') < 0;
  const uWa = fWa.slice().sort().pop() || '';
  const uLl = fLl.slice().sort().pop() || '';
  const uSr = fSr.slice().sort().pop() || '';
  const uInt = ultima(notas, MARCAS.interesado);
  const uLiga = ultima(notas, MARCAS.liga);
  const uDirecto = [uWa, uLl, uSr, uInt, uLiga].sort().pop() || '';
  if (est === 'SIN_EMAIL' && esTaller) {
    base++;
    if (!uDirecto) sinTocar++;
  }
  if (est === 'BAJA') continue;
  if (tiene(notas, MARCAS.no_contactar) || tiene(notas, MARCAS.numero_malo) || tiene(notas, 'Descartado')) continue;

  const m = mensajes(r);
  const item = { id: r.id, empresa: String(r.empresa || r.id), lugar: [r.ciudad, r.region].filter(Boolean).join(', '), num, tipo: String(r.tipo || ''), oferta: m.nombrePerfil, texto: m.primero, motivo: '' };

  // Dijo que no: descansa y vuelve una sola vez con otra oferta. Dos veces no = ya no sale.
  const otra = ultima(notas, MARCA_OTRA);
  // Cambió de opinión: le interesó o volvió a escribir después de su último «no»
  const seAnimo = est === 'RESPONDIO' || [uInt, uLiga].sort().pop() > ultima(notas, MARCAS.no_interesa);
  if (!otra && tiene(notas, MARCAS.no_interesa)) continue;
  if (otra && !seAnimo) {
    if (otra > HOY || fechasDe(notas, MARCAS.no_interesa).length >= 2 || est === 'REGISTRADO') continue;
    if ([uWa, uLl, uSr].sort().pop() >= otra) continue; // ya se le ofreció: no se insiste
    seguimientos.push({ ...item, motivo: 'Descansó desde que dijo que no: ofrécele algo gratis', oferta: 'Directorio gratis o foro', orden: otra });
    continue;
  }

  // Ya registrado en la app: de aquí en adelante lo cubre la sección de pruebas de la app
  if (tiene(notas, MARCAS.registrado)) continue;

  // Escribió por WhatsApp después de tu último contacto (lo anota «Respuestas por WhatsApp»)
  const uBot = ultima(notas, 'WA bot');
  const uPend = ultima(notas, 'WA recibido');
  const uEscribio = [uBot, uPend].sort().pop() || '';
  if (est === 'RESPONDIO' && uEscribio && uEscribio >= uDirecto) {
    const d = diasDesde(uEscribio);
    if (uPend && uPend >= uBot && d >= 1 && d <= 14) seguimientos.push({ ...item, motivo: 'Te escribió el ' + corta(uPend) + ' y el bot no le contestó: revisa si ya le respondiste', texto: '', orden: uPend });
    else if (d >= 2 && d <= 14) seguimientos.push({ ...item, motivo: 'Te escribió el ' + corta(uBot) + ' y el bot le mandó la liga: pregúntale si pudo entrar', texto: m.ayuda, orden: uBot });
    continue;
  }

  // Salió hace menos de 7 días en la lista vieja («Llamadas del día»), o ahí no contestó 3 veces
  const uVieja = ultima(notas, 'Lista de llamadas');
  if (!uDirecto && est !== 'RESPONDIO' && ((uVieja && diasDesde(uVieja) < 7) || notas.split(': no contestó').length > 3)) continue;

  const clic = clicCorreo(notas);
  if (!uDirecto) {
    if (est === 'RESPONDIO' || est === 'REGISTRADO' || clic) {
      const motivo = est === 'REGISTRADO' ? 'Ya se registró en HETNA' : est === 'RESPONDIO' ? 'Respondió tu correo' : 'Abrió tu correo el ' + corta(clic);
      calientes.push({ ...item, motivo, orden: clic || '9999' });
    } else if (est === 'SIN_EMAIL' && esTaller) {
      nuevos.push({ ...item, motivo: 'Sólo teléfono', orden: [TIPOS_TALLER.indexOf(item.tipo) < 0 ? TIPOS_TALLER.length : TIPOS_TALLER.indexOf(item.tipo), ordenEstado(r), revuelto(r.id)] });
    } else if (esTaller && Number(r.paso || 0) >= 1 && ['CONTACTADO', 'PAUSA', 'FINALIZADO'].indexOf(est) >= 0) {
      const u = String(r.ultimo_contacto || '').slice(0, 10);
      if (esFecha(u) && diasDesde(u) >= 2) {
        segundoPaso.push({ ...item, motivo: 'Ya le llegó tu correo (' + corta(u) + ')', orden: u });
      }
    }
    continue;
  }

  // Seguimiento de quien ya se tocó: manda la última marca
  if (uLiga && uLiga === uDirecto) {
    // Una sola pregunta de ayuda, 3 días después de mandarle la liga
    const d = diasDesde(uLiga);
    if (d >= 3 && d <= 10) seguimientos.push({ ...item, motivo: 'Le mandaste la liga el ' + corta(uLiga) + ': pregúntale si pudo entrar', texto: m.ayuda, orden: uLiga });
  } else if (uInt && uInt === uDirecto) {
    seguimientos.push({ ...item, motivo: 'Le interesó el ' + corta(uInt) + ': mándale la liga', texto: m.liga, orden: uInt });
  } else if (uLl && uLl === uDirecto) {
    if (diasDesde(uLl) >= 3) seguimientos.push({ ...item, motivo: 'Hablaron el ' + corta(uLl), texto: m.seguimiento, orden: uLl });
  } else if (uSr && uSr === uDirecto) {
    if (fSr.length < 3 && diasDesde(uSr) >= 2) seguimientos.push({ ...item, motivo: 'No contestó el ' + corta(uSr) + ' (intento ' + fSr.length + ' de 3)', texto: m.primero, orden: uSr });
  } else if (uWa && uWa === uDirecto) {
    if (fWa.length < 2 && diasDesde(uWa) >= 3) seguimientos.push({ ...item, motivo: 'WhatsApp el ' + corta(uWa) + ', sin respuesta', texto: m.seguimiento, orden: uWa });
  }
}

const porOrden = (a, b) => {
  const x = [].concat(a.orden);
  const y = [].concat(b.orden);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
};
calientes.sort((a, b) => -porOrden(a, b));
seguimientos.sort(porOrden);
segundoPaso.sort(porOrden);
nuevos.sort(porOrden);

// Reparto de los 25 del día: primero calientes y seguimientos, luego nuevos
const hoyCal = calientes.slice(0, 10);
const hoySeg = seguimientos.slice(0, Math.max(0, Math.min(8, MAX - hoyCal.length)));
const resto = Math.max(0, MAX - hoyCal.length - hoySeg.length);
const hoy2 = segundoPaso.slice(0, Math.min(6, Math.ceil(resto / 3)));
const hoyNue = nuevos.slice(0, Math.max(0, resto - hoy2.length));

// Pruebas de la app: llamada del día 3 y del día 10 (los lunes cubre el fin de semana)
let app = null;
try {
  app = $('Pedir talleres de la app').first().json;
} catch (e) {
  app = null;
}
const talleresApp = app && Array.isArray(app.talleres) ? app.talleres : [];
const lunes = DIA_SEMANA === 1;
const QUEDAN_DIA3 = lunes ? [11, 10, 9] : [11];
const QUEDAN_DIA10 = lunes ? [4, 3, 2] : [4];
const pruebas = [];
for (const t of talleresApp) {
  if (t.plan !== 'prueba' || t.prueba_dias == null) continue;
  const d3 = QUEDAN_DIA3.indexOf(Number(t.prueba_dias)) >= 0;
  const d10 = QUEDAN_DIA10.indexOf(Number(t.prueba_dias)) >= 0;
  if (!d3 && !d10) continue;
  const nombre = String(t.nombre || 'taller');
  const cot = Number(t.cotizaciones_mes || 0);
  const texto = d3
    ? 'Hola, soy Vladimir, de HetNa CnC. Vi que abriste tu cuenta del Cotizador hace unos días. ¿Ya pudiste hacer tu primera cotización? Si te atoraste en algo (máquinas, materiales o costos) dime y te ayudo por aquí.'
    : 'Hola, soy Vladimir, de HetNa CnC. A tu prueba del Cotizador le quedan ' + t.prueba_dias + ' días. ¿Cómo te ha ido? ¿Qué te falta para que te sirva en el día a día? Si quieres te ayudo por aquí a dejarlo listo con tus costos.';
  pruebas.push({ nombre, num: numeroMx(t.telefono), telefono: String(t.telefono || ''), motivo: (d3 ? 'Día 3 de su prueba' : 'Día 10 de su prueba: quedan ' + t.prueba_dias + ' días') + ' · ' + cot + ' cotizaci' + (cot === 1 ? 'ón' : 'ones') + ' este mes', texto });
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const enlace = (url, texto) => '<a href="' + esc(url) + '">' + texto + '</a>';
const salida = [];
const total = hoyCal.length + hoySeg.length + hoy2.length + hoyNue.length;

const partes = [hoyCal.length ? 'calientes: ' + hoyCal.length : '', hoySeg.length ? 'seguimientos: ' + hoySeg.length : '', hoy2.length + hoyNue.length ? 'nuevos: ' + (hoy2.length + hoyNue.length) : ''].filter(Boolean);
const cabeza = [
  '<b>📱 Contacto directo · ' + DIAS[DIA_SEMANA] + ' ' + corta(HOY) + '</b>',
  '',
  total ? 'Hoy: <b>' + total + '</b> talleres (' + partes.join(' · ') + ')' : 'Hoy no hay talleres nuevos por contactar.',
  pruebas.length ? '📲 Pruebas de la app: <b>' + pruebas.length + '</b>' : null,
  '',
  'Esta semana llevas <b>' + contactadosSemana + '</b> contactados (meta 120) y le mandaste la liga a <b>' + ligasSemana + '</b>.',
  'Sin contactar todavía: ' + sinTocar + ' de ' + base + ' talleres con sólo teléfono.',
  '',
  '💬 abre WhatsApp con el mensaje escrito · ✅ anota que ya le escribiste · 📋 abre su ficha con los mensajes y lo demás.',
  app && !Array.isArray(app.talleres) ? '⚠️ No se pudo leer la app: hoy la lista sale sin las pruebas.' : null,
];
salida.push({ json: { texto: cabeza.filter((x) => x !== null).join(NL) } });

let n = 0;
function bloque(titulo, lista) {
  for (let i = 0; i < lista.length; i += POR_MENSAJE) {
    const parte = lista.slice(i, i + POR_MENSAJE).map((x) => {
      n++;
      const ficha = ligaFicha(x.id);
      return [
        '<b>' + n + '. ' + esc(x.empresa.slice(0, 60)) + '</b>' + (x.lugar ? ' · ' + esc(x.lugar) : ''),
        esc(x.motivo) + ' · 📞 ' + bonito(x.num),
        '🎯 Ofrécele: ' + esc(x.oferta),
        enlace(wa(x.num, x.texto), '💬 WhatsApp') + '  ·  ' + enlace(ficha + '&r=wa', '✅ Ya le escribí') + '  ·  ' + enlace(ficha, '📋 Ficha'),
      ].join(NL);
    });
    salida.push({ json: { texto: '<b>' + titulo + (lista.length > POR_MENSAJE ? ' (' + (i / POR_MENSAJE + 1) + ')' : '') + '</b>' + NL + NL + parte.join(NL + NL) } });
  }
}
if (pruebas.length) {
  const parte = pruebas.slice(0, 12).map((x) => [
    '<b>' + esc(x.nombre.slice(0, 60)) + '</b>',
    esc(x.motivo),
    x.num ? '📞 ' + bonito(x.num) + ' · ' + enlace(wa(x.num, x.texto), '💬 WhatsApp') : '📞 ' + esc(x.telefono || 'sin teléfono'),
  ].join(NL));
  salida.push({ json: { texto: '<b>📲 Pruebas de la app: escríbeles hoy</b>' + NL + 'Aquí se decide si pagan: pregunta si ya cotizó y qué le falta.' + NL + NL + parte.join(NL + NL) } });
}
bloque('🔥 Calientes: ya vieron tu correo', hoyCal);
bloque('🔁 Seguimientos', hoySeg);
bloque('✉️ Segundo paso: ya les llegó tu correo', hoy2);
bloque('🆕 Nuevos: sólo teléfono', hoyNue);

return salida;
