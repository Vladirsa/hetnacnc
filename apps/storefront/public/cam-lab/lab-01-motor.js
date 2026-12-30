'use strict';
/* ---- Conexión con la tienda (Medusa) ---- */
const QS=new URLSearchParams(location.search);
// País de la página que contiene el laboratorio (/mx o /us): los enlaces no deben saltar de /us a /mx
const PAIS_LAB=(()=>{try{const m=window.top.location.pathname.match(/^\/(mx|us)(?=\/|$)/i);return '/'+(m?m[1].toLowerCase():'mx');}catch(e){return '/mx';}})();
const HETNA={backend:(QS.get('backend')||'').replace(/\/$/,''),key:QS.get('key')||'',embedded:window.parent!==window};
const HETNA_ON=!!(HETNA.backend&&HETNA.key);
/* =========================================================
   HETNA CAM LAB — motor CAM en navegador
   Módulos: geometría · herramientas · cinemática · estrategias
            anticolisión · enlaces · posprocesadores · simulación
   ========================================================= */
const DEG=Math.PI/180, RAD=180/Math.PI;
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const tick=()=>new Promise(r=>setTimeout(r,0));
const now=()=>performance.now();
const V={
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
  sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  madd:(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},
  lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
  dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),
};
const angBetween=(a,b)=>Math.acos(clamp(V.dot(a,b),-1,1));
function perpOf(a){const t=Math.abs(a[0])<0.9?[1,0,0]:[0,1,0];return V.norm(V.cross(a,t));}
function slerpDir(a,b,t){const w=angBetween(a,b);if(w<1e-6)return a.slice();if(w>Math.PI-1e-3){const p=perpOf(a);const m=w*t;return V.norm(V.add(V.mul(a,Math.cos(m)),V.mul(p,Math.sin(m))));}const s=Math.sin(w);return V.norm(V.add(V.mul(a,Math.sin((1-t)*w)/s),V.mul(b,Math.sin(t*w)/s)));}
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#888';}
function fmtTime(min){if(!Number.isFinite(min))return '—';const s=Math.round(min*60);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')}`:`${m}:${String(ss).padStart(2,'0')}`;}
const nf=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('es-MX',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
/* Avisos breves. Antes duraban 2.2 s aunque el texto tuviera 150 letras (nadie alcanzaba a leerlo) y dos seguidos se
   encimaban en el mismo lugar. Ahora duran según lo largo del texto, se apilan, se cierran al tocarlos y los lee un
   lector de pantalla. `ms` fija la duración a mano. */
function toastDura(msg){return Math.min(9000,Math.max(2600,1200+String(msg).length*55));}
function toast(msg,ms){
  msg=String(msg);let c=document.getElementById('toasts');
  if(!c){c=document.createElement('div');c.id='toasts';c.setAttribute('role','status');c.setAttribute('aria-live','polite');document.body.appendChild(c);}
  for(const o of [...c.children])if(o.textContent===msg)o.remove(); // el mismo aviso no se repite mientras sigue en pantalla
  const t=document.createElement('div');t.className='toast';t.textContent=msg;t.title='Toca para cerrar';t.addEventListener('click',()=>t.remove());
  c.appendChild(t);while(c.children.length>3)c.firstChild.remove();
  setTimeout(()=>t.remove(),ms||toastDura(msg));
}
/* Un número fuera del rango de su campo se lleva al límite más cercano. Devuelve el valor ya corregido y qué límite se
   pasó ('min', 'max' o null). Sin esto el programa aceptaba 0 filos (y daba 25 billones de minutos de maquinado), una
   fresa de 0 mm o un avance máximo negativo, aunque el campo tuviera escrito su mínimo. `min` o `max` nulos = sin límite. */
function ajustaRango(v,min,max){
  if(!Number.isFinite(v))return {v,limite:null};
  if(min!=null&&Number.isFinite(min)&&v<min)return {v:min,limite:'min'};
  if(max!=null&&Number.isFinite(max)&&v>max)return {v:max,limite:'max'};
  return {v,limite:null};
}
/* ¿La malla que se acaba de leer es una pieza que se puede maquinar? Devuelve el motivo en palabras de taller, o null si
   está bien. Sin esto el programa aceptaba como «pieza lista» un solo punto, una figura sin espesor o un archivo con
   coordenadas dañadas, y el problema salía después, al calcular. `factor` son los milímetros por unidad del archivo
   (si no se da, se usa la misma regla que al abrir: una pieza de menos de 12 unidades viene en pulgadas). */
function revisaMalla(pos,factor){
  if(!pos||pos.length<9)return 'El archivo no contiene triángulos.';
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<pos.length;i++){const v=pos[i];if(!Number.isFinite(v))return 'El archivo trae coordenadas dañadas (no son números). Expórtalo de nuevo desde tu programa de diseño.';const c=i%3;if(v<lo[c])lo[c]=v;if(v>hi[c])hi[c]=v;}
  const sz=[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]],mx=Math.max(sz[0],sz[1],sz[2]);
  if(!(mx>0))return 'La pieza no tiene tamaño: todos sus puntos están en el mismo lugar. Expórtala de nuevo desde tu programa de diseño.';
  const conMedida=sz.filter(v=>v>mx*1e-7).length;
  if(conMedida<2)return 'El archivo es una línea, no una pieza: no tiene ancho ni espesor. Expórtalo de nuevo desde tu programa de diseño.';
  if(conMedida<3)return 'La pieza es plana, no tiene espesor: es un dibujo y no un modelo 3D. Dale espesor (extrúyela) en tu programa de diseño y expórtala otra vez.';
  const mm=mx*(factor>0?factor:(mx<12?25.4:1));
  if(mm>50000)return `La pieza mide ${nf(mm/1000,0)} m de largo. Parece un error de unidades al exportar: revisa la escala en tu programa de diseño.`;
  if(mm<0.05)return `La pieza mide ${nf(mm,3)} mm. Parece un error de unidades al exportar: revisa la escala en tu programa de diseño.`;
  return null;
}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}

