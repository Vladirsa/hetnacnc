'use strict';
/* =====================================================================
   Borrador automático: la pieza del usuario y todos sus ajustes se guardan solos en ESTE navegador (IndexedDB, nada va al
   servidor). Si la pestaña se cierra, se va la luz o el celular descarga la página, al volver se ofrece recuperarlo.
   La trayectoria no se guarda: se vuelve a calcular al recuperar. Guardar en la cuenta o pedir el servicio borra el borrador;
   descargar el programa no (es común volver al otro día a cambiarle algo).
   Las dos primeras funciones no tocan la pantalla: se prueban en src/lib/cam/lab-borrador.test.ts
   ===================================================================== */
const BORR_DIAS=30,BORR_MAX=3,BORR_MALLA=72e6; // días que dura, cuántos se conservan y hasta cuántos bytes de malla (2 millones de triángulos)
/* De los guardados, cuáles se pueden ofrecer (el más reciente primero) y cuáles ya se borran: los vencidos y los que pasan
   del máximo. `abiertos`: los que está usando otra pestaña; ésos ni se ofrecen ni se borran. */
function borradoresVigentes(lista,ahora,abiertos){
  const uso=new Set(abiertos||[]),orden=(lista||[]).filter(b=>b&&b.id&&Number.isFinite(b.ts)).sort((a,b)=>b.ts-a.ts),ofrece=[],borra=[];let n=0;
  for(const b of orden){if(uso.has(b.id)){n++;continue;}if(ahora-b.ts>BORR_DIAS*864e5||++n>BORR_MAX)borra.push(b.id);else ofrece.push(b);}
  return{ofrece,borra};
}
function haceCuanto(ms,en){
  const m=Math.max(0,Math.round(ms/6e4)),h=Math.round(m/60),d=Math.round(h/24),n=(v,uno,mas)=>`${v} ${v===1?uno:mas}`;
  if(m<1)return en?'just now':'hace un momento';
  const t=m<60?n(m,en?'minute':'minuto',en?'minutes':'minutos'):h<24?n(h,en?'hour':'hora',en?'hours':'horas'):n(d,en?'day':'día',en?'days':'días');
  return en?t+' ago':'hace '+t;
}

/* ---- la base del navegador ---- */
const BD={db:null,
  abre(){return BD.db||(BD.db=new Promise((ok,mal)=>{const r=indexedDB.open('hetna-lab',1);r.onupgradeneeded=()=>{r.result.createObjectStore('borradores',{keyPath:'id'});r.result.createObjectStore('mallas');};
    r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();BD.db=null;};ok(d);};r.onerror=()=>mal(r.error);r.onblocked=()=>mal(new Error('ocupada'));}).catch(e=>{BD.db=null;throw e;}));},
  // `haz` recibe los dos almacenes; todo se escribe junto o no se escribe nada
  async en(modo,haz){const d=await BD.abre();return new Promise((ok,mal)=>{const t=d.transaction(['borradores','mallas'],modo);let r;t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>mal(t.error||new Error('no se guardó'));r=haz(t.objectStore('borradores'),t.objectStore('mallas'));});},
  lista:()=>BD.en('readonly',b=>b.getAll()),
  malla:id=>BD.en('readonly',(b,m)=>m.get(id)),
  borra:ids=>BD.en('readwrite',(b,m)=>{for(const id of ids){b.delete(id);m.delete(id);}})};

const BORR={id:null,huella:null,malla:null,pieza:null,guardando:null,oferta:null};
const LLAVE_BORR='hetna-lab-borrador-';
/* Cada pestaña aparta su borrador mientras está abierta (Web Locks: el navegador lo suelta solo al cerrarla), así otra
   pestaña no ofrece «recuperar» un trabajo que sigue abierto. */
function borradorAparta(id){BORR.id=id;try{if(navigator.locks)navigator.locks.request(LLAVE_BORR+id,{ifAvailable:true},()=>new Promise(()=>{})).catch(()=>{});}catch(e){/* sin candados se ofrece de todos modos */}}
async function borradoresAbiertos(){try{return navigator.locks?(await navigator.locks.query()).held.map(l=>l.name).filter(n=>n.startsWith(LLAVE_BORR)).map(n=>n.slice(LLAVE_BORR.length)):[];}catch(e){return[];}}
const borradorNuevo=()=>borradorAparta(Date.now().toString(36)+Math.random().toString(36).slice(2,8));

