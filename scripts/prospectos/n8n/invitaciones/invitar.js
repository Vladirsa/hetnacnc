// Nodo Code "Elegir a quién invitar" (Run Once for All Items). Siempre 1 item.
// Un trabajo REAL sin propuestas trae más talleres que un correo que habla de la
// plataforma (dic 2026: 142 correos en una semana, 1 registro). Toma los trabajos
// abiertos del tablero público, busca en la hoja talleres de ese servicio en el
// mismo estado (luego vecinos; el resto del país si el cliente acepta envío) y arma:
//  - correos con el trabajo (máx. 10 al día)
//  - una lista de Telegram con WhatsApp listo para los que sólo tienen teléfono (máx. 5)
// Sólo usa lo que ya es público en /trabajos: nunca datos del cliente.
const MAX_CORREOS = 10; // se suman a los 40 de la campaña
const MAX_POR_TRABAJO = 5; // correos por trabajo y día
const MAX_TOTAL_TRABAJO = 20; // correos por trabajo en toda su vida
const MAX_TELEFONOS = 5; // la lista de las 9:20 ya lleva 25: no pasar de 30 al día
const DIAS_ENTRE_INVITACIONES = 14;
const DIAS_TRAS_OTRO_CORREO = 4;
const MARCA_INV = 'Invitado con trabajo real el ';
const MARCA_LISTA = 'En lista con trabajo real el ';
const BAJA_URL = 'https://n8n.hetnacnc.com/webhook/hetna-prospectos-baja';
const DOMICILIO = 'HETNA CNC · Col. Centro, Apizaco, Tlaxcala, México';
const NO_CORREO = ['REGISTRADO', 'BAJA', 'RESPONDIO', 'REBOTE', 'SIN_EMAIL', 'ERROR'];

// Qué debe decir la ficha del taller para cada servicio de la solicitud
const LLANO = (t) => sinAcento(t).trim();
const PATRONES = [
  [/laser|grabad/, /laser|grabad/],
  [/plasma/, /plasma/],
  [/impresion 3d|^3d$/, /impresion 3d|impresora 3d|manufactura aditiva|prototipado/],
  [/fresado de madera|corte cnc|router|carpinter|talla en madera/, /router|carpinter|\bmdf\b|corte cnc|triplay|corte de madera/],
  [/maquinado|fresado de metal|torno|^metal$/, /maquinad|mecaniz|torno|fresad/],
  [/herrer|soldadura/, /herrer|soldadura|pailer|estructuras metalicas/],
];
const patronDe = (servicio) => {
  const s = LLANO(servicio);
  const p = PATRONES.find((x) => x[0].test(s));
  return p ? p[1] : null;
};

// Estados vecinos (misma tabla que packages/api/src/lib/estado-mx.ts; una prueba revisa que coincidan)
const VECINOS = __VECINOS__;
const ALIAS = { cdmx: 'Ciudad de México', df: 'Ciudad de México', 'distrito federal': 'Ciudad de México', edomex: 'Estado de México', mexico: 'Estado de México', guadalajara: 'Jalisco', zapopan: 'Jalisco', monterrey: 'Nuevo León', toluca: 'Estado de México', leon: 'Guanajuato', saltillo: 'Coahuila', tijuana: 'Baja California', merida: 'Yucatán', cancun: 'Quintana Roo', 'playa del carmen': 'Quintana Roo', apizaco: 'Tlaxcala', 'coahuila de zaragoza': 'Coahuila', 'michoacan de ocampo': 'Michoacán', 'veracruz de ignacio de la llave': 'Veracruz' };
const POR_NOMBRE = {};
for (const e of Object.keys(VECINOS)) POR_NOMBRE[LLANO(e)] = e;
function estadoDe(...valores) {
  for (const v of valores) {
    const n = LLANO(v);
    if (n && (POR_NOMBRE[n] || ALIAS[n])) return POR_NOMBRE[n] || ALIAS[n];
  }
  return '';
}