/* ---------------- Datos de referencia ---------------- */
const MATERIALS={
  mdf:{name:'MDF',vc:[300,600],fz6:[0.10,0.25]},
  pino:{name:'Pino / madera blanda',vc:[300,600],fz6:[0.10,0.25]},
  dura:{name:'Parota, cedro, caoba',vc:[250,500],fz6:[0.08,0.20]},
  acrilico:{name:'Acrílico (PMMA)',vc:[150,300],fz6:[0.05,0.12]},
  hdpe:{name:'HDPE / PVC',vc:[200,400],fz6:[0.08,0.18]},
  aluminio:{name:'Aluminio 6061',vc:[150,300],fz6:[0.03,0.06]},
  laton:{name:'Latón',vc:[100,200],fz6:[0.03,0.06]},
  acero:{name:'Acero 1018 / 1045',vc:[80,150],fz6:[0.02,0.05]},
  cera:{name:'Cera / espuma de modelado',vc:[300,600],fz6:[0.10,0.30]},
};
const CTRL={
  // cv: el control acepta G64 (velocidad constante: no frena en cada punto y el tallado no queda marcado).
  // dwell: acepta G4 P en segundos, para esperar a que el husillo tome velocidad antes de entrar al material.
  // Sólo se marcan los controles donde se conoce la sintaxis; los industriales esperan solos la señal de velocidad.
  mach3:{name:'Mach3',cv:true,dwell:true,tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  mach4:{name:'Mach4',cv:true,dwell:true,tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  linuxcnc:{name:'LinuxCNC',dwell:true,tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  grbl:{name:'GRBL (3 ejes)',dwell:true,tcp:false,maxAxes:3,style:'iso',comment:'paren'},
  fanuc:{name:'Fanuc (G43.4)',tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  haas:{name:'Haas (G234)',tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  siemens:{name:'Siemens 840D (TRAORI)',tcp:true,maxAxes:9,style:'iso',comment:'semi'},
  heidenhain:{name:'Heidenhain TNC (M128)',tcp:true,maxAxes:9,style:'heid',comment:'semi'},
  // Perfiles que parten de uno de los dialectos de arriba (base) y cambian lo que su control no acepta.
  // Son puntos de partida: cada uno se confirma en máquina con el registro de "programas probados".
  uccnc:{name:'UCCNC',cv:true,dwell:true,base:'mach3',ext:'nc',tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  planetcnc:{name:'PlanetCNC',base:'mach3',ext:'nc',tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  eding:{name:'EdingCNC',base:'mach3',ext:'nc',tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  masso:{name:'MASSO G3',base:'mach3',ext:'nc',tcp:false,maxAxes:5,style:'iso',comment:'paren'},
  acorn:{name:'Centroid Acorn / CNC12',base:'mach3',ext:'nc',tcp:false,maxAxes:4,style:'iso',comment:'paren'},
  ddcs:{name:'DDCS V3 / V4 / Expert (autónomo)',base:'mach3',ext:'nc',tcp:false,maxAxes:5,style:'iso',comment:'paren',noG43:true},
  ncstudio:{name:'Weihong NcStudio',base:'mach3',ext:'nc',tcp:false,maxAxes:4,style:'iso',comment:'paren',noG43:true,manualTC:true},
  dsp:{name:'DSP de mano: RichAuto A11 / B11 / A18, Weihong NK105',base:'grbl',ext:'nc',tcp:false,maxAxes:4,style:'iso',comment:'paren',noComments:true,noCool:true,header:'G21 G90 G17',noG54:true,
    note:'Formato mínimo: sin comentarios, sin cambio de herramienta, sin G43 ni refrigerante. Estos controles fijan la velocidad de los rápidos en el mando, y algunos ignoran la F del programa: revisa el avance en el mando.'},
  fluidnc:{name:'FluidNC / grblHAL (4 ejes o más)',dwell:true,base:'grbl',ext:'nc',tcp:false,maxAxes:6,style:'iso',comment:'paren'},
  marlin:{name:'Marlin (MPCNC, LowRider, impresora convertida)',base:'grbl',ext:'gcode',tcp:false,maxAxes:3,style:'iso',comment:'semi',noCool:true,header:'G21 G90',noG54:true,end:'',
    note:'Marlin no conoce M6 ni M30: el programa termina apagando el husillo. Si tu husillo no se controla desde la tarjeta, enciéndelo a mano.'},
  rrf:{name:'Duet / RepRapFirmware (modo CNC)',base:'grbl',ext:'gcode',tcp:false,maxAxes:4,style:'iso',comment:'semi',header:'G21 G90 G17',end:'',
    note:'Requiere el modo CNC (M453) en la configuración de la tarjeta.'},
  syntec:{name:'Syntec',base:'fanuc',ext:'nc',tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  mitsubishi:{name:'Mitsubishi M70 / M80',base:'fanuc',ext:'nc',tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  mazak:{name:'Mazak (modo EIA / ISO)',base:'fanuc',ext:'eia',tcp:true,maxAxes:9,style:'iso',comment:'paren'},
  gsk:{name:'GSK 980 / 218 / 25i',base:'fanuc',ext:'nc',tcp:false,maxAxes:5,style:'iso',comment:'paren'},
};
const CTRL_EXT={mach3:'tap',mach4:'tap',linuxcnc:'ngc',grbl:'nc',fanuc:'nc',haas:'nc',siemens:'mpf',heidenhain:'h'};
const dialOf=k=>(CTRL[k]&&CTRL[k].base)||k;           // dialecto del que parte un perfil
const extOf=k=>(CTRL[k]&&CTRL[k].ext)||CTRL_EXT[dialOf(k)]||'nc';
const g94Rot=k=>['mach3','mach4','grbl'].includes(dialOf(k)); // miden el bloque con eje rotativo como hipot(mm, grados)
const INF=100000;
const MACHINES={
  r3:{name:'Router 3 ejes',kin:'xyz',ctrl:'mach3',lim:{x:[-400,400],y:[-300,300],z:[-150,60]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:24000,maxFeed:10000,rapid:8000},
  r4:{name:'Router 4 ejes con eje A',kin:'xyza',ctrl:'mach3',lim:{x:[-400,400],y:[-150,150],z:[-40,160]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:24000,maxFeed:8000,rapid:6000},
  ab:{name:'5 ejes: rotativo A + cabezal B',kin:'ab_mixed',ctrl:'mach3',lim:{x:[-300,300],y:[-150,150],z:[-60,200]},rot:[[-INF,INF],[-95,95]],inv:[false,false],pivot:95,tcp:false,rc:[0,0,0],maxRPM:24000,maxFeed:6000,rapid:6000},
  ac:{name:'5 ejes: mesa basculante AC',kin:'ac_table',ctrl:'linuxcnc',lim:{x:[-250,250],y:[-200,200],z:[-150,150]},rot:[[-30,120],[-INF,INF]],inv:[false,false],pivot:0,tcp:true,rc:[0,0,0],maxRPM:24000,maxFeed:6000,rapid:8000},
  bc:{name:'5 ejes: mesa basculante BC',kin:'bc_table',ctrl:'fanuc',lim:{x:[-250,250],y:[-200,200],z:[-150,150]},rot:[[-110,110],[-INF,INF]],inv:[false,false],pivot:0,tcp:true,rc:[0,0,0],maxRPM:18000,maxFeed:8000,rapid:15000},
  r3g:{name:'Router 3 ejes de escritorio (GRBL)',kin:'xyz',ctrl:'grbl',lim:{x:[-150,150],y:[-150,150],z:[-60,40]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:12000,maxFeed:2500,rapid:3000},
  r3l:{name:'Router 3 ejes 1300×2500 (LinuxCNC)',kin:'xyz',ctrl:'linuxcnc',lim:{x:[-1250,1250],y:[-650,650],z:[-200,80]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:24000,maxFeed:15000,rapid:20000},
  vmc:{name:'Centro de maquinado 3 ejes (Fanuc)',kin:'xyz',ctrl:'fanuc',lim:{x:[-380,380],y:[-200,200],z:[-400,100]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:10000,maxFeed:10000,rapid:24000},
  vmc4:{name:'Centro de maquinado con 4º eje A (Haas)',kin:'xyza',ctrl:'haas',lim:{x:[-380,380],y:[-200,200],z:[-150,300]},rot:[[-INF,INF],[-INF,INF]],inv:[false,false],pivot:0,tcp:false,rc:[0,0,0],maxRPM:8000,maxFeed:10000,rapid:20000},
  hh:{name:'5 ejes: cabezal horquilla BC',kin:'bc_head',ctrl:'siemens',lim:{x:[-1000,1000],y:[-600,600],z:[-200,400]},rot:[[-100,100],[-INF,INF]],inv:[false,false],pivot:120,tcp:true,rc:[0,0,0],maxRPM:24000,maxFeed:12000,rapid:20000},
};
const KIN_AXES={xyz:[],xyza:['A'],ab_mixed:['A','B'],ac_table:['A','C'],bc_table:['B','C'],bc_head:['B','C']};
const KIN_NAME={xyz:'3 ejes XYZ',xyza:'4 ejes A',ab_mixed:'5 ejes A+B',ac_table:'5 ejes mesa AC',bc_table:'5 ejes mesa BC',bc_head:'5 ejes cabezal BC'};
const DEFAULT_TOOLS=[
  {id:1,num:1,name:'Bola 6 mm 2F carburo',type:'ball',D:6,r:3,angle:90,tipD:1,taper:3,flutes:2,fluteLen:22,stickout:40,shankD:6,holderD:30,holderLen:36},
  {id:2,num:2,name:'Plana 6 mm 3F',type:'flat',D:6,r:0,angle:90,tipD:1,taper:3,flutes:3,fluteLen:20,stickout:35,shankD:6,holderD:30,holderLen:36},
  {id:3,num:3,name:'Toroidal 10 mm R1',type:'bull',D:10,r:1,angle:90,tipD:1,taper:3,flutes:4,fluteLen:25,stickout:45,shankD:10,holderD:34,holderLen:40},
  {id:4,num:4,name:'Cónica de bola R0.8 · 3.6°',type:'taperball',D:6.35,r:0.8,angle:90,tipD:1.6,taper:3.6,flutes:2,fluteLen:25,stickout:38,shankD:6.35,holderD:30,holderLen:36},
  {id:5,num:5,name:'V 90° · 12 mm',type:'vbit',D:12,r:0,angle:90,tipD:0,taper:3,flutes:2,fluteLen:8,stickout:30,shankD:6.35,holderD:30,holderLen:36},
  {id:6,num:6,name:'Broca 5 mm 118°',type:'drill',D:5,r:0,angle:118,tipD:0,taper:3,flutes:2,fluteLen:40,stickout:55,shankD:5,holderD:30,holderLen:36},
  {id:7,num:7,name:'Bola 3 mm cuello largo',type:'ball',D:3,r:1.5,angle:90,tipD:1,taper:3,flutes:2,fluteLen:9,stickout:32,shankD:3,holderD:22,holderLen:30},
  {id:8,num:8,name:'Plana 3.175 mm (1/8") 2F',type:'flat',D:3.175,r:0,angle:90,tipD:1,taper:3,flutes:2,fluteLen:12,stickout:22,shankD:3.175,holderD:22,holderLen:30},
  {id:9,num:9,name:'Plana 12 mm 3F desbaste',type:'flat',D:12,r:0,angle:90,tipD:1,taper:3,flutes:3,fluteLen:30,stickout:50,shankD:12,holderD:40,holderLen:42},
  {id:10,num:10,name:'Bola 10 mm 2F',type:'ball',D:10,r:5,angle:90,tipD:1,taper:3,flutes:2,fluteLen:30,stickout:50,shankD:10,holderD:34,holderLen:40},
  {id:11,num:11,name:'Bola 1.5 mm detalle',type:'ball',D:1.5,r:0.75,angle:90,tipD:1,taper:3,flutes:2,fluteLen:5,stickout:20,shankD:3.175,holderD:22,holderLen:30},
  {id:12,num:12,name:'Cónica de bola R0.5 · 5°',type:'taperball',D:6,r:0.5,angle:90,tipD:1,taper:5,flutes:2,fluteLen:20,stickout:35,shankD:6,holderD:30,holderLen:36},
  {id:13,num:13,name:'V 60° · 6 mm',type:'vbit',D:6,r:0,angle:60,tipD:0,taper:3,flutes:2,fluteLen:5,stickout:25,shankD:6,holderD:30,holderLen:36},
];

/* ---------------- Estado ---------------- */
const S={
  rawPos:null, partName:'', units:1, scale:1, rotSeq:[],
  M:null, frame:null, stock:null, cloudF:null, cloudC:null, fixtures:[],
  machine:JSON.parse(JSON.stringify(MACHINES.ab)), presetKey:'ab',
  tools:JSON.parse(JSON.stringify(DEFAULT_TOOLS)), toolId:1,
  feeds:{auto:true,mat:'mdf',vc:450,fz:0.15,deff:false,plungePct:30},
  scl:[1,1,1], stk:null, sup:null, zero:{top:'tc',rot:'c'},
  strat:{dos:{on:false,lado:'A',eje:'x',plano:50,pasa:1,n:4,pa:6,pg:3,calle:10,marco:12,reg:true,rd:6,rt:0,rp:3},kind:'rot5',pattern:'spiral',dir:'x',stepover:1.0,step:0.8,allow:0,lead:8,tilt:0,maxTilt:70,avoid:true,smooth:true,skip:true,clear:2,rough:false,rsd:3,rso:3,rallow:0.4,detail:false,detailTool:0,safe:8,
    pat3:'par',ang:0,cutdir:'zig',rpat:'same',rrot:'spiral',roughTool:0,faces:4,posCaras:4,posTilt:45,area:{on:false,x0:-50,x1:50,y0:-50,y1:50},sector:{on:false,a0:-60,a1:60},costado:{on:false,g:15}},
  post:{ctrl:'mach3',cool:'auto',dec:3,prog:1000,lines:false,inv:false,out:'gcode',pre:'',end:''},
  job:null, moves:null, gcode:null, gcodeLines:null, stale:true, busy:false,
};
const tool=()=>S.tools.find(t=>t.id===S.toolId)||S.tools[0];
const STK_DEF=()=>({mode:'auto',sx:0,sy:0,sz:0,sd:0,sl:0,bar:'round',ox:0,oy:0,oz:0});
const SUP_DEF=()=>({l:{on:false,len:20,d:12},r:{on:false,len:20,d:12},tabs:{on:false,w:8,t:3}});
S.stk=STK_DEF();S.sup=SUP_DEF();
const ZERO_NAME={tc:'CENTRO ARRIBA DEL MATERIAL',tfl:'ESQUINA FRONTAL IZQUIERDA ARRIBA',bc:'CENTRO SOBRE LA MESA',bfl:'ESQUINA FRONTAL IZQUIERDA SOBRE LA MESA',c:'EJE DE GIRO AL CENTRO DE LA PIEZA',l:'EJE DE GIRO EN EL EXTREMO DEL PLATO',r:'EJE DE GIRO EN EL EXTREMO DEL CONTRAPUNTO'};
const zeroKey=()=>S.stock&&S.stock.type==='cyl'?S.zero.rot:S.zero.top;
// punto de la pieza que el operador pone como cero de trabajo (G54); las coordenadas del programa se miden desde ahí
function zeroOff(){
  const st=S.stock;if(!st)return[0,0,0];
  if(st.type==='cyl'){const k=S.zero.rot;return[k==='l'?st.x0:k==='r'?st.x1:0,0,0];}
  const k=S.zero.top,cor=k[1]==='f';
  return[cor?st.min[0]:(st.min[0]+st.max[0])/2,cor?st.min[1]:(st.min[1]+st.max[1])/2,k[0]==='b'?st.min[2]:st.max[2]];
}

/* =========================================================
   GEOMETRÍA: malla, rejilla de rayos, nube de puntos
   ========================================================= */
function buildMesh(pos){
  const nT=pos.length/9|0;
  const bmin=[Infinity,Infinity,Infinity],bmax=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<nT*9;i+=3){for(let c=0;c<3;c++){const v=pos[i+c];if(v<bmin[c])bmin[c]=v;if(v>bmax[c])bmax[c]=v;}}
  const diag=Math.hypot(bmax[0]-bmin[0],bmax[1]-bmin[1],bmax[2]-bmin[2])||1;
  const fn=new Float32Array(nT*3),area=new Float32Array(nT);
  const q=diag*2e-6+1e-9;const map=new Map();const vid=new Int32Array(nT*3);let nv=0;const acc=[];
  let vol=0,totalArea=0;
  for(let t=0;t<nT;t++){
    const o=t*9;
    const ax=pos[o],ay=pos[o+1],az=pos[o+2],bx=pos[o+3],by=pos[o+4],bz=pos[o+5],cx=pos[o+6],cy=pos[o+7],cz=pos[o+8];
    const ux=bx-ax,uy=by-ay,uz=bz-az,wx=cx-ax,wy=cy-ay,wz=cz-az;
    const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const l=Math.hypot(nx,ny,nz);
    area[t]=l/2;totalArea+=l/2;
    if(l>0){fn[t*3]=nx/l;fn[t*3+1]=ny/l;fn[t*3+2]=nz/l;}
    vol+=(ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx))/6;
    for(let k=0;k<3;k++){
      const x=pos[o+k*3],y=pos[o+k*3+1],z=pos[o+k*3+2];
      const key=Math.round(x/q)+'|'+Math.round(y/q)+'|'+Math.round(z/q);
      let id=map.get(key);if(id===undefined){id=nv++;map.set(key,id);acc.push(0,0,0);}
      vid[t*3+k]=id;acc[id*3]+=nx;acc[id*3+1]+=ny;acc[id*3+2]+=nz;
    }
  }
  // cierre de malla (aristas compartidas por 2 caras)
  const edges=new Map();
  for(let t=0;t<nT;t++){for(let k=0;k<3;k++){let a=vid[t*3+k],b=vid[t*3+(k+1)%3];if(a===b)continue;if(a>b){const s=a;a=b;b=s;}const key=a*nv+b;edges.set(key,(edges.get(key)||0)+1);}}
  let open=0,nonman=0;for(const c of edges.values()){if(c===1)open++;else if(c>2)nonman++;}
  // normales suaves por esquina
  const cn=new Float32Array(nT*9);const cosLim=Math.cos(40*DEG);
  for(let t=0;t<nT;t++){for(let k=0;k<3;k++){const id=vid[t*3+k];let sx=acc[id*3],sy=acc[id*3+1],sz=acc[id*3+2];const l=Math.hypot(sx,sy,sz)||1;sx/=l;sy/=l;sz/=l;
    const fx=fn[t*3],fy=fn[t*3+1],fz=fn[t*3+2];
    if(sx*fx+sy*fy+sz*fz>cosLim){cn[t*9+k*3]=sx;cn[t*9+k*3+1]=sy;cn[t*9+k*3+2]=sz;}else{cn[t*9+k*3]=fx;cn[t*9+k*3+1]=fy;cn[t*9+k*3+2]=fz;}}}
  const M={pos,nT,fn,cn,area,bmin,bmax,diag,closed:open===0&&nonman===0,open,nonman,vol:Math.abs(vol),totalArea,nv,vid};
  buildTriGrid(M);
  return M;
}
/* Reparación de malla: suelda vértices, quita triángulos degenerados y repetidos,
   deja todas las caras mirando hacia afuera y tapa los huecos. Devuelve la malla
   nueva y qué se hizo; lo que no se pudo cerrar se dice. */
function repairMesh(pos){
  const nT=pos.length/9|0;const rep={welded:0,degenerate:0,duplicate:0,flipped:0,holes:0,holeTris:0,skipped:0};let par=null; // par[t]=1 si la cara t quedó al revés de como venía
  let mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<nT*9;i+=3)for(let c=0;c<3;c++){const v=pos[i+c];if(v<mn[c])mn[c]=v;if(v>mx[c])mx[c]=v;}
  const diag=Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])||1;const q=Math.max(diag*2e-5,1e-6);
  // 1) soldar vértices casi iguales
  const map=new Map();const V3=[];const idOf=(x,y,z)=>{const k=Math.round(x/q)+'|'+Math.round(y/q)+'|'+Math.round(z/q);let id=map.get(k);if(id===undefined){id=V3.length/3;map.set(k,id);V3.push(x,y,z);}return id;};
  let tris=[];const seen=new Set();
  for(let t=0;t<nT;t++){const o=t*9;const a=idOf(pos[o],pos[o+1],pos[o+2]),b=idOf(pos[o+3],pos[o+4],pos[o+5]),c=idOf(pos[o+6],pos[o+7],pos[o+8]);
    if(a===b||b===c||a===c){rep.degenerate++;continue;}
    const ux=V3[b*3]-V3[a*3],uy=V3[b*3+1]-V3[a*3+1],uz=V3[b*3+2]-V3[a*3+2],wx=V3[c*3]-V3[a*3],wy=V3[c*3+1]-V3[a*3+1],wz=V3[c*3+2]-V3[a*3+2];
    if(Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)<q*q*1e-3){rep.degenerate++;continue;}
    const key=[a,b,c].sort((x,y)=>x-y).join('|');if(seen.has(key)){rep.duplicate++;continue;}seen.add(key);tris.push(a,b,c);}
  rep.welded=nT*3-V3.length/3;
  const nV=()=>V3.length/3;
  const edgeKey=(a,b)=>a<b?a*4294967296+b:b*4294967296+a;
  // 2) orientación coherente: dos caras vecinas recorren su arista común en sentidos opuestos
  const orient=()=>{const n=tris.length/3;const adj=new Map();
    for(let t=0;t<n;t++)for(let k=0;k<3;k++){const key=edgeKey(tris[t*3+k],tris[t*3+(k+1)%3]);let l=adj.get(key);if(!l)adj.set(key,l=[]);l.push(t);}
    const done=new Uint8Array(n);const has=(t,a,b)=>{for(let k=0;k<3;k++)if(tris[t*3+k]===a&&tris[t*3+(k+1)%3]===b)return true;return false;};
    for(let s=0;s<n;s++){if(done[s])continue;const comp=[s];done[s]=1;
      for(let h=0;h<comp.length;h++){const t=comp[h];for(let k=0;k<3;k++){const a=tris[t*3+k],b=tris[t*3+(k+1)%3];const l=adj.get(edgeKey(a,b));if(l.length!==2)continue;const u=l[0]===t?l[1]:l[0];if(done[u])continue;
          if(has(u,a,b)){const x=tris[u*3+1];tris[u*3+1]=tris[u*3+2];tris[u*3+2]=x;if(par)par[u]^=1;}done[u]=1;comp.push(u);}}
      // la pieza entera hacia afuera: volumen con signo positivo
      let vol=0;for(const t of comp){const a=tris[t*3]*3,b=tris[t*3+1]*3,c=tris[t*3+2]*3;vol+=V3[a]*(V3[b+1]*V3[c+2]-V3[b+2]*V3[c+1])-V3[a+1]*(V3[b]*V3[c+2]-V3[b+2]*V3[c])+V3[a+2]*(V3[b]*V3[c+1]-V3[b+1]*V3[c]);}
      if(vol<0){for(const t of comp){const x=tris[t*3+1];tris[t*3+1]=tris[t*3+2];tris[t*3+2]=x;if(par)par[t]^=1;}}}
    return adj;};
  par=new Uint8Array(tris.length/3);let adj=orient();for(let i=0;i<par.length;i++)rep.flipped+=par[i];par=null;
  // 3) tapar huecos: cada hueco es un lazo de aristas con una sola cara
  const next=new Map();for(const [key,l] of adj){if(l.length!==1)continue;const t=l[0];for(let k=0;k<3;k++){const a=tris[t*3+k],b=tris[t*3+(k+1)%3];if(edgeKey(a,b)===key){let m=next.get(b);if(!m)next.set(b,m=[]);m.push(a);}}} // el tapón recorre la arista al revés: b→a
  const used=new Set();const loops=[];
  for(const [start,outs] of next){for(const first of outs){if(used.has(start+'>'+first))continue;let loop=[start],cur=first,ok=true;used.add(start+'>'+first);
      for(let guard=0;cur!==start;guard++){
        const k=loop.indexOf(cur);if(k>0)loops.push(loop.splice(k)); // el hueco se toca a sí mismo en este vértice: son dos huecos
        loop.push(cur);const o=next.get(cur);const nx=o&&o.find(v=>!used.has(cur+'>'+v));if(nx===undefined||guard>20000){ok=false;break;}used.add(cur+'>'+nx);cur=nx;}
      if(ok)loops.push(loop);else rep.skipped++;}}
  for(const loop of loops){{
      if(loop.length<3){rep.skipped++;continue;}
      rep.holes++;
      // se cierra cortando "orejas": el vértice de ángulo más cerrado se une con sus dos vecinos, sin vértices nuevos
      const P3=v=>[V3[v*3],V3[v*3+1],V3[v*3+2]];let N=[0,0,0];
      for(let i=0;i<loop.length;i++){const A=P3(loop[i]),B=P3(loop[(i+1)%loop.length]);N[0]+=(A[1]-B[1])*(A[2]+B[2]);N[1]+=(A[2]-B[2])*(A[0]+B[0]);N[2]+=(A[0]-B[0])*(A[1]+B[1]);}
      const L=loop.slice();
      while(L.length>3){let best=-1,bs=Infinity;const m=L.length;
        for(let i=0;i<m;i++){const A=P3(L[(i+m-1)%m]),B=P3(L[i]),C=P3(L[(i+1)%m]);const u=V.sub(A,B),w=V.sub(C,B);const lu=V.len(u),lw=V.len(w);if(lu<1e-12||lw<1e-12){best=i;break;}
          let sc=Math.acos(clamp(V.dot(u,w)/(lu*lw),-1,1));
          if(V.dot(V.cross(V.sub(B,A),V.sub(C,B)),N)<=0)sc+=10;         // oreja hacia adentro del hueco: solo si no hay otra
          if(adj.has(edgeKey(L[(i+m-1)%m],L[(i+1)%m])))sc+=100;           // esa arista ya existe: se evitaría una cara encimada
          if(sc<bs){bs=sc;best=i;}}
        const a0=L[(best+m-1)%m],b0=L[best],c0=L[(best+1)%m];tris.push(a0,b0,c0);rep.holeTris++;adj.set(edgeKey(a0,c0),[]);L.splice(best,1);}
      tris.push(L[0],L[1],L[2]);rep.holeTris++;}}
  if(rep.holes)adj=orient();
  let open=0;for(const l of adj.values())if(l.length===1)open++;rep.open=open;
  const out=new Float32Array(tris.length*3);for(let i=0;i<tris.length;i++){const v=tris[i]*3;out[i*3]=V3[v];out[i*3+1]=V3[v+1];out[i*3+2]=V3[v+2];}
  rep.changed=rep.degenerate+rep.duplicate+rep.flipped+rep.holes>0;rep.tris=tris.length/3;
  return{pos:out,rep};
}
function buildTriGrid(M){
  const pad=M.diag*1e-3+1e-3;
  const min=[M.bmin[0]-pad,M.bmin[1]-pad,M.bmin[2]-pad];
  const ext=[M.bmax[0]-M.bmin[0]+2*pad,M.bmax[1]-M.bmin[1]+2*pad,M.bmax[2]-M.bmin[2]+2*pad];
  const target=clamp(M.nT*1.2,1000,260000);
  let cs=Math.cbrt(ext[0]*ext[1]*ext[2]/target);
  const dims=ext.map(e=>clamp(Math.ceil(e/cs),1,160));
  cs=Math.max(ext[0]/dims[0],ext[1]/dims[1],ext[2]/dims[2]);
  const [nx,ny,nz]=[Math.ceil(ext[0]/cs),Math.ceil(ext[1]/cs),Math.ceil(ext[2]/cs)];
  const nC=nx*ny*nz;const cnt=new Int32Array(nC+1);const P=M.pos;
  const rng=(t)=>{const o=t*9;let x0=Math.min(P[o],P[o+3],P[o+6]),x1=Math.max(P[o],P[o+3],P[o+6]),y0=Math.min(P[o+1],P[o+4],P[o+7]),y1=Math.max(P[o+1],P[o+4],P[o+7]),z0=Math.min(P[o+2],P[o+5],P[o+8]),z1=Math.max(P[o+2],P[o+5],P[o+8]);
    return [clamp(Math.floor((x0-min[0])/cs),0,nx-1),clamp(Math.floor((x1-min[0])/cs),0,nx-1),clamp(Math.floor((y0-min[1])/cs),0,ny-1),clamp(Math.floor((y1-min[1])/cs),0,ny-1),clamp(Math.floor((z0-min[2])/cs),0,nz-1),clamp(Math.floor((z1-min[2])/cs),0,nz-1)];};
  const R=new Int32Array(M.nT*6);
  for(let t=0;t<M.nT;t++){const r=rng(t);R.set(r,t*6);for(let k=r[4];k<=r[5];k++)for(let j=r[2];j<=r[3];j++)for(let i=r[0];i<=r[1];i++)cnt[i+nx*(j+ny*k)+1]++;}
  for(let i=0;i<nC;i++)cnt[i+1]+=cnt[i];
  const items=new Int32Array(cnt[nC]);const fill=cnt.slice(0,nC);
  for(let t=0;t<M.nT;t++){const o=t*6;for(let k=R[o+4];k<=R[o+5];k++)for(let j=R[o+2];j<=R[o+3];j++)for(let i=R[o];i<=R[o+1];i++){items[fill[i+nx*(j+ny*k)]++]=t;}}
  M.grid={min,cs,nx,ny,nz,start:cnt,items,max:[min[0]+nx*cs,min[1]+ny*cs,min[2]+nz*cs]};
  M.mark=new Uint32Array(M.nT);M.stamp=1;
}
const HIT={t:0,tri:-1,u:0,v:0};
function raycast(M,ox,oy,oz,dx,dy,dz,tmax){
  const g=M.grid;let t0=0,t1=tmax;
  const o=[ox,oy,oz],d=[dx,dy,dz];
  for(let c=0;c<3;c++){
    if(Math.abs(d[c])<1e-12){if(o[c]<g.min[c]||o[c]>g.max[c])return false;}
    else{let ta=(g.min[c]-o[c])/d[c],tb=(g.max[c]-o[c])/d[c];if(ta>tb){const s=ta;ta=tb;tb=s;}if(ta>t0)t0=ta;if(tb<t1)t1=tb;if(t0>t1)return false;}
  }
  const cs=g.cs;
  let ix=clamp(Math.floor((ox+dx*t0-g.min[0])/cs),0,g.nx-1),iy=clamp(Math.floor((oy+dy*t0-g.min[1])/cs),0,g.ny-1),iz=clamp(Math.floor((oz+dz*t0-g.min[2])/cs),0,g.nz-1);
  const sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1;
  const tdx=dx!==0?cs/Math.abs(dx):Infinity,tdy=dy!==0?cs/Math.abs(dy):Infinity,tdz=dz!==0?cs/Math.abs(dz):Infinity;
  let tmx=dx!==0?((g.min[0]+(ix+(dx>0?1:0))*cs)-ox)/dx:Infinity;
  let tmy=dy!==0?((g.min[1]+(iy+(dy>0?1:0))*cs)-oy)/dy:Infinity;
  let tmz=dz!==0?((g.min[2]+(iz+(dz>0?1:0))*cs)-oz)/dz:Infinity;
  if(++M.stamp>4e9){M.mark.fill(0);M.stamp=1;}
  const st=M.stamp,P=M.pos,mark=M.mark;let best=Infinity;
  for(let guard=0;guard<10000;guard++){
    const cell=ix+g.nx*(iy+g.ny*iz);
    for(let q=g.start[cell],e=g.start[cell+1];q<e;q++){
      const t=g.items[q];if(mark[t]===st)continue;mark[t]=st;
      const b=t*9;const ax=P[b],ay=P[b+1],az=P[b+2];
      const e1x=P[b+3]-ax,e1y=P[b+4]-ay,e1z=P[b+5]-az,e2x=P[b+6]-ax,e2y=P[b+7]-ay,e2z=P[b+8]-az;
      const px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x;
      const det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-14)continue;
      const inv=1/det;const tx=ox-ax,ty=oy-ay,tz=oz-az;
      const u=(tx*px+ty*py+tz*pz)*inv;if(u<-1e-7||u>1+1e-7)continue;
      const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x;
      const v=(dx*qx+dy*qy+dz*qz)*inv;if(v<-1e-7||u+v>1+1e-7)continue;
      const tt=(e2x*qx+e2y*qy+e2z*qz)*inv;
      if(tt>=0&&tt<best&&tt<=tmax){best=tt;HIT.tri=t;HIT.u=u;HIT.v=v;}
    }
    const tExit=Math.min(tmx,tmy,tmz);
    if(best<=tExit||tExit>t1)break;
    if(tmx<=tmy&&tmx<=tmz){ix+=sx;if(ix<0||ix>=g.nx)break;tmx+=tdx;}
    else if(tmy<=tmz){iy+=sy;if(iy<0||iy>=g.ny)break;tmy+=tdy;}
    else{iz+=sz;if(iz<0||iz>=g.nz)break;tmz+=tdz;}
  }
  if(best===Infinity)return false;HIT.t=best;return true;
}
/* Distancia de un punto a la superficie de la pieza (la cara más cercana). Busca por casillas de la malla, de la del punto
   hacia afuera, y se detiene cuando ya nada más lejano puede quedar más cerca. `tope`: no interesa nada más lejos que eso. */
function distanciaAPieza(M,x,y,z,tope){
  const g=M.grid,cs=g.cs,P=M.pos,mark=M.mark;if(++M.stamp>4e9){M.mark.fill(0);M.stamp=1;}const st=M.stamp;
  const ci=clamp(Math.floor((x-g.min[0])/cs),0,g.nx-1),cj=clamp(Math.floor((y-g.min[1])/cs),0,g.ny-1),ck=clamp(Math.floor((z-g.min[2])/cs),0,g.nz-1);let best=tope*tope;
  const lado=Math.max(g.nx,g.ny,g.nz);
  for(let r=0;r<=lado;r++){if(r>1&&best<=(r-1)*(r-1)*cs*cs)break;
    const k0=Math.max(0,ck-r),k1=Math.min(g.nz-1,ck+r),j0=Math.max(0,cj-r),j1=Math.min(g.ny-1,cj+r),i0=Math.max(0,ci-r),i1=Math.min(g.nx-1,ci+r);
    for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++){const cara=k===ck-r||k===ck+r||j===cj-r||j===cj+r;
      for(let i=i0;i<=i1;i++){if(!cara&&i!==ci-r&&i!==ci+r)continue; // sólo la capa de afuera: lo de adentro ya se vio
        const cell=i+g.nx*(j+g.ny*k);
        for(let q=g.start[cell],e=g.start[cell+1];q<e;q++){const t=g.items[q];if(mark[t]===st)continue;mark[t]=st;const d=d2Triangulo(P,t*9,x,y,z);if(d<best)best=d;}}}}
  return Math.sqrt(best);
}
// distancia² de un punto a un triángulo (por zonas: vértice, arista o cara)
function d2Triangulo(P,b,x,y,z){
  const ax=P[b],ay=P[b+1],az=P[b+2],ux=P[b+3]-ax,uy=P[b+4]-ay,uz=P[b+5]-az,vx=P[b+6]-ax,vy=P[b+7]-ay,vz=P[b+8]-az,wx=x-ax,wy=y-ay,wz=z-az;
  const d1=ux*wx+uy*wy+uz*wz,d2=vx*wx+vy*wy+vz*wz;let s=0,t=0;
  if(d1<=0&&d2<=0){s=0;t=0;}
  else{const uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz,d3=d1-uu,d4=d2-uv,d5=d1-uv,d6=d2-vv;
    if(d3>=0&&d4<=d3){s=1;t=0;}
    else if(d6>=0&&d5<=d6){s=0;t=1;}
    else{const vc=d1*d4-d3*d2,vb=d5*d2-d1*d6,va=d3*d6-d5*d4;
      if(vc<=0&&d1>=0&&d3<=0){s=d1/(d1-d3);t=0;}
      else if(vb<=0&&d2>=0&&d6<=0){s=0;t=d2/(d2-d6);}
      else if(va<=0&&d4-d3>=0&&d5-d6>=0){t=(d4-d3)/((d4-d3)+(d5-d6));s=1-t;}
      else{const q=va+vb+vc;if(Math.abs(q)<1e-30){s=0;t=0;}else{s=vb/q;t=vc/q;}}}}
  const ex=wx-ux*s-vx*t,ey=wy-uy*s-vy*t,ez=wz-uz*s-vz*t;return ex*ex+ey*ey+ez*ez;
}
function hitNormal(M,dx,dy,dz){
  const t=HIT.tri,u=HIT.u,v=HIT.v,w=1-u-v,c=M.cn,b=t*9;
  let nx=c[b]*w+c[b+3]*u+c[b+6]*v,ny=c[b+1]*w+c[b+4]*u+c[b+7]*v,nz=c[b+2]*w+c[b+5]*u+c[b+8]*v;
  const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  if(nx*dx+ny*dy+nz*dz>0){nx=-nx;ny=-ny;nz=-nz;}
  return [nx,ny,nz];
}
function surfacePoints(M,maxPts=260000){
  let s=clamp(M.diag/240,0.15,2.5);
  if(M.totalArea/(s*s)>maxPts)s=Math.sqrt(M.totalArea/maxPts);
  const rnd=mulberry(7);const out=[];const P=M.pos;const s2=s*s;
  for(let t=0;t<M.nT;t++){
    const n=Math.floor(M.area[t]/s2+rnd());const o=t*9;
    for(let k=0;k<n;k++){let a=rnd(),b=rnd();if(a+b>1){a=1-a;b=1-b;}const c=1-a-b;
      out.push(P[o]*c+P[o+3]*a+P[o+6]*b,P[o+1]*c+P[o+4]*a+P[o+7]*b,P[o+2]*c+P[o+5]*a+P[o+8]*b);}
    if(t%3===0)out.push((P[o]+P[o+3]+P[o+6])/3,(P[o+1]+P[o+4]+P[o+7])/3,(P[o+2]+P[o+5]+P[o+8])/3);
  }
  for(let i=0;i<P.length;i+=9)out.push(P[i],P[i+1],P[i+2]);
  return {pts:out,spacing:s};
}
function buildPointGrid(arr,cc){
  const n=arr.length/3|0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++)for(let c=0;c<3;c++){const v=arr[i*3+c];if(v<min[c])min[c]=v;if(v>max[c])max[c]=v;}
  for(let c=0;c<3;c++){min[c]-=1e-3;max[c]+=1e-3;}
  const dims=[0,1,2].map(c=>clamp(Math.ceil((max[c]-min[c])/cc),1,96));
  const cs=[0,1,2].map(c=>(max[c]-min[c])/dims[c]);
  const [nx,ny,nz]=dims;const nC=nx*ny*nz;const cnt=new Int32Array(nC+1);const cellOf=new Int32Array(n);
  for(let i=0;i<n;i++){const ix=Math.min(nx-1,Math.floor((arr[i*3]-min[0])/cs[0])),iy=Math.min(ny-1,Math.floor((arr[i*3+1]-min[1])/cs[1])),iz=Math.min(nz-1,Math.floor((arr[i*3+2]-min[2])/cs[2]));const c=ix+nx*(iy+ny*iz);cellOf[i]=c;cnt[c+1]++;}
  for(let i=0;i<nC;i++)cnt[i+1]+=cnt[i];
  const P=new Float32Array(n*3);const fill=cnt.slice(0,nC);
  for(let i=0;i<n;i++){const d=fill[cellOf[i]]++;P[d*3]=arr[i*3];P[d*3+1]=arr[i*3+1];P[d*3+2]=arr[i*3+2];}
  return {P,start:cnt,min,max,cs,nx,ny,nz,n};
}
function cellRange(G,lo,hi){
  return [clamp(Math.floor((lo[0]-G.min[0])/G.cs[0]),0,G.nx-1),clamp(Math.floor((hi[0]-G.min[0])/G.cs[0]),0,G.nx-1),
          clamp(Math.floor((lo[1]-G.min[1])/G.cs[1]),0,G.ny-1),clamp(Math.floor((hi[1]-G.min[1])/G.cs[1]),0,G.ny-1),
          clamp(Math.floor((lo[2]-G.min[2])/G.cs[2]),0,G.nz-1),clamp(Math.floor((hi[2]-G.min[2])/G.cs[2]),0,G.nz-1)];
}
function sphereHit(G,cx,cy,cz,r){
  if(r<=0)return false;
  if(cx+r<G.min[0]||cx-r>G.max[0]||cy+r<G.min[1]||cy-r>G.max[1]||cz+r<G.min[2]||cz-r>G.max[2])return false;
  const R=cellRange(G,[cx-r,cy-r,cz-r],[cx+r,cy+r,cz+r]);const r2=r*r,P=G.P;
  for(let k=R[4];k<=R[5];k++)for(let j=R[2];j<=R[3];j++){const base=G.nx*(j+G.ny*k);
    for(let q=G.start[base+R[0]],e=G.start[base+R[1]+1];q<e;q++){const dx=P[q*3]-cx,dy=P[q*3+1]-cy,dz=P[q*3+2]-cz;if(dx*dx+dy*dy+dz*dz<r2)return true;}}
  return false;
}
function cylHit(G,A,d,h0,h1,r){
  if(r<=0||h1<=h0)return false;
  const p0=V.madd(A,d,h0),p1=V.madd(A,d,h1);
  const lo=[Math.min(p0[0],p1[0])-r,Math.min(p0[1],p1[1])-r,Math.min(p0[2],p1[2])-r],hi=[Math.max(p0[0],p1[0])+r,Math.max(p0[1],p1[1])+r,Math.max(p0[2],p1[2])+r];
  if(hi[0]<G.min[0]||lo[0]>G.max[0]||hi[1]<G.min[1]||lo[1]>G.max[1]||hi[2]<G.min[2]||lo[2]>G.max[2])return false;
  const R=cellRange(G,lo,hi);const r2=r*r,P=G.P,ax=A[0],ay=A[1],az=A[2],dx=d[0],dy=d[1],dz=d[2];
  for(let k=R[4];k<=R[5];k++)for(let j=R[2];j<=R[3];j++){const base=G.nx*(j+G.ny*k);
    for(let q=G.start[base+R[0]],e=G.start[base+R[1]+1];q<e;q++){
      const wx=P[q*3]-ax,wy=P[q*3+1]-ay,wz=P[q*3+2]-az;const s=wx*dx+wy*dy+wz*dz;if(s<h0||s>h1)continue;
      if(wx*wx+wy*wy+wz*wz-s*s<r2)return true;}}
  return false;
}

/* =========================================================
   HERRAMIENTAS: perfil y radios efectivos
   ========================================================= */
function toolH(tl,d){ // altura del filo sobre la punta a distancia radial d (herramienta vertical)
  const R=tl.D/2;if(d>R+1e-9)return Infinity;let h;
  switch(tl.type){
    case 'ball':h=R-Math.sqrt(Math.max(0,R*R-d*d));break;
    case 'flat':h=0;break;
    case 'bull':{const r=Math.min(tl.r,R),e=R-r;if(d<=e)h=0;else{const q=d-e;h=r-Math.sqrt(Math.max(0,r*r-q*q));}break;}
    case 'vbit':case 'drill':h=d/Math.tan(clamp(tl.angle,1,179)/2*DEG);break;
    case 'taperball':{const rt=Math.min(tl.tipD/2,R),a=clamp(tl.taper,0.1,45)*DEG,d0=rt*Math.cos(a);if(d<=d0)h=rt-Math.sqrt(Math.max(0,rt*rt-d*d));else h=rt-rt*Math.sin(a)+(d-d0)/Math.tan(a);break;}
    default:h=0;
  }
  return Math.min(h,tl.fluteLen);
}
/* El mismo perfil, listo para usarse cientos de millones de veces: devuelve h(d) con las constantes de la fresa ya
   calculadas (toolH repite senos, cosenos y tangentes en cada llamada). Da exactamente los mismos números que toolH.
   Se guarda por fresa y se rehace si le cambian una medida. */
const PERFIL_FRESA=new WeakMap();
function perfilFresa(tl){
  const c=PERFIL_FRESA.get(tl);
  if(c&&c.type===tl.type&&c.D===tl.D&&c.r===tl.r&&c.angle===tl.angle&&c.tipD===tl.tipD&&c.taper===tl.taper&&c.fluteLen===tl.fluteLen)return c.h;
  const R=tl.D/2,fl=tl.fluteLen,lim=R+1e-9;let h;
  switch(tl.type){
    case 'ball':{const R2=R*R;h=d=>{if(d>lim)return Infinity;const q=R2-d*d,v=R-(q>0?Math.sqrt(q):0);return v<fl?v:fl;};break;}
    case 'bull':{const r=Math.min(tl.r,R),e=R-r,r2=r*r,f0=fl<0?fl:0;h=d=>{if(d>lim)return Infinity;if(d<=e)return f0;const q=d-e,w=r2-q*q,v=r-(w>0?Math.sqrt(w):0);return v<fl?v:fl;};break;}
    case 'vbit':case 'drill':{const t=Math.tan(clamp(tl.angle,1,179)/2*DEG);h=d=>d>lim?Infinity:Math.min(d/t,fl);break;}
    case 'taperball':{const rt=Math.min(tl.tipD/2,R),a=clamp(tl.taper,0.1,45)*DEG,d0=rt*Math.cos(a),rt2=rt*rt,base=rt-rt*Math.sin(a),ta=Math.tan(a);
      h=d=>{if(d>lim)return Infinity;let v;if(d<=d0){const w=rt2-d*d;v=rt-(w>0?Math.sqrt(w):0);}else v=base+(d-d0)/ta;return v<fl?v:fl;};break;}
    default:{const f0=fl<0?fl:0;h=d=>d>lim?Infinity:f0;} // plana y cualquier otra
  }
  PERFIL_FRESA.set(tl,{type:tl.type,D:tl.D,r:tl.r,angle:tl.angle,tipD:tl.tipD,taper:tl.taper,fluteLen:tl.fluteLen,h});
  return h;
}
/* CONTACTO EXACTO de la fresa vertical con la pieza («dejar caer la fresa»): devuelve z(x,y) = lo más abajo que puede
   llegar la punta en ese lugar sin morder ningún triángulo de la malla. Revisa vértices, aristas y caras con la forma
   real de la fresa; no usa cuadrícula de alturas, así que una pared recta queda donde está y no a ±1 casilla.
   Fuera de la pieza devuelve -Infinity. */
const INDICE_CAIDA=new WeakMap();
function indiceCaida(M,lado){ // triángulos por casilla (vista desde arriba), los más altos primero
  const c0=INDICE_CAIDA.get(M);if(c0&&c0.lado===lado)return c0;
  const pos=M.pos,W=M.bmax[0]-M.bmin[0],Hh=M.bmax[1]-M.bmin[1];const c=Math.max(clamp(Math.sqrt(W*Hh*4/M.nT),lado/6,lado),Math.sqrt(W*Hh/250000),1e-3); // unas 4 caras por casilla
  const nx=Math.floor(W/c)+1,ny=Math.floor(Hh/c)+1,ini=new Int32Array(nx*ny+1),zM=new Float32Array(M.nT),x0=M.bmin[0],y0=M.bmin[1];
  const caja=t=>{const o=t*9;return [Math.floor((Math.min(pos[o],pos[o+3],pos[o+6])-x0)/c),Math.min(nx-1,Math.floor((Math.max(pos[o],pos[o+3],pos[o+6])-x0)/c)),Math.floor((Math.min(pos[o+1],pos[o+4],pos[o+7])-y0)/c),Math.min(ny-1,Math.floor((Math.max(pos[o+1],pos[o+4],pos[o+7])-y0)/c))];};
  const orden=new Int32Array(M.nT);for(let t=0;t<M.nT;t++){const o=t*9;zM[t]=Math.max(pos[o+2],pos[o+5],pos[o+8]);orden[t]=t;const b=caja(t);for(let j=b[2];j<=b[3];j++)for(let i=b[0];i<=b[1];i++)ini[j*nx+i+1]++;}
  for(let k=0;k<nx*ny;k++)ini[k+1]+=ini[k];
  orden.sort((a,b)=>zM[b]-zM[a]);const lista=new Int32Array(ini[nx*ny]),pon=ini.slice(0,nx*ny);
  for(const t of orden){const b=caja(t);for(let j=b[2];j<=b[3];j++)for(let i=b[0];i<=b[1];i++)lista[pon[j*nx+i]++]=t;}
  const r={lado,c,nx,ny,x0,y0,ini,lista,zM,vez:new Int32Array(M.nT),n:0,parte:reparteCaida(M)};INDICE_CAIDA.set(M,r);return r;
}
/* Qué revisa cada triángulo: bits 1-2-4 sus vértices, 8-16-32 sus aristas. Cada vértice y cada arista se revisa una sola
   vez, y no se revisan las aristas hundidas ni las planas: ahí la fresa siempre toca antes una de las dos caras.
   «Hundida» se decide viendo desde arriba, sin fiarse de hacia dónde mira cada cara: muchos STL las traen volteadas. */
function reparteCaida(M){
  const {nT,vid,pos,fn,nv}=M,parte=new Uint8Array(nT),visto=new Uint8Array(nv),ar=new Map();
  for(let t=0;t<nT;t++)for(let k=0;k<3;k++){const a=vid[t*3+k];if(!visto[a]){visto[a]=1;parte[t]|=1<<k;}
    const b=vid[t*3+(k+1)%3];if(a===b)continue;const key=a<b?a*nv+b:b*nv+a,q=ar.get(key);if(q===undefined){ar.set(key,t*3+k);continue;}if(q<0)continue;
    ar.set(key,-1); // segunda cara de esta arista: se decide aquí
    const t1=q/3|0,k1=q%3,nz=fn[t1*3+2];
    if(Math.abs(nz)>1e-3&&Math.abs(fn[t*3+2])>1e-3){
      const e=t1*9+k1*3,g=t1*9+((k1+1)%3)*3,o1=t1*9+((k1+2)%3)*3,o=t*9+((k+2)%3)*3,dx=pos[g]-pos[e],dy=pos[g+1]-pos[e+1];
      const l1=dx*(pos[o1+1]-pos[e+1])-dy*(pos[o1]-pos[e]),l2=dx*(pos[o+1]-pos[e+1])-dy*(pos[o]-pos[e]); // ¿una cara a cada lado de la arista?
      const sube=Math.sign(nz)*((pos[o]-pos[e])*fn[t1*3]+(pos[o+1]-pos[e+1])*fn[t1*3+1]+(pos[o+2]-pos[e+2])*nz); // la otra cara, ¿queda por arriba de este plano?
      if(l1*l2<0&&sube>=-1e-7)continue;}
    parte[t1]|=8<<k1;}
  for(const q of ar.values())if(q>=0)parte[q/3|0]|=8<<(q%3); // orillas de una malla abierta
  return parte;
}
/* El filo de la fresa para las cuentas de contacto: su radio, su perfil y cómo toca un vértice, una arista o una cara.
   Lo comparten el contacto vertical (3 ejes y caras indexadas) y el radial (4.º eje continuo). */
function filoDeFresa(tl){
  const R=tl.D/2-1e-4,R2=R*R,h=perfilFresa(tl); // 0.1 µm menos: rozar una pared no es morderla
  const plana=!['ball','bull','vbit','drill','taperball'].includes(tl.type);
  /* En una fresa cónica larga el filo se acaba (fluteLen) antes de llegar a su diámetro completo, y de ahí para afuera el
     perfil es plano: h(d) = lo menor entre el cono y el largo del filo. Las búsquedas de abajo necesitan un perfil que sólo
     suba cada vez más, así que se hacen dos cuentas por separado y se queda la más alta: el cono sin recortar (hc) y la
     tapa plana a la altura del filo (fl). Sin esto, junto al extremo de una arista la punta bajaba de más (0.4 a 5 mm). */
  const fl=tl.fluteLen,hs=plana?h:perfilFresa({...tl,fluteLen:1e9}),tapado=!plana&&hs(R)>fl,hc=tapado?hs:h;
  // distancia al centro donde la fresa toca una cara con pendiente m (donde el perfil tiene esa misma pendiente)
  let dToca;
  if(plana)dToca=()=>R;
  else if(tl.type==='ball')dToca=m=>R*m/Math.sqrt(1+m*m);
  else if(tl.type==='bull'){const r=Math.min(tl.r,tl.D/2),e=tl.D/2-r;dToca=m=>Math.min(R,e+r*m/Math.sqrt(1+m*m));}
  else if(tl.type==='taperball'){const rt=Math.min(tl.tipD/2,tl.D/2),a=clamp(tl.taper,0.1,45)*DEG,d0=rt*Math.cos(a),k=1/Math.tan(a);dToca=m=>m>k?R:Math.min(d0,rt*m/Math.sqrt(1+m*m),R);}
  else{const k=1/Math.tan(clamp(tl.angle,1,179)/2*DEG);dToca=m=>m>k?R:0;}
  // radio más cerrado de la punta: en una arista corta, la cima entre sus dos extremos sube a lo más largo²/(8·radio)
  const rPunta=tl.type==='ball'?tl.D/2:tl.type==='bull'?Math.min(tl.r,tl.D/2):tl.type==='taperball'?Math.min(tl.tipD/2,tl.D/2):0,corta2=rPunta*8*0.002;
  const bola=tl.type==='ball'?tl.D/2:0,PHI=0.6180339887498949;
  const arista=(ax,ay,az,bx,by,bz,x,y,best)=>{
    if(az<=best&&bz<=best)return best;
    const dx=bx-ax,dy=by-ay,dz=bz-az,L2=dx*dx+dy*dy;if(L2<1e-14)return best; // vertical: ya la cubren sus vértices
    const fx=ax-x,fy=ay-y,b=(fx*dx+fy*dy)/L2,q=b*b-(fx*fx+fy*fy-R2)/L2;if(q<=0)return best;
    const s=Math.sqrt(q);let t0=-b-s,t1=-b+s;if(t0<0)t0=0;if(t1>1)t1=1;if(t1<t0)return best;
    const za=az+dz*t0,zb=az+dz*t1,zt=za>zb?za:zb;if(zt<=best)return best;
    if(plana)return zt;
    if(tapado&&zt-fl>best)best=zt-fl; // la tapa: toca con lo más alto de la arista
    if(L2<corta2&&t0===0&&t1===1)return best; // menos de 0.002 mm: la cubren sus vértices
    {const tc=-b<t0?t0:-b>t1?t1:-b,px=fx+dx*tc,py=fy+dy*tc,d=Math.sqrt(px*px+py*py);if(zt-hc(d<R?d:R)<=best+0.001)return best;} // ni en el mejor caso sube
    const f=t=>{const px=fx+dx*t,py=fy+dy*t,d=Math.sqrt(px*px+py*py);return az+dz*t-hc(d<R?d:R);};
    // la altura permitida a lo largo de la arista sube y luego baja (es cóncava): se busca la cima
    if(bola){ // con fórmula: dónde toca una esfera a una recta inclinada
      const px=fx-b*dx,py=fy-b*dy,w=bola*bola-px*px-py*py,ro=w>0?Math.sqrt(w):0,L=Math.sqrt(L2),m=dz/L,t=-b+ro*m/Math.sqrt(1+m*m)/L,v=f(t<t0?t0:t>t1?t1:t);
      return v>best?v:best;}
    {const f0=f(t0),f1=f(t1),fm=f((t0+t1)/2);best=Math.max(best,f0,f1,fm);
      if(fm+Math.max(0,fm-f0,fm-f1)<=best+0.001)return best;} // por ser cóncava, no puede pasar de ahí
    let lo=t0,hi=t1,p=hi-(hi-lo)*PHI,g=lo+(hi-lo)*PHI,fp=f(p),fg=f(g);
    const fino=0.02/Math.sqrt(L2);for(let i=0;i<30&&hi-lo>fino;i++){if(fp>fg){hi=g;g=p;fg=fp;p=hi-(hi-lo)*PHI;fp=f(p);}else{lo=p;p=g;fp=fg;g=lo+(hi-lo)*PHI;fg=f(g);}}
    return Math.max(best,fp,fg);
  };
  return {R,R2,h,dToca,arista,tapado,fl};
}
const dentroDe=(ax,ay,bx,by,ex,ey,x,y)=>{const a=(bx-ax)*(y-ay)-(by-ay)*(x-ax),b=(ex-bx)*(y-by)-(ey-by)*(x-bx),c=(ax-ex)*(y-ey)-(ay-ey)*(x-ex);return (a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0);};
function caidaExacta(M,tl){
  const {R,R2,h,dToca,arista,tapado,fl}=filoDeFresa(tl),I=indiceCaida(M,tl.D/2),{c,nx,ny,x0,y0,ini,lista,zM,vez,parte}=I,pos=M.pos,fn=M.fn;
  return (x,y)=>{
    let best=-Infinity;const i0=Math.max(0,Math.floor((x-R-x0)/c)),i1=Math.min(nx-1,Math.floor((x+R-x0)/c)),j0=Math.max(0,Math.floor((y-R-y0)/c)),j1=Math.min(ny-1,Math.floor((y+R-y0)/c));
    const n=++I.n;
    // primero la casilla del centro: casi siempre tiene el contacto, y lo demás se descarta con una cuenta
    const ci=Math.max(i0,Math.min(i1,Math.floor((x-x0)/c))),cj=Math.max(j0,Math.min(j1,Math.floor((y-y0)/c)));
    for(let w=-1,tot=(i1-i0+1)*(j1-j0+1);w<tot;w++){const i=w<0?ci:i0+w%(i1-i0+1),j=w<0?cj:j0+Math.floor(w/(i1-i0+1));if(i1<i0||j1<j0)break;const k=j*nx+i;
      if(ini[k]===ini[k+1]||(w>=0&&i===ci&&j===cj))continue;
      const kx=Math.max(0,x0+i*c-x,x-x0-(i+1)*c),ky=Math.max(0,y0+j*c-y,y-y0-(j+1)*c),k2=kx*kx+ky*ky;if(k2>=R2||zM[lista[ini[k]]]<=best)continue;
      const tapa=best0=>best0+h(Math.sqrt(k2))+1e-4;let corte=tapa(best); // lo más alto de la casilla ya no alcanza a tocar: se deja
      for(let q=ini[k],qe=ini[k+1];q<qe;q++){const t=lista[q];if(zM[t]<=corte)break;if(vez[t]===n)continue;vez[t]=n;
        const o=t*9,ax=pos[o],ay=pos[o+1],az=pos[o+2],bx=pos[o+3],by=pos[o+4],bz=pos[o+5],ex=pos[o+6],ey=pos[o+7],ez=pos[o+8];
        const qx=Math.max(0,Math.min(ax,bx,ex)-x,x-Math.max(ax,bx,ex)),qy=Math.max(0,Math.min(ay,by,ey)-y,y-Math.max(ay,by,ey)),q2=qx*qx+qy*qy;
        if(q2>=R2||zM[t]-h(Math.sqrt(q2))<=best+1e-4)continue;
        const pa=parte[t];let d,z;if(pa&1&&(d=(ax-x)*(ax-x)+(ay-y)*(ay-y))<R2&&az>best){z=az-h(Math.sqrt(d));if(z>best)best=z;}
        if(pa&2&&(d=(bx-x)*(bx-x)+(by-y)*(by-y))<R2&&bz>best){z=bz-h(Math.sqrt(d));if(z>best)best=z;}
        if(pa&4&&(d=(ex-x)*(ex-x)+(ey-y)*(ey-y))<R2&&ez>best){z=ez-h(Math.sqrt(d));if(z>best)best=z;}
        const nz=fn[t*3+2];
        if(Math.abs(nz)>1e-5){const gx=-fn[t*3]/nz,gy=-fn[t*3+1]/nz,m=Math.sqrt(gx*gx+gy*gy),dt=m>1e-9?dToca(m):0,px=m>1e-9?x+gx/m*dt:x,py=m>1e-9?y+gy/m*dt:y;
          const s1=(bx-ax)*(py-ay)-(by-ay)*(px-ax),s2=(ex-bx)*(py-by)-(ey-by)*(px-bx),s3=(ax-ex)*(py-ey)-(ay-ey)*(px-ex);
          const eps=1e-6*Math.abs((bx-ax)*(ey-ay)-(by-ay)*(ex-ax)); // un pelo de más en la orilla: entre dos caras no queda rendija
          if((s1>=-eps&&s2>=-eps&&s3>=-eps)||(s1<=eps&&s2<=eps&&s3<=eps)){z=az+gx*(px-ax)+gy*(py-ay)-h(dt);if(z>best&&z<=zM[t]+1e-6){best=z;}}
          if(tapado&&dt<R){const u=x+gx/m*R,w=y+gy/m*R,zc=az+gx*(u-ax)+gy*(w-ay)-fl;if(m>1e-9&&zc>best&&zc<=zM[t]-fl+1e-6&&dentroDe(ax,ay,bx,by,ex,ey,u,w))best=zc;}}
        if(pa&8)best=arista(ax,ay,az,bx,by,bz,x,y,best);if(pa&16)best=arista(bx,by,bz,ex,ey,ez,x,y,best);if(pa&32)best=arista(ex,ey,ez,ax,ay,az,x,y,best);corte=tapa(best);
      }}
    return best;
  };
}
/* La misma malla vista con la fresa a un ángulo fijo del eje giratorio (una cara indexada): girada para que la fresa quede
   vertical. Con ella, caidaExacta(x, v) da la altura exacta sobre esa cara. */
function mallaGirada(M,th){
  const s=Math.sin(th),c=Math.cos(th),n=M.nT*9,pos=new Float32Array(n),fn=new Float32Array(M.nT*3),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i+=3){const x=M.pos[i],y=M.pos[i+1]*c-M.pos[i+2]*s,z=M.pos[i+1]*s+M.pos[i+2]*c;pos[i]=x;pos[i+1]=y;pos[i+2]=z;
    if(x<lo[0])lo[0]=x;if(x>hi[0])hi[0]=x;if(y<lo[1])lo[1]=y;if(y>hi[1])hi[1]=y;if(z<lo[2])lo[2]=z;if(z>hi[2])hi[2]=z;}
  for(let i=0;i<fn.length;i+=3){fn[i]=M.fn[i];fn[i+1]=M.fn[i+1]*c-M.fn[i+2]*s;fn[i+2]=M.fn[i+1]*s+M.fn[i+2]*c;}
  return {pos,fn,nT:M.nT,vid:M.vid,nv:M.nv,bmin:lo,bmax:hi};
}
/* CONTACTO EXACTO EN 4.º EJE CONTINUO: la fresa apunta al eje de giro (X) desde el ángulo th; devuelve el radio más chico
   al que puede bajar la punta en (x, th) sin morder la pieza. Misma cuenta que caidaExacta, girando cada triángulo
   cercano al ángulo de la fresa. Donde no hay pieza devuelve -Infinity. */
const INDICE_RADIAL=new WeakMap();
function indiceRadial(M,Rt){
  const c0=INDICE_RADIAL.get(M);if(c0&&c0.Rt===Rt)return c0;
  const pos=M.pos,nT=M.nT,rM=new Float32Array(nT),a0=new Float32Array(nT),aw=new Float32Array(nT),xA=new Float32Array(nT),xB=new Float32Array(nT),T=2*Math.PI;let rAll=0;
  const seg=(ay,az,by,bz)=>{const dy=by-ay,dz=bz-az,L=dy*dy+dz*dz,t=L>0?clamp(-(ay*dy+az*dz)/L,0,1):0;return Math.hypot(ay+dy*t,az+dz*t);};
  const giro=d=>{d%=T;return d>Math.PI?d-T:d<-Math.PI?d+T:d;};
  for(let t=0;t<nT;t++){const o=t*9,ay=pos[o+1],az=pos[o+2],by=pos[o+4],bz=pos[o+5],ey=pos[o+7],ez=pos[o+8];
    const r=Math.sqrt(Math.max(ay*ay+az*az,by*by+bz*bz,ey*ey+ez*ez));rM[t]=r;if(r>rAll)rAll=r;xA[t]=Math.min(pos[o],pos[o+3],pos[o+6]);xB[t]=Math.max(pos[o],pos[o+3],pos[o+6]);
    const s1=ay*bz-az*by,s2=by*ez-bz*ey,s3=ey*az-ez*ay,dentro=(s1>=0&&s2>=0&&s3>=0)||(s1<=0&&s2<=0&&s3<=0); // ¿el eje atraviesa el triángulo?
    const dmin=dentro?0:Math.min(seg(ay,az,by,bz),seg(by,bz,ey,ez),seg(ey,ez,ay,az));
    if(dmin<=Rt*1.002+1e-6){aw[t]=7;continue;} // tan cerca del eje que la fresa lo alcanza desde cualquier ángulo
    const f0=Math.atan2(ay,az),d1=giro(Math.atan2(by,bz)-f0),d2=giro(Math.atan2(ey,ez)-f0),lo=Math.min(0,d1,d2),hi=Math.max(0,d1,d2),d=Math.asin(Rt/dmin)+2e-3;
    a0[t]=f0+lo-d;aw[t]=hi-lo+2*d;}
  const x0=M.bmin[0],W=M.bmax[0]-x0,cx=Math.max(Rt/2,W/4000,1e-3),nx=Math.floor(W/cx)+1;
  let nb=clamp(Math.ceil(T*rAll/Math.max(Rt,0.5)),16,720),dB,ini;
  const cada=(t,fn)=>{const o=t*9,i0=Math.max(0,Math.floor((Math.min(pos[o],pos[o+3],pos[o+6])-x0)/cx)),i1=Math.min(nx-1,Math.floor((Math.max(pos[o],pos[o+3],pos[o+6])-x0)/cx));
    let b0=0,nB=nb;if(aw[t]<T){b0=Math.floor(a0[t]/dB);nB=Math.min(nb,Math.floor((a0[t]+aw[t])/dB)-b0+1);}
    for(let q=0;q<nB;q++){const b=(((b0+q)%nb)+nb)%nb;for(let i=i0;i<=i1;i++)fn(b*nx+i);}};
  for(;;){dB=T/nb;ini=new Int32Array(nx*nb+1);for(let t=0;t<nT;t++)cada(t,k=>{ini[k+1]++;});
    let tot=0;for(let k=1;k<ini.length;k++)tot+=ini[k];if(tot<=2.5e7||nb<=16)break;nb=Math.max(16,nb>>1);}
  for(let k=0;k<nx*nb;k++)ini[k+1]+=ini[k];
  const orden=new Int32Array(nT);for(let t=0;t<nT;t++)orden[t]=t;orden.sort((p,q)=>rM[q]-rM[p]); // los que más sobresalen primero
  const lista=new Int32Array(ini[nx*nb]),pon=ini.slice(0,nx*nb);for(const t of orden)cada(t,k=>{lista[pon[k]++]=t;});
  // cada vértice y cada arista se revisan una sola vez (aquí no se descartan aristas hundidas: la vista cambia con el giro)
  const parte=new Uint8Array(nT),visto=new Uint8Array(M.nv),ar=new Set(),vid=M.vid,nv=M.nv;
  for(let t=0;t<nT;t++)for(let k=0;k<3;k++){const a=vid[t*3+k],b=vid[t*3+(k+1)%3];if(!visto[a]){visto[a]=1;parte[t]|=1<<k;}
    if(a===b)continue;const key=a<b?a*nv+b:b*nv+a;if(!ar.has(key)){ar.add(key);parte[t]|=8<<k;}}
  const r={Rt,x0,cx,nx,nb,dB,ini,lista,rM,xA,xB,parte,vez:new Int32Array(nT),n:0};INDICE_RADIAL.set(M,r);return r;
}
function caidaRadial(M,tl){
  const {R,R2,h,dToca,arista,tapado,fl}=filoDeFresa(tl),I=indiceRadial(M,tl.D/2),{x0,cx,nx,nb,dB,ini,lista,rM,xA,xB,parte,vez}=I,pos=M.pos,fn=M.fn,T=2*Math.PI;
  let cola=new Int32Array(256),x=0,s=0,c=1,best=-Infinity;
  const una=(t,q2,zT)=>{ // un triángulo, ya girado al ángulo de la fresa
    const o=t*9,ax=pos[o],bx=pos[o+3],ex=pos[o+6],ay=pos[o+1]*c-pos[o+2]*s,az=pos[o+1]*s+pos[o+2]*c,by=pos[o+4]*c-pos[o+5]*s,bz=pos[o+4]*s+pos[o+5]*c,ey=pos[o+7]*c-pos[o+8]*s,ez=pos[o+7]*s+pos[o+8]*c;
    const pa=parte[t];let d,z;if(pa&1&&(d=(ax-x)*(ax-x)+ay*ay)<R2&&az>best){z=az-h(Math.sqrt(d));if(z>best)best=z;}
    if(pa&2&&(d=(bx-x)*(bx-x)+by*by)<R2&&bz>best){z=bz-h(Math.sqrt(d));if(z>best)best=z;}
    if(pa&4&&(d=(ex-x)*(ex-x)+ey*ey)<R2&&ez>best){z=ez-h(Math.sqrt(d));if(z>best)best=z;}
    const nz=fn[t*3+1]*s+fn[t*3+2]*c;
    if(Math.abs(nz)>1e-5){const gx=-fn[t*3]/nz,gy=-(fn[t*3+1]*c-fn[t*3+2]*s)/nz,m=Math.sqrt(gx*gx+gy*gy),dt=m>1e-9?dToca(m):0,px=m>1e-9?x+gx/m*dt:x,py=m>1e-9?gy/m*dt:0;
      const s1=(bx-ax)*(py-ay)-(by-ay)*(px-ax),s2=(ex-bx)*(py-by)-(ey-by)*(px-bx),s3=(ax-ex)*(py-ey)-(ay-ey)*(px-ex);
      const eps=1e-6*Math.abs((bx-ax)*(ey-ay)-(by-ay)*(ex-ax));
      if((s1>=-eps&&s2>=-eps&&s3>=-eps)||(s1<=eps&&s2<=eps&&s3<=eps)){z=az+gx*(px-ax)+gy*(py-ay)-h(dt);if(z>best&&z<=zT+1e-6)best=z;}
      if(tapado&&dt<R&&m>1e-9){const u=x+gx/m*R,w=gy/m*R,zc=az+gx*(u-ax)+gy*(w-ay)-fl;if(zc>best&&zc<=zT-fl+1e-6&&dentroDe(ax,ay,bx,by,ex,ey,u,w))best=zc;}}
    if(pa&8)best=arista(ax,ay,az,bx,by,bz,x,0,best);if(pa&16)best=arista(bx,by,bz,ex,ey,ez,x,0,best);if(pa&32)best=arista(ex,ey,ez,ax,ay,az,x,0,best);
  };
  return (xq,th)=>{
    th=((th%T)+T)%T;x=xq;s=Math.sin(th);c=Math.cos(th);best=-Infinity;
    const b=Math.min(nb-1,Math.floor(th/dB)),i0=Math.max(0,Math.floor((x-R-x0)/cx)),i1=Math.min(nx-1,Math.floor((x+R-x0)/cx)),n=++I.n;let nc=0;
    /* Primero los triángulos que quedan justo bajo el centro de la fresa: casi siempre dan el contacto, y con esa altura
       ya conocida los de alrededor se descartan con una sola cuenta. */
    // (mínimos y máximos escritos a mano: aquí se pasa cientos de veces por consulta)
    for(let i=i0;i<=i1;i++){const k=b*nx+i;
      for(let q=ini[k],qe=ini[k+1];q<qe;q++){const t=lista[q];if(rM[t]<=best)break;if(vez[t]===n)continue;vez[t]=n;
        const qx=xA[t]>x?xA[t]-x:xB[t]<x?x-xB[t]:0;if(qx>=R)continue;
        const o=t*9,p1=pos[o+1],p2=pos[o+2],p4=pos[o+4],p5=pos[o+5],p7=pos[o+7],p8=pos[o+8],ay=p1*c-p2*s,by=p4*c-p5*s,ey=p7*c-p8*s;
        let lo=ay,hi=ay;if(by<lo)lo=by;else if(by>hi)hi=by;if(ey<lo)lo=ey;else if(ey>hi)hi=ey;
        const qy=lo>0?lo:hi<0?-hi:0,q2=qx*qx+qy*qy;if(q2>=R2)continue;
        if(q2>0){if(nc===cola.length){const m=new Int32Array(nc*2);m.set(cola);cola=m;}cola[nc++]=t;continue;}
        let zT=p1*s+p2*c;const z2=p4*s+p5*c,z3=p7*s+p8*c;if(z2>zT)zT=z2;if(z3>zT)zT=z3;if(zT>best)una(t,0,zT);}}
    for(let q=0;q<nc;q++){const t=cola[q],o=t*9,p1=pos[o+1],p2=pos[o+2],p4=pos[o+4],p5=pos[o+5],p7=pos[o+7],p8=pos[o+8];
      let zT=p1*s+p2*c;const z2=p4*s+p5*c,z3=p7*s+p8*c;if(z2>zT)zT=z2;if(z3>zT)zT=z3;if(zT<=best)continue;
      const ay=p1*c-p2*s,by=p4*c-p5*s,ey=p7*c-p8*s;let lo=ay,hi=ay;if(by<lo)lo=by;else if(by>hi)hi=by;if(ey<lo)lo=ey;else if(ey>hi)hi=ey;
      const qx=xA[t]>x?xA[t]-x:xB[t]<x?x-xB[t]:0,qy=lo>0?lo:hi<0?-hi:0;
      if(zT-h(Math.sqrt(qx*qx+qy*qy))<=best+1e-4)continue;una(t,1,zT);}
    return best;
  };
}
function toolRadiusAt(tl,h){let lo=0,hi=tl.D/2;if(toolH(tl,hi)<=h)return hi;for(let i=0;i<28;i++){const m=(lo+hi)/2;if(toolH(tl,m)<=h)lo=m;else hi=m;}return lo;}
function cutterRadii(tl){
  switch(tl.type){case 'ball':return{R:tl.D/2,r:tl.D/2};case 'flat':return{R:tl.D/2,r:0};case 'bull':return{R:tl.D/2,r:Math.min(tl.r,tl.D/2)};case 'taperball':return{R:tl.tipD/2,r:tl.tipD/2};default:return{R:0,r:0};}
}
function tipFromContact(P,n,a,tl){
  const {R,r}=cutterRadii(tl);let u=V.sub(n,V.mul(a,V.dot(n,a)));const ul=V.len(u);u=ul>1e-6?V.mul(u,1/ul):[0,0,0];
  return [P[0]+n[0]*r-a[0]*r+u[0]*(R-r),P[1]+n[1]*r-a[1]*r+u[1]*(R-r),P[2]+n[2]*r-a[2]*r+u[2]*(R-r)];
}
/* Giro máximo que el programa le pide a los ejes rotativos, en grados por minuto. De fábrica 10 800 (30 vueltas por
   minuto). Si el usuario capturó un eje más rápido en «Velocidad y aceleración de tu máquina», el laboratorio lo manda en
   m.rotVel y el programa lo aprovecha. Lo usan el posprocesador y la cuenta de tiempos: antes cada uno traía su número
   (10 800 y 5 400) y el tiempo que se mostraba no era el del programa. */
const GIRO_PEDIDO=10800;
function giroPedido(m){const v=m?+m.rotVel:0;return v>0?clamp(v,360,720000):GIRO_PEDIDO;}
/* Mach3 con «Use Radius for Feedrate» encendido mide el giro en mm de arco, no en grados. El radio de ese arco es su
   «Rotation Radius» MÁS la Z de ese momento: Rotation Radius es la distancia entre el cero de Z y el centro del giro. Aquí el
   cero de Z siempre va en el centro del giro, así que en Mach3 debe ir casi cero (0.001; con 0 exacto Mach3 apaga la función).
   Devuelve el Rotation Radius con el que se calcula el programa, o 0 si no aplica (otro control, o apagado). Igual que en el
   Torno viene encendido: si el programa y Mach3 no coinciden, este lado sale lento y no rápido. */
const RADIO_MACH3=0.001;
function radioMach3(){
  const m=S.machine;if(S.post.ctrl!=='mach3'||m.kin!=='xyza'||m.radOn===false)return 0;
  const r=+m.radMach>0?+m.radMach:RADIO_MACH3;return Math.round(clamp(r,RADIO_MACH3,2000)*1000)/1000;
}
const toolById=id=>S.tools.find(t=>t.id===id)||tool();
/* Avance automático: la carga por filo sale del material y del diámetro que DE VERDAD corta. En una cónica es la bola de la
   punta, no el zanco; en una V, lo ancho de un trazo normal (la quinta parte de la fresa). (Hasta dic 2026 se usaba el mismo
   avance por filo para todas: una cónica R0.8 salía a 7,200 mm/min, tres veces lo que aguanta en pino.) La tabla es para
   6 mm y se escala con el diámetro, sin piso hacia abajo; se toma el primer tercio del rango, para empezar por lo seguro. */
const diametroDeCorte=tl=>tl.type==='taperball'?tl.tipD:tl.type==='vbit'?Math.max(tl.tipD||0,tl.D*0.2):tl.D;
function cortePorMaterial(tl){
  const M=MATERIALS[S.feeds.mat]||MATERIALS.mdf,esc=clamp(diametroDeCorte(tl)/6,0.02,2);
  return{vc:Math.round((M.vc[0]+M.vc[1])/2),fz:+((M.fz6[0]+(M.fz6[1]-M.fz6[0])/3)*esc).toFixed(4),fzMin:M.fz6[0]*esc,fzMax:M.fz6[1]*esc};
}
// En «Según el material» sólo el metal lleva refrigerante: en madera y MDF el agua hincha la pieza y daña la cama.
const METALES=['aluminio','laton','acero'],MADERAS=['mdf','pino','dura'];
const refrigerante=()=>S.post.cool==='auto'?(METALES.includes(S.feeds.mat)?'M8':'none'):S.post.cool;
// A mano, con otra fresa (la de desbaste) se conserva la velocidad de corte y la carga de viruta
// se escala con el diámetro: una fresa más gruesa admite más avance por filo.
function feedsCalc(tl=tool()){
  const m=S.machine,main=tool(),auto=S.feeds.auto,fzK=tl.id===main.id?1:clamp(tl.D/Math.max(main.D,0.1),0.3,3),f=auto?{...S.feeds,...cortePorMaterial(tl)}:{...S.feeds,fz:S.feeds.fz*fzK};
  let D=tl.D;if(tl.type==='taperball')D=tl.tipD;else if(auto&&tl.type==='vbit')D=tl.D/2;
  let Dc=D, note='';
  const {R}=cutterRadii(tl);
  const ap=Math.max(0.05,S.strat.stepover*0.5);
  let deffInfo=null;
  if((tl.type==='ball'||tl.type==='taperball')&&R>0){
    const Db=2*R;const apc=Math.min(ap,Db/2);const base=Math.acos(clamp(1-2*apc/Db,-1,1));
    const d0=Db*Math.sin(base);const beta=(S.strat.kind==='top5'||S.strat.kind==='rot5')?Math.abs(S.strat.lead)*DEG:S.strat.kind==='rot4'&&S.strat.costado&&S.strat.costado.on?clamp(+S.strat.costado.g||15,3,35)*DEG:0;const d1=Db*Math.sin(clamp(base+beta,0,Math.PI/2));
    deffInfo={d0,d1,beta:beta*RAD};if(f.deff)Dc=Math.max(d1,0.05);
  }
  // Avances propios de la fresa (como en la ficha «Feeds & Speeds» de una herramienta): si trae rpm y avance, mandan
  // sobre el cálculo por material. La máquina sigue teniendo la última palabra: si se recortan las rpm, el avance baja igual.
  const own=Number.isFinite(+tl.rpm)&&+tl.rpm>0&&Number.isFinite(+tl.feed)&&+tl.feed>0;
  let rpm=own?clamp(+tl.rpm,100,200000):f.vc*1000/(Math.PI*Dc);let clampedRPM=false;
  let feed=own?clamp(+tl.feed,1,200000):0;
  if(rpm>m.maxRPM){if(own)feed*=m.maxRPM/rpm;rpm=m.maxRPM;clampedRPM=true;}
  if(!own)feed=rpm*tl.flutes*f.fz;
  let clampedFeed=false;if(feed>m.maxFeed){feed=m.maxFeed;clampedFeed=true;}
  const ownPl=own&&Number.isFinite(+tl.plunge)&&+tl.plunge>0;
  const plunge=ownPl?Math.min(+tl.plunge,feed):feed*clamp(f.plungePct||30,5,100)/100;
  return {rpm:Math.round(rpm),feed:Math.round(feed),plunge:Math.round(plunge),clampedRPM,clampedFeed,deffInfo,vcReal:Math.PI*Dc*rpm/1000,own,pedido:Math.round(own?+tl.feed:rpm*tl.flutes*f.fz)};
}

/* =========================================================
   CINEMÁTICA
   ========================================================= */
const I3=[1,0,0,0,1,0,0,0,1];
const Rx=t=>{const c=Math.cos(t),s=Math.sin(t);return[1,0,0,0,c,-s,0,s,c];};
const Ry=t=>{const c=Math.cos(t),s=Math.sin(t);return[c,0,s,0,1,0,-s,0,c];};
const Rz=t=>{const c=Math.cos(t),s=Math.sin(t);return[c,-s,0,s,c,0,0,0,1];};
function m3(a,b){const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r;}
const m3v=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
function kinMats(kin,ang){
  switch(kin){
    case 'xyza':return{R:Rx(ang[0]*DEG),ha:[0,0,1]};
    case 'ab_mixed':{const b=ang[1]*DEG;return{R:Rx(ang[0]*DEG),ha:[Math.sin(b),0,Math.cos(b)]};}
    case 'ac_table':return{R:m3(Rx(ang[0]*DEG),Rz(ang[1]*DEG)),ha:[0,0,1]};
    case 'bc_table':return{R:m3(Ry(ang[0]*DEG),Rz(ang[1]*DEG)),ha:[0,0,1]};
    case 'bc_head':{const b=ang[0]*DEG,c=ang[1]*DEG;return{R:I3,ha:[Math.sin(b)*Math.cos(c),Math.sin(b)*Math.sin(c),Math.cos(b)]};}
    default:return{R:I3,ha:[0,0,1]};
  }
}
function kinSolve(m,a,prev){
  const [i,j,k]=a;const kin=m.kin;let cands;const at=Math.atan2;
  if(kin==='xyz'){if(k<0.99995)return null;return{ang:[],R:I3,ha:[0,0,1]};}
  if(kin==='xyza'){if(Math.abs(i)>2e-3)return null;const rho=Math.hypot(j,k);cands=[[rho<1e-9&&prev?prev[0]:at(j,k)*RAD]];}
  else if(kin==='ab_mixed'){const rho=Math.hypot(j,k);const A=rho<1e-6?(prev?prev[0]:0):at(j,k)*RAD;cands=[[A,at(i,rho)*RAD],[A+180,at(i,-rho)*RAD]];}
  else{const rho=Math.hypot(i,j);
    if(kin==='ac_table'){const A=at(rho,k)*RAD,C=rho<1e-6?(prev?prev[1]:0):at(i,j)*RAD;cands=[[A,C],[-A,C+180]];}
    else if(kin==='bc_table'){const B=at(-rho,k)*RAD,C=rho<1e-6?(prev?prev[1]:0):at(-j,i)*RAD;cands=[[B,C],[-B,C+180]];}
    else{const B=at(rho,k)*RAD,C=rho<1e-6?(prev?prev[1]:0):at(j,i)*RAD;cands=[[B,C],[-B,C+180]];}
  }
  let best=null,bestD=Infinity;
  for(const c of cands){
    const v=c.slice();let ok=true;
    for(let q=0;q<v.length;q++){
      const L=m.rot[q];
      if(L[1]-L[0]>=720){if(prev&&prev.length>q)v[q]=v[q]+360*Math.round((prev[q]-v[q])/360);}
      else{let bv=null,bd=Infinity;for(const s of[-360,0,360]){const w=v[q]+s;if(w>=L[0]-1e-6&&w<=L[1]+1e-6){const d=prev&&prev.length>q?Math.abs(w-prev[q]):Math.abs(w);if(d<bd){bd=d;bv=w;}}}if(bv===null){ok=false;break;}v[q]=bv;}
    }
    if(!ok)continue;
    const d=v.reduce((s,x,q)=>s+Math.abs(x-(prev&&prev.length>q?prev[q]:0)),0);
    if(d<bestD){bestD=d;best=v;}
  }
  if(!best)return null;
  const mm=kinMats(kin,best);return{ang:best,R:mm.R,ha:mm.ha};
}
const isHeadKin=k=>k==='ab_mixed'||k==='bc_head';
function useTCP(){const m=S.machine;return m.kin!=='xyz'&&m.tcp&&CTRL[S.post.ctrl].tcp;}
/* =========================================================
   PRUEBA DE SENTIDO DE GIRO
   Un programa corto, sin husillo y sin cortar, que mueve cada eje rotativo 30° para que el dueño de la
   máquina vea hacia dónde gira y lo compare con lo que este CAM espera (el sentido que usa kinMats).
   Si gira al revés, se marca «Invertir» en ese eje y listo: no hay que adivinar con una pieza montada.
   ========================================================= */
const ROT_EXPECT={
  xyza:['La parte de ARRIBA de la pieza debe moverse hacia Y negativo (en casi todas las máquinas, hacia el frente, hacia ti).'],
  xyza_y:['La parte de ARRIBA de la pieza debe moverse hacia X positivo.'],
  ab_mixed:['La parte de ARRIBA de la pieza debe moverse hacia Y negativo.','El cabezal debe inclinarse hacia X positivo: la punta de la fresa se va hacia X negativo.'],
  ac_table:['La mesa se inclina: su parte de ARRIBA debe moverse hacia Y negativo.','Vista desde arriba, la mesa debe girar en contra de las manecillas del reloj.'],
  bc_table:['La mesa se inclina: su parte de ARRIBA debe moverse hacia X positivo.','Vista desde arriba, la mesa debe girar en contra de las manecillas del reloj.'],
  bc_head:['El cabezal debe inclinarse hacia X positivo: la punta de la fresa se va hacia X negativo.','Visto desde arriba, el cabezal debe girar en contra de las manecillas del reloj.'],
};
function rotTestProgram(m,ctrlKey){
  const axes=KIN_AXES[m.kin]||[];const ctrl=CTRL[ctrlKey];
  if(!axes.length)return{error:'Esta máquina no tiene ejes rotativos.'};
  if(!ctrl)return{error:'Elige primero el control de tu máquina.'};
  if(ctrl.style==='heid')return{error:'Para Heidenhain haz la prueba a mano: gira cada eje 30° en positivo desde el control y compara con lo que dice aquí.'};
  const rotY=m.kin==='xyza'&&!!m.rotY;const letters=rotY?[m.rotLetter==='B'?'B':'A']:axes;const expect=ROT_EXPECT[rotY?'xyza_y':m.kin];
  const cm=s=>ctrl.noComments?null:ctrl.comment==='paren'?`(${s})`:`; ${s}`;const pause=ctrl.noComments?null:'M0';
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[():;]/g,' ').replace(/\s+/g,' ').trim();
  const L=[];const out=s=>{if(s)L.push(s);};const steps=[];
  out(cm('HETNA CNC - PRUEBA DE SENTIDO DE GIRO'));out(cm('SIN FRESA, SIN PIEZA Y CON EL HUSILLO APAGADO'));out(cm('MESA DESPEJADA. MANO EN EL PARO DE EMERGENCIA'));
  out('G21 G90 G94');
  axes.forEach((a,q)=>{
    const lim=m.rot[q],dir=m.inv[q]?-1:1;
    // 30° en positivo; si el límite no deja, lo más que se pueda (o en negativo, y se avisa)
    let ang=30;if(lim[1]<30)ang=lim[1]>=5?lim[1]:(lim[0]<=-5?Math.max(lim[0],-30):0);
    if(!ang){steps.push({axis:letters[q],angle:0,expect:'Este eje no tiene recorrido para la prueba.'});return;}
    const txt=ang>0?expect[q]:'Giro en NEGATIVO (el límite no deja ir a positivo): debe verse AL REVÉS de esto → '+expect[q];
    steps.push({axis:letters[q],angle:ang,expect:txt,q});
    const w=v=>`${letters[q]}${(v*dir).toFixed(3)}`;
    out(`G1 ${w(0)} F600`); // a cero despacio, nunca en rápido: no se sabe dónde quedó el eje
    if(pause)out(`${pause} ${cm(`EJE ${letters[q]} EN CERO. PULSA INICIO Y MIRA HACIA DONDE GIRA`)}`);
    out(`G1 ${w(ang)} F600`);if(pause)out(`${pause} ${cm(plain(`EJE ${letters[q]} ${ang>0?'+':''}${ang} GRADOS. ${txt}`).slice(0,150))}`);
    out(`G1 ${w(0)} F600`);
  });
  out(ctrl.end!==undefined?ctrl.end:dialOf(ctrlKey)==='linuxcnc'?'M2':'M30');
  return{text:L.join('\n')+'\n',steps,name:`prueba-giro.${ctrl.ext||'nc'}`};
}
function linearOut(mv,m,tl,tcp){
  const z=zeroOff();
  if(tcp||m.kin==='xyz')return V.sub(mv.p,z);
  const c=m.rc;let q=V.add(m3v(mv.R,V.sub(mv.p,c)),c);
  if(isHeadKin(m.kin)){const Lp=m.pivot+tl.stickout+tl.holderLen;q=[q[0]+(mv.ha[0])*Lp,q[1]+(mv.ha[1])*Lp,q[2]+(mv.ha[2]-1)*Lp];}
  return V.sub(q,z);
}

/* =========================================================
   PIEZAS DE MUESTRA
   ========================================================= */
function ringsToTris(rings,capA=true,capB=true){
  const out=[];const n=rings[0].length;
  const push=(a,b,c)=>out.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
  for(let s=0;s<rings.length-1;s++){const A=rings[s],B=rings[s+1];for(let i=0;i<n;i++){const i2=(i+1)%n;push(A[i],B[i2],B[i]);push(A[i],A[i2],B[i2]);}}
  const cap=(ring,flip)=>{const c=[0,0,0];ring.forEach(p=>{c[0]+=p[0]/n;c[1]+=p[1]/n;c[2]+=p[2]/n;});for(let i=0;i<n;i++){const i2=(i+1)%n;flip?push(c,ring[i],ring[i2]):push(c,ring[i2],ring[i]);}};
  if(capA)cap(rings[0],false);if(capB)cap(rings[rings.length-1],true);
  // caras hacia afuera sin importar en qué sentido venían los anillos
  let vol=0;for(let i=0;i<out.length;i+=9)vol+=out[i]*(out[i+4]*out[i+8]-out[i+5]*out[i+7])-out[i+1]*(out[i+3]*out[i+8]-out[i+5]*out[i+6])+out[i+2]*(out[i+3]*out[i+7]-out[i+4]*out[i+6]);
  if(vol<0)for(let i=0;i<out.length;i+=9)for(let c=0;c<3;c++){const x=out[i+3+c];out[i+3+c]=out[i+6+c];out[i+6+c]=x;}
  return new Float32Array(out);
}
function cylTris(x0,x1,r,n=40){return ringsToTris([x0,x1].map(x=>Array.from({length:n},(_,k)=>{const t=2*Math.PI*k/n;return[x,r*Math.sin(t),r*Math.cos(t)];})));}
function boxTris(a,b){
  const v=[[a[0],a[1],a[2]],[b[0],a[1],a[2]],[b[0],b[1],a[2]],[a[0],b[1],a[2]],[a[0],a[1],b[2]],[b[0],a[1],b[2]],[b[0],b[1],b[2]],[a[0],b[1],b[2]]];
  const f=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];const o=[];for(const i of f)o.push(...v[i]);return new Float32Array(o);
}
function sampleBlade(){
  const N=46,st=44,rings=[];const m=0.03,p=0.4;
  for(let s=0;s<=st;s++){
    const u=s/st,x=-42+84*u,c=36-10*u,t=0.16-0.06*u,phi=(-28+50*u)*DEG;
    const up=[],lo=[];
    for(let k=0;k<N;k++){const xi=(1-Math.cos(Math.PI*k/(N-1)))/2;
      const yt=5*t*(0.2969*Math.sqrt(xi)-0.1260*xi-0.3516*xi*xi+0.2843*xi**3-0.1036*xi**4);
      const yc=xi<p?m/(p*p)*(2*p*xi-xi*xi):m/((1-p)**2)*((1-2*p)+2*p*xi-xi*xi);
      const dy=xi<p?2*m/(p*p)*(p-xi):2*m/((1-p)**2)*(p-xi);const th=Math.atan(dy);
      up.push([xi-yt*Math.sin(th),yc+yt*Math.cos(th)]);lo.push([xi+yt*Math.sin(th),yc-yt*Math.cos(th)]);}
    const ring=[];
    for(let k=N-1;k>=0;k--)ring.push(up[k]);for(let k=1;k<N-1;k++)ring.push(lo[k]);
    rings.push(ring.map(([a,b])=>{const uu=(a-0.4)*c,vv=b*c;return[x,uu*Math.cos(phi)-vv*Math.sin(phi),uu*Math.sin(phi)+vv*Math.cos(phi)];}));
  }
  return ringsToTris(rings);
}
function sampleColumn(){
  const M=128,st=150,rings=[];
  for(let s=0;s<=st;s++){const x=-48+96*s/st;const ring=[];
    for(let k=0;k<M;k++){const th=2*Math.PI*k/M;const ax=Math.abs(x);
      let r;if(ax>40)r=15.5;else if(ax>36)r=15.5-1.2*Math.sin((40-ax)/4*Math.PI/2);else{const env=Math.min(1,(36-ax)/5);r=14.3-2.4*env+2.6*env*Math.cos(3*th-0.13*x);}
      ring.push([x,r*Math.sin(th),r*Math.cos(th)]);}
    rings.push(ring);}
  return ringsToTris(rings);
}
function sampleRelief(){
  const W=110,H=76,nx=132,ny=92,base=12,out=[];
  const f=(x,y)=>7.5*Math.exp(-((x+8)**2+(y-3)**2)/420)+3.2*Math.exp(-((x-30)**2+(y+14)**2)/120)+1.2*Math.sin(x/5.5)*Math.cos(y/6.5)*Math.exp(-(x*x+y*y)/2600)+1.4;
  const P=(i,j)=>{const x=-W/2+W*i/nx,y=-H/2+H*j/ny;return[x,y,f(x,y)];};
  const push=(a,b,c)=>out.push(...a,...b,...c);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1);push(a,b,c);push(a,c,d);}
  const bz=-base;
  for(let i=0;i<nx;i++){let a=P(i,0),b=P(i+1,0);push([a[0],a[1],bz],[b[0],b[1],bz],b);push([a[0],a[1],bz],b,a);a=P(i,ny);b=P(i+1,ny);push([b[0],b[1],bz],[a[0],a[1],bz],a);push([b[0],b[1],bz],a,b);}
  for(let j=0;j<ny;j++){let a=P(0,j),b=P(0,j+1);push([b[0],b[1],bz],[a[0],a[1],bz],a);push([b[0],b[1],bz],a,b);a=P(nx,j);b=P(nx,j+1);push([a[0],a[1],bz],[b[0],b[1],bz],b);push([a[0],a[1],bz],b,a);}
  const B=(i,j)=>[-W/2+W*i/nx,-H/2+H*j/ny,bz];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){push(B(i,j),B(i+1,j+1),B(i+1,j));push(B(i,j),B(i,j+1),B(i+1,j+1));}
  return new Float32Array(out);
}
const SAMPLES={
  blade:{name:'Álabe de turbina (muestra)',fn:sampleBlade,preset:'ab',tool:1,strat:{kind:'rot5',pattern:'spiral',stepover:1.0,step:0.8,lead:8,tilt:0,maxTilt:70,rough:false}},
  column:{name:'Columna salomónica (muestra)',fn:sampleColumn,preset:'r4',tool:1,strat:{kind:'rot4',pattern:'spiral',stepover:0.9,step:0.6,rough:true,rsd:2.5,rso:3}},
  relief:{name:'Relieve decorativo (muestra)',fn:sampleRelief,preset:'r3',tool:4,margin:0,strat:{kind:'top3',dir:'x',stepover:0.5,step:0.4,rough:true,rsd:3,rso:3}},
};