const borradorAlDia=()=>!!BORR.malla&&BORR.malla===S.rawPos&&BORR.huella===huellaTrabajo();
async function borradorGuarda(){
  if(BORR.guardando)return BORR.guardando;
  if(!S.rawPos||S.sampleKey||borradorAlDia()||S.rawPos.byteLength>BORR_MALLA)return;
  // otra pieza: el borrador de la anterior se queda aparte, no se encima
  if(!BORR.id||(BORR.malla&&BORR.malla!==S.rawPos&&BORR.pieza!==S.partName)){borradorNuevo();BORR.malla=null;}
  const huella=huellaTrabajo(),malla=S.rawPos,pieza=S.partName,id=BORR.id;
  const rec={id,ts:Date.now(),nombre:pieza,proyecto:PROY.current,titulo:$('#pj_name').value,datos:JSON.parse(JSON.stringify(projEstado()))};
  BORR.guardando=BD.en('readwrite',(b,m)=>{if(malla!==BORR.malla)m.put(malla,id);b.put(rec);})
    .then(()=>{if(BORR.id===id)Object.assign(BORR,{huella,malla,pieza});},e=>{console.warn('Borrador no guardado:',e);}) // sin espacio o en modo privado: al salir se pregunta, como antes
    .finally(()=>{BORR.guardando=null;});
  return BORR.guardando;
}
/* Ya está en la cuenta o en el servidor: el borrador sobra. */
async function borradorListo(){const id=BORR.id;if(BORR.guardando)await BORR.guardando;Object.assign(BORR,{huella:null,malla:null,pieza:null});if(id)try{await BD.borra([id]);}catch(e){/* vence solo */}}

/* ---- recuperar ---- */
function borradorTarjeta(b){
  const c=$('#borrador');BORR.oferta=b;c.hidden=!b;if(!b)return;
  $('#br_nombre').textContent=b.nombre||'Pieza';$('#br_hace').textContent=haceCuanto(Date.now()-b.ts,PAIS_LAB==='/us');
  $('#br_si').disabled=$('#br_no').disabled=false;$('#br_si').textContent='Recuperar mi trabajo';
}
async function borradorOfrece(){
  try{const r=borradoresVigentes(await BD.lista(),Date.now(),await borradoresAbiertos());if(r.borra.length)await BD.borra(r.borra);
    const mio=S.rawPos&&!S.sampleKey; // ya abrió una pieza suya: no se le estorba
    borradorTarjeta(mio?null:r.ofrece[0]||null);}
  catch(e){borradorTarjeta(null);}
}
async function borradorRecupera(){
  const b=BORR.oferta;if(!b||PROY.busy)return;PROY.busy=true;$('#br_si').disabled=$('#br_no').disabled=true;$('#br_si').textContent='Abriendo…';let ok=false;
  try{const malla=await BD.malla(b.id);await projIdle();borradorTarjeta(null);
    if(malla instanceof Float32Array&&malla.length>=9&&malla.length%9===0)ok=await projApply(b.datos,malla);}
  catch(e){console.error(e);}
  PROY.busy=false;
  if(!ok){borradorTarjeta(null);toast('Ese borrador no se pudo abrir. Vuelve a subir tu archivo.');return;}
  if(typeof b.titulo==='string')$('#pj_name').value=b.titulo.slice(0,120);PROY.current=typeof b.proyecto==='string'?b.proyecto:null;projRender();
  borradorAparta(b.id);Object.assign(BORR,{huella:huellaTrabajo(),malla:S.rawPos,pieza:S.partName});
  toast(PAIS_LAB==='/us'?`“${S.partName}” is back just as you left it.`:`Recuperamos «${S.partName}» como lo dejaste.`);
}

(function borradorInit(){
  if(typeof document==='undefined'||!document.querySelector||!$('#borrador')||typeof indexedDB==='undefined')return;
  const revisa=()=>{if(S.busy||!S.rawPos)return;if(BORR.oferta&&!S.sampleKey)borradorTarjeta(null);if(trabajoSinGuardar())borradorGuarda();};
  setInterval(revisa,1000);
  // al cambiar de pestaña o de aplicación (el celular puede descargar la página sin avisar) se guarda de inmediato
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')revisa();});window.addEventListener('pagehide',revisa);
  $('#br_si').addEventListener('click',borradorRecupera);
  $('#br_x').addEventListener('click',()=>borradorTarjeta(null)); // «ahora no»: se conserva y se vuelve a ofrecer la próxima vez
  // descartar deja unos segundos para arrepentirse; hasta entonces no se borra nada
  $('#br_no').addEventListener('click',()=>{const b=BORR.oferta;if(!b)return;borradorTarjeta(null);const d=$('#br_deshacer');d.hidden=false;
    const fin=async borra=>{clearTimeout(t);d.hidden=true;$('#br_vuelve').onclick=null;if(!borra){borradorTarjeta(b);return;}try{await BD.borra([b.id]);}catch(e){/* vence solo */}borradorOfrece();};
    const t=setTimeout(()=>fin(true),7000);$('#br_vuelve').onclick=()=>fin(false);});
  // con una liga a un proyecto se abre ese proyecto; el borrador espera a la siguiente visita
  let liga=null;try{liga=new URLSearchParams(window.parent.location.search).get('proyecto');}catch(e){/* otro origen */}
  if(!(liga||new URLSearchParams(location.search).get('proyecto')))borradorOfrece(); // de inmediato, sin esperar a que se calcule la pieza de muestra
})();