const simular = $('¿Es simulación?').first().json.simular === true;
const aviso0 = (motivo) => [{ json: { simular, correos: [], anotar: [], texto: '', hay: false, resumen: { motivo } } }];
const respuesta = $('Trabajos abiertos').first().json || {};
if (!Array.isArray(respuesta.trabajos)) return aviso0('la tienda no contestó');

// 1) Trabajos que todavía necesitan precio y a los que da tiempo de llegar
const ahora = Date.now();
const trabajos = respuesta.trabajos
  .filter((t) => t.estado === 'abierta' && t.tipo !== 'suministro' && Number(t.propuestas || 0) < 3)
  .filter((t) => !t.cierra_en || Date.parse(t.cierra_en) - ahora > 36 * 3600000)
  .map((t) => ({ ...t, patron: patronDe(t.servicio), edo: estadoDe(t.estado_mx), envio: /^si\b/.test(LLANO(t.acepta_envio)) }))
  .filter((t) => t.patron && t.edo && /^HET-[0-9]+$/.test(String(t.folio)))
  // Primero el que menos propuestas tiene y antes cierra
  .sort((a, b) => Number(a.propuestas || 0) - Number(b.propuestas || 0) || String(a.cierra_en || '9').localeCompare(String(b.cierra_en || '9')));
if (!trabajos.length) return aviso0('no hay trabajos abiertos que necesiten precio');

// 2) Talleres de la hoja a los que se les puede escribir
const filas = $('Leer prospectos').all().map((i) => i.json).filter((r) => r.id && !String(r.id).startsWith('prueba-'));
const talleres = [];
for (const r of filas) {
  const est = String(r.estatus || 'NUEVO').trim().toUpperCase();
  const notas = String(r.notas || '');
  if (est === 'BAJA' || est === 'REGISTRADO' || est === 'RESPONDIO' || !esMexico(r)) continue;
  if (notas.toLowerCase().indexOf('descartado') >= 0) continue;
  if ([MARCAS.no_interesa, MARCAS.no_contactar, MARCAS.numero_malo, MARCAS.registrado].some((m) => tiene(notas, m))) continue;
  const tipo = LLANO(r.tipo);
  if (tipo.indexOf('taller') < 0 && tipo.indexOf('servicios cnc') < 0) continue;
  if (perfilDe(r) !== 'cotizador') continue; // escuelas, distribuidores y diseñadores no fabrican
  const edo = estadoDe(r.region, r.ciudad);
  if (!edo) continue;
  const inv = [ultima(notas, MARCA_INV), ultima(notas, MARCA_LISTA), ultima(notas, 'Cliente interesado el')].sort().pop();
  if (inv && diasDesde(inv) < DIAS_ENTRE_INVITACIONES) continue;
  const directo = [MARCAS.wa, MARCAS.llamada, MARCAS.sin_respuesta, MARCAS.interesado, MARCAS.liga].map((m) => ultima(notas, m)).sort().pop();
  if (directo && diasDesde(directo) < 7) continue;
  const email = String(r.email || '').trim().toLowerCase();
  const ult = String(r.ultimo_contacto || '').slice(0, 10);
  const correoListo = /^[^@ ,;]+@[^@ ,;]+[.][a-z]{2,}$/.test(email) && !!r.token && NO_CORREO.indexOf(est) < 0 && !(esFecha(ult) && diasDesde(ult) < DIAS_TRAS_OTRO_CORREO);
  const num = numeroMx(r.whatsapp) || numeroMx(r.telefono);
  // WhatsApp a mano sólo a quien no se le puede mandar correo
  const soloTelefono = (est === 'SIN_EMAIL' || est === 'REBOTE' || !email) && !!num;
  if (!correoListo && !soloTelefono) continue;
  talleres.push({ r, est, notas, edo, email: correoListo ? email : '', num, hace: LLANO([r.empresa, r.productos_servicios, r.segmento].join(' ')) });
}

// 0 mismo estado, 1 vecino, 2 resto del país (sólo si el cliente acepta envío), -1 no
function cercania(t, x) {
  if (x.edo === t.edo) return 0;
  if ((VECINOS[t.edo] || []).indexOf(x.edo) >= 0) return 1;
  return t.envio ? 2 : -1;
}
const cuentaPrevia = (folio) => filas.filter((r) => String(r.notas || '').indexOf('(' + folio + ', correo)') >= 0).length;

// 3) Reparto por turnos: una ronda por trabajo, para que ninguno se lleve todos los lugares
const usados = {};
const correosUsados = {};
const estadistica = trabajos.map((t) => ({ folio: t.folio, cerca: 0, vecinos: 0, lejos: 0, correos: 0, telefonos: 0 }));
const colas = trabajos.map((t, i) => {
  const yaCorreos = cuentaPrevia(t.folio);
  const lista = talleres
    .filter((x) => t.patron.test(x.hace) && x.notas.indexOf('(' + t.folio + ',') < 0)
    .map((x) => ({ x, c: cercania(t, x), m: t.material && x.hace.indexOf(LLANO(t.material).split(' ')[0]) >= 0 ? 0 : 1 }))
    .filter((y) => y.c >= 0)
    .sort((a, b) => a.c - b.c || a.m - b.m || (a.x.est === 'NUEVO' ? 0 : 1) - (b.x.est === 'NUEVO' ? 0 : 1) || String(a.x.r.id).localeCompare(String(b.x.r.id)));
  for (const y of lista) estadistica[i][['cerca', 'vecinos', 'lejos'][y.c]]++;
  return {
    t,
    correos: lista.filter((y) => y.x.email),
    // WhatsApp sólo a quien está cerca: es trabajo a mano
    telefonos: lista.filter((y) => !y.x.email && y.c <= 1),
    cupo: Math.max(0, Math.min(MAX_POR_TRABAJO, MAX_TOTAL_TRABAJO - yaCorreos)),
  };
});
function repartir(campo, maximo, cupoDe) {
  const salida = [];
  let avanzo = true;
  while (salida.length < maximo && avanzo) {
    avanzo = false;
    for (let i = 0; i < colas.length && salida.length < maximo; i++) {
      if (estadistica[i][campo] >= cupoDe(colas[i])) continue;
      const cola = colas[i][campo];
      while (cola.length) {
        const y = cola.shift();
        if (usados[y.x.r.id] || (y.x.email && correosUsados[y.x.email])) continue;
        usados[y.x.r.id] = true;
        if (y.x.email) correosUsados[y.x.email] = true;
        estadistica[i][campo]++;
        salida.push({ t: colas[i].t, x: y.x, c: y.c });
        avanzo = true;
        break;
      }
    }
  }
  return salida;
}
const paraCorreo = repartir('correos', MAX_CORREOS, (q) => q.cupo);
const paraTelefono = repartir('telefonos', MAX_TELEFONOS, () => MAX_TELEFONOS);

// 4) Textos
const limpio = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const minus = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
const materialClaro = (m) => {
  const t = limpio(m, 60);
  return /(no s[eé]|ignoro|desconozco|ni idea|[?]|[.][.][.]|…|^otro$|^n[/]?a$|^-+$|como un|algo as[ií])/i.test(t) ? '' : t;
};
const trabajoDe = (t) => {
  const mat = materialClaro(t.material);
  return minus(limpio(t.servicio, 60)) + (mat ? ' en ' + minus(mat) : '');
};
const lugarDe = (t) => [...new Set([limpio(t.ciudad, 60), limpio(t.estado_mx, 40)].filter(Boolean))].join(', ');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cierreDe = (t) => {
  if (!t.cierra_en) return '';
  const f = new Date(t.cierra_en).toLocaleString('sv-SE', { timeZone: ZONA }).slice(0, 10);
  return Number(f.slice(8, 10)) + ' de ' + MESES[Number(f.slice(5, 7)) - 1];
};
const ligaTrabajo = (t, medio, id) => SITIO + '/mx/trabajos/' + t.folio + '?utm_source=' + medio + '&utm_medium=prospeccion&utm_campaign=trabajo_real' + (id ? '&e=' + encodeURIComponent(id) : '');
const propuestasDe = (t) => (Number(t.propuestas || 0) === 0 ? 'ninguna todavía' : String(t.propuestas));

function correoDe({ t, x, c }) {
  const r = x.r;
  const nombre = nombreCorto(r.empresa);
  const que = trabajoDe(t);
  const donde = lugarDe(t);
  const asunto = 'Trabajo de ' + que + (donde ? ' en ' + donde : '') + ': ¿lo cotizan?';
  const url = ligaTrabajo(t, 'correo', r.id);
  const baja = BAJA_URL + '?id=' + encodeURIComponent(r.id) + '&t=' + encodeURIComponent(r.token || '');
  const cierre = cierreDe(t);
  const porque = c === 0 ? 'Les escribimos porque su taller está en ' + x.edo + ' y hace este tipo de trabajo.'
    : c === 1 ? 'Les escribimos porque su taller está cerca, en ' + x.edo + ', y hace este tipo de trabajo.'
      : 'Les escribimos porque hacen este tipo de trabajo y el cliente acepta que se lo envíen por paquetería.';
  const datos = [['Trabajo', que.charAt(0).toUpperCase() + que.slice(1)], ['Dónde', donde], ['Propuestas recibidas', propuestasDe(t)], ['Recibe propuestas hasta el', cierre], ['Folio', t.folio]].filter((d) => d[1]);
  const pie = 'Te escribimos porque tu empresa publica este correo como contacto comercial. Si no quieres recibir más mensajes, ';
  const comision = 'Registrarse es gratis y no se paga por ver el trabajo: sólo hay comisión si lo ganan. Antes de la primera propuesta se aceptan los términos y se verifica una tarjeta.';
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111827;max-width:600px">' +
    '<p>Hola' + (nombre ? ', equipo de ' + esc(nombre) : '') + ':</p>' +
    '<p>Un cliente de HETNA CNC está esperando precio para este trabajo:</p>' +
    '<ul>' + datos.map((d) => '<li><b>' + d[0] + ':</b> ' + esc(d[1]) + '</li>').join('') + '</ul>' +
    '<p>' + esc(porque) + ' ¿Les interesa cotizarlo?</p>' +
    '<p style="margin:24px 0"><a href="' + esc(url) + '" style="background:#C2560A;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold">Ver el trabajo</a></p>' +
    '<p>' + comision + '</p>' +
    '<p>Si no es para ustedes, no hay que hacer nada. Y si tienen dudas, respondan este correo o escríbanme por WhatsApp al +52 221 707 6014.</p>' +
    '<p>Saludos,<br>Vladimir<br>HETNA CNC · <a href="' + SITIO + '">hetnacnc.com</a></p>' +
    '<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0"><p style="font-size:12px;color:#6b7280">' + pie + '<a href="' + esc(baja) + '">date de baja aquí</a> y no volveremos a escribirte. No compartimos ni vendemos tus datos.<br>' + DOMICILIO + '</p></div>';
  const texto = ['Hola' + (nombre ? ', equipo de ' + nombre : '') + ':', '', 'Un cliente de HETNA CNC está esperando precio para este trabajo:', '']
    .concat(datos.map((d) => '- ' + d[0] + ': ' + d[1]), ['', porque + ' ¿Les interesa cotizarlo?', '', 'Ver el trabajo: ' + url, '', comision, '', 'Si no es para ustedes, no hay que hacer nada. Y si tienen dudas, respondan este correo o escríbanme por WhatsApp al +52 221 707 6014.', '', 'Saludos,', 'Vladimir', 'HETNA CNC · hetnacnc.com', '', pie + 'date de baja aquí: ' + baja, DOMICILIO]).join(NL);
  // Cuenta como el primer correo de la campaña: así no le llega otro mañana
  const nuevo = x.est === 'NUEVO';
  const masDias = (n) => new Date(Date.parse(HOY + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const prox = String(r.proximo_contacto || '').slice(0, 10);
  return {
    id: r.id, email: x.email, asunto, html, texto,
    estatus: nuevo ? 'CONTACTADO' : x.est,
    paso: nuevo ? '1' : String(r.paso == null ? '' : r.paso),
    ultimo_contacto: HOY,
    proximo_contacto: esFecha(prox) && prox > masDias(5) ? prox : masDias(5),
    notas: (x.notas ? x.notas + ' | ' : '') + MARCA_INV + HOY + ' (' + t.folio + ', correo)',
  };
}
const correos = paraCorreo.map(correoDe);

function whatsappDe({ t, x }) {
  const nombre = nombreCorto(x.r.empresa);
  const donde = lugarDe(t);
  return 'Hola, buen día. Soy Vladimir, de HetNa CnC. Tengo un cliente' + (donde ? ' en ' + donde : '') + ' que está esperando precio para un trabajo de ' + trabajoDe(t) + '. Vi que ' + (nombre || 'su taller') + ' hace este tipo de trabajo. ¿Les interesa cotizarlo? Aquí está: ' + ligaTrabajo(t, 'whatsapp', '');
}
const enlace = (url, texto) => '<a href="' + esc(url) + '">' + texto + '</a>';
const lineas = ['<b>🛠️ Invitaciones con trabajo real · ' + corta(HOY) + '</b>', ''];
estadistica.forEach((e, i) => {
  const t = trabajos[i];
  if (!e.correos && !e.telefonos) return;
  lineas.push('<b>' + t.folio + '</b> · ' + esc(trabajoDe(t)) + (lugarDe(t) ? ' · ' + esc(lugarDe(t)) : ''));
  lineas.push('✉️ ' + e.correos + ' por correo · 📱 ' + e.telefonos + ' por WhatsApp · propuestas: ' + propuestasDe(t), '');
});
if (paraTelefono.length) {
  lineas.push('<b>Escríbeles tú</b> (sólo tienen teléfono; el mensaje ya va escrito):', '');
  paraTelefono.forEach((p, i) => {
    const ficha = ligaFicha(p.x.r.id);
    lineas.push('<b>' + (i + 1) + '. ' + esc(String(p.x.r.empresa || p.x.r.id).slice(0, 50)) + '</b> · ' + esc(p.x.edo) + ' · ' + p.t.folio,
      enlace(wa(p.x.num, whatsappDe(p)), '💬 WhatsApp') + '  ·  ' + enlace(ficha + '&r=wa', '✅ Ya le escribí') + '  ·  ' + enlace(ficha, '📋 Ficha'), '');
  });
}
const anotar = paraTelefono.map(({ t, x }) => ({ id: x.r.id, notas: (x.notas ? x.notas + ' | ' : '') + MARCA_LISTA + HOY + ' (' + t.folio + ', whatsapp)' }));
const hay = correos.length + paraTelefono.length > 0;
return [{ json: {
  simular, hay, correos, anotar,
  texto: hay ? lineas.join(NL).trim() : '',
  // Lo único que sale de una simulación: números y el texto de muestra, sin nombres
  resumen: { trabajos: estadistica, talleresDisponibles: talleres.length, correos: correos.length, telefonos: paraTelefono.length, largoTelegram: lineas.join(NL).length, asuntos: [...new Set(correos.map((c) => c.asunto))] },
} }];
