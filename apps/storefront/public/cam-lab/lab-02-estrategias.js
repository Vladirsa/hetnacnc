'use strict';
/* =========================================================
   PREPARACIÓN DE PIEZA, BRUTO Y SUJECIÓN
   ========================================================= */
const frameOf=k=>(k==='rot4'||k==='rot5'||k==='idx4')?'rot':'top';
const esCincoEjes=k=>k==='top5'||k==='rot5'||k==='pos5';
/* Dos caras (frente y reverso) en 3 ejes: la pieza queda centrada en el espesor, colgada de un marco con puentes.
   Cada cara baja hasta el plano de unión (más un traslape) y la otra cara termina lo que falta al voltear el material. */
function dosOf(st){const d=st&&st.dos;if(!d||!d.on||st.kind!=='top3')return null;const n=(v,def,lo,hi)=>{v=Number(v);return Number.isFinite(v)?clamp(v,lo,hi):def;};
  return{lado:d.lado==='B'?'B':'A',eje:d.eje==='y'?'y':'x',plano:n(d.plano,50,0,100),pasa:n(d.pasa,1,0,20),n:[0,2,4].includes(+d.n)?+d.n:4,pa:n(d.pa,6,1,60),pg:n(d.pg,3,0.5,30),calle:n(d.calle,10,1,100),marco:n(d.marco,12,2,200),reg:d.reg!==false,rd:n(d.rd,6,2,25),rt:+d.rt||0,rp:n(d.rp,3,0,30)};}
/* Barrenos de registro (pernos guía) para dos caras: dos barrenos SOBRE el eje de volteo, en el marco, que atraviesan el
   material y entran a la cama. Al voltear, los mismos pernos entran en los mismos barrenos y la cara B cae en su lugar. */
function fresaDeRegistro(dos){const ok=t=>(t.type==='flat'||t.type==='drill')&&t.D<=dos.rd+0.05&&(t.type==='flat'||Math.abs(t.D-dos.rd)<=0.05);
  const el=dos.rt?S.tools.find(t=>t.id===dos.rt):null;if(el&&ok(el))return el;
  const c=S.tools.filter(ok);if(!c.length)return null;
  return c.find(t=>Math.abs(t.D-dos.rd)<=0.05)||c.sort((a,b)=>b.D-a.D)[0];}
function puntosDeRegistro(dos){const di=S.dosInfo,k=S.stock;if(!di||!k||k.type!=='box')return null;const e=dos.eje==='x'?0:1,o=1-e; // e: eje a lo largo del cual van los dos barrenos
  const centro=(k.min[o]+k.max[o])/2,ins=Math.max(dos.rd/2+6,dos.marco/2),a=k.min[e]+ins,b=k.max[e]-ins,lib=dos.rd/2+2;
  if(a+lib>di.box[e*2]||b-lib<di.box[e*2+1])return null; // no caben en el marco sin tocar la calle
  const p=v=>e===0?[v,centro]:[centro,v];return[p(a),p(b)];}
function pasadasDeRegistro(dos){
  const tl=fresaDeRegistro(dos);if(!tl)throw new Error(`Barrenos de registro: hace falta una fresa plana de ${nf(dos.rd,2)} mm o menos (o una broca de ${nf(dos.rd,2)} mm) en la lista de fresas. Agrégala, cambia el diámetro del perno o apaga los barrenos de registro.`);
  const pts=puntosDeRegistro(dos);if(!pts)throw new Error(`Barrenos de registro: no caben en el marco. Sube «Marco mínimo» a ${nf(dos.rd+8,0)} mm o más, o usa un material más grande.`);
  const k=S.stock,z0=k.max[2]+0.5,zb=k.min[2]-dos.rp,hondo=k.max[2]-zb;
  if(hondo>tl.stickout-1)throw new Error(`Barrenos de registro: la fresa «${tl.name}» sólo sale ${nf(tl.stickout,0)} mm del portaherramienta y el barreno mide ${nf(hondo,1)} mm de hondo. Usa una fresa más larga o baja «Entra a la cama».`);
  const P=(x,y,z)=>({p:[x,y,z],a:[0,0,1],st:0}),out=[];
  for(const [x,y] of pts){const q=[];const r=(dos.rd-tl.D)/2;
    if(r<=0.025){const pk=Math.max(1,tl.D*0.75);q.push(P(x,y,z0));for(let z=k.max[2]-pk;;z-=pk){const zz=Math.max(z,zb);q.push(P(x,y,zz),P(x,y,z0));if(zz<=zb)break;}} // del mismo diámetro: picoteo
    else{const paso=Math.min(1.5,tl.D*0.25),N=24,vueltas=Math.ceil((z0-zb)/paso);q.push(P(x+r,y,z0)); // más ancho que la fresa: baja en hélice
      for(let i=1;i<=vueltas*N;i++){const t=i/N*2*Math.PI;q.push(P(x+r*Math.cos(t),y+r*Math.sin(t),Math.max(zb,z0-paso*i/N)));}
      for(let i=1;i<=N;i++){const t=i/N*2*Math.PI;q.push(P(x+r*Math.cos(t),y+r*Math.sin(t),zb));}
      q.push(P(x,y,zb),P(x,y,z0));}
    out.push({pts:q,tid:tl.id,plunge:true,reg:true,lk:()=>false});}
  return{passes:out,tool:tl,pts,hondo};}
function orientedPositions(){
  const src=S.rawPos;const out=new Float32Array(src.length);const sc=S.units*S.scale;
  for(let i=0;i<src.length;i+=3){let x=src[i]*sc,y=src[i+1]*sc,z=src[i+2]*sc;
    for(const r of S.rotSeq){if(typeof r!=='string'){const a=r[0]*x+r[1]*y+r[2]*z,b=r[3]*x+r[4]*y+r[5]*z;z=r[6]*x+r[7]*y+r[8]*z;x=a;y=b;}else if(r==='x'){const t=y;y=-z;z=t;}else if(r==='y'){const t=z;z=-x;x=t;}else{const t=x;x=-y;y=t;}}
    out[i]=x*S.scl[0];out[i+1]=y*S.scl[1];out[i+2]=z*S.scl[2];}
  // reverso: el material se voltea media vuelta sobre el eje elegido
  const dos=dosOf(S.strat);if(dos&&dos.lado==='B'){const a=dos.eje==='x'?1:0;for(let i=0;i<out.length;i+=3){out[i+a]=-out[i+a];out[i+2]=-out[i+2];}}
  return out;
}
async function preparePart(){
  if(!S.rawPos)return;
  setBusy('Analizando la malla…',0.05);await tick();
  const frame=frameOf(S.strat.kind);
  let pos=orientedPositions();
  let bmin=[Infinity,Infinity,Infinity],bmax=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<pos.length;i+=3)for(let c=0;c<3;c++){const v=pos[i+c];if(v<bmin[c])bmin[c]=v;if(v>bmax[c])bmax[c]=v;}
  S.dimPieza=bmax.map((v,c)=>v-bmin[c]); // medidas de la pieza sola, sin soportes (barra «Montar pieza»)
  const mg=+$('#stk_margin').value||0,tm=+$('#stk_top').value||0;
  const k=S.stk,man=k.mode==='manual',sup=S.sup;S.stockWarn=null;
  let off;
  const dos=frame==='top'?dosOf(S.strat):null,hP=bmax[2]-bmin[2],tDos=dos?(man&&k.sz>0?k.sz:hP+2*tm):0;S.dosInfo=null;
  if(frame==='top'){const vx=man&&dos&&dos.lado==='B'&&dos.eje==='y'?-1:1,vy=man&&dos&&dos.lado==='B'&&dos.eje==='x'?-1:1; // al voltear un bloque capturado, el descentrado también se voltea (el bloque automático va centrado en la pieza)
    off=[-(bmin[0]+bmax[0])/2+k.ox*vx,-(bmin[1]+bmax[1])/2+k.oy*vy,-bmax[2]-(dos?Math.max(0,(tDos-hP)/2):tm)];}
  else{ // eje de giro por el centroide de superficie (queda dentro de la pieza en piezas torcidas)
    let cy=0,cz=0,aw=0;for(let i=0;i<pos.length;i+=9){const ux=pos[i+3]-pos[i],uy=pos[i+4]-pos[i+1],uz=pos[i+5]-pos[i+2],wx=pos[i+6]-pos[i],wy=pos[i+7]-pos[i+1],wz=pos[i+8]-pos[i+2];
      const ar=Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx);cy+=ar*(pos[i+1]+pos[i+4]+pos[i+7])/3;cz+=ar*(pos[i+2]+pos[i+5]+pos[i+8])/3;aw+=ar;}
    off=[-(bmin[0]+bmax[0])/2+k.ox,-(aw?cy/aw:(bmin[1]+bmax[1])/2)+k.oy,-(aw?cz/aw:(bmin[2]+bmax[2])/2)+k.oz];}
  for(let i=0;i<pos.length;i+=3){pos[i]+=off[0];pos[i+1]+=off[1];pos[i+2]+=off[2];}
  const pb0=bmin.map((v,c)=>v+off[c]),pb1=bmax.map((v,c)=>v+off[c]); // caja de la pieza ya colocada
  let rPart=0;if(frame==='rot')for(let i=0;i<pos.length;i+=3){const r=Math.hypot(pos[i+1],pos[i+2]);if(r>rPart)rPart=r;}
  // bruto
  let stock;
  if(frame==='top'){
    const hx=man&&k.sx>0?k.sx/2:null,hy=man&&k.sy>0?k.sy/2:null;
    const mgx=dos?Math.max(mg,dos.calle+dos.marco):mg;
    stock={type:'box',min:[hx?-hx:pb0[0]-mgx,hy?-hy:pb0[1]-mgx,dos?-Math.max(tDos,hP):Math.min(pb0[2],man&&k.sz>0?-k.sz:pb0[2])],max:[hx?hx:pb1[0]+mgx,hy?hy:pb1[1]+mgx,0]};
    if(pb0[0]<stock.min[0]-0.01||pb1[0]>stock.max[0]+0.01||pb0[1]<stock.min[1]-0.01||pb1[1]>stock.max[1]+0.01||(man&&k.sz>0&&pb1[2]-pb0[2]+(dos?0:tm)>k.sz+0.01))S.stockWarn='La pieza no cabe en el material: revisa las medidas del bloque o mueve la pieza.';
    if(dos){const d=hP*dos.plano/100,c=dos.calle,f=c+Math.min(dos.marco,4);
      S.dosInfo={zPlane:dos.lado==='A'?pb1[2]-d:pb1[2]-(hP-d),box:[pb0[0]-c,pb1[0]+c,pb0[1]-c,pb1[1]+c],c:[(pb0[0]+pb1[0])/2,(pb0[1]+pb1[1])/2],top:pb1[2]};
      if(!S.stockWarn&&(pb0[0]-f<stock.min[0]-0.01||pb1[0]+f>stock.max[0]+0.01||pb0[1]-f<stock.min[1]-0.01||pb1[1]+f>stock.max[1]+0.01))S.stockWarn=`En dos caras el material debe sobrar al menos ${nf(f,0)} mm por cada lado de la pieza: de ahí sale el marco que la sostiene al voltearla.`;}
  }else{
    const need=rPart+tm+0.5;let r=man&&k.sd>0?k.sd/2:need;const sq=k.bar==='square';
    if(r<rPart-0.01)S.stockWarn=`La pieza no cabe en la barra: necesita al menos ${sq?'un lado':'un diámetro'} de ${nf(rPart*2,1)} mm sobre el eje de giro elegido.`;
    stock={type:'cyl',r:sq?r*Math.SQRT2:r,sq:sq?r:0,rPart};
  }
  // soportes: se suman a la pieza para que la trayectoria los respete
  const extra=[];
  if(frame==='rot'){
    if(sup.l.on&&sup.l.len>0&&sup.l.d>0)extra.push(cylTris(pb0[0]-sup.l.len,pb0[0]+0.5,sup.l.d/2));
    if(sup.r.on&&sup.r.len>0&&sup.r.d>0)extra.push(cylTris(pb1[0]-0.5,pb1[0]+sup.r.len,sup.r.d/2));
  }else if(sup.tabs.on&&sup.tabs.w>0&&sup.tabs.t>0){
    const w=sup.tabs.w/2,z0=pb0[2],z1=Math.min(pb0[2]+sup.tabs.t,pb1[2]),cx=(pb0[0]+pb1[0])/2,cy=(pb0[1]+pb1[1])/2;
    if(pb0[0]-stock.min[0]>0.5)extra.push(boxTris([stock.min[0],cy-w,z0],[pb0[0]+0.5,cy+w,z1]));
    if(stock.max[0]-pb1[0]>0.5)extra.push(boxTris([pb1[0]-0.5,cy-w,z0],[stock.max[0],cy+w,z1]));
    if(pb0[1]-stock.min[1]>0.5)extra.push(boxTris([cx-w,stock.min[1],z0],[cx+w,pb0[1]+0.5,z1]));
    if(stock.max[1]-pb1[1]>0.5)extra.push(boxTris([cx-w,pb1[1]-0.5,z0],[cx+w,stock.max[1],z1]));
  }
  S.supportN=extra.length;
  let all=pos;if(extra.length){const n=extra.reduce((a,e)=>a+e.length,pos.length);all=new Float32Array(n);all.set(pos);let o=pos.length;for(const e of extra){all.set(e,o);o+=e.length;}}
  const M=buildMesh(all);S.M=M;S.frame=frame;
  if(frame==='rot'){const hl=man&&k.sl>0?k.sl/2:null;stock.x0=hl?-hl:M.bmin[0]-mg;stock.x1=hl?hl:M.bmax[0]+mg;
    if(M.bmin[0]<stock.x0-0.01||M.bmax[0]>stock.x1+0.01)S.stockWarn='La pieza (con sus soportes) es más larga que el material.';}
  S.stock=stock;
  setBusy('Preparando detección de colisiones…',0.3);await tick();
  // nube de puntos de colisión: pieza + sujeción
  const sp=surfacePoints(M);const pts=sp.pts;S.fixtures=[];pos=all;
  if(frame==='rot'){
    S.fixtures=sujecionDe(S.stock,S.machine);const step=Math.max(1,sp.spacing*2);
    const aro=(x,r)=>{const n=Math.max(4,Math.ceil(2*Math.PI*r/step));for(let k=0;k<n;k++){const th=2*Math.PI*k/n;pts.push(x,r*Math.sin(th),r*Math.cos(th));}};
    for(const f of S.fixtures){
      if(f.type!=='tail'){const cara=f.type==='chuck'?f.x1:f.x0;for(let r=0;r<=f.r;r+=step)aro(cara,r);}
      for(let x=f.x0;x<=f.x1;x+=step)aro(x,f.type==='tail'?f.r*(x-f.x0)/(f.x1-f.x0)+1:f.r);}
  }
  S.cloudSpacing=sp.spacing;
  S.cloudF=buildPointGrid(pts,Math.max(sp.spacing*3,1.2));
  S.cloudC=buildPointGrid(pts,Math.max(6,M.diag/18));
  S.cloudN=pts.length/3|0;
  setBusy('Listo',0.4);
  buildPartScene();updateMeshInfo();
}
function updateMeshInfo(){
  const M=S.M;if(!M){$('#meshInfo').innerHTML='';return;}
  const sz=[0,1,2].map(c=>M.bmax[c]-M.bmin[c]);
  const rows=[['Archivo',S.partName],['Triángulos',M.nT.toLocaleString('es-MX')],['Tamaño X×Y×Z',`${nf(sz[0])} × ${nf(sz[1])} × ${nf(sz[2])} mm`],['Volumen',M.closed?`${nf(M.vol/1000,1)} cm³`:'— (malla abierta)'],
    ['Malla cerrada',M.closed?'Sí':`No · ${M.open} bordes abiertos`],['Puntos de colisión',S.cloudN.toLocaleString('es-MX')],
    ['Bruto',S.stock.type==='box'?`${nf(S.stock.max[0]-S.stock.min[0])} × ${nf(S.stock.max[1]-S.stock.min[1])} × ${nf(S.stock.max[2]-S.stock.min[2])} mm`:S.stock.sq?`Barra cuadrada ${nf(S.stock.sq*2)} × ${nf(S.stock.x1-S.stock.x0)} mm`:`Ø${nf(S.stock.r*2)} × ${nf(S.stock.x1-S.stock.x0)} mm`]];
  if(S.supportN)rows.push(['Soportes',`${S.supportN} agregados a la pieza`]);
  $('#meshInfo').innerHTML=rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');
}

/* ---------------- Plato y contrapunto (4.º eje) ----------------
   Tres medidas que se toman con la barra puesta. 0 o vacío = sin medir: se supone un plato chico (24 mm más ancho que la
   barra) y una punta sin cuerpo atrás, y el informe lo dice.
     plaD = lo más ancho que gira en el plato, contando las mordazas
     cpA  = cuánto sube el cuerpo del contrapunto por arriba del centro de giro
     cpL  = cuánto hay de la punta de la barra al cuerpo del contrapunto */
const PUNTA_L=24;
function sujecionDe(st,m){
  if(!st||st.type!=='cyl')return [];const D=+m?.plaD||0,A=+m?.cpA||0,tl=+m?.cpL||PUNTA_L;
  const cr=D>0?D/2:st.r+12,g=D>0?0:2,tr=Math.min(9,st.r*0.5,A>0?A:9),tx=st.x1+(A>0?0:2);
  const out=[{type:'chuck',x0:st.x0-(D>0?Math.max(34,cr*1.2):34),x1:st.x0-g,r:cr},{type:'tail',x0:tx,x1:tx+tl,r:tr}];
  if(A>0)out.push({type:'cuerpo',x0:tx+tl,x1:tx+tl+Math.max(40,A),r:A});
  return out;
}
// ¿las medidas de la sujeción cambiaron desde que se preparó la pieza?
const sujecionAlDia=()=>S.frame!=='rot'||JSON.stringify(S.fixtures)===JSON.stringify(sujecionDe(S.stock,S.machine));
/* Lo que puede pegar de la herramienta, de abajo hacia arriba: [nombre, radio, altura de su cara de abajo sobre la punta]. */
function partesDeFresa(tl,clr){
  const m=S.machine||{},spR=(m.spD===undefined?80:+m.spD||0)/2,spL=m.spL===undefined?120:+m.spL||0,fl=tl.fluteLen,so=Math.max(tl.stickout,fl),hR=tl.holderD/2,out=[];
  for(let s=0;s<6;s++)out.push(['cutter',toolRadiusAt(tl,fl*(s+1)/6),fl*s/6]);
  if(so>fl+0.01)out.push(['shank',tl.shankD/2+clr*0.5,fl]);out.push(['holder',hR+clr,so]);if(spR>hR&&spL>0)out.push(['spindle',spR+clr,so+tl.holderLen]);
  return out;
}
/* La punta en p con la fresa derecha (eje a, perpendicular al giro) contra el plato y el contrapunto. Son cuerpos redondos
   alrededor del eje, así que se resuelve con una cuenta exacta. Llama a ver(lado, parte, falta, cabe, cerca):
     falta = mm de barra libre que harían falta de ese lado para librar (0 = libra)
     cabe  = radio más grande que podría tener ahí la sujeción sin tocar esa parte (Infinity = no pasa por encima)
     cerca = pasa a menos de 1 mm: la nube de puntos, que es aproximada, puede marcarlo como choque */
function contraSujecion(F,partes,p,a,ver){
  const h=p[1]*a[1]+p[2]*a[2],lat=Math.abs(p[1]*a[2]-p[2]*a[1]),pl=F[0],pu=F[1],cu=F[2];
  for(const [quien,r,h0] of partes){
    const izq=pl.x1-(p[0]-r),der=p[0]+r-pu.x0;if(izq<=-1&&der<=-1)continue;
    const H=h+h0,d=Math.max(0,lat-r),cabe=H>0?Math.hypot(H,d):d;
    if(izq>-1)ver('plato',quien,izq>0.05&&cabe<pl.r-0.01?izq:0,izq>0.05?cabe:Infinity,cabe<pl.r+1);
    if(der>-1){const L=pu.x1-pu.x0;let falta=0;
      if(der>0.05&&cabe<pu.r*Math.min(der,L)/L+1)falta=der-clamp((cabe-1)/pu.r*L,0,L);
      const atras=der-L;if(atras>0.05){if(cu&&cabe<cu.r-0.01)falta=Math.max(falta,atras);}
      ver(atras>0.05?'cuerpo':'punta',quien,falta,cabe,cabe<pu.r*clamp(der,0,L)/L+2||(!!cu&&atras>-1&&cabe<cu.r+1));}
  }
}
/* Todas las pasadas contra la sujeción, también los puntos que se quitan del programa por chocar: ésos son los que dicen
   cuánta barra falta. Con la fresa inclinada no se revisa aquí (lo ve la nube de puntos). */
function sujecionCheck(passes,st){
  const out={checked:false,plato:0,punto:0,quien:{},cabePlato:Infinity,cabePunto:Infinity,puntos:0,otros:0};
  if(S.frame!=='rot'||!S.stock||S.stock.type!=='cyl'||S.fixtures.length<2)return out;const cache={};
  for(const ps of passes){const id=ps.tid||S.toolId,partes=cache[id]||(cache[id]=partesDeFresa(toolById(id),st.clear||0));
    let i=-1,ult=-9;const sin=[]; // puntos que chocan sin que la sujeción esté cerca: ésos pegan con la pieza
    for(const q of ps.pts){i++;if(Math.abs(q.a[0])>0.02)return {...out,checked:false};let toca=false,cerca=false;
      contraSujecion(S.fixtures,partes,q.p,q.a,(lado,quien,falta,cabe,cer)=>{if(cer)cerca=true;
        if(lado==='plato'){if(quien!=='cutter'&&cabe<out.cabePlato)out.cabePlato=cabe;}
        else if(lado==='cuerpo'&&cabe<out.cabePunto)out.cabePunto=cabe;
        if(falta>0.05){const k=lado==='plato'?'plato':'punto';toca=true;if(falta>out[k])out[k]=falta;(out.quien[k]||(out.quien[k]={}))[quien]=1;}});
      if(toca)out.puntos++;if(cerca){ult=i;while(sin.length&&sin[sin.length-1]>=i-4)sin.pop();}else if(q.st>=2&&i-ult>4)sin.push(i);}
    out.otros+=sin.length;}
  out.checked=true;if(!Number.isFinite(out.cabePlato))out.cabePlato=0;if(!Number.isFinite(out.cabePunto))out.cabePunto=0; // 0 = nada pasa por encima
  return out;
}

/* =========================================================
   ESTRATEGIAS
   ========================================================= */
function checker(tl,st){
  const G=S.cloudF,Gc=S.cloudC;const {R:Re,r:re}=cutterRadii(tl);
  const tol=Math.max(0.03,Re*0.012);const fl=tl.fluteLen,so=Math.max(tl.stickout,fl),shR=tl.shankD/2,hR=tl.holderD/2,hL=tl.holderLen,clr=st.clear;
  // cuerpo del husillo, arriba del porta: el motor de un router mide 65 a 125 mm de diámetro y es lo primero que
  // pega contra una pared alta, el plato o la pieza cuando la fresa va inclinada. 0 = no revisarlo.
  const m=S.machine||{};const spR=(m.spD===undefined?80:+m.spD||0)/2,spL=m.spL===undefined?120:+m.spL||0;
  const slices=[];const hStart=(tl.type==='ball'||tl.type==='taperball')?re:(tl.type==='bull'?re:0);
  const nS=5;for(let s=0;s<nS;s++){const h0=hStart+tol+(fl-hStart-tol)*s/nS,h1=hStart+tol+(fl-hStart-tol)*(s+1)/nS;const r=toolRadiusAt(tl,h0)-tol;if(r>0.05&&h1>h0)slices.push([h0,h1,r]);}
  return function(T,a,vertical){
    if(!vertical){
      if((tl.type==='ball'||tl.type==='taperball')&&sphereHit(G,T[0]+a[0]*re,T[1]+a[1]*re,T[2]+a[2]*re,re-tol))return 'cutter';
      for(const s of slices)if(cylHit(G,T,a,s[0],s[1],s[2]))return 'flute';
    }
    if(so>fl+0.01&&cylHit(G,T,a,fl+0.01,so,shR+clr*0.5))return 'shank';
    if(cylHit(Gc,T,a,so,so+hL,hR+clr))return 'holder';
    if(spR>hR&&spL>0&&cylHit(Gc,T,a,so+hL,so+hL+spL,spR+clr))return 'spindle';
    return 0;
  };
}
/* Cancelar un cálculo largo: el botón «Cancelar» levanta S.cancelar y la estrategia se corta en su siguiente pausa. */
const CANCELADO='__calculo_cancelado__';
async function progressYield(state,frac,label){if(now()-state.t>40){state.t=now();setBusy(label,frac);await tick();if(S.cancelar&&S.cancelable)throw new Error(CANCELADO);}}

// ---- patrones en planta (XY) recortados a un rectángulo [x0,x1,y0,y1]
function clipSeg(c,d,rc){let t0=-1e9,t1=1e9;
  for(let k=0;k<2;k++){const lo=rc[k*2],hi=rc[k*2+1];if(Math.abs(d[k])<1e-12){if(c[k]<lo-1e-9||c[k]>hi+1e-9)return null;}
    else{let a=(lo-c[k])/d[k],b=(hi-c[k])/d[k];if(a>b){const s=a;a=b;b=s;}if(a>t0)t0=a;if(b<t1)t1=b;}}
  return t1-t0>1e-6?[t0,t1]:null;}
function rasterXY(rc,so,angDeg,res){
  const th=angDeg*DEG,d=[Math.cos(th),Math.sin(th)],n=[-d[1],d[0]];
  const cs=[[rc[0],rc[2]],[rc[1],rc[2]],[rc[0],rc[3]],[rc[1],rc[3]]].map(p=>p[0]*n[0]+p[1]*n[1]);const b0=Math.min(...cs),b1=Math.max(...cs);
  const nL=Math.max(1,Math.ceil((b1-b0)/so-1e-9));const out=[];
  for(let l=0;l<=nL;l++){const b=Math.min(b0+l*so,b1),c=[n[0]*b,n[1]*b];const t=clipSeg(c,d,rc);if(!t)continue;
    const m=Math.max(2,Math.ceil((t[1]-t[0])/res));const pl=[];for(let q=0;q<=m;q++){const u=t[0]+(t[1]-t[0])*q/m;pl.push([c[0]+d[0]*u,c[1]+d[1]*u]);}out.push(pl);}
  return out;}
function circXY(rc,so,res){
  const cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,Rm=Math.hypot(rc[1]-cx,rc[3]-cy);const out=[];
  for(let r=so/2;r<Rm+so;r+=so){const m=Math.max(12,Math.ceil(2*Math.PI*r/res));let pl=[];
    for(let q=0;q<=m;q++){const a=2*Math.PI*q/m,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
      if(x<rc[0]-1e-9||x>rc[1]+1e-9||y<rc[2]-1e-9||y>rc[3]+1e-9){if(pl.length>1)out.push(pl);pl=[];}else pl.push([x,y]);}
    if(pl.length>1)out.push(pl);}
  return out;}
/* Curvas de nivel de una rejilla de alturas (marching squares): por dónde va el centro de la fresa para que su punta,
   a la altura L, vaya tocando la pieza. Devuelve polilíneas [x,y]; las cerradas repiten el primer punto al final. */
function contourXY(T,nx,ny,res,gx0,gy0,L,zex){ // zex: altura exacta; ubica el cruce donde hay pared
  const segs=new Map(); // extremo → [otro extremo, …]; los extremos se nombran por la arista de la rejilla donde caen
  const add=(a,b)=>{let q=segs.get(a);if(!q)segs.set(a,q=[]);q.push(b);q=segs.get(b);if(!q)segs.set(b,q=[]);q.push(a);};
  const eH=(i,j)=>j*nx+i,eV=(i,j)=>nx*ny+j*nx+i; // arista horizontal (i,j)-(i+1,j) y vertical (i,j)-(i,j+1)
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const a=T[j*nx+i]>L,b=T[j*nx+i+1]>L,c=T[(j+1)*nx+i+1]>L,d=T[(j+1)*nx+i]>L;const k=(a?1:0)|(b?2:0)|(c?4:0)|(d?8:0);if(k===0||k===15)continue;
    const S0=eH(i,j),E0=eV(i+1,j),N0=eH(i,j+1),W0=eV(i,j);
    switch(k){case 1:case 14:add(W0,S0);break;case 2:case 13:add(S0,E0);break;case 4:case 11:add(E0,N0);break;case 8:case 7:add(N0,W0);break;
      case 3:case 12:add(W0,E0);break;case 6:case 9:add(S0,N0);break;case 5:add(W0,S0);add(E0,N0);break;case 10:add(S0,E0);add(N0,W0);break;}}
  const pos=e=>{const v=e>=nx*ny,q=v?e-nx*ny:e,i=q%nx,j=(q-i)/nx,t0=T[j*nx+i],t1=v?T[(j+1)*nx+i]:T[j*nx+i+1],k=zex&&Math.abs(t1-t0)>res*3;let u=clamp((L-t0)/((t1-t0)||1e-9),0,1);
    if(k){ // pared: el cruce se busca partiendo a la mitad y se queda del lado libre
      let libre=t0<=L?0:1,pared=1-libre;for(let n=0;n<7;n++){const m=(libre+pared)/2;if(zex(gx0+(v?i:i+m)*res,gy0+(v?j+m:j)*res)<=L)libre=m;else pared=m;}u=libre;}
    return v?[gx0+i*res,gy0+(j+u)*res]:[gx0+(i+u)*res,gy0+j*res];};
  const out=[];const take=(a,b)=>{const q=segs.get(a);const k=q.indexOf(b);q.splice(k,1);const r=segs.get(b);r.splice(r.indexOf(a),1);};
  const walk=(start)=>{const ids=[start];let cur=start;for(;;){const q=segs.get(cur);if(!q||!q.length)break;const nxt=q[0];take(cur,nxt);ids.push(nxt);cur=nxt;if(cur===start)break;}return ids;};
  // primero las abiertas (empiezan en un extremo suelto), luego las cerradas
  for(const [e,q] of segs)if(q.length===1){const ids=walk(e);if(ids.length>1)out.push(ids.map(pos));}
  for(const [e,q] of segs)while(q.length){const ids=walk(e);if(ids.length>2)out.push(ids.map(pos));}
  return out;
}
/* Espiral continua desde el centro: una sola pasada sin levantar la fresa mientras la vuelta quepa en el área
   (no deja la marca de entrada y salida de cada círculo). Las esquinas, donde la vuelta ya se sale, quedan como arcos sueltos. */
function spiralXY(rc,so,res){
  const cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,Rm=Math.hypot(rc[1]-cx,rc[3]-cy);const out=[];let pl=[];
  const k=so/(2*Math.PI),thMax=(Rm+so)/k;let th=0;
  for(let n=0;n<600000&&th<=thMax;n++){const r=k*th,x=cx+r*Math.cos(th),y=cy+r*Math.sin(th);
    if(x<rc[0]-1e-9||x>rc[1]+1e-9||y<rc[2]-1e-9||y>rc[3]+1e-9){if(pl.length>1)out.push(pl);pl=[];}else pl.push([x,y]);
    th+=Math.min(0.35,res/Math.hypot(r,k));} // paso de ángulo para avanzar ~res sobre la curva (el largo de arco cuenta también lo que crece el radio)
  if(pl.length>1)out.push(pl);
  return out;}
function radXY(rc,so,res){
  const cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,Rm=Math.hypot(rc[1]-cx,rc[3]-cy);const n=Math.max(8,Math.ceil(2*Math.PI*Rm/so));const out=[];
  for(let l=0;l<n;l++){const a=2*Math.PI*l/n,d=[Math.cos(a),Math.sin(a)];const t=clipSeg([cx,cy],d,rc);if(!t||t[1]<=0)continue;
    const m=Math.max(2,Math.ceil(t[1]/res));const pl=[];for(let q=0;q<=m;q++)pl.push([cx+d[0]*t[1]*q/m,cy+d[1]*t[1]*q/m]);out.push(pl);}
  return out;}
function workRect(st){const k=S.stock;let rc=[k.min[0],k.max[0],k.min[1],k.max[1]];const a=st.area;
  if(a&&a.on){rc=[Math.max(rc[0],a.x0),Math.min(rc[1],a.x1),Math.max(rc[2],a.y0),Math.min(rc[3],a.y1)];if(rc[1]-rc[0]<0.1||rc[3]-rc[2]<0.1)throw new Error('El área de trabajo no toca el material. Revisa sus límites en Estrategia.');}
  return rc;}
function workX(st,x0,x1){const a=st.area;if(a&&a.on){x0=Math.max(x0,a.x0);x1=Math.min(x1,a.x1);if(x1-x0<0.1)throw new Error('El área de trabajo no toca la pieza. Revisa sus límites en Estrategia.');}return[x0,x1];}
// ---- 3 ejes: mapa de alturas + dilatación con el perfil de la herramienta
/* Tope de puntos de una trayectoria. Cada punto ocupa memoria; sin tope, una pieza con la medida equivocada (3 m de alto
   por error de unidades) pedía mil niveles de desbaste y llenaba la memoria hasta tumbar el navegador. */
let TOPE_PUNTOS=6e6,nPuntos=0;
function cuentaPunto(){if(++nPuntos>TOPE_PUNTOS){nPuntos=0;const k=S.stock,m=k.type==='box'?[0,1,2].map(c=>nf(k.max[c]-k.min[c],0)).join(' × '):`Ø${nf(k.r*2,0)} × ${nf(k.x1-k.x0,0)}`;
  throw new Error(`Este trabajo pide más de ${TOPE_PUNTOS/1e6} millones de puntos y no cabe en la memoria del navegador. El material mide ${m} mm: si esa medida no es la tuya, corrígela en «Montar pieza». Si sí lo es, usa una fresa más grande, o sube el paso lateral y la bajada por pasada del desbaste.`);}}
async function genTop3(tl,st,opt={}){
  const M=S.M,stock=S.stock,R=tl.D/2;const x0=stock.min[0],x1=stock.max[0],y0=stock.min[1],y1=stock.max[1];
  let res=clamp(Math.min(st.step,st.stepover/2,tl.D/8),0.08,3);
  let nx,ny,kr;
  for(let it=0;it<60;it++){nx=Math.ceil((x1-x0+2*R)/res)+1;ny=Math.ceil((y1-y0+2*R)/res)+1;kr=Math.ceil(R/res);if(nx*ny<=420000&&nx*ny*Math.PI*kr*kr<=6e7)break;res*=1.12;}
  const gx0=x0-R,gy0=y0-R;const H=new Float32Array(nx*ny);const zTop=M.bmax[2]+5,dos=S.dosInfo?dosOf(st):null,di=S.dosInfo,floor0=Math.max(stock.min[2],M.bmin[2]),floor=dos?Math.max(floor0,di.zPlane-dos.pasa):floor0; // nunca por debajo de la pieza: un bloque más grueso no se corta hasta la mesa
  const ps={t:now()};
  for(let j=0;j<ny;j++){const y=gy0+j*res;for(let i=0;i<nx;i++){const x=gx0+i*res;H[j*nx+i]=raycast(M,x,y,zTop,0,0,-1,1e6)?zTop-HIT.t:floor;}
    await progressYield(ps,0.05+0.35*j/ny,'Leyendo la superficie…');}
  const Hpieza=dos?H.slice():null;
  if(dos){
    if(dos.calle<tl.D+1)throw new Error(`Dos caras: la calle alrededor de la pieza (${nf(dos.calle,1)} mm) debe medir al menos el diámetro de la fresa más 1 mm (${nf(tl.D+1,1)} mm).`);
    /* ¿El plano de unión deja material? Una superficie que mira hacia arriba y queda más abajo de donde llega esta cara
       no la alcanza nadie: la otra cara la ve por debajo, tapada. Se mide el área y se propone un plano mejor. */
    {let n=0,zmin=Infinity;for(let c=0;c<H.length;c++)if(H[c]<floor-0.15){n++;if(H[c]<zmin)zmin=H[c];}
      const area=n*res*res,hP=di.top-M.bmin[2];di.falta=null;
      if(area>4&&hP>0){const dMejor=clamp((di.top-zmin)/hP*100,0,100),pct=dos.lado==='A'?dMejor:100-dMejor;
        di.falta={area,hondo:floor-zmin,pct:Math.round(pct*2)/2};}}
    /* Orilla fina: en el plano de unión la pared de la pieza es vertical y un error de una celda se vuelve una mordida de lado.
       Las celdas vacías pegadas a la pieza se vuelven a medir en 8 puntos alrededor de su centro. */
    {const hay=new Uint8Array(nx*ny);for(let c=0;c<H.length;c++)hay[c]=H[c]>floor+1e-6?1:0;const o=res*0.35,pts=[[o,0],[-o,0],[0,o],[0,-o],[o,o],[o,-o],[-o,o],[-o,-o]];
      for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const c=j*nx+i;if(hay[c])continue;
        if(!(hay[c-1]||hay[c+1]||hay[c-nx]||hay[c+nx]||hay[c-nx-1]||hay[c-nx+1]||hay[c+nx-1]||hay[c+nx+1]))continue;
        const x=gx0+i*res,y=gy0+j*res;let best=H[c];for(const [ax,ay] of pts)if(raycast(M,x+ax,y+ay,zTop,0,0,-1,1e6)){const z=zTop-HIT.t;if(z>best)best=z;}
        H[c]=best;}}
    const [bx0,bx1,by0,by1]=di.box,top=stock.max[2],esPieza=new Uint8Array(nx*ny);
    for(let c=0;c<H.length;c++)esPieza[c]=H[c]>floor+1e-6?1:0;
    // el marco: fuera de la calle el material no se toca
    for(let j=0;j<ny;j++){const y=gy0+j*res;for(let i=0;i<nx;i++){const x=gx0+i*res;if(x<bx0||x>bx1||y<by0||y>by1)H[j*nx+i]=top;}}
    // los puentes: tiras a la altura del plano de unión, del marco hasta tocar la pieza
    const zt=Math.min(di.zPlane+dos.pg/2,di.top),dirs=dos.n>=4?[[1,0],[-1,0],[0,1],[0,-1]]:dos.n>=2?[[1,0],[-1,0]]:[],extra=Math.ceil(2/res);
    for(const [dx,dy] of dirs){const largo=(dx?(bx1-bx0)/2:(by1-by0)/2)+2*res;
      for(let w=-dos.pa/2;w<=dos.pa/2+1e-9;w+=res*0.5){let dentro=-1;
        for(let s=largo;s>=0;s-=res*0.5){const x=di.c[0]+dx*s-dy*w,y=di.c[1]+dy*s+dx*w,i=Math.round((x-gx0)/res),j=Math.round((y-gy0)/res);if(i<0||j<0||i>=nx||j>=ny)continue;const c=j*nx+i;
          if(dentro<0&&esPieza[c])dentro=0;if(dentro>=0&&++dentro>extra*2)break;if(H[c]<zt)H[c]=zt;}}}
  }
  const ker=[];for(let dj=-kr;dj<=kr;dj++)for(let di=-kr;di<=kr;di++){const d=Math.hypot(di,dj)*res;if(d<=R+1e-9)ker.push(di,dj,toolH(tl,d));}
  /* Altura segura de la punta. Junto a paredes (relieve 2) se calcula el contacto exacto contra los triángulos en
     cada casilla. En pendientes suaves (relieve 1) la cuadrícula sirve para el desbaste, y el acabado calcula el contacto
     exacto en cada punto del recorrido. En lo plano (0) la cuadrícula ya es exacta. Con pura cuadrícula, cada pared recta quedaba hasta
     1 mm adentro de la pieza: una casilla de error al leerla y otra al interpolar entre abajo y arriba. */
  const caida=caidaExacta(M,tl),T=new Float32Array(nx*ny),relieve=new Uint8Array(nx*ny);let unreached=0,cells=0;
  {const m=R+res*1.5,pos=M.pos;for(let t=0;t<M.nT;t++){if(Math.abs(M.fn[t*3+2])>0.99999)continue;const o=t*9;
      const i0=Math.max(0,Math.floor((Math.min(pos[o],pos[o+3],pos[o+6])-m-gx0)/res)),i1=Math.min(nx-1,Math.ceil((Math.max(pos[o],pos[o+3],pos[o+6])+m-gx0)/res)),j0=Math.max(0,Math.floor((Math.min(pos[o+1],pos[o+4],pos[o+7])-m-gy0)/res)),j1=Math.min(ny-1,Math.ceil((Math.max(pos[o+1],pos[o+4],pos[o+7])+m-gy0)/res));
      const g=Math.abs(M.fn[t*3+2])<0.35?2:1;for(let j=j0;j<=j1;j++)for(let q=j*nx+i0,qe=j*nx+i1;q<=qe;q++)if(relieve[q]<g)relieve[q]=g;}}
  // marco y puentes de dos caras: no están en la malla, se quedan en la cuadrícula
  let Tx=null;if(dos){Tx=new Float32Array(nx*ny).fill(-1e9);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let best=-1e9;for(let k=0;k<ker.length;k+=3){const ii=i+ker[k],jj=j+ker[k+1];if(ii<0||jj<0||ii>=nx||jj>=ny)continue;const q=jj*nx+ii;if(H[q]===Hpieza[q])continue;const v=H[q]-ker[k+2];if(v>best)best=v;}Tx[j*nx+i]=best;}}
  for(let j=0;j<ny;j++){for(let i=0;i<nx;i++){const c=j*nx+i;let best=-1e9;
      if(relieve[c]===2){best=caida(gx0+i*res,gy0+j*res);if(Tx&&Tx[c]>best)best=Tx[c];}
      else for(let k=0;k<ker.length;k+=3){const ii=i+ker[k],jj=j+ker[k+1];if(ii<0||jj<0||ii>=nx||jj>=ny)continue;const v=H[jj*nx+ii]-ker[k+2];if(v>best)best=v;}
      T[c]=Math.max(best+st.allow,floor);}
    await progressYield(ps,0.4+0.3*j/ny,'Calculando contacto de la herramienta…');}
  /* Para decidir si la fresa TOCÓ una casilla se da la holgura de la cuadrícula (0.7 de casilla): la altura ya es exacta,
     pero sólo se conoce en los nodos, y el punto que de verdad toca casi nunca cae en uno. */
  const toca=[];{const kt=Math.ceil((R+res*0.7)/res);for(let dj=-kt;dj<=kt;dj++)for(let di=-kt;di<=kt;di++){const d=Math.max(0,Math.hypot(di,dj)*res-res*0.7);if(d<=R)toca.push(di,dj,toolH(tl,d));}}
  // una celda se alcanza si el filo la toca desde ALGUNA posición vecina, no solo con la punta encima
  for(let j=0;j<ny;j++){for(let i=0;i<nx;i++){const hx=H[j*nx+i];if(hx<=floor+0.01)continue;cells++;const lim=hx+st.allow+0.05;if(T[j*nx+i]<=lim)continue;let hit=false;
      for(let k=0;k<toca.length;k+=3){const ii=i+toca[k],jj=j+toca[k+1];if(ii<0||jj<0||ii>=nx||jj>=ny)continue;if(T[jj*nx+ii]+toca[k+2]<=lim){hit=true;break;}}
      if(!hit)unreached++;}
    await progressYield(ps,0.7+0.1*j/ny,'Revisando zonas sin alcanzar…');}
  const Tat=(x,y)=>{const fx=clamp((x-gx0)/res,0,nx-1.001),fy=clamp((y-gy0)/res,0,ny-1.001);const i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j;
    return T[j*nx+i]*(1-u)*(1-v)+T[j*nx+i+1]*u*(1-v)+T[(j+1)*nx+i]*(1-u)*v+T[(j+1)*nx+i+1]*u*v;};
  // casilla donde cae el punto y si en alguna de sus esquinas hay relieve
  const casilla=(x,y)=>Math.floor(clamp((y-gy0)/res,0,ny-1.001))*nx+Math.floor(clamp((x-gx0)/res,0,nx-1.001));
  const hayRelieve=(x,y)=>{const c=casilla(x,y);return relieve[c]||relieve[c+1]||relieve[c+nx]||relieve[c+nx+1];};
  const Txat=(x,y)=>{const fx=clamp((x-gx0)/res,0,nx-1.001),fy=clamp((y-gy0)/res,0,ny-1.001),i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,c=j*nx+i;return Tx[c]*(1-u)*(1-v)+Tx[c+1]*u*(1-v)+Tx[c+nx]*(1-u)*v+Tx[c+nx+1]*u*v;};
  const Zex=(x,y)=>{if(!hayRelieve(x,y))return Tat(x,y);let z=caida(x,y);if(Tx){const q=Txat(x,y);if(q>z)z=q;}return Math.max(z+st.allow,floor);}; // exacta: acabado
  const Zmax=(x,y)=>{const c=casilla(x,y);return Math.max(T[c],T[c+1],T[c+nx],T[c+nx+1]);}; // prudente y rápida: desbaste
  const chk=checker(tl,st);const passes=[];let rc=workRect(st);if(dos)rc=[Math.max(rc[0],di.box[0]),Math.min(rc[1],di.box[1]),Math.max(rc[2],di.box[2]),Math.min(rc[3],di.box[3])];
  const P=(x,y,z)=>{cuentaPunto();return {p:[x,y,z],a:[0,0,1],st:0};};
  /* Acabado: entre dos puntos seguidos se agregan los que hagan falta para que la recta no se aparte más de 0.02 mm de la
     altura permitida; una pared se ubica a la centésima (la fresa baja pegada a ella, no en diagonal a través). */
  const afina=(pts,A,B,zfn,n)=>{const dx=B[0]-A[0],dy=B[1]-A[1];if(n>12||dx*dx+dy*dy<1e-4)return;const x=(A[0]+B[0])/2,y=(A[1]+B[1])/2,z=zfn(x,y);if(z===null)return;
    if(Math.abs(z-(A[2]+B[2])/2)<=0.02&&(n>0||Math.abs(A[2]-B[2])<=0.02))return;
    const C=[x,y,z];afina(pts,A,C,zfn,n+1);pts.push(P(x,y,z));afina(pts,C,B,zfn,n+1);};
  // `prudente` (desbaste y niveles intermedios): en un escalón primero sube en su lugar y luego avanza, nunca en diagonal
  const lineSet=(paths,zfn,rough,prudente,zraw=zfn)=>{ // zraw: la altura sin recortes de zona, para afinar entre puntos
    let rev=st.cutdir==='rev';
    for(const pl of paths){const parts=[];let pts=[];const zs=pl.map(q=>zfn(q[0],q[1]));
      // quiebre de la altura en un punto: si es chico, la recta entre puntos ya va sobre la superficie y no hay que afinar
      const quiebre=i=>i<1||i>=zs.length-1||zs[i-1]===null||zs[i]===null||zs[i+1]===null?Infinity:Math.abs(zs[i-1]-2*zs[i]+zs[i+1]);
      for(let i=0;i<pl.length;i++){const [x,y]=pl[i],z=zs[i];if(z===null){if(pts.length>1)parts.push(pts);pts=[];continue;}
        if(pts.length){const A=pts[pts.length-1].p,d=Math.hypot(x-A[0],y-A[1]);
          if(prudente){if(z>A[2]+d)pts.push(P(A[0],A[1],z));else if(z<A[2]-d)pts.push(P(x,y,A[2]));}
          else if((quiebre(i)>0.08||quiebre(i-1)>0.08)&&(hayRelieve(x,y)||hayRelieve(A[0],A[1])))afina(pts,A,[x,y,z],zraw,0);}
        pts.push(P(x,y,z));}
      if(pts.length>1)parts.push(pts);
      if(rev){parts.reverse();parts.forEach(q=>q.reverse());}
      for(const q of parts)passes.push({pts:q,rough});
      if(st.cutdir==='zig')rev=!rev;}
  };
  let minTall=Infinity;for(let i=0;i<T.length;i++)if(T[i]<minTall)minTall=T[i];
  /* Lo que esta fresa DEJA: la superficie que queda después de pasarla por todos lados (sin contar crestas).
     Donde queda arriba de la pieza es un resto: un rincón o una ranura donde la fresa no cupo. */
  let left=null;
  if(opt.keepLeft){const E=new Float32Array(nx*ny);
    for(let j=0;j<ny;j++){for(let i=0;i<nx;i++){let best=1e9;for(let k=0;k<toca.length;k+=3){const ii=i-toca[k],jj=j-toca[k+1];if(ii<0||jj<0||ii>=nx||jj>=ny)continue;const v=T[jj*nx+ii]+toca[k+2];if(v<best)best=v;}E[j*nx+i]=best;}
      await progressYield(ps,0.8,'Midiendo lo que deja la fresa…');}
    left={E,H,nx,ny,res,gx0,gy0,floor,allow:st.allow};}
  /* Repaso de restos: esta fresa (más chica) sólo entra donde la anterior dejó material, y baja por niveles desde ese resto. */
  let rest=null;
  if(opt.rest){const L=opt.rest.left,thr=opt.rest.thr,dd=opt.rest.dd;
    const cellL=(x,y)=>{const i=Math.round((x-L.gx0)/L.res),j=Math.round((y-L.gy0)/L.res);return i<0||j<0||i>=L.nx||j>=L.ny?-1:j*L.nx+i;};
    const Eat=(x,y)=>{const c=cellL(x,y);return c<0?-1e9:L.E[c];};
    const raw=new Uint8Array(nx*ny);let nRaw=0,maxLeft=0,area=0;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=cellL(gx0+i*res,gy0+j*res);if(c<0||L.H[c]<=L.floor+0.01)continue;area++;const d=L.E[c]-L.H[c]-L.allow;if(d>thr){raw[j*nx+i]=1;nRaw++;if(d>maxLeft)maxLeft=d;}}
    // la fresa debe pasar por todo punto desde el que alcance un resto: se abre la zona un radio
    const need=new Uint8Array(nx*ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!raw[j*nx+i])continue;for(let k=0;k<ker.length;k+=3){const ii=i+ker[k],jj=j+ker[k+1];if(ii>=0&&jj>=0&&ii<nx&&jj<ny)need[jj*nx+ii]=1;}}
    const needAt=(x,y)=>{const i=Math.round((x-gx0)/res),j=Math.round((y-gy0)/res);return i>=0&&j>=0&&i<nx&&j<ny&&need[j*nx+i]===1;};
    const levels=nRaw?clamp(Math.ceil(maxLeft/dd),1,12):0;
    rest={cells:nRaw,pct:area?nRaw/area*100:0,maxLeft,levels,needAt,Eat,dd};}
  if(st.rough&&!opt.rest){const minT=minTall;const dA=st.rallow-st.allow;let prev=stock.max[2],lvN=0;
    for(let L=stock.max[2]-st.rsd;L>minT+dA-st.rsd;L-=st.rsd){const lv=Math.max(L,minT+dA);const pv=prev;
      lineSet(rasterXY(rc,st.rso,st.ang+(st.rpat==='alt'&&lvN%2?90:0),res),(x,y)=>{const z=Math.max(lv,Zmax(x,y)+dA);return z<pv-0.01?z:null;},true,true);prev=lv;lvN++;if(lv<=minT+dA)break;await progressYield(ps,0.8,`Trazando el desbaste, nivel ${lvN}…`);}}
  if(rest){
    for(let k=1;k<=rest.levels;k++){const last=k===rest.levels;
      lineSet(rasterXY(rc,st.stepover,st.ang,res),(x,y)=>{if(!rest.needAt(x,y))return null;const t=last?Zex(x,y):Zmax(x,y);if(last)return t;
        const z=rest.Eat(x,y)-k*rest.dd;return z>t+0.02?z:null;},false,!last,Zex);} // niveles intermedios: sólo donde todavía hay resto que bajar
  }else if(!opt.roughOnly){const fin=Zex;
    if(st.pat3==='circ')lineSet(circXY(rc,st.stepover,res),fin,false);
    else if(st.pat3==='rad')lineSet(radXY(rc,st.stepover,res),fin,false);
    else if(st.pat3==='spi')lineSet(spiralXY(rc,st.stepover,res),fin,false);
    else if(st.pat3==='zc'){
      /* Z constante: la fresa rodea la pieza nivel por nivel (ideal en paredes paradas, donde las pasadas paralelas dejan
         escalones). Las zonas casi planas no tienen curvas de nivel, así que ésas se terminan con pasadas paralelas. */
      let maxT=-Infinity;for(let i=0;i<T.length;i++)if(T[i]>maxT)maxT=T[i];
      const dz=Math.max(0.05,st.stepover),inRc=(x,y)=>x>=rc[0]-1e-6&&x<=rc[1]+1e-6&&y>=rc[2]-1e-6&&y<=rc[3]+1e-6;
      let last=null;
      for(let L=maxT-dz*0.5,n=0;L>minTall+0.02&&n<2000;L-=dz,n++){
        const loops=contourXY(T,nx,ny,res,gx0,gy0,L,Zex).filter(pl=>pl.length>3);
        // se recorren empezando por la más cercana a donde quedó la fresa
        while(loops.length){let bi=0,bd=Infinity;if(last)for(let q=0;q<loops.length;q++){const d=Math.hypot(loops[q][0][0]-last[0],loops[q][0][1]-last[1]);if(d<bd){bd=d;bi=q;}}
          const pl=loops.splice(bi,1)[0];last=pl[pl.length-1];
          const parts=[];let pts=[];for(const [x,y] of pl){if(!inRc(x,y)){if(pts.length>1)parts.push(pts);pts=[];continue;}cuentaPunto();pts.push({p:[x,y,Math.max(L,Zex(x,y))],a:[0,0,1],st:0});}
          if(pts.length>1)parts.push(pts);for(const q of parts)passes.push({pts:q,rough:false});}
        await progressYield(ps,0.8,'Trazando niveles…');}
      // zonas casi planas (menos de 45°): pasadas paralelas sólo ahí
      // pendiente medida hacia el lado más suave: así el pie y el borde de una pared cuentan como plano y no queda una tira sin terminar
      const flat=(x,y)=>{const e=res,t=Tat(x,y),gx=Math.min(Math.abs(Tat(x+e,y)-t),Math.abs(t-Tat(x-e,y)))/e,gy=Math.min(Math.abs(Tat(x,y+e)-t),Math.abs(t-Tat(x,y-e)))/e;return gx*gx+gy*gy<1;};
      lineSet(rasterXY(rc,Math.min(st.stepover,tl.D*0.25),st.ang,res),(x,y)=>flat(x,y)?Zex(x,y):null,false,false,Zex);
    }
    else{lineSet(rasterXY(rc,st.stepover,st.ang,res),fin,false);if(st.pat3==='cross')lineSet(rasterXY(rc,st.stepover,st.ang+90,res),fin,false);}}
  if(!passes.length&&rest)return{passes:[],linkOK:()=>false,unreachedPct:0,maxDepth:0,rest}; // no quedó ningún resto que repasar
  if(!passes.length)throw new Error(opt.roughOnly?'El desbaste no generó pasadas.':'No hay nada que maquinar con estos parámetros.');
  // verificación de zanco y porta (herramienta vertical)
  let n=0;const tot=passes.reduce((s,p)=>s+p.pts.length,0);
  for(const ps2 of passes){for(let i=0;i<ps2.pts.length;i+=3){const pt=ps2.pts[i];const c=chk(pt.p,pt.a,true);if(c){for(let k=Math.max(0,i-2);k<=Math.min(ps2.pts.length-1,i+2);k++)ps2.pts[k].st=2;}}
    n+=ps2.pts.length;await progressYield(ps,0.8+0.2*n/tot,'Verificando zanco y portaherramienta…');}
  passes.forEach(p=>p.pts=simplify(p.pts));
  const dAl=st.rallow-st.allow;
  const linkOK=(A,B,rough)=>{for(let s=1;s<12;s++){const u=s/12;const x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u,z=A[2]+(B[2]-A[2])*u;if(z<Zex(x,y)+(rough?dAl:0)-0.01)return false;}return true;};
  // en el repaso, un enlace directo tampoco puede atravesar el resto que todavía no se ha bajado
  const linkRest=rest?(A,B)=>{if(!linkOK(A,B,false))return false;for(let q=1;q<12;q++){const u=q/12;if(A[2]+(B[2]-A[2])*u<rest.Eat(A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u)-0.01)return false;}return true;}:null;
  return {passes,linkOK:linkRest||linkOK,unreachedPct:cells?unreached/cells*100:0,maxDepth:stock.max[2]-minTall,left,rest};
}
/* ---- 4 ejes moviendo también Y: cortar con el costado de la bola ----
   Con la fresa apuntando al centro de giro, una bola toca la pieza con la mera punta, que casi no gira: talla en vez de
   cortar. Aquí la fresa se inclina `g` grados alrededor del CENTRO de la bola (en la máquina: A gira esos grados y Y se
   corre de lado). El centro de la bola no se mueve ni una centésima, así que la forma que corta es la misma; cambia qué
   parte de la bola toca. Girar alrededor de X tampoco acerca la fresa a un hombro perpendicular al eje. Donde el cono, el
   zanco o el porta pegarían con la pieza se inclina menos, o nada, y el cambio se reparte para que A nunca regrese. */
const COSTADO_DEF=()=>({on:false,g:15});
const esBola=tl=>!!tl&&(tl.type==='ball'||tl.type==='taperball');
function costadoDe(st,tl){const q=st&&st.costado;if(!q||!q.on||st.kind!=='rot4'||!esBola(tl))return 0;const g=Number(q.g);return Number.isFinite(g)?clamp(g,3,35)*DEG:0;}
function inclinaPasada(pts,g,re,chk,cuenta){
  const n=pts.length;if(!n)return;const tope=new Float64Array(n),t=new Float64Array(n),paso=new Float64Array(n);
  const en=(q,d)=>{const s=Math.sin(d),c=Math.cos(d),y=q.a[1],z=q.a[2],a=[0,y*c+z*s,z*c-y*s];return{p:[q.p[0],q.p[1]+(y-a[1])*re,q.p[2]+(z-a[2])*re],a};};
  const libra=(q,d)=>{const k=en(q,d);return !chk(k.p,k.a,false);};
  for(let i=0;i<n;i++){const q=pts[i];tope[i]=libra(q,g)?g:libra(q,g*2/3)?g*2/3:libra(q,g/3)?g/3:0;
    if(i){const o=pts[i-1],giro=Math.acos(clamp(q.a[1]*o.a[1]+q.a[2]*o.a[2],-1,1)),dr=Math.abs(q.p[1]*q.a[1]+q.p[2]*q.a[2]-o.p[1]*o.a[1]-o.p[2]*o.a[2]);
      paso[i]=0.4*giro+3*DEG*Math.abs(q.p[0]-o.p[0])+0.5*DEG*dr;}} // cuánto puede cambiar la inclinación de un punto al siguiente
  for(let v=0;v<6;v++){t.set(tope);for(let i=1;i<n;i++)if(t[i]>t[i-1]+paso[i])t[i]=t[i-1]+paso[i];for(let i=n-2;i>=0;i--)if(t[i]>t[i+1]+paso[i+1])t[i]=t[i+1]+paso[i+1];
    // una inclinación intermedia que no se había mirado: se mira; si pega, ahí va derecha y se vuelve a repartir
    let mal=0;for(let i=0;i<n;i++)if(t[i]>1e-6&&t[i]<tope[i]-1e-6&&!libra(pts[i],t[i])){tope[i]=0;mal++;}
    if(!mal)break;if(v===5)t.fill(0);}
  for(let i=0;i<n;i++){cuenta.n++;if(!(t[i]>1e-4))continue;const q=pts[i],k=en(q,t[i]);q.p=k.p;q.a=k.a;q.lado=1;cuenta.s+=t[i];if(t[i]>g*0.98)cuenta.full++;
    const y=Math.abs(k.p[1]*k.a[2]-k.p[2]*k.a[1]);if(y>cuenta.y)cuenta.y=y;}
}
/* Desbaste por niveles en 4 ejes: de 0 a n, los tramos donde `falta(k)` dice que todavía hay material que quitar, con
   `orilla` puntos de más a cada lado. Dos tramos separados por menos de `hueco` se juntan: pasar de largo cortando aire sale
   más barato que subir la fresa, correrse y volver a bajar. */
function tramosQueFaltan(n,falta,hueco,orilla){const T=[];
  for(let k=0;k<=n;k++){if(!falta(k))continue;const u=T[T.length-1];if(u&&k-u[1]<=Math.max(1,hueco))u[1]=k;else T.push([k,k]);}
  return T.map(([a,b])=>[Math.max(0,a-orilla),Math.min(n,b+orilla)]);}
const HUECO_LINEA=40; // mm
// ---- 4 ejes: mapa radial + dilatación en coordenadas cilíndricas
async function genRot4(tl,st,opt={}){
  const M=S.M,stock=S.stock,R=tl.D/2;const [px0,px1]=workX(st,M.bmin[0],M.bmax[0]);
  let resx=clamp(Math.min(st.step,st.stepover/2,tl.D/8),0.1,3);const Rf=stock.r+5;
  let nx,nt,dT,krx,w,gx0,Rm,rc;
  const build=async()=>{
    nx=Math.ceil((px1-px0+2*R)/resx)+1;nt=clamp(Math.round(2*Math.PI*stock.r/resx),120,1080);dT=2*Math.PI/nt;
  };
  await build();
  for(let it=0;it<30&&nx*nt>500000;it++){resx*=1.15;await build();}
  const ps={t:now()};
  /* rc: lo más delgado de cada columna de la pieza; dice cuántas casillas de ángulo hay que mirar a cada lado para abarcar
     la fresa completa. Antes, si la cuenta salía larga, se recortaba ese ancho: la rejilla veía sólo el centro de la
     fresa y el desbaste bajaba de más junto a las esquinas (medido: 0.27 mm dentro de la pieza con fresa plana de 6 mm).
     Ahora la fresa se mira entera siempre y, si la cuenta sale larga, lo que se abre es la rejilla. */
  const ancho=(r,h=R)=>Math.ceil(Math.asin(Math.min(1,h/Math.max(r,R)))/dT); // h: media cuerda de la fresa a esa distancia de su centro
  for(let vuelta=0;;vuelta++){
    gx0=px0-R;krx=Math.ceil(R/resx);Rm=new Float32Array(nx*nt);rc=new Float32Array(nx);w=1;let cuenta=0;
    for(let ix=0;ix<nx;ix++){const x=gx0+ix*resx;let rmin=Infinity;for(let it=0;it<nt;it++){const th=it*dT,s=Math.sin(th),c=Math.cos(th);
        const r=raycast(M,x,Rf*s,Rf*c,0,-s,-c,Rf)?Rf-HIT.t:0;Rm[ix*nt+it]=r;if(r>0&&r<rmin)rmin=r;}
      if(Number.isFinite(rmin)){rc[ix]=rmin;const a=ancho(rmin);if(a>w)w=a;cuenta+=nt*(2*krx+1)*(2*a+1);}
      await progressYield(ps,0.05+0.35*ix/nx,'Leyendo la superficie en giro…');}
    if(cuenta<=4e8||vuelta===3)break;
    resx*=Math.pow(cuenta/3.5e8,0.25);await build();}
  const sinT=new Float32Array(2*w+1),cosT=new Float32Array(2*w+1);for(let d=-w;d<=w;d++){sinT[d+w]=Math.sin(d*dT);cosT[d+w]=Math.cos(d*dT);}
  const hT=new Float32Array(64);for(let q=0;q<64;q++)hT[q]=toolH(tl,R*q/63);
  const hOf=d=>{const f=d/R*63;const q=Math.floor(f);if(q>=63)return hT[63];return hT[q]+(hT[q+1]-hT[q])*(f-q);};
  const Tm=new Float32Array(nx*nt);let unreached=0,cells=0;
  const wd=new Int32Array(2*krx+1);
  for(let ix=0;ix<nx;ix++){
    for(let dx=-krx;dx<=krx;dx++){const jx=ix+dx,m=dx*resx;wd[dx+krx]=jx<0||jx>=nx||Math.abs(m)>R||!(rc[jx]>0)?-1:Math.min(w,ancho(rc[jx],Math.sqrt(R*R-m*m)));}
    for(let it=0;it<nt;it++){let best=0;
      for(let dx=-krx;dx<=krx;dx++){const wj=wd[dx+krx];if(wj<0)continue;const dxm=dx*resx,row=(ix+dx)*nt;
        for(let dt=-wj;dt<=wj;dt++){let jt=it+dt;if(jt<0)jt+=nt;else if(jt>=nt)jt-=nt;const r=Rm[row+jt];if(r<=best)continue;const y=r*sinT[dt+w];if(y>R||y<-R)continue;const d=Math.hypot(dxm,y);if(d>R)continue;const v=r*cosT[dt+w]-hOf(d);if(v>best)best=v;}}
      Tm[ix*nt+it]=best+st.allow;}
    await progressYield(ps,0.4+0.3*ix/nx,'Calculando contacto en 4 ejes…');}
  for(let ix=0;ix<nx;ix++){for(let it=0;it<nt;it++){const r0=Rm[ix*nt+it];if(r0<=0)continue;cells++;const lim=r0+st.allow+0.05;if(Tm[ix*nt+it]<=lim)continue;let hit=false;const w0=ancho(r0);
      for(let dx=-krx;dx<=krx&&!hit;dx++){const jx=ix+dx;if(jx<0||jx>=nx)continue;const dxm=dx*resx;if(Math.abs(dxm)>R)continue;const row=jx*nt;
        for(let dt=-w0;dt<=w0;dt++){let jt=it-dt;if(jt<0)jt+=nt;else if(jt>=nt)jt-=nt;const y=r0*sinT[dt+w];if(y>R||y<-R)continue;const d=Math.hypot(dxm,y);if(d>R)continue;
          if(Tm[row+jt]-st.allow+hOf(d)<=r0*cosT[dt+w]+0.05){hit=true;break;}}}
      if(!hit)unreached++;}
    await progressYield(ps,0.7+0.1*ix/nx,'Revisando zonas sin alcanzar…');}
  const Tat=(x,th)=>{let fx=clamp((x-gx0)/resx,0,nx-1.001);th=((th%(2*Math.PI))+2*Math.PI)%(2*Math.PI);const ft=th/dT;const i=Math.floor(fx),j=Math.floor(ft)%nt,j2=(j+1)%nt,u=fx-i,v=ft-Math.floor(ft);
    return Tm[i*nt+j]*(1-u)*(1-v)+Tm[i*nt+j2]*(1-u)*v+Tm[(i+1)*nt+j]*u*(1-v)+Tm[(i+1)*nt+j2]*u*v;};
  /* Radio exacto al que puede bajar la punta (contacto contra los triángulos, con la pieza girada a ese ángulo). La
     rejilla de arriba se queda para el desbaste y para medir restos; el acabado usa el valor exacto en cada punto.
     Con pura rejilla la fresa se metía de 0.3 a 0.7 mm en cantos y escalones. */
  const caida=caidaRadial(M,tl),Rex=(x,th)=>{const r=caida(x,th);return (r>0?r:0)+st.allow;};
  // prudente y rápida (desbaste): lo más alto de las cuatro casillas vecinas
  const Tmax=(x,th)=>{const fx=clamp((x-gx0)/resx,0,nx-1.001);th=((th%(2*Math.PI))+2*Math.PI)%(2*Math.PI);const i=Math.floor(fx),j=Math.floor(th/dT)%nt,j2=(j+1)%nt;
    return Math.max(Tm[i*nt+j],Tm[i*nt+j2],Tm[(i+1)*nt+j],Tm[(i+1)*nt+j2]);};
  /* Para el desbaste y los niveles intermedios: si la rejilla dice que la pieza queda muy por debajo del nivel `lv`, basta
     la rejilla; si queda cerca, se pide el valor exacto. La rejilla sola no es segura junto a un hombro: ve la pared
     hasta una casilla tarde, y con una fresa de bola eso son hasta 1 mm de más (medido: 0.45 mm dentro de la pieza). */
  const margen=Math.max(0.5,Math.min(toolH(tl,R),tl.fluteLen||R)+0.2);
  const Rseg=(x,th,lv)=>{const t=Tmax(x,th);return t>lv-margen?Rex(x,th):t;};
  const pt=(x,th,r)=>{cuentaPunto();const s=Math.sin(th),c=Math.cos(th);return{p:[x,r*s,r*c],a:[0,s,c],st:0};};
  // de un punto ya hecho: su X, su ángulo (seguido, sin saltos de vuelta) y su radio
  const desarma=pts=>{const n=pts.length,xs=new Float64Array(n),ts=new Float64Array(n),rs=new Float64Array(n);
    for(let i=0;i<n;i++){const q=pts[i];xs[i]=q.p[0];rs[i]=q.p[1]*q.a[1]+q.p[2]*q.a[2];const t=Math.atan2(q.a[1],q.a[2]);let d=i?(t-ts[i-1])%(2*Math.PI):0;if(d>Math.PI)d-=2*Math.PI;else if(d<-Math.PI)d+=2*Math.PI;ts[i]=i?ts[i-1]+d:t;}
    return {n,xs,ts,rs};};
  /* Acabado: entre dos puntos seguidos la máquina mueve X, giro y altura en línea recta. Donde la superficie se quiebra
     (un canto, un escalón) se agregan los puntos que hagan falta para que ese tramo no se aparte más de 0.02 mm. */
  const afina4=(pts,rfn)=>{const {n,xs,ts,rs}=desarma(pts);if(n<3)return pts;const out=[pts[0]];
    const qb=i=>i<1||i>=n-1?0:Math.abs(rs[i-1]-2*rs[i]+rs[i+1]);
    const parte=(x0,t0,r0,x1,t1,r1,d)=>{const rr=(r0+r1)/2,dx=x1-x0,da=(t1-t0)*rr;if(d>11||dx*dx+da*da<1e-4)return;const xm=(x0+x1)/2,tm=(t0+t1)/2,rm=rfn(xm,tm);
      if(Math.abs(rm-rr)<=0.02&&(d>0||Math.abs(r1-r0)<=0.02))return;parte(x0,t0,r0,xm,tm,rm,d+1);out.push(pt(xm,tm,rm));parte(xm,tm,rm,x1,t1,r1,d+1);};
    for(let i=1;i<n;i++){if(qb(i)>0.05||qb(i-1)>0.05)parte(xs[i-1],ts[i-1],rs[i-1],xs[i],ts[i],rs[i],0);out.push(pts[i]);}
    return out;};
  // Desbaste: en un escalón primero sube en su lugar y después avanza (y al bajar, primero avanza): nunca cruza en diagonal
  const prudente4=(pts,rfn)=>{const {n,xs,ts,rs}=desarma(pts);if(n<2)return pts;const out=[pts[0]];
    // un pico entre dos puntos (la esquina de un polín): se agrega el punto de en medio para no recortarlo
    const pico=(x0,t0,r0,x1,t1,r1,d)=>{if(d>3)return;const xm=(x0+x1)/2,tm=(t0+t1)/2,rm=rfn(xm,tm);if(rm<=(r0+r1)/2+0.05)return;pico(x0,t0,r0,xm,tm,rm,d+1);out.push(pt(xm,tm,rm));pico(xm,tm,rm,x1,t1,r1,d+1);};
    for(let i=1;i<n;i++){const d=Math.hypot(xs[i]-xs[i-1],(ts[i]-ts[i-1])*Math.max(rs[i],rs[i-1]));
      if(rs[i]>rs[i-1]+d)out.push(pt(xs[i-1],ts[i-1],rs[i]));else if(rs[i]<rs[i-1]-d)out.push(pt(xs[i],ts[i],rs[i-1]));else if(d>0.3)pico(xs[i-1],ts[i-1],rs[i-1],xs[i],ts[i],rs[i],0);
      out.push(pts[i]);}
    return out;};
  const pule=(pts,rfn,rough)=>rough?prudente4(pts,rfn):afina4(pts,rfn);
  const passes=[];const rT=Math.max(stock.rPart,1);
  /* ---- Cierre al pie de los rincones que rodean la pieza (el pie de un hombro, el fondo de una garganta) ----
     Una espiral o unos anillos avanzan a lo largo del eje a pasos fijos, así que al pie de un hombro la última vuelta que
     va por el piso cae donde le toque: queda una cuña de material pegada a la pared, de hasta un paso de ancho y de toda
     la altura del hombro (medido aparte: 6 mm de alto en una garganta de 6 mm). Aquí se localizan esos rincones y, en
     cada ángulo, la posición exacta en la que la fresa toca piso y pared a la vez; ahí se da una vuelta siguiéndolo. */
  let cierres=null,nCierres=0;
  const xEn=(a,th)=>{th=((th%(2*Math.PI))+2*Math.PI)%(2*Math.PI);const f=th/dT,j=Math.floor(f)%nt,u=f-Math.floor(f);return a.X[j]*(1-u)+a.X[(j+1)%nt]*u;};
  /* El quiebre hacia arriba más marcado de la curva de contacto cerca de xc, al ángulo th. Se miran siete posiciones y
     se vuelve a mirar, con la mitad de ancho, alrededor de la que más se quiebra, hasta quedar a 0.006 mm. Devuelve la
     posición del lado BAJO del quiebre (ahí la fresa sigue en el piso) y hacia dónde queda ese lado. */
  const pieDe=(xc,th,w0,fmin)=>{let cx=xc,w=w0;const f=[0,0,0,0,0,0,0];for(let k=0;k<7;k++)f[k]=Rex(cx+(k-3)*w/4,th);
    for(let v=0;;v++){let best=-1e9,bk=3;for(let k=1;k<=5;k++){const q=f[k+1]-2*f[k]+f[k-1];if(q>best){best=q;bk=k;}}
      if(!v&&best<fmin)return null; // en la rejilla parecía un rincón y con la fresa real no lo es
      if(w<=0.03){const dL=f[bk-1]-f[bk],dR=f[bk+1]-f[bk];return {x:cx+(bk-3)*w/4,r:f[bk],dir:dR>0.03&&dR>=dL?-1:dL>0.03?1:0};}
      const a=f[bk-1],m=f[bk],b=f[bk+1];cx+=(bk-3)*w/4;w/=2;
      f[1]=a;f[3]=m;f[5]=b;f[0]=Rex(cx-3*w/4,th);f[2]=Rex(cx-w/4,th);f[4]=Rex(cx+w/4,th);f[6]=Rex(cx+3*w/4,th);}};
  const hallaCierres=async()=>{if(cierres)return cierres;cierres=[];
    const kTh=Math.max(0.1,0.5*resx),i0=Math.max(1,Math.ceil((px0+0.05-gx0)/resx)),i1=Math.min(nx-2,Math.floor((px1-0.05-gx0)/resx));if(i1<i0)return cierres;
    // 1) en la rejilla: dónde la altura de la fresa se quiebra hacia arriba al avanzar por el eje
    const cand=new Uint8Array(nx*nt),d2=new Float32Array(nx*nt);let nC=0;
    for(let ix=i0;ix<=i1;ix++){const a=(ix-1)*nt,b=ix*nt,cc=(ix+1)*nt;for(let it=0;it<nt;it++){const v=Tm[cc+it]-2*Tm[b+it]+Tm[a+it];if(v>kTh){cand[b+it]=1;d2[b+it]=v;nC++;}}}
    if(!nC)return cierres;
    // 2) se juntan los quiebres vecinos; de cada grupo, por ángulo, se queda la columna donde más se marca
    const visto=new Uint8Array(nx*nt),pila=new Int32Array(nC);const grupos=[];
    for(let s0=i0*nt;s0<(i1+1)*nt;s0++){if(!cand[s0]||visto[s0])continue;let top=0;pila[top++]=s0;visto[s0]=1;const col=new Int32Array(nt).fill(-1);let lo=nx,hi=-1,cub=0;
      while(top){const q0=pila[--top],ix=(q0/nt)|0,it=q0-ix*nt;if(ix<lo)lo=ix;if(ix>hi)hi=ix;
        if(col[it]<0){col[it]=ix;cub++;}else if(d2[q0]>d2[col[it]*nt+it])col[it]=ix;
        for(let dx=-1;dx<=1;dx++){const jx=ix+dx;if(jx<i0||jx>i1)continue;for(let dt=-1;dt<=1;dt++){if(!dx&&!dt)continue;let jt=it+dt;if(jt<0)jt+=nt;else if(jt>=nt)jt-=nt;const q=jx*nt+jt;if(cand[q]&&!visto[q]){visto[q]=1;pila[top++]=q;}}}}
      if(cub>=Math.max(4,nt*0.03))grupos.push({col,lo,hi,cub,usado:false});}
    grupos.sort((a,b)=>b.cub-a.cub);if(grupos.length>300)grupos.length=300;
    // 3) anillos: grupos que rodean la pieza a la misma altura del eje (un hombro puede ondular; una pared en diagonal no cuenta,
    //    esa la espiral la cruza en cada vuelta y ahí ya se afina). Deben cubrir al menos un cuarto de la vuelta.
    const ancho=Math.max(3,4*st.stepover)/resx,anillos=[];
    for(const A of grupos){if(A.usado)continue;A.usado=true;if(A.hi-A.lo>ancho)continue;
      for(const B of grupos){if(B.usado||B.hi<A.lo-2||B.lo>A.hi+2||Math.max(A.hi,B.hi)-Math.min(A.lo,B.lo)>ancho)continue;
        let enc=0;for(let it=0;it<nt;it++)if(B.col[it]>=0&&A.col[it]>=0)enc++;if(enc>B.cub*0.2)continue;
        for(let it=0;it<nt;it++)if(A.col[it]<0&&B.col[it]>=0){A.col[it]=B.col[it];A.cub++;}A.lo=Math.min(A.lo,B.lo);A.hi=Math.max(A.hi,B.hi);B.usado=true;}
      if(A.cub>=nt*0.25)anillos.push(A);}
    if(anillos.length>60)anillos.length=60;
    // 4) el pie exacto, con la fresa real: uno cada milímetro de vuelta, y entre ellos se une en línea recta
    const paso=Math.max(1,Math.round(1/(2*Math.PI*rT/nt))),ns=Math.ceil(nt/paso),w0=3*resx;
    for(const A of anillos){const xs=new Float64Array(ns),rs=new Float64Array(ns),ok=new Uint8Array(ns);let nOk=0,sd=0;
      for(let s1=0;s1<ns;s1++){const it=s1*paso;let ix=A.col[it];
        for(let d=1;ix<0&&d<=(paso>>1);d++){ix=A.col[(it+d)%nt];if(ix<0)ix=A.col[(it-d+nt)%nt];}
        if(ix<0)continue;const p=pieDe(gx0+ix*resx,it*dT,w0,0.4*kTh);if(!p||p.x<px0+0.02||p.x>px1-0.02)continue;xs[s1]=p.x;rs[s1]=p.r;sd+=p.dir;ok[s1]=1;nOk++;}
      await progressYield(ps,0.8,'Buscando el pie de cada hombro…');
      if(nOk<ns*0.25)continue;
      // donde no hay rincón (un hombro que sólo existe en parte de la vuelta) se sigue derecho entre los pies vecinos
      const xf=Array.from(xs);for(let s1=0;s1<ns;s1++){if(ok[s1])continue;let a=1,b=1;while(!ok[((s1-a)%ns+ns)%ns])a++;while(!ok[(s1+b)%ns])b++;xf[s1]=(xs[((s1-a)%ns+ns)%ns]*b+xs[(s1+b)%ns]*a)/(a+b);}
      const dir=sd<0?-1:sd>0?1:0,X=new Float32Array(nt),Rr=new Float32Array(nt),okA=new Uint8Array(nt);let xMin=1e9,xMax=-1e9,sum=0,cub=0;
      for(let it=0;it<nt;it++){const sa=Math.min(ns-1,Math.floor(it/paso)),sb=(sa+1)%ns,len=sa===ns-1?nt-sa*paso:paso,u=(it-sa*paso)/len,th=it*dT,ambos=ok[sa]&&ok[sb];
        let x=clamp(xf[sa]*(1-u)+xf[sb]*u+dir*0.015,px0,px1),r=Rex(x,th); // 0.015 mm hacia el piso: nunca del lado de la pared
        // entre dos pies medidos la pared puede no ir derecha: si la fresa quedó trepada, se hace hacia el lado del piso
        if(ambos&&dir){const re=rs[sa]*(1-u)+rs[sb]*u;for(let q=0;q<6&&r-re>0.06;q++){x=clamp(x+dir*0.03,px0,px1);r=Rex(x,th);}}
        X[it]=x;Rr[it]=r;okA[it]=ambos?1:0;if(ambos)cub++;if(x<xMin)xMin=x;if(x>xMax)xMax=x;sum+=x;}
      cierres.push({X,R:Rr,ok:okA,dir,xMin,xMax,xMed:sum/nt,cub:cub/nt});
      await progressYield(ps,0.8,'Buscando el pie de cada hombro…');}
    // dos grupos pueden haber dado con el mismo rincón: se queda el que cubre más vuelta
    cierres.sort((a,b)=>a.xMed-b.xMed);
    for(let i=1;i<cierres.length;i++){const a=cierres[i-1],b=cierres[i];if(b.xMed-a.xMed>0.3)continue;let ig=0;for(let it=0;it<nt;it++)if(Math.abs(a.X[it]-b.X[it])<0.05)ig++;
      if(ig>nt*0.7){cierres.splice(a.cub>=b.cub?i:i-1,1);i--;}}
    return cierres;};
  /* Espiral a lo largo del eje con un anillo completo en cada extremo. Sin esos anillos la espiral toca el principio y
     el final de la pieza en un solo ángulo, y en el resto de la vuelta deja una cuña sin cortar (en un polín cuadrado,
     esquinas enteras junto a la orilla, que después golpean el zanco de la fresa fina). */
  const spiral=(so,step,rfn,rough,cz,x0=px0,x1=px1)=>{const turns=(x1-x0)/so;const dth=step/rT;const n=Math.min(400000,Math.ceil(turns*2*Math.PI/dth));const pts=[];
    const n0=Math.ceil(2*Math.PI/dth),T0=n0*dth;
    for(let k=0;k<n0;k++){const th=k*dth;pts.push(pt(x0,th,rfn(x0,th)));}
    /* Cierre: cuando la espiral llega al pie de un rincón da ahí una vuelta completa siguiéndolo y después sigue su
       camino, sin levantarse. Si la pared queda adelante, la vuelta va antes de subirla; si queda atrás, al acabar de bajar. */
    const pend=(cz||[]).filter(a=>a.xMax>x0+0.05&&a.xMin<x1-0.05).map(a=>({a,s:null,hecho:false}));let off=0;
    const vuelta=(a,t0)=>{for(let j=1;j<=n0;j++){const th=t0+j*dth,x=xEn(a,th);pts.push(pt(x,th,rfn(x,th)));}off+=T0;nCierres++;};
    let thF=T0;for(let k=0;k<=n;k++){const x=x0+(k*dth)/(2*Math.PI)*so;if(x>x1)break;let despues=null;
      for(const e of pend){if(e.hecho||x<e.a.xMin-so)continue;const s=x-xEn(e.a,T0+k*dth+off);
        if(e.s===null){if(s>=0)e.hecho=true;e.s=s;continue;} // la espiral empieza ya pasado ese rincón
        if(e.s<0&&s>=0){e.hecho=true;if(e.a.dir>0)(despues||(despues=[])).push(e.a);else vuelta(e.a,T0+(k-1)*dth+off);}
        e.s=s;}
      const th=T0+k*dth+off;pts.push(pt(x,th,rfn(x,th)));thF=th;
      if(despues)for(const a of despues){vuelta(a,thF);thF+=T0;}}
    for(let k=1;k<=n0;k++){const th=thF+k*dth;pts.push(pt(x1,th,rfn(x1,th)));}
    passes.push({pts:pule(pts,rfn,rough),rough});};
  /* Anillos: vueltas completas perpendiculares al eje, una junto a otra (el «R-Level» de un torno fresador). Cada anillo
     se corta a X fija, así una garganta o un filete quedan con la orilla limpia; para pasar al siguiente la fresa se corre
     un paso sin dejar de girar ni levantarse, en un tramo corto de vuelta. Sale en una sola pasada continua. */
  const rings=(so,step,rfn,rough,cz)=>{const nR=Math.max(1,Math.ceil((px1-px0)/so));const dth=step/rT,n0=Math.ceil(2*Math.PI/dth);
    const nP0=Math.max(2,Math.min(n0>>2,Math.ceil(so/Math.max(step,0.05))));const pts=[];let th=0;
    // la lista de anillos: los de paso fijo y, entre ellos, el que sigue el pie de cada rincón
    const lista=[];for(let r=0;r<=nR;r++)lista.push({x:Math.min(px1,px0+r*so),a:null});
    for(const a of cz||[])if(a.xMin>px0+0.05&&a.xMax<px1-0.05){lista.push({x:a.xMed,a});nCierres++;}
    lista.sort((p,q)=>p.x-q.x);const xDe=(e,t)=>e.a?xEn(e.a,t):e.x;
    for(let r=0;r<lista.length&&pts.length<400000;r++){const e=lista[r];
      for(let k=0;k<n0;k++){const x=xDe(e,th);pts.push(pt(x,th,rfn(x,th)));th+=dth;}
      if(r<lista.length-1){const e2=lista[r+1],nP=e.a||e2.a?Math.max(2,Math.min(n0>>2,Math.ceil(Math.abs(e2.x-e.x)/Math.max(step,0.05)))):nP0;
        for(let k=1;k<nP;k++){const u=k/nP,xx=xDe(e,th)*(1-u)+xDe(e2,th)*u;pts.push(pt(xx,th,rfn(xx,th)));th+=dth;}}}
    pts.push(pt(px1,th,rfn(px1,th)));passes.push({pts:pule(pts,rfn,rough),rough});};
  /* Sector: sólo un tramo de la vuelta (por ejemplo, el rostro de una escultura). El ángulo 0 es la cara que queda hacia
     la fresa con el eje rotativo en 0. La fresa va y viene en arcos dentro del sector y se corre un paso en cada orilla,
     sin levantarse: una sola pasada en zigzag. No aplica al repaso de restos, que ya va sólo donde hace falta. */
  const sec=(()=>{const q=st.sector;if(!q||!q.on||opt.rest)return null;let a0=+q.a0*DEG,a1=+q.a1*DEG;if(!Number.isFinite(a0)||!Number.isFinite(a1))return null;if(a1<a0)[a0,a1]=[a1,a0];const w=a1-a0;
    if(w>=2*Math.PI-1e-3)return null;if(w<5*DEG)throw new Error('El sector es muy angosto: deja al menos 5° entre «Desde» y «Hasta», o apaga «Maquinar solo un sector».');return{a0,a1,w};})();
  const enSector=th=>!sec||(((th-sec.a0)%(2*Math.PI))+2*Math.PI)%(2*Math.PI)<=sec.w+1e-9;
  const arcs=(so,step,rfn,rough,cz,x0=px0,x1=px1)=>{const nA=Math.max(2,Math.ceil(sec.w/(step/rT))),nR=Math.max(1,Math.ceil((x1-x0)/so));const pts=[];let ida=true;
    const lista=[];for(let r=0;r<=nR;r++)lista.push({x:Math.min(x1,x0+r*so),a:null});
    // sólo los rincones que existen dentro del sector
    for(const a of cz||[]){if(!(a.xMin>x0+0.05&&a.xMax<x1-0.05))continue;let dentro=false;for(let it=0;it<nt&&!dentro;it++)dentro=a.ok[it]===1&&enSector(it*dT);if(dentro){lista.push({x:a.xMed,a});nCierres++;}}
    lista.sort((p,q)=>p.x-q.x);const xDe=(e,t)=>e.a?xEn(e.a,t):e.x;
    for(let r=0;r<lista.length&&pts.length<400000;r++){const e=lista[r];
      for(let k=0;k<=nA;k++){const th=ida?sec.a0+sec.w*k/nA:sec.a1-sec.w*k/nA,x=xDe(e,th);pts.push(pt(x,th,rfn(x,th)));}
      if(r<lista.length-1){const th=ida?sec.a1:sec.a0,x=xDe(e,th),x2=xDe(lista[r+1],th),nP=Math.max(1,Math.ceil(Math.abs(x2-x)/Math.max(step,0.05)));for(let k=1;k<nP;k++){const xx=x+(x2-x)*k/nP;pts.push(pt(xx,th,rfn(xx,th)));}}
      ida=!ida;}
    passes.push({pts:pule(pts,rfn,rough),rough});};
  const lines=(so,rfn,rough,falta)=>{const nL=Math.max(8,Math.round(2*Math.PI*rT/so));let rev=st.cutdir==='rev';const n=Math.ceil((px1-px0)/resx);
    for(let l=0;l<nL;l++){const th=2*Math.PI*l/nL;if(!enSector(th))continue;const xk=k=>px0+(px1-px0)*k/n;
      const tr=falta?tramosQueFaltan(n,k=>falta(xk(k),th),Math.ceil(HUECO_LINEA/resx),1):[[0,n]];if(!tr.length)continue;if(rev)tr.reverse();
      for(const [k0,k1] of tr){const pts=[];for(let k=k0;k<=k1;k++)pts.push(pt(xk(k),th,rfn(xk(k),th)));const q=pule(pts,rfn,rough);if(rev)q.reverse();passes.push({pts:q,rough});}
      if(st.cutdir==='zig')rev=!rev;}};
  /* Lo que esta fresa DEJA (radio de la superficie que queda en cada punto de la pieza) y, con otra fresa más chica,
     el repaso sólo donde quedó resto. Misma idea que en 3 ejes, sobre la rejilla (X, ángulo). */
  let left=null,rest=null;
  if(opt.keepLeft){const E=new Float32Array(nx*nt);
    for(let ix=0;ix<nx;ix++){for(let it=0;it<nt;it++){const r0=Rm[ix*nt+it];if(r0<=0){E[ix*nt+it]=0;continue;}let best=1e9;const w0=ancho(r0);
        for(let dx=-krx;dx<=krx;dx++){const jx=ix+dx;if(jx<0||jx>=nx)continue;const dxm=dx*resx;if(Math.abs(dxm)>R)continue;const row=jx*nt;
          for(let dt=-w0;dt<=w0;dt++){let jt=it-dt;if(jt<0)jt+=nt;else if(jt>=nt)jt-=nt;const y=r0*sinT[dt+w];if(y>R||y<-R)continue;const d=Math.hypot(dxm,y);if(d>R)continue;
            const v=(Tm[row+jt]+hOf(d))/cosT[dt+w];if(v<best)best=v;}}
        E[ix*nt+it]=best;}
      await progressYield(ps,0.8,'Midiendo lo que deja la fresa…');}
    left={E,Rm,nx,nt,resx,dT,gx0,allow:st.allow};}
  if(opt.rest){const L=opt.rest.left,thr=opt.rest.thr,dd=opt.rest.dd;
    const cellL=(x,th)=>{const i=Math.round((x-L.gx0)/L.resx);if(i<0||i>=L.nx)return -1;let j=Math.round(th/L.dT)%L.nt;if(j<0)j+=L.nt;return i*L.nt+j;};
    const Eat=(x,th)=>{const c=cellL(x,th);return c<0?0:L.E[c];};
    const raw=new Uint8Array(nx*nt);let nRaw=0,maxLeft=0,area=0;
    for(let ix=0;ix<nx;ix++)for(let it=0;it<nt;it++){const c=cellL(gx0+ix*resx,it*dT);if(c<0||L.Rm[c]<=0)continue;area++;const d=L.E[c]-L.Rm[c]-L.allow;if(d>thr){raw[ix*nt+it]=1;nRaw++;if(d>maxLeft)maxLeft=d;}}
    const need=new Uint8Array(nx*nt);
    for(let ix=0;ix<nx;ix++)for(let it=0;it<nt;it++){if(!raw[ix*nt+it])continue;const w0=ancho(Rm[ix*nt+it]);for(let dx=-krx;dx<=krx;dx++){const jx=ix+dx;if(jx<0||jx>=nx)continue;for(let dt=-w0;dt<=w0;dt++){let jt=it+dt;if(jt<0)jt+=nt;else if(jt>=nt)jt-=nt;need[jx*nt+jt]=1;}}}
    const needAt=(x,th)=>{const i=Math.round((x-gx0)/resx);if(i<0||i>=nx)return false;let j=Math.round(th/dT)%nt;if(j<0)j+=nt;return need[i*nt+j]===1;};
    const levels=nRaw?clamp(Math.ceil(maxLeft/dd),1,12):0;
    rest={cells:nRaw,pct:area?nRaw/area*100:0,maxLeft,levels,needAt,Eat,dd};
    const cz=levels?await hallaCierres():[];
    // espiral alrededor de la pieza, cortada en tramos: sólo se queda donde hay resto
    const so=st.stepover,dth=Math.max(resx,0.2)/rT,turns=(px1-px0)/so,n=Math.min(400000,Math.ceil(turns*2*Math.PI/dth));
    for(let k=1;k<=levels;k++){const last=k===levels;let pts=[];const rk=(x,th)=>{const r0=Eat(x,th)-k*dd;return Math.max(Rseg(x,th,r0)+0.02,r0);}; // niveles intermedios: por pasos, sin cruzar escalones en diagonal
      const flush=()=>{if(pts.length>1)passes.push({pts:last?afina4(pts,Rex):prudente4(pts,rk),rough:false});pts=[];};
      for(let q=0;q<=n;q++){const th=q*dth,x=px0+th/(2*Math.PI)*so;if(x>px1)break;if(!needAt(x,th)){flush();continue;}
        let r;if(last)r=Rex(x,th);else{r=Eat(x,th)-k*dd;if(r<=Rseg(x,th,r)+0.02){flush();continue;}}
        pts.push(pt(x,th,r));}
      flush();
      /* Cierre: al pie de cada rincón, el tramo de vuelta donde quedó resto. Baja por niveles igual que la espiral, así
         la fresa delgada no se lleva de un jalón la cuña que la espiral deja pegada a la pared. */
      for(const a of cz){let ini=-1;for(let it=0;it<nt&&ini<0;it++)if(!(a.ok[it]&&needAt(a.X[it],it*dT)))ini=it;
        const toda=ini<0,i0=toda?0:ini+1,m=toda?nt+1:nt-1;let hubo=false; // toda la vuelta: se cierra volviendo al primer punto
        for(let q=0;q<m;q++){const it=(i0+q)%nt,th=(i0+q)*dT,x=a.X[it];if(!(a.ok[it]&&needAt(x,th))){flush();continue;}
          let r;if(last)r=a.R[it];else{r=Eat(x,th)-k*dd;if(r<=Rseg(x,th,r)+0.02){flush();continue;}}
          pts.push(pt(x,th,r));hubo=true;}
        flush();if(hubo&&last)nCierres++;}}
  }
  /* Lo más hondo que llega la fresa. La rejilla sobra un radio de fresa a cada lado de la pieza y ahí vale 0 (el eje de
     giro): si se cuenta, el desbaste sigue bajando niveles que ya no existen y repite la última vuelta entera. */
  const c0=Math.max(0,Math.ceil((px0-gx0)/resx-1e-6)),c1=Math.min(nx-1,Math.floor((px1-gx0)/resx+1e-6));
  let minT=Infinity;for(let ix=c0;ix<=c1;ix++)for(let it=0;it<nt;it++)if(Tm[ix*nt+it]<minT&&enSector(it*dT))minT=Tm[ix*nt+it];
  if(st.rough&&!opt.rest){const dA=st.rallow-st.allow;let previo=stock.r,lv=0;
    // a qué altura encuentra material la fresa en cada ángulo: en barra cuadrada, frente a una cara plana es bastante menos que en la esquina
    const barra=new Float32Array(nt).fill(stock.r);
    if(stock.sq)for(let it=0;it<nt;it++){let h=0;for(let d=-(nt>>2);d<=nt>>2;d++){const f=d*dT,a=(it+d)*dT,rr=stock.sq/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));if(Math.abs(rr*Math.sin(f))<=R+resx&&rr*Math.cos(f)>h)h=rr*Math.cos(f);}barra[it]=h;}
    const quita=(i,j)=>Tm[i*nt+j]+dA<previo-0.02&&lv<barra[j]-0.02;
    // en cada nivel, sólo los tramos del eje donde la fresa todavía puede bajar más que en el nivel anterior
    const columnas=()=>tramosQueFaltan(c1-c0,k=>{for(let it=0;it<nt;it++)if(quita(c0+k,it)&&enSector(it*dT))return true;return false;},Math.ceil(2*st.rso/resx),0)
      .map(([a,b])=>[a===0?px0:gx0+(c0+a)*resx,b===c1-c0?px1:gx0+(c0+b)*resx]);
    const falta=(x,th)=>{const i=clamp(Math.round((x-gx0)/resx),0,nx-1),j=Math.floor((((th%(2*Math.PI))+2*Math.PI)%(2*Math.PI))/dT)%nt;return quita(i,j)||quita(i,(j+1)%nt);};
    const rf=(x,th)=>Math.max(lv,Rseg(x,th,lv-dA)+dA),paso=Math.max(resx*3,1.2);
    for(let L=stock.r-st.rsd;;L-=st.rsd){lv=Math.max(L,minT+dA);
      if(st.rrot==='lines')lines(st.rso,rf,true,falta);else for(const [a,b] of columnas()){if(sec)arcs(st.rso,paso,rf,true,null,a,b);else spiral(st.rso,paso,rf,true,null,a,b);}
      previo=lv;if(lv<=minT+dA)break;}
    // la barra ya viene a la medida del desbaste: una vuelta de limpieza, para no dejar el trabajo sin su primera fresa
    if(!passes.length){if(st.rrot==='lines')lines(st.rso,rf,true);else if(sec)arcs(st.rso,paso,rf,true);else spiral(st.rso,paso,rf,true);}}
  if(!opt.roughOnly&&!opt.rest){if(st.pattern==='lines')lines(st.stepover,Rex,false); // a lo largo del eje: cada línea llega sola hasta la pared
    else{const cz=await hallaCierres();if(sec)arcs(st.stepover,Math.max(resx,0.2),Rex,false,cz);else if(st.pattern==='rings')rings(st.stepover,Math.max(resx,0.2),Rex,false,cz);else spiral(st.stepover,Math.max(resx,0.2),Rex,false,cz);}}
  if(!passes.length&&rest)return{passes:[],unreachedPct:0,maxDepth:0,rest,cierres:0};
  if(!passes.length)throw new Error('El desbaste no generó pasadas.');
  const chk=checker(tl,st);let n=0;const tot=passes.reduce((s,p)=>s+p.pts.length,0);
  const lado=costadoDe(st,tl),cL={n:0,s:0,full:0,y:0};
  if(lado)for(const p2 of passes){if(p2.rough)continue;
    inclinaPasada(p2.pts,lado,cutterRadii(tl).r,chk,cL);n+=p2.pts.length;await progressYield(ps,0.8+0.1*n/tot,'Inclinando la fresa para cortar con el costado…');}
  n=0;
  for(const p2 of passes){for(let i=0;i<p2.pts.length;i+=3){const q=p2.pts[i];if(chk(q.p,q.a,!q.lado)){for(let k=Math.max(0,i-2);k<=Math.min(p2.pts.length-1,i+2);k++)p2.pts[k].st=2;}}
    n+=p2.pts.length;await progressYield(ps,0.9+0.1*n/tot,'Verificando zanco, porta y sujeción…');}
  passes.forEach(p=>p.pts=simplify(p.pts));
  const costado=lado&&cL.n?{g:lado*RAD,pct:cL.full/cL.n*100,medio:cL.s/cL.n*RAD,y:cL.y}:null;
  return {passes,unreachedPct:cells?unreached/cells*100:0,maxDepth:stock.r-minT,left,rest,cierres:nCierres,costado};
}
// ---- 4º eje indexado: la pieza gira a un ángulo fijo por cara y cada cara se maquina en 3 ejes ----
// En cada cara la herramienta apunta al eje de giro (dirección d) y barre líneas a lo largo de X,
// corriéndose de lado (dirección e). Cada cara baja hasta el plano del eje; entre todas liberan la pieza.
async function genIdx4(tl,st,opt={}){
  const M=S.M,stock=S.stock,R=tl.D/2;const [px0,px1]=workX(st,M.bmin[0],M.bmax[0]);
  const N=clamp(Math.round(st.faces)||4,1,12),Rf=stock.r+5,floor=0;
  const half=(N<=2?stock.r:stock.r*Math.sin(Math.PI/N))+R+Math.max(st.stepover,0.2);
  let res=clamp(Math.min(st.step,st.stepover/2,tl.D/8),0.1,3),nx,nv,ker;
  const build=()=>{nx=Math.ceil((px1-px0+2*R)/res)+1;nv=Math.ceil(2*half/res)+1;
    ker=[];const k=Math.ceil(R/res);for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){const dd=Math.hypot(i,j)*res;if(dd<=R)ker.push(i,j,toolH(tl,dd));}};
  build();for(let it=0;it<40&&(nx*nv*N>400000||nx*nv*N*(ker.length/3)>2.4e8);it++){res*=1.12;build();}
  const gx0=px0-R,nk=ker.length/3,ps={t:now()},passes=[];let unreached=0,cells=0,minZ=Infinity;
  const dA=st.rallow-st.allow;
  for(let f=0;f<N;f++){
    const th=2*Math.PI*f/N,s=Math.sin(th),c=Math.cos(th),frac=q=>(f+q)/N;
    // alturas vistas desde esta cara
    const H=new Float32Array(nx*nv),sub=res/3;
    for(let ix=0;ix<nx;ix++){const x=gx0+ix*res;
      // 9 rayos por celda y se guarda el más alto: una pared que cae entre dos celdas cuenta en las dos y la fresa no la muerde
      for(let iv=0;iv<nv;iv++){const v0=-half+iv*res;let h=-1e9;
        for(let a=-1;a<=1;a++)for(let b2=-1;b2<=1;b2++){const xx=x+a*sub,v=v0+b2*sub;if(raycast(M,xx,v*c+Rf*s,-v*s+Rf*c,0,-s,-c,2*Rf)){const t=Rf-HIT.t;if(t>h)h=t;}}
        H[ix*nv+iv]=h;}
      await progressYield(ps,0.02+0.9*frac(0.35*ix/nx),`Leyendo la cara ${f+1} de ${N}…`);}
    // hasta dónde baja la punta sin morder la pieza
    const Z=new Float32Array(nx*nv);
    for(let ix=0;ix<nx;ix++){for(let iv=0;iv<nv;iv++){let best=floor;
        for(let q=0;q<ker.length;q+=3){const jx=ix+ker[q],jv=iv+ker[q+1];if(jx<0||jx>=nx||jv<0||jv>=nv)continue;const z=H[jx*nv+jv]-ker[q+2];if(z>best)best=z;}
        const z=best+st.allow;Z[ix*nv+iv]=z;if(z<minZ)minZ=z;}
      await progressYield(ps,0.02+0.9*frac(0.35+0.4*ix/nx),`Calculando contacto en la cara ${f+1} de ${N}…`);}
    // superficie que ve esta cara y que la fresa no alcanza a tocar
    for(let ix=0;ix<nx;ix+=2){for(let iv=0;iv<nv;iv+=2){const h0=H[ix*nv+iv];if(h0<floor)continue;cells++;if(Z[ix*nv+iv]-st.allow<=h0+0.05)continue;let hit=false;
        for(let q=0;q<ker.length&&!hit;q+=3){const jx=ix-ker[q],jv=iv-ker[q+1];if(jx<0||jx>=nx||jv<0||jv>=nv)continue;if(Z[jx*nv+jv]-st.allow+ker[q+2]<=h0+0.05)hit=true;}
        if(!hit)unreached++;}
      await progressYield(ps,0.02+0.9*frac(0.75+0.2*ix/nx),`Revisando la cara ${f+1} de ${N}…`);}
    const Zat=(x,v)=>{const fx=clamp((x-gx0)/res,0,nx-1.001),fv=clamp((v+half)/res,0,nv-1.001),i=Math.floor(fx),j=Math.floor(fv),u=fx-i,w=fv-j;
      return Z[i*nv+j]*(1-u)*(1-w)+Z[i*nv+j+1]*(1-u)*w+Z[(i+1)*nv+j]*u*(1-w)+Z[(i+1)*nv+j+1]*u*w;};
    /* Altura exacta sobre esta cara (contacto contra los triángulos, con la malla girada al ángulo de la cara). La
       rejilla se queda para el desbaste; el acabado usa el valor exacto y ubica cada pared a la centésima. */
    const caida=caidaExacta(mallaGirada(M,th),tl),Zex=(x,v)=>{const z=caida(x,v);return (z>floor?z:floor)+st.allow;};
    const Zmax=(x,v)=>{const i=Math.floor(clamp((x-gx0)/res,0,nx-1.001)),j=Math.floor(clamp((v+half)/res,0,nv-1.001));return Math.max(Z[i*nv+j],Z[i*nv+j+1],Z[(i+1)*nv+j],Z[(i+1)*nv+j+1]);};
    // desbaste: la rejilla basta si la pieza queda muy por debajo del nivel; cerca de él se pide el valor exacto
    const margen=Math.max(0.5,Math.min(toolH(tl,R),tl.fluteLen||R)+0.2),Zseg=(x,v,lv)=>{const t=Zmax(x,v);return t>lv-margen?Zex(x,v):t;};
    const pt=(x,v,z)=>(cuentaPunto(),{p:[x,v*c+z*s,-v*s+z*c],a:[0,s,c],st:0});
    const afina=(pts,v,x0,z0,x1,z1,zfn,d)=>{if(d>12||Math.abs(x1-x0)<0.01)return;const xm=(x0+x1)/2,zm=zfn(xm,v);
      if(Math.abs(zm-(z0+z1)/2)<=0.02&&(d>0||Math.abs(z1-z0)<=0.02))return;afina(pts,v,x0,z0,xm,zm,zfn,d+1);pts.push(pt(xm,v,zm));afina(pts,v,xm,zm,x1,z1,zfn,d+1);};
    // enlace directo entre líneas vecinas de la misma cara: vale si el tramo no baja de lo permitido
    const lk=(A,B,rough)=>{for(let q=1;q<6;q++){const p=V.lerp(A,B,q/6),v=p[1]*c-p[2]*s,z=p[1]*s+p[2]*c;if(z<(rough?Zseg(p[0],v,z-dA)+dA:Zex(p[0],v))-0.02)return false;}return true;};
    const top=v=>Math.abs(v)<stock.r?Math.sqrt(stock.r*stock.r-v*v):-1e9; // superficie del material a esa distancia del centro
    const n=Math.max(2,Math.ceil((px1-px0)/res));let rev=st.cutdir==='rev';
    const lines=(so,zfn,rough,alturas)=>{const nL=Math.max(1,Math.ceil(2*half/so));
      for(let l=0;l<=nL;l++){const v=-half+2*half*l/nL;if(Math.abs(v)>stock.r+R)continue; // fuera del material
        const lim=Math.max(top(Math.max(0,Math.abs(v)-R)),floor),xk=k=>px0+(px1-px0)*k/n;
        const zs=new Float64Array(n+1);let cuts=false;for(let k=0;k<=n;k++){zs[k]=zfn(xk(k),v);if(zs[k]<lim-0.01)cuts=true;}
        const antes=alturas&&alturas[l];if(alturas)alturas[l]=zs; // por dónde pasó esta misma línea en el nivel anterior
        if(!cuts)continue; // toda la línea va por el aire
        const qb=k=>k<1||k>=n?0:Math.abs(zs[k-1]-2*zs[k]+zs[k+1]);
        // en los niveles del desbaste, sólo lo que el nivel anterior dejó sin cortar
        const tr=antes?tramosQueFaltan(n,k=>zs[k]<lim-0.01&&zs[k]<antes[k]-0.02,Math.ceil(HUECO_LINEA/res),1):[[0,n]];if(!tr.length)continue;if(rev)tr.reverse();
        for(const [k0,k1] of tr){const pts=[];
          for(let k=k0;k<=k1;k++){const x=xk(k),z=zs[k];
            if(k>k0){const x0=xk(k-1),z0=zs[k-1],d=x-x0;
              if(rough){if(z>z0+d)pts.push(pt(x0,v,z));else if(z<z0-d)pts.push(pt(x,v,z0));} // escalón: sube en su lugar, no en diagonal
              else if(qb(k)>0.05||qb(k-1)>0.05)afina(pts,v,x0,z0,x,z,zfn,0);}
            pts.push(pt(x,v,z));}
          if(rev)pts.reverse();passes.push({pts,rough,lk});}
        if(st.cutdir==='zig')rev=!rev;}};
    if(st.rough){const alturas=[];let zmin=Infinity;for(let i=0;i<Z.length;i+=3)if(Z[i]<zmin)zmin=Z[i];
      for(let L=stock.r-st.rsd;;L-=st.rsd){const lv=Math.max(L,zmin+dA);lines(st.rso,(x,v)=>Math.max(lv,Zseg(x,v,lv-dA)+dA),true,alturas);if(lv<=zmin+dA)break;}}
    if(!opt.roughOnly)lines(st.stepover,Zex,false);
  }
  if(!passes.length)throw new Error('No hay nada que cortar: revisa el tamaño del material y el número de caras.');
  const chk=checker(tl,st);let done=0;const tot=passes.reduce((a,p)=>a+p.pts.length,0);
  for(const p2 of passes){for(let i=0;i<p2.pts.length;i+=3){const q=p2.pts[i];if(chk(q.p,q.a,true)){for(let k=Math.max(0,i-2);k<=Math.min(p2.pts.length-1,i+2);k++)p2.pts[k].st=2;}}
    done+=p2.pts.length;await progressYield(ps,0.92+0.08*done/tot,'Verificando zanco, porta y sujeción…');}
  passes.forEach(p=>p.pts=simplify(p.pts));
  return {passes,unreachedPct:cells?unreached/cells*100:0,maxDepth:stock.r-minZ};
}
// ---- 5 ejes posicional (3+2): los ejes giratorios se fijan en una orientación por cara y cada cara se corta en 3 ejes ----
// Cada orientación es una dirección fija de la herramienta (a). En el plano que la cruza se barren líneas; la
// altura a lo largo de a sale de un mapa de alturas visto desde esa dirección (9 rayos por celda, como el indexado)
// y el piso es la mesa: la punta nunca baja de la base del material.
function orientacionesPos5(st){
  const n=clamp(Math.round(+st.posCaras)||0,0,8),t=clamp(+st.posTilt||45,10,80)*DEG,out=[{a:[0,0,1],nombre:'arriba'}];
  for(let k=0;k<n;k++){const f=2*Math.PI*k/n;out.push({a:V.norm([Math.sin(t)*Math.cos(f),Math.sin(t)*Math.sin(f),Math.cos(t)]),nombre:`lado ${k+1} (${Math.round(st.posTilt)}°, giro ${Math.round(f*RAD)}°)`});}
  return out;
}
async function genPos5(tl,st,opt={}){
  const M=S.M,stock=S.stock,m=S.machine,R=tl.D/2,dirs=orientacionesPos5(st);
  // primero se revisa que la máquina llegue a cada orientación: si no, se dice cuál y por qué
  for(const d of dirs)if(!kinSolve(m,d.a,null))throw new Error(`La orientación ${d.nombre} queda fuera del recorrido de los ejes giratorios de tu máquina (${KIN_NAME[m.kin]}). Baja la inclinación o elige menos lados.`);
  const bmin=stock.min,bmax=stock.max,c=V.mul(V.add(bmin,bmax),0.5),far=V.dist(bmin,bmax)+20,floorZ=Math.max(bmin[2],M.bmin[2]);
  const dA=st.rallow-st.allow,ps={t:now()},passes=[];let unreached=0,cells=0,minZ=Infinity,maxDepth=0;
  // dónde entra un rayo a la caja del material (método de losas); -1e9 si no la toca
  const entradaCaja=(o,d)=>{let t0=-1e9,t1=1e9;for(let q=0;q<3;q++){if(Math.abs(d[q])<1e-12){if(o[q]<bmin[q]||o[q]>bmax[q])return null;continue;}let a=(bmin[q]-o[q])/d[q],b=(bmax[q]-o[q])/d[q];if(a>b){const x=a;a=b;b=x;}t0=Math.max(t0,a);t1=Math.min(t1,b);}return t1>=t0&&t1>0?Math.max(t0,0):null;};
  for(let f=0;f<dirs.length;f++){
    const a=dirs[f].a,ref=Math.abs(a[0])<0.9?[1,0,0]:[0,1,0],U=V.norm(V.cross(ref,a)),W=V.cross(a,U),frac=q=>(f+q)/dirs.length;
    // extensión del material proyectada en el plano de la cara
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(let q=0;q<8;q++){const p=[q&1?bmax[0]:bmin[0],q&2?bmax[1]:bmin[1],q&4?bmax[2]:bmin[2]],r=V.sub(p,c),u=V.dot(r,U),v=V.dot(r,W);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
    u0-=R;u1+=R;v0-=R;v1+=R;
    let res=clamp(Math.min(st.step,st.stepover/2,tl.D/8),0.1,3),nu,nv,ker;
    const build=()=>{nu=Math.ceil((u1-u0)/res)+1;nv=Math.ceil((v1-v0)/res)+1;ker=[];const k=Math.ceil(R/res);for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){const dd=Math.hypot(i,j)*res;if(dd<=R)ker.push(i,j,toolH(tl,dd));}};
    build();for(let it=0;it<40&&(nu*nv*dirs.length>400000||nu*nv*dirs.length*(ker.length/3)>2.4e8);it++){res*=1.12;build();}
    const base=(u,v)=>V.add(c,V.add(V.mul(U,u),V.mul(W,v))),neg=V.mul(a,-1),sub=res/3;
    // Inclinada, la fresa baja más que su punta (el costado de la bola o el canto de la plana):
    // el piso se sube eso para que ninguna parte del cortador pase de la mesa.
    const cr=cutterRadii(tl),baja=cr.r*(1-a[2])+(cr.R-cr.r)*Math.sqrt(Math.max(0,1-a[2]*a[2]));
    const H=new Float32Array(nu*nv),Fl=new Float32Array(nu*nv),Top=new Float32Array(nu*nv);
    for(let iu=0;iu<nu;iu++){const u=u0+iu*res;
      for(let iv=0;iv<nv;iv++){const v=v0+iv*res;let h=-1e9;
        for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){const o=V.madd(base(u+x*sub,v+y*sub),a,far);if(raycast(M,o[0],o[1],o[2],neg[0],neg[1],neg[2],2*far)){const t=far-HIT.t;if(t>h)h=t;}}
        const b=base(u,v),ent=entradaCaja(V.madd(b,a,far),neg);
        H[iu*nv+iv]=h;Fl[iu*nv+iv]=(floorZ+baja-b[2])/a[2];Top[iu*nv+iv]=ent===null?-1e9:far-ent;}
      await progressYield(ps,0.02+0.9*frac(0.35*iu/nu),`Leyendo la cara ${f+1} de ${dirs.length}…`);}
    // En las orillas y en las paredes casi paralelas a la herramienta la altura brinca entre una celda y la
    // siguiente: cada celda toma la más alta de sus vecinas para que el costado de la fresa no muerda el borde.
    {const H0=H.slice();for(let iu=0;iu<nu;iu++)for(let iv=0;iv<nv;iv++){let h=H0[iu*nv+iv];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){const ju=iu+x,jv=iv+y;if(ju>=0&&ju<nu&&jv>=0&&jv<nv&&H0[ju*nv+jv]>h)h=H0[ju*nv+jv];}H[iu*nv+iv]=h;}}
    // hasta dónde baja la punta sin morder la pieza ni bajar de la mesa
    const Z=new Float32Array(nu*nv);
    for(let iu=0;iu<nu;iu++){for(let iv=0;iv<nv;iv++){let best=Fl[iu*nv+iv];
        for(let q=0;q<ker.length;q+=3){const ju=iu+ker[q],jv=iv+ker[q+1];if(ju<0||ju>=nu||jv<0||jv>=nv)continue;const z=H[ju*nv+jv]-ker[q+2];if(z>best)best=z;}
        const z=best+st.allow;Z[iu*nv+iv]=z;if(z<minZ)minZ=z;}
      await progressYield(ps,0.02+0.9*frac(0.35+0.4*iu/nu),`Calculando contacto en la cara ${f+1} de ${dirs.length}…`);}
    for(let iu=0;iu<nu;iu+=2){for(let iv=0;iv<nv;iv+=2){const h0=H[iu*nv+iv];if(h0<Fl[iu*nv+iv]+0.01)continue;cells++;if(Z[iu*nv+iv]-st.allow<=h0+0.05)continue;let hit=false;
        for(let q=0;q<ker.length&&!hit;q+=3){const ju=iu-ker[q],jv=iv-ker[q+1];if(ju<0||ju>=nu||jv<0||jv>=nv)continue;if(Z[ju*nv+jv]-st.allow+ker[q+2]<=h0+0.05)hit=true;}
        if(!hit)unreached++;}
      await progressYield(ps,0.02+0.9*frac(0.75+0.2*iu/nu),`Revisando la cara ${f+1} de ${dirs.length}…`);}
    const at=(A,u,v)=>{const fu=clamp((u-u0)/res,0,nu-1.001),fv=clamp((v-v0)/res,0,nv-1.001),i=Math.floor(fu),j=Math.floor(fv),x=fu-i,y=fv-j;return A[i*nv+j]*(1-x)*(1-y)+A[i*nv+j+1]*(1-x)*y+A[(i+1)*nv+j]*x*(1-y)+A[(i+1)*nv+j+1]*x*y;};
    const Zat=(u,v)=>at(Z,u,v);
    const pt=(u,v,h)=>(cuentaPunto(),{p:V.madd(base(u,v),a,h),a:a.slice(),st:0});
    const loc=p=>{const r=V.sub(p,c);return[V.dot(r,U),V.dot(r,W),V.dot(r,a)];};
    const lk=(A,B,rough)=>{for(let q=1;q<6;q++){const [u,v,h]=loc(V.lerp(A,B,q/6));if(h<Zat(u,v)+(rough?dA:0)-0.02)return false;}return true;};
    let topMax=-1e9;for(let i=0;i<Top.length;i++)if(Top[i]>topMax)topMax=Top[i];
    const n=Math.max(2,Math.ceil((u1-u0)/res));let rev=st.cutdir==='rev';
    const lines=(so,zfn,rough)=>{const nL=Math.max(1,Math.ceil((v1-v0)/so));
      for(let l=0;l<=nL;l++){const v=v0+(v1-v0)*l/nL;const pts=[];let cuts=false;
        for(let k=0;k<=n;k++){const u=u0+(u1-u0)*k/n,h=zfn(u,v);if(h<at(Top,u,v)-0.01)cuts=true;pts.push(pt(u,v,h));}
        if(!cuts)continue; // la línea va toda por el aire
        if(rev)pts.reverse();if(st.cutdir==='zig')rev=!rev;passes.push({pts,rough,lk});}};
    let zmin=Infinity;for(let i=0;i<Z.length;i+=3)if(Z[i]<zmin)zmin=Z[i];
    maxDepth=Math.max(maxDepth,topMax-zmin);
    if(st.rough){for(let L=topMax-st.rsd;;L-=st.rsd){const lv=Math.max(L,zmin+dA);lines(st.rso,(u,v)=>Math.max(lv,Zat(u,v)+dA),true);if(lv<=zmin+dA)break;}}
    if(!opt.roughOnly)lines(st.stepover,Zat,false);
  }
  if(!passes.length)throw new Error('No hay nada que cortar: revisa el material y las orientaciones.');
  const chk=checker(tl,st);let done=0;const tot=passes.reduce((s,p)=>s+p.pts.length,0);
  for(const p2 of passes){for(let i=0;i<p2.pts.length;i+=3){const q=p2.pts[i];if(chk(q.p,q.a,true)){for(let k=Math.max(0,i-2);k<=Math.min(p2.pts.length-1,i+2);k++)p2.pts[k].st=2;}}
    done+=p2.pts.length;await progressYield(ps,0.92+0.08*done/tot,'Verificando zanco, porta y sujeción…');}
  passes.forEach(p=>p.pts=simplify(p.pts));
  return {passes,unreachedPct:cells?unreached/cells*100:0,maxDepth,salidaEje:true};
}
// ---- 5 ejes simultáneos: normal a superficie + búsqueda anticolisión
function axisFromNormal(n,f,lead,tilt){
  let fp=V.sub(f,V.mul(n,V.dot(f,n)));if(V.len(fp)<1e-6)fp=perpOf(n);fp=V.norm(fp);const side=V.cross(n,fp);
  return V.norm(V.add(V.add(V.mul(n,Math.cos(lead)*Math.cos(tilt)),V.mul(fp,Math.sin(lead))),V.mul(side,Math.sin(tilt))));
}
function clampCone(a,ref,maxA){const w=angBetween(a,ref);if(w<=maxA)return a;return slerpDir(ref,a,maxA/w);}
const DEVS=[5,10,15,20,26,32,40,50].map(d=>d*DEG),AZS=[0,45,-45,90,-90,135,-135,180].map(d=>d*DEG);
async function gen5(tl,st){
  const M=S.M,stock=S.stock,m=S.machine;const chk=checker(tl,st);const lead=st.lead*DEG,tilt=st.tilt*DEG,maxT=st.maxTilt*DEG;
  const minDotN=(tl.type==='flat'||tl.type==='bull')?0.5:0.08;const stats={adjusted:0,coll:0,lim:0,devSum:0,why:{}};
  let roughRes=null;if(st.rough){const rt=S.rtool||tl;roughRes=await(S.frame==='top'?genTop3:genRot4)(rt,st,{roughOnly:true});roughRes.passes.forEach(p=>{p.tid=rt.id;p.lk=p.lk||roughRes.linkOK;});}
  const passes=[];const ps={t:now()};
  const evalPoint=(P,n,f,ref,prevAng)=>{
    const a0=clampCone(axisFromNormal(n,f,lead,tilt),ref,maxT);
    const tryA=(a)=>{if(V.dot(a,n)<minDotN)return 4;const k=kinSolve(m,a,prevAng);if(!k)return 3;const T=tipFromContact(V.madd(P,n,st.allow),n,a,tl);const c=chk(T,a,false);return c?c:{T,k};};
    let r=tryA(a0);if(typeof r==='object')return{a:a0,T:r.T,ang:r.k.ang,st:0};
    const fail=r;
    if(st.avoid){let e1=V.sub(ref,V.mul(a0,V.dot(ref,a0)));if(V.len(e1)<1e-3)e1=perpOf(a0);e1=V.norm(e1);const e2=V.cross(a0,e1);
      for(const dv of DEVS){const cd=Math.cos(dv),sd=Math.sin(dv);for(const az of AZS){const dir=V.add(V.mul(e1,Math.cos(az)),V.mul(e2,Math.sin(az)));const a=V.norm(V.add(V.mul(a0,cd),V.mul(dir,sd)));
          if(angBetween(a,ref)>maxT+1e-3)continue;r=tryA(a);if(typeof r==='object'){stats.devSum+=dv*RAD;return{a,T:r.T,ang:r.k.ang,st:1};}}}}
    if(typeof fail==='string')stats.why[fail]=(stats.why[fail]||0)+1;
    return{a:a0,T:tipFromContact(V.madd(P,n,st.allow),n,a0,tl),ang:prevAng,st:fail===3||fail===4?3:2,why:fail};
  };
  const runPass=(samples,rough,state)=>{ // samples: [{o,d,f,ref}]; state permite continuar una espiral entre bloques
    const S0=state||{pts:[],prevAng:null};
    for(const s of samples){
      if(!raycast(M,s.o[0],s.o[1],s.o[2],s.d[0],s.d[1],s.d[2],1e6)){if(S0.pts.length>1)passes.push({pts:S0.pts,rough});S0.pts=[];continue;}
      const P=V.madd(s.o,s.d,HIT.t);const n=hitNormal(M,s.d[0],s.d[1],s.d[2]);
      const r=evalPoint(P,n,s.f,s.ref,S0.prevAng);if(r.st!==3&&r.ang)S0.prevAng=r.ang;
      cuentaPunto();S0.pts.push({p:r.T,a:r.a,st:r.st,P,n,ref:s.ref,why:r.why});
    }
    if(!state&&S0.pts.length>1)passes.push({pts:S0.pts,rough});
  };
  if(S.frame==='top'){
    const zTop=M.bmax[2]+5;const rc=workRect(st);let rev=st.cutdir==='rev';
    const sets=[rasterXY(rc,st.stepover,st.ang,st.step)];if(st.pat3==='cross')sets.push(rasterXY(rc,st.stepover,st.ang+90,st.step));
    const nAll=sets.reduce((a,q)=>a+q.length,0);let done=0;
    for(const set of sets)for(const pl0 of set){const pl=rev?pl0.slice().reverse():pl0;const A=pl[0],B=pl[pl.length-1];const f=V.norm([B[0]-A[0],B[1]-A[1],0]);
      runPass(pl.map(([x,y])=>({o:[x,y,zTop],d:[0,0,-1],f,ref:[0,0,1]})),false);if(st.cutdir==='zig')rev=!rev;
      await progressYield(ps,0.05+0.8*(++done)/nAll,'5 ejes: orientando la herramienta y evitando colisiones…');}
  }else{
    const eR=cutterRadii(tl).R*0.9;const Rf=stock.r+5;const [px0,px1]=workX(st,M.bmin[0]+eR,M.bmax[0]-eR);const rT=Math.max(stock.rPart,1);
    if(st.pattern==='lines'){const nL=Math.max(8,Math.round(2*Math.PI*rT/st.stepover));let rev=st.cutdir==='rev';const n=Math.ceil((px1-px0)/st.step);
      for(let l=0;l<nL;l++){const th=2*Math.PI*l/nL,s=Math.sin(th),c=Math.cos(th);const sm=[];
        for(let k=0;k<=n;k++){const x=px0+(px1-px0)*(rev?n-k:k)/n;sm.push({o:[x,Rf*s,Rf*c],d:[0,-s,-c],f:[rev?-1:1,0,0],ref:[0,s,c]});}
        runPass(sm,false);if(st.cutdir==='zig')rev=!rev;await progressYield(ps,0.05+0.8*l/nL,'5 ejes: orientando la herramienta y evitando colisiones…');}
    }else{
      const dth=st.step/rT;const turns=(px1-px0)/st.stepover;const n=Math.ceil(turns*2*Math.PI/dth);const chunk=Math.ceil(2*Math.PI/dth);let sm=[];const spS={pts:[],prevAng:null};
      for(let k=0;k<=n;k++){const th=k*dth,x=px0+th/(2*Math.PI)*st.stepover;if(x>px1)break;const s=Math.sin(th),c=Math.cos(th);
        sm.push({o:[x,Rf*s,Rf*c],d:[0,-s,-c],f:V.norm([st.stepover/(2*Math.PI*rT),c,-s]),ref:[0,s,c]});
        if(sm.length>=chunk){runPass(sm,false,spS);sm=[];await progressYield(ps,0.05+0.8*k/n,'5 ejes: orientando la herramienta y evitando colisiones…');}}
      if(sm.length)runPass(sm,false,spS);
      if(spS.pts.length>1)passes.push({pts:spS.pts,rough:false});
    }
  }
  // suavizado del eje de herramienta
  if(st.smooth){let k=0;for(const p of passes){const pts=p.pts,N=pts.length;const W=[1,2,3,2,1];const newA=new Array(N);
      for(let i=0;i<N;i++){if(pts[i].st>=2){newA[i]=null;continue;}let s=[0,0,0];for(let q=-2;q<=2;q++){const j=i+q;if(j<0||j>=N||pts[j].st>=2)continue;s=V.madd(s,pts[j].a,W[q+2]);}newA[i]=V.norm(s);}
      let prevAng=null;
      for(let i=0;i<N;i++){const q=pts[i];if(!newA[i]||angBetween(newA[i],q.a)<0.2*DEG){if(q.st<2){const kk=kinSolve(m,q.a,prevAng);if(kk)prevAng=kk.ang;}continue;}
        const a=newA[i];if(angBetween(a,q.ref)>maxT+1e-3||V.dot(a,q.n)<minDotN)continue;const kk=kinSolve(m,a,prevAng);if(!kk)continue;const T=tipFromContact(V.madd(q.P,q.n,st.allow),q.n,a,tl);if(chk(T,a,false))continue;q.a=a;q.p=T;prevAng=kk.ang;}
      if(++k%20===0)await progressYield(ps,0.86+0.1*k/passes.length,'Suavizando orientación…');}}
  // limitador de velocidad angular del eje de herramienta (evita giros bruscos en aristas)
  const maxStep=12*DEG;
  const limitPass=(pts,dir)=>{const N=pts.length;let prevAng=null;
    for(let c=0;c<N;c++){const i=dir>0?c:N-1-c,j=i-dir;if(j<0||j>=N)continue;const q=pts[i],pv=pts[j];if(q.st>=2||pv.st>=2)continue;
      const w=angBetween(pv.a,q.a);if(w<=maxStep)continue;const a=slerpDir(pv.a,q.a,maxStep/w);
      if(V.dot(a,q.n)<minDotN||angBetween(a,q.ref)>maxT+1e-3)continue;const kk=kinSolve(m,a,prevAng);if(!kk)continue;
      const T=tipFromContact(V.madd(q.P,q.n,st.allow),q.n,a,tl);if(chk(T,a,false))continue;q.a=a;q.p=T;prevAng=kk.ang;}};
  for(const p of passes){limitPass(p.pts,1);limitPass(p.pts,-1);}
  // giro sobre el centro de la bola en aristas vivas: la herramienta rota sin mover el punto de contacto
  const reB=(tl.type==='ball'||tl.type==='taperball')?cutterRadii(tl).r:0;
  if(reB>0)for(const p of passes){const src=p.pts,out=[src[0]];
    for(let i=1;i<src.length;i++){const A=src[i-1],B=src[i];const w=angBetween(A.a,B.a);
      if(w>maxStep&&A.st<2&&B.st<2&&A.P&&B.P){const n=Math.ceil(w/maxStep);
        for(let k=1;k<n;k++){const u=k/n;const a=slerpDir(A.a,B.a,u);const nk=slerpDir(A.n,B.n,u);if(V.dot(a,nk)<minDotN)continue;
          // el centro de la bola va de un lado al otro de la arista; si roza, se separa por la normal hasta librar
          let C=V.lerp(V.madd(A.P,A.n,reB+st.allow),V.madd(B.P,B.n,reB+st.allow),u),T=V.madd(C,a,-reB),bad=chk(T,a,false);
          const ds=Math.max(0.04,reB*0.04),eMax=Math.ceil((V.dist(A.P,B.P)+2*reB)/ds);
          for(let e=0;bad==='cutter'&&e<eMax;e++){C=V.madd(C,nk,ds);T=V.madd(C,a,-reB);bad=chk(T,a,false);}
          if(bad)continue;out.push({p:T,a,st:(A.st||B.st)?1:0});}}
      out.push(B);}
    p.pts=out;}
  for(const p of passes)for(const q of p.pts){if(q.st===1)stats.adjusted++;else if(q.st===2)stats.coll++;else if(q.st===3)stats.lim++;delete q.P;delete q.n;delete q.ref;}
  if(!passes.length)throw new Error('No hay nada que maquinar con estos parámetros.');
  if(roughRes){for(const p of roughRes.passes)for(const q of p.pts)if(q.st>=2){stats.coll++;stats.why.rough=(stats.why.rough||0)+1;}return {passes:roughRes.passes.concat(passes),stats5:stats,unreachedPct:0,maxDepth:roughRes.maxDepth};}
  return {passes,stats5:stats,unreachedPct:0,maxDepth:0};
}
/* Junta puntos seguidos en rectas. NINGÚN punto que se quita queda a más de `tol` de la recta que lo reemplaza: se busca el
   más apartado y, si se pasa, ahí se parte y se revisa cada mitad. (Hasta dic 2026 sólo se revisaba el último punto
   quitado: en una superficie que curva muy despacio el error se iba sumando, hasta 0.08 mm dentro de la pieza en el relieve
   de muestra.) Se mide contra el tramo, no contra la recta sin fin: una ida y vuelta sobre la misma línea no se borra.
   Los tramos no pasan de 40 mm, y donde cambia el estado o la dirección de la fresa se queda el punto. */
function simplify(pts,tol=0.004){
  const n=pts.length;if(n<3)return pts;const queda=new Uint8Array(n),tol2=tol*tol,cosA=Math.cos(0.05*DEG),pila=[];
  const tramo=(i0,j0)=>{queda[i0]=queda[j0]=1;pila.push(i0,j0);
    while(pila.length){const j=pila.pop(),i=pila.pop();if(j-i<2)continue;
      const A=pts[i].p,C=pts[j].p,ax=A[0],ay=A[1],az=A[2],dx=C[0]-ax,dy=C[1]-ay,dz=C[2]-az,L2=dx*dx+dy*dy+dz*dz;let peor=-1,k=-1;
      for(let q=i+1;q<j;q++){const p=pts[q].p,x=p[0]-ax,y=p[1]-ay,z=p[2]-az;let u=L2>0?(x*dx+y*dy+z*dz)/L2:0;if(u<0)u=0;else if(u>1)u=1;
        const ex=x-u*dx,ey=y-u*dy,ez=z-u*dz,d=ex*ex+ey*ey+ez*ez;if(d>peor){peor=d;k=q;}}
      if(peor<=tol2){if(L2<=1600)continue;k=(i+j)>>1;}
      queda[k]=1;pila.push(i,k,k,j);}};
  let i=0;
  for(let q=1;q<=n;q++){if(q<n&&pts[q].st===pts[i].st&&V.dot(pts[q].a,pts[i].a)>=cosA)continue;tramo(i,q-1);i=q;}
  const out=[];for(let q=0;q<n;q++)if(queda[q])out.push(pts[q]);return out;
}

/* =========================================================
   ENLACES Y DATOS DE MÁQUINA
   ========================================================= */
/* Material en bruto visto desde arriba (bloque, fresa vertical): un mapa de alturas que va bajando con cada
   corte, en el orden del programa. Sirve para dos cosas: que el acercamiento en rápido se detenga ANTES de
   tocar material que todavía no se ha cortado (y de ahí baje cortando), y para revisar al final que ningún
   rápido atraviese material. La forma de la fresa (bola, plana, tórica, cónica) sale de toolH. */
/* Lo mismo para material cilíndrico (4.º eje) con la fresa apuntando al eje de giro: un mapa del RADIO que
   queda en cada ángulo y posición a lo largo del eje. "Altura" aquí es radio: floor() devuelve el radio más
   chico al que puede estar la punta sin tocar material. */
function stockTrackerCyl(stock){
  if(!stock||stock.type!=='cyl'||!(stock.r>0)||!(stock.x1>stock.x0))return null;
  const w=stock.x1-stock.x0,per=2*Math.PI*stock.r;const cell=Math.max(0.4,Math.sqrt(w*per/360000));
  const nx=Math.max(1,Math.ceil(w/cell)),nt=Math.max(8,Math.ceil(per/cell)),dT=2*Math.PI/nt;
  const H=new Float32Array(nx*nt);let Hx=null; // Hx: lo cortado de verdad en el centro de cada casilla (sólo si la fresa es más delgada que una casilla; ver stockTracker)
  const h0T=new Float32Array(nt); // el material antes de cortar, por ángulo
  for(let j=0;j<nt;j++){const th=j*dT,r=h0T[j]=stock.sq?stock.sq/Math.max(Math.abs(Math.sin(th)),Math.abs(Math.cos(th))):stock.r;for(let i=0;i<nx;i++)H[j*nx+i]=r;}
  /* Las casillas bajo la fresa con la punta en (px, py, pz). modo 0: corta (baja la superficie); 1: cuánto se mete la fresa
     en material; 2: el radio más chico al que puede estar la punta. Es el ciclo que más se repite en un trabajo de 4 ejes
     (cientos de millones de casillas entre las tres revisiones), así que va sin funciones intermedias y con el perfil de
     la fresa ya calculado: da lo mismo que antes y el cálculo completo tarda varias veces menos. */
  const x0=stock.x0,tablas=new Map();
  const tablaDe=tl=>{let t=tablas.get(tl.id);if(!t){const R=tl.D/2,hh=perfilFresa(tl),N=4096,tab=new Float32Array(N+2);for(let q=0;q<=N+1;q++)tab[q]=hh(R*Math.min(1,q/N));let q0=0;while(q0<N&&tab[q0+1]<=0)q0++;const rf=R*q0/N;
    // cada cuánto se corta a lo largo del recorrido: lo que hace falta para que entre un punto y otro no quede un lomo de más de 0.02 mm
    let q1=q0;while(q1<N&&tab[q1+1]<=0.02)q1++;const paso=clamp(2*R*q1/N,0.2,Math.max(cell*0.7,0.2));
    tablas.set(tl.id,t={tab,e:N/R,hR:tab[N],plana:hh(R)===0,rf2:rf*rf,paso});}return t;}; // rf2: hasta dónde llega el fondo plano de la punta // perfil en 4096 pasos de distancia; entre pasos se interpola
  /* Geometría real. Cada casilla es un rayo que sale del eje; la fresa (recta, apuntando al eje, con la punta a radio rt)
     contiene los puntos del rayo desde donde entra por la punta, radio·cos(f) = rt + perfil(distancia al centro), con f el
     ángulo entre la casilla y la fresa, mientras no se salgan por un lado (distancia al centro mayor que el radio).
     Antes se usaba «rt + perfil» sin el coseno y con la fresa redondeada a una casilla: en la cara plana de un polín salía
     «Cortó de más 0.4 mm» sin ser cierto, y cerca del eje se daba por cortado material que la fresa no alcanza. */
  const pasa=(px,py,pz,tl,modo)=>{const R=tl.D/2,R2=R*R,rt=Math.hypot(py,pz),th=Math.atan2(py,pz),{tab,e,hR,plana,rf2}=tablaDe(tl),hq=d2=>{const u=Math.sqrt(d2)*e,i=u|0;return tab[i]+(tab[i+1]-tab[i])*(u-i);};
    const ci=Math.floor((px-x0)/cell),cj=Math.round(th/dT),n=Math.ceil(R/cell)+1,ex=x0+(ci+0.5)*cell-px,a0=Math.max(-n,-ci),a1=Math.min(n,nx-1-ci);
    const mt=Math.min(nt>>2,Math.ceil(Math.asin(Math.min(1,R/Math.max(modo===2?rt/2:rt,0.5)))/dT)+1); // casillas de ángulo que puede tapar la fresa
    let res=modo===2?-Infinity:0,alguna=false;
    for(let b=-mt;b<=mt;b++){const f=(cj+b)*dT-th,sf=Math.sin(f),cf=Math.cos(f);if(cf<0.2)continue;const ic=1/cf,s2=sf*sf,kS=(rt+hR)*ic,kS2=s2*kS*kS; // kS2: si a la fresa le queda menos que esto de ancho, el rayo sale por un lado sin haber entrado
      let j=(cj+b)%nt;if(j<0)j+=nt;const fila=j*nx+ci;
      for(let a=a0;a<=a1;a++){const x=ex+a*cell,x2=x*x;if(x2>R2)continue;const c=fila+a;
        if(modo===2){ // el radio más chico al que puede estar la punta sin meterse en lo que hay en esta casilla
          const Hc=H[c],d2=x2+Hc*Hc*s2;let v;
          // con la punta más arriba de `tope` el rayo ya no entra por la punta (pasa por un lado): misma regla que al cortar
          const tope=s2<1e-12?Infinity:Math.sqrt((R2-x2)/s2)*cf-hR;
          if(d2<=R2){v=Hc*cf-hq(d2);if(v>tope)v=tope;}else v=tope;
          alguna=true;if(v>res)res=v;continue;}
        let ro=rt*ic,d2=x2+ro*ro*s2;if(d2>R2||(d2>rf2&&R2-x2<kS2))continue;
        const Hc=modo===0&&Hx?Hx[c]:H[c];
        if(!plana){ // dónde entra el rayo por la punta: se acorrala entre «todavía abajo de la fresa» y «ya adentro»
          let ga=-hq(d2);
          if(ga<0){if(s2<1e-12)ro=(rt-ga)*ic;
            else{let lo=ro,hi=Math.sqrt((R2-x2)/s2),gb=hi*cf-rt-hR;if(gb<0)continue; // el rayo sale por un lado sin haber entrado
              /* Sólo hace falta el punto de entrada si queda por debajo de lo que hay en la casilla (al cortar) o de lo que
                 ya se encontró (al medir). Una sola cuenta lo decide, y casi todas las casillas se quedan aquí: es lo que
                 hace que revisar un trabajo de 4 ejes con fresa cónica tarde segundos y no minutos. */
              alguna=true;const lim=modo===0?Hc:Hc-res;if(lim<=lo)continue;
              if(lim<hi){const g=lim*cf-rt-hq(x2+lim*lim*s2);if(g<=0)continue;hi=lim;gb=g;}
              for(let q=0;q<10&&hi-lo>0.008;q++){let m=lo-ga*(hi-lo)/(gb-ga);if(!(m>lo&&m<hi)||q>6)m=(lo+hi)/2;const g=m*cf-rt-hq(x2+m*m*s2);if(g<0){lo=m;ga=g;gb*=0.5;}else{hi=m;gb=g;ga*=0.5;}}
              ro=hi;}}}
        alguna=true;
        if(modo===0){if(ro<Hc){if(Hx)Hx[c]=ro;if(ro<H[c])H[c]=ro;}} // corta: baja la superficie
        else{const m=Hc-ro;if(m>res)res=m;}}} // cuánto se mete la fresa en material
    if(!alguna&&ci>=0&&ci<nx){let j=cj%nt;if(j<0)j+=nt;const c=j*nx+ci; // fresa más delgada que una casilla
      if(modo===0){if(!Hx)Hx=H.slice();if(rt<H[c])H[c]=rt;}else if(modo===1)res=Math.max(0,H[c]-rt);else res=H[c];}
    return res;};
  const T={cell,paso:tl=>tablaDe(tl).paso,
    cut(p,tl){pasa(p[0],p[1],p[2],tl,0);},
    // entre dos puntos la máquina mueve X, giro y altura a la vez: la punta va en arco, no por la cuerda (que pasa más adentro)
    cutSeg(a,b,tl){const n=Math.max(1,Math.ceil(V.dist(a,b)/tablaDe(tl).paso)),ra=Math.hypot(a[1],a[2]),ur=Math.hypot(b[1],b[2])-ra,ta=Math.atan2(a[1],a[2]);let ut=Math.atan2(b[1],b[2])-ta;if(ut>Math.PI)ut-=2*Math.PI;else if(ut<-Math.PI)ut+=2*Math.PI;
      for(let q=1;q<=n;q++){const t=q/n,r=ra+ur*t,th=ta+ut*t;pasa(a[0]+(b[0]-a[0])*t,r*Math.sin(th),r*Math.cos(th),tl,0);}},
    depth(p,tl){return pasa(p[0],p[1],p[2],tl,1);},
    floor(p,tl){return pasa(p[0],p[1],p[2],tl,2);},
    // ¿la fresa apunta al eje de giro en ese punto? (si no, este modelo no sirve)
    aligned(p,a){const r=Math.hypot(p[1],p[2]);return r>0.2&&Math.abs(a[0])<0.02&&(a[1]*p[1]+a[2]*p[2])/r>0.9995;},
    // el mismo punto, llevado al radio dado
    atHeight(p,z){const r=Math.hypot(p[1],p[2])||1;return[p[0],p[1]/r*z,p[2]/r*z];},height(p){return Math.hypot(p[1],p[2]);},
    grid(){return{H,Hx,nx,nt,cell,dT,x0:stock.x0,h0:h0T};}};
  return T;
}
/* Corte con la fresa en cualquier dirección (4.º eje indexado, 3+2 y 5 ejes) sobre el mismo mapa de alturas o de radios.
   Cada casilla es un rayo (hacia arriba en el bloque, del eje hacia afuera en el cilindro). Si la fresa contiene el punto
   donde hoy está la superficie de esa casilla, se baja la superficie hasta donde el rayo sale de la fresa. Si la fresa pasa
   por debajo sin tocar la superficie (un socavado) el mapa no lo puede guardar y se deja como está: en el peor caso se
   reporta sobrante de más, nunca un «cortó de más» falso. */
function cutTilted(T,p,a,tl){
  const G=T.grid(),H=G.H,nx=G.nx,cell=G.cell,cyl=G.nt!==undefined,R=tl.D/2,R2=R*R+1e-9,hf=perfilFresa(tl);
  const step=cell*0.5;let px=p[0],py=p[1],pz=p[2];const ax=a[0],ay=a[1],az=a[2];
  // dónde buscar: la huella de la fresa sobre la superficie. Inclinada, la huella se alarga (R/cos) y se corre hacia donde
  // apunta el zanco según lo hondo que va la punta; se centra a media profundidad y se abre lo necesario.
  const rt0=Math.hypot(py,pz),cosT=cyl?(rt0>1e-6?(ay*py+az*pz)/rt0:1):az,cT=Math.max(0.3,Math.abs(cosT));
  let c0;{const i0=Math.min(nx-1,Math.max(0,Math.floor((px-G.x0)/cell)));
    if(cyl){const j0=((Math.round(Math.atan2(py,pz)/G.dT)%G.nt)+G.nt)%G.nt;c0=j0*nx+i0;}else{const j0=Math.min(G.ny-1,Math.max(0,Math.floor((py-G.y0)/cell)));c0=j0*nx+i0;}}
  const dep=clamp(H[c0]-(cyl?rt0:pz),0,3*R),sT=Math.sqrt(Math.max(0,1-cT*cT)),off=dep*sT/cT;
  const reach=R/cT+off/2+2*cell,n=Math.ceil(reach/cell);
  const mx=px+ax*dep/(2*cT),my=py+ay*dep/(2*cT),mz=pz+az*dep/(2*cT); // centro de la búsqueda
  let ox,oy,oz,ux,uy,uz;
  const ins=r=>{const vx=ox+r*ux-px,vy=oy+r*uy-py,vz=oz+r*uz-pz;const h=vx*ax+vy*ay+vz*az;if(h<0)return false;
    const d2=vx*vx+vy*vy+vz*vz-h*h;if(d2>R2)return false;return h>=hf(Math.min(R,Math.sqrt(Math.max(0,d2))))-1e-9;};
  const baja=(H,c,rmin)=>{let r=H[c];if(!ins(r))return;let q=0;while(r-step>rmin&&ins(r-step)&&q++<600)r-=step;
    let lo=Math.max(rmin,r-step),hi=r;if(ins(lo)){H[c]=lo;return;}
    for(q=0;q<5;q++){const m=(lo+hi)/2;if(ins(m))hi=m;else lo=m;}H[c]=hi;};
  const lower=(c,rmin)=>{baja(H,c,rmin);if(G.Hx)baja(G.Hx,c,rmin);};
  const ci=Math.floor((mx-G.x0)/cell);
  if(cyl){const nt=G.nt,dT=G.dT,rt=Math.hypot(my,mz),cj=Math.round(Math.atan2(my,mz)/dT);
    const mt=Math.min(nt>>1,Math.ceil(reach/(dT*Math.max(rt,0.5)))+1);
    for(let b=-mt;b<=mt;b++){const j=((cj+b)%nt+nt)%nt,th=j*dT;ux=0;uy=Math.sin(th);uz=Math.cos(th);oy=0;oz=0;
      for(let i=Math.max(0,ci-n);i<=Math.min(nx-1,ci+n);i++){ox=G.x0+(i+0.5)*cell;lower(j*nx+i,0);}}
  }else{const ny=G.ny,cj=Math.floor((my-G.y0)/cell);ux=0;uy=0;uz=1;oz=0;
    for(let j=Math.max(0,cj-n);j<=Math.min(ny-1,cj+n);j++){oy=G.y0+(j+0.5)*cell;
      for(let i=Math.max(0,ci-n);i<=Math.min(nx-1,ci+n);i++){ox=G.x0+(i+0.5)*cell;lower(j*nx+i,-1e6);}}
  }
}
/* Cuánto se mete en el material (cilindro) una fresa perpendicular al eje de giro pero corrida de lado: lo más que entra en
   ella la superficie que hay hoy. Es el `depth` de la fresa centrada, para cuando Y también se mueve. */
function hondoDeLado(G,p,a,tl){
  const H=G.H,nx=G.nx,nt=G.nt,cell=G.cell,dT=G.dT,R=tl.D/2,R2=R*R,hf=perfilFresa(tl),zt=p[1]*a[1]+p[2]*a[2],e=p[1]*a[2]-p[2]*a[1],th=Math.atan2(a[1],a[2]);
  const b=Math.max(zt,0.5),d0=Math.asin(clamp((e-R)/b,-1,1)),d1=Math.asin(clamp((e+R)/b,-1,1)),j0=Math.floor((th+d0)/dT)-1,j1=Math.ceil((th+d1)/dT)+1,i0=Math.max(0,Math.floor((p[0]-R-G.x0)/cell)),i1=Math.min(nx-1,Math.ceil((p[0]+R-G.x0)/cell));let m=0;
  for(let j=j0;j<=j1;j++){const f=j*dT-th,sf=Math.sin(f),cf=Math.cos(f);if(cf<0.1)continue;const fila=((j%nt)+nt)%nt*nx;
    for(let i=i0;i<=i1;i++){const r=H[fila+i],h=r*cf-zt;if(h<=m)continue;const x=G.x0+(i+0.5)*cell-p[0],y=r*sf-e,d2=x*x+y*y;if(d2>R2)continue;const k=h-hf(Math.sqrt(d2));if(k>m)m=k;}}
  return m;
}
// ¿trabajo de giro continuo con Y en movimiento? Ahí la fresa va perpendicular al eje de giro aunque no apunte a su centro
const deLado=a=>S.strat.kind==='rot4'&&S.stock.type==='cyl'&&Math.abs(a[0])<0.02;
/* El corte de un tramo con la fresa corrida de lado. Entre los dos puntos la máquina mueve X, Y, Z y A en proporción. Toda
   fresa es un cuerpo sin huecos, así que un rayo que sale del eje la atraviesa en un solo tramo: si la superficie de hoy
   queda dentro, se baja hasta donde el rayo entra, y eso se halla partiendo a la mitad. */
const perfiles=new Map();
function cortaDeLado(T,p0,a0,p1,a1,tl){
  const G=T.grid(),{H,Hx,nx,nt,cell,dT}=G,R=tl.D/2,R2=R*R;let pf=perfiles.get(tl.id);if(!pf||pf.tl!==tl){const hh=perfilFresa(tl),tab=new Float32Array(1026);for(let q=0;q<=1025;q++)tab[q]=hh(R*Math.min(1,q/1024));perfiles.set(tl.id,pf={tl,tab});}
  const tab=pf.tab,e0=1024/R,hq=d2=>{const u=Math.sqrt(d2)*e0,i=u|0;return tab[i]+(tab[i+1]-tab[i])*(u-i);};
  const za=p0[1]*a0[1]+p0[2]*a0[2],zb=p1[1]*a1[1]+p1[2]*a1[2],ea=p0[1]*a0[2]-p0[2]*a0[1],eb=p1[1]*a1[2]-p1[2]*a1[1],ta=Math.atan2(a0[1],a0[2]);let g=Math.atan2(a1[1],a1[2])-ta;if(g>Math.PI)g-=2*Math.PI;else if(g<-Math.PI)g+=2*Math.PI;
  const n=Math.max(1,Math.ceil(V.dist(p0,p1)/T.paso(tl)),Math.ceil(Math.abs(g)/(2*DEG)));
  for(let k=1;k<=n;k++){const u=k/n,px=p0[0]+(p1[0]-p0[0])*u,zt=za+(zb-za)*u,e=ea+(eb-ea)*u,th=ta+g*u,b=Math.max(zt,0.5);
    const j0=Math.floor((th+Math.asin(clamp((e-R)/b,-1,1)))/dT),j1=Math.ceil((th+Math.asin(clamp((e+R)/b,-1,1)))/dT),i0=Math.max(0,Math.floor((px-R-G.x0)/cell)),i1=Math.min(nx-1,Math.ceil((px+R-G.x0)/cell));
    for(let j=j0;j<=j1;j++){const f=j*dT-th,sf=Math.sin(f),cf=Math.cos(f);if(cf<0.1)continue;const fila=((j%nt)+nt)%nt*nx;
      for(let i=i0;i<=i1;i++){const x=G.x0+(i+0.5)*cell-px,x2=x*x;if(x2>R2)continue;const c=fila+i;
        for(let v=0;v<(Hx?2:1);v++){const M=v?Hx:H,r=M[c],h=r*cf-zt;if(h<=0)continue;const y=r*sf-e,d2=x2+y*y;if(d2>R2||h<hq(d2))continue;
          let lo=Math.max(0,zt/cf),hi=r;for(let q=0;q<14&&hi-lo>0.004;q++){const m=(lo+hi)/2,ym=m*sf-e,dm=x2+ym*ym;if(dm<=R2&&m*cf-zt>=hq(dm))hi=m;else lo=m;}
          M[c]=hi;}}}}
}
// un tramo con la fresa inclinada: se recorre a pasos cortos, girando la fresa de una orientación a la otra
function cutTiltedSeg(T,p0,a0,p1,a1,tl){
  const ang=Math.acos(clamp(V.dot(a0,a1),-1,1));const n=Math.max(1,Math.ceil(V.dist(p0,p1)/Math.max(T.cell*0.7,0.2)),Math.ceil(ang/(2*DEG)));
  for(let q=1;q<=n;q++){const f=q/n;cutTilted(T,V.lerp(p0,p1,f),V.norm(V.lerp(a0,a1,f)),tl);}
}
function stockTracker(stock){
  if(stock&&stock.type==='cyl')return stockTrackerCyl(stock);
  if(!stock||stock.type!=='box')return null;
  const x0=stock.min[0],y0=stock.min[1],w=stock.max[0]-x0,h=stock.max[1]-y0;if(!(w>0&&h>0))return null;
  const cell=Math.max(0.4,Math.sqrt(w*h/360000));const nx=Math.max(1,Math.ceil(w/cell)),ny=Math.max(1,Math.ceil(h/cell));
  const H=new Float32Array(nx*ny).fill(stock.max[2]);const forms={};
  // Una fresa más delgada que la casilla puede pasar sin tocar su centro. En H se da por cortada (así los rápidos y el porta
  // saben que por ahí ya pasó); Hx guarda sólo lo que de verdad se cortó en el centro, y con ésa se compara contra la pieza.
  let Hx=null;const aprox=(c,z)=>{if(!Hx)Hx=H.slice();if(z<H[c])H[c]=z;};
  const form=tl=>{let f=forms[tl.id];if(f)return f;const R=tl.D/2,n=Math.max(1,Math.ceil(R/cell))+1;let k=[];
    // casillas bajo la fresa y a qué altura sobre la punta está su superficie ahí
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++)if(Math.hypot(i,j)*cell<=R+cell*0.75)k.push(i,j);k=Int32Array.from(k);
    // altura del filo según la distancia al centro, interpolada: por distancia² y sin interpolar, cerca de la punta de una V salía hasta 0.08 mm más abajo
    const hh=perfilFresa(tl),tab=new Float32Array(4098);for(let q=0;q<=4097;q++)tab[q]=hh(R*Math.min(1,q/4096));
    return forms[tl.id]=f={k,R2:R*R,e:4096/R,tab,R,plana:tab[4096]<1e-6,chica:R<cell};};
  // (grid() lleva sólo datos, nada de funciones: en dos caras viaja del hilo de cálculo a la página)
  // la distancia se mide del centro REAL de la fresa al centro de cada casilla: con la fresa redondeada a una casilla, el
  // material se veía cortado hasta 0.6 mm más ancho y junto a una pared salía «Cortó de más» sin ser cierto
  const each=(p,tl,fn)=>{const f=form(tl),k=f.k,ci=Math.floor((p[0]-x0)/cell),cj=Math.floor((p[1]-y0)/cell),ex=x0+(ci+0.5)*cell-p[0],ey=y0+(cj+0.5)*cell-p[1];
    for(let q=0;q<k.length;q+=2){const i=ci+k[q],j=cj+k[q+1];if(i<0||j<0||i>=nx||j>=ny)continue;const dx=ex+k[q]*cell,dy=ey+k[q+1]*cell,d2=dx*dx+dy*dy;
      if(d2<=f.R2){const u=Math.sqrt(d2)*f.e,w=u|0;fn(j*nx+i,p[2]+f.tab[w]+(f.tab[w+1]-f.tab[w])*(u-w));}else if(f.chica&&k[q]===0&&k[q+1]===0)fn(j*nx+i,p[2]);}};
  const T={cell,
    cut(p,tl){T.cutSeg(p,p,tl);},
    /* El corte de un tramo recto completo, no a saltos: para cada casilla se busca el punto del tramo donde la fresa le quita
       más. (Hasta dic 2026 se cortaba cada 0.7 casillas: en una hoja completa la casilla mide casi 3 mm y con una fresa de
       punta delgada salían hasta 4 mm de «Sobrante» que no existían.) */
    cutSeg(a,b,tl){
      const f=form(tl),{tab,e,R2,R,plana}=f,ax=a[0],ay=a[1],az=a[2],bx=b[0]-ax,by=b[1]-ay,bz=b[2]-az,L=Math.hypot(bx,by),ux=L>1e-9?bx/L:1,uy=L>1e-9?by/L:0,m=L>1e-9?bz/L:0; // m = pendiente
      const zb=Math.min(az,b[2]),pend=Math.abs(m)>1e-4,hq=d2=>{const u=Math.sqrt(d2)*e,w=u|0;return tab[w]+(tab[w+1]-tab[w])*(u-w);};
      const j0=Math.max(0,Math.ceil((Math.min(ay,b[1])-R-y0)/cell-0.5)),j1=Math.min(ny-1,Math.floor((Math.max(ay,b[1])+R-y0)/cell-0.5));
      const i0=Math.max(0,Math.ceil((Math.min(ax,b[0])-R-x0)/cell-0.5)),i1=Math.min(nx-1,Math.floor((Math.max(ax,b[0])+R-x0)/cell-0.5));
      for(let j=j0;j<=j1;j++){const y=y0+(j+0.5)*cell-ay;let ia=i0,ib=i1;
        if(Math.abs(uy)>1e-9){const q=y*ux,k1=(q-R)/uy,k2=(q+R)/uy;ia=Math.max(ia,Math.ceil((ax+Math.min(k1,k2)-x0)/cell-0.5));ib=Math.min(ib,Math.floor((ax+Math.max(k1,k2)-x0)/cell-0.5));} // sólo la franja que barre la fresa
        for(let i=ia,c=j*nx+ia;i<=ib;i++,c++){const x=x0+(i+0.5)*cell-ax,w=y*ux-x*uy,w2=w*w;if(w2>R2)continue;
          const v=x*ux+y*uy,o=v<0?-v:v>L?v-L:0,d2=w2+o*o;if(d2>R2)continue;const Hc=Hx?Hx[c]:H[c],h=hq(d2); // lo más cerca que pasa la fresa
          if(zb+h>=Hc)continue; // ni pasando a lo más bajo del tramo le quita algo
          const ha=Math.sqrt(R2-w2),lo=Math.max(0,v-ha),hi=Math.min(L,v+ha);
          let z;
          if(!pend)z=(L>1e-9?az+m*(v<0?0:v>L?L:v):zb)+h;
          else if(plana)z=az+m*(m>0?lo:hi); // plana: la quita con la orilla que va más baja
          else{ // subiendo o bajando: altura de la punta + perfil es una curva de un solo fondo; se acorrala
            const g=t=>az+m*t+hq(Math.min(R2,w2+(t-v)*(t-v)));z=Math.min(g(lo),g(hi));let p=lo,q=hi,t1=q-0.618034*(q-p),t2=p+0.618034*(q-p),g1=g(t1),g2=g(t2);
            for(let k=0;k<14&&q-p>0.006;k++){if(g1<g2){q=t2;t2=t1;g2=g1;t1=q-0.618034*(q-p);g1=g(t1);}else{p=t1;t1=t2;g1=g2;t2=p+0.618034*(q-p);g2=g(t2);}}
            z=Math.min(z,g1,g2);}
          if(z<Hc){if(Hx)Hx[c]=z;if(z<H[c])H[c]=z;}}}
      if(f.chica){const n=Math.max(1,Math.ceil(V.dist(a,b)/Math.max(cell*0.7,0.2))); // más delgada que la casilla: por dónde pasó
        for(let q=1;q<=n;q++){const t=q/n,i=Math.floor((ax+bx*t-x0)/cell),j=Math.floor((ay+by*t-y0)/cell);if(i>=0&&j>=0&&i<nx&&j<ny)aprox(j*nx+i,az+bz*t);}}},
    // cuánto se mete la fresa en material sin cortar si su punta está en p (0 = libre)
    depth(p,tl){let d=0;each(p,tl,(c,z)=>{const e=H[c]-z;if(e>d)d=e;});return d;},
    // la altura más baja a la que puede estar la punta en ese XY sin tocar material
    floor(p,tl){let z=-Infinity;const q=[p[0],p[1],0];each(q,tl,(c,dz)=>{const e=H[c]-dz;if(e>z)z=e;});return z;},
    aligned(p,a){return a[2]>0.9995;},atHeight(p,z){return[p[0],p[1],z];},height(p){return p[2];},
    grid(){return{H,Hx,nx,ny,cell,x0,y0,h0:stock.max[2]};}};
  return T;
}
function buildMoves(res,st){
  const moves=[];const frame=S.frame,stock=S.stock;let tid=tool().id; // cada movimiento lleva la herramienta con la que se hace
  const clr=Math.max(1,Math.min(st.safe,4));
  // material en bruto (sólo bloque con fresa vertical): cada corte lo va bajando, en el orden del programa
  const bruto=stockTracker(stock);let antes=null;
  const push=(p,a,t,s=0,rough=false)=>{
    if(bruto&&t!=='R'&&antes&&bruto.aligned(p,a)&&bruto.aligned(antes.p,antes.a))bruto.cutSeg(antes.p,p,toolById(tid));
    const mv={p,a,t,st:s,rough,tid};moves.push(mv);antes=mv;};
  // acercamiento: el rápido baja sólo hasta quedar libre del material que sigue ahí; el resto se baja cortando
  const acercar=(a1,a,m2)=>{
    if(m2&&sinDesbaste&&!(frame==='top'?a[2]>0.9995:alEje(a1,a)))return; // inclinada sin desbaste: desde fuera del material se baja cortando
    if(bruto&&bruto.aligned(a1,a)){const z=bruto.floor(a1,toolById(tid))+clr,tope=frame==='top'?safeTop:safeR;
      if(z>bruto.height(a1)+1e-6){push(bruto.atHeight(a1,Math.min(z,Math.max(tope,bruto.height(a1)))),a,'R');return;}}
    push(a1,a,'R');};
  const safeTop=stock.type==='box'?stock.max[2]+st.safe:0;const safeR=stock.type==='cyl'?Math.max(stock.r+st.safe,S.fixtures.reduce((a,f)=>Math.max(a,f.r),0)+4):0;
  // separar tramos en colisión si se pide omitir
  let passes=[];for(const p of res.passes){if(!st.skip){passes.push(p);continue;}let cur=[];for(const q of p.pts){if(q.st>=2){if(cur.length>1)passes.push({...p,pts:cur});cur=[];}else cur.push(q);}if(cur.length>1)passes.push({...p,pts:cur});}
  // Con la herramienta inclinada fija (3+2) primero se sale a lo largo de su eje hasta librar el material y
  // luego se sube: subir en vertical desde la pieza haría pasar el zanco por dentro del bloque.
  const salidaEje=(p,a)=>{let t=0;const bmin=stock.min,bmax=stock.max;for(let q=0;q<3;q++){if(Math.abs(a[q])<1e-9)continue;const tq=((a[q]>0?bmax[q]:bmin[q])-p[q])/a[q];if(tq>t)t=tq;}return V.madd(p,a,t+st.safe);};
  // Fresa inclinada y SIN desbaste: nada ha quitado el material que rodea a la fresa, así que subir en vertical
  // (o hacia afuera en el 4.º eje) la haría atravesar material en rápido. Se entra y se sale a lo largo de su
  // propio eje, por el canal que ella misma abre, hasta librar el material en bruto.
  const sinDesbaste=!st.rough;
  const alEje=(p,a)=>{const r=Math.hypot(p[1],p[2]);return r>0.2&&Math.abs(a[0])<0.02&&(a[1]*p[1]+a[2]*p[2])/r>0.9995;};
  const salidaCil=(p,a)=>{const R=stock.r,A=a[1]*a[1]+a[2]*a[2];if(A<1e-9)return null; // paralela al eje de giro: no sale por el costado
    const B=2*(p[1]*a[1]+p[2]*a[2]),C=p[1]*p[1]+p[2]*p[2]-R*R,D=B*B-4*A*C;const t=D>0?Math.max(0,(-B+Math.sqrt(D))/(2*A)):0;return V.madd(p,a,t+st.safe);};
  const toSafe=(p,a)=>{ // punto de retracción seguro
    if(frame!=='top'&&(sinDesbaste||res.costado)&&stock.type==='cyl'&&!alEje(p,a)){const s=salidaCil(p,a); // con Y corrida, subir derecho mueve sólo Z
      if(s){const l=V.madd(p,a,clr),rs=Math.hypot(s[1],s[2])||1,k=Math.max(safeR,rs)/rs;return[l,[s[0],s[1]*k,s[2]*k],s];}}
    if(frame==='top'&&(res.salidaEje||sinDesbaste)&&a[2]<0.999){const l=V.madd(p,a,clr),s=salidaEje(p,a);return[l,[s[0],s[1],Math.max(safeTop,s[2])],s];}
    if(frame==='top'){const l=V.madd(p,a,clr);return[l,[l[0],l[1],Math.max(safeTop,l[2])]];}
    const l=V.madd(p,a,clr);const r=Math.hypot(l[1],l[2])||1;const th=Math.atan2(l[1],l[2]);return[l,[l[0],safeR*Math.sin(th),safeR*Math.cos(th)]];
  };
  const travel=(A,aA,B,aB)=>{ // movimiento en zona segura interpolando orientación
    if(frame==='top'){const ang=angBetween(aA,aB);const n=Math.max(1,Math.ceil(ang/(8*DEG)));for(let i=1;i<=n;i++)push(V.lerp(A,B,i/n),slerpDir(aA,aB,i/n),'R');return;}
    let t0=Math.atan2(A[1],A[2]),t1=Math.atan2(B[1],B[2]);let dt=t1-t0;while(dt>Math.PI)dt-=2*Math.PI;while(dt<-Math.PI)dt+=2*Math.PI;
    const n=Math.max(1,Math.ceil(Math.abs(dt)/(10*DEG)),Math.ceil(angBetween(aA,aB)/(8*DEG)));
    for(let i=1;i<=n;i++){const u=i/n,th=t0+dt*u,x=A[0]+(B[0]-A[0])*u;push([x,safeR*Math.sin(th),safeR*Math.cos(th)],slerpDir(aA,aB,u),'R');}
  };
  const f0=passes[0]?.pts[0];if(!f0)return moves;
  const [,s0]=toSafe(f0.p,f0.a);
  tid=passes[0].tid||tid;
  const home=frame==='top'?[s0[0],s0[1],safeTop]:s0;push(home,f0.a,'R');
  let last=null;
  for(let pi=0;pi<passes.length;pi++){
    const pts=passes[pi].pts,rough=passes[pi].rough;const first=pts[0];const ptid=passes[pi].tid||tool().id,lk=passes[pi].lk||res.linkOK;
    // el enlace directo solo vale dentro de la misma herramienta: su mapa de alturas es el que dice si el tramo libra
    const direct=last&&ptid===tid&&lk&&V.dist(last.p,first.p)<=(rough?st.rso:st.stepover)*1.6&&lk(last.p,first.p,rough);
    if(direct){push(first.p,first.a,'F',first.st,rough);}
    else{
      if(last){const [l1,l2,m1]=toSafe(last.p,last.a);push(l1,last.a,'P',0,rough);if(m1)push(m1,last.a,'R');push(l2,last.a,'R');tid=ptid; // el cambio de herramienta ocurre ya retirado, en la zona segura
        const [a1,a2,m2]=toSafe(first.p,first.a);travel(l2,last.a,a2,first.a);if(m2)push(m2,first.a,'R');acercar(a1,first.a,m2);}
      else{const [a1,a2,m2]=toSafe(first.p,first.a);travel(home,f0.a,a2,first.a);if(m2)push(m2,first.a,'R');acercar(a1,first.a,m2);}
      push(first.p,first.a,'P',first.st,rough);
    }
    {const tp=passes[pi].plunge?'P':'F';for(let i=1;i<pts.length;i++)push(pts[i].p,pts[i].a,tp,pts[i].st,rough);} // los barrenos van completos a velocidad de bajada
    last=pts[pts.length-1];
  }
  const [l1,l2,m1]=toSafe(last.p,last.a);push(l1,last.a,'P');if(m1)push(m1,last.a,'R');push(l2,last.a,'R');
  return moves;
}
/* Rápidos contra la pieza: un G0 no corta, así que si la fresa, el zanco o el porta pasan por dentro de la
   pieza terminada es un choque seguro. Se recorre cada rápido por donde de verdad va la punta: en línea recta
   con TCP o sin giro; si la máquina no tiene TCP y el rápido gira, cada eje se mueve por su lado y la punta
   hace una curva, que aquí se reconstruye. Devuelve cuántos rápidos chocan y dónde está el primero. */
function tipOnRapid(pv,mv,u,m,tl,tcp){
  const rot=KIN_AXES[m.kin].length;const turns=rot&&mv.ang.some((v,q)=>Math.abs(v-pv.ang[q])>0.01);
  if(tcp||!turns)return{p:V.lerp(pv.p,mv.p,u),a:V.norm(V.lerp(pv.a,mv.a,u))};
  const ang=mv.ang.map((v,q)=>pv.ang[q]+(v-pv.ang[q])*u);const k=kinMats(m.kin,ang);const z=zeroOff();const c=m.rc;
  let q=V.add(V.lerp(pv.pm,mv.pm,u),z);
  if(isHeadKin(m.kin)){const Lp=m.pivot+tl.stickout+tl.holderLen;q=[q[0]-k.ha[0]*Lp,q[1]-k.ha[1]*Lp,q[2]-(k.ha[2]-1)*Lp];}
  const R=k.R,d=V.sub(q,c);const Rt=v=>[R[0]*v[0]+R[3]*v[1]+R[6]*v[2],R[1]*v[0]+R[4]*v[1]+R[7]*v[2],R[2]*v[0]+R[5]*v[1]+R[8]*v[2]]; // la inversa de un giro es su transpuesta
  return{p:V.add(Rt(d),c),a:V.norm(Rt(k.ha))};
}
/* Rápidos contra el material en bruto: se vuelve a recorrer el programa ya armado, bajando el material con
   cada corte, y se mira si algún rápido mete la fresa en material que todavía está ahí. Sólo para bloque con
   la fresa siempre vertical; con la fresa inclinada no se puede saber con este modelo y se dice. */
function rapidStockCheck(moves){
  const out={checked:false,hits:0,first:-1,depth:0};if(!moves||!moves.length)return out;
  const B=stockTracker(S.stock);if(!B||(S.stock.type==='box')!==(S.frame==='top'))return out;
  for(const mv of moves)if(mv.t!=='R'&&!B.aligned(mv.p,mv.a)&&!deLado(mv.a))return out; // fresa inclinada en algún corte: no se revisa
  out.checked=true;const tol=Math.max(0.3,B.cell*0.6);
  for(let i=1;i<moves.length;i++){
    const mv=moves[i],pv=moves[i-1];const tl=toolById(mv.tid);
    const recta=B.aligned(mv.p,mv.a)&&B.aligned(pv.p,pv.a);
    if(mv.t!=='R'){if(pv.tid===mv.tid){if(recta||!deLado(mv.a))B.cutSeg(pv.p,mv.p,tl);else cortaDeLado(B,pv.p,pv.a,mv.p,mv.a,tl);}continue;}
    if(pv.tid!==mv.tid)continue; // el cambio de fresa ocurre retirado
    const n=Math.max(1,Math.ceil(V.dist(pv.p,mv.p)/Math.max(B.cell,tl.D*0.25)));let worst=0;
    const G=recta||!deLado(mv.a)?null:B.grid();
    for(let q=1;q<=n;q++){const p=V.lerp(pv.p,mv.p,q/n),d=G?hondoDeLado(G,p,V.norm(V.lerp(pv.a,mv.a,q/n)),tl):B.depth(p,tl);if(d>worst)worst=d;}
    if(worst>tol){out.hits++;if(out.first<0)out.first=i;if(worst>out.depth)out.depth=worst;mv.shit=worst;}else if(mv.shit)delete mv.shit;
  }
  return out;
}
/* ¿Cabe el material en la máquina? Dos medidas que se toman con flexómetro:
     gantryZ = claro bajo el puente (de la mesa a la parte más baja del puente)
     axisH   = altura del centro del rotativo sobre la mesa
   Con ellas se avisa, antes de calcular nada, si el material no pasa bajo el puente o si pega con la mesa al girar.
   0 = medida sin capturar: esa parte no se revisa. Se pide una holgura de 2 mm. */
function clearanceCheck(m=S.machine,st=S.stock,frame=S.frame){
  const out={checked:false,problems:[]};if(!m||!st)return out;const g=+m.gantryZ||0,h=+m.axisH||0,gap=2;
  if(st.type==='box'&&frame==='top'){if(!g)return out;out.checked=true;const H=st.max[2]-st.min[2];
    if(H>g-gap)out.problems.push({k:'gantry',need:H,have:g});return out;}
  if(st.type!=='cyl'||(m.kin!=='xyza'&&m.kin!=='ab_mixed'))return out; // mesas basculantes: la pieza se inclina, no aplica esta cuenta
  const R=st.sq?st.sq*Math.SQRT2:st.r; // una barra cuadrada barre su diagonal al girar
  if(h){out.checked=true;if(R>h-gap)out.problems.push({k:'table',need:R,have:h});
    if(g&&h+R>g-gap)out.problems.push({k:'gantry',need:h+R,have:g});}
  out.sweep=R;return out;
}
/* Zanco, portaherramienta y husillo contra el MATERIAL que todavía no se corta. La revisión de arriba (checker) los
   compara con la pieza terminada; pero en una cavidad honda lo que estorba es la pared de material en bruto que la fresa
   aún no ha quitado alrededor: la fresa cabe, el porta no. Se repite el programa sobre el material y, en cada punto, se
   mira si dentro del radio del zanco, del porta o del husillo queda material más alto que su cara de abajo.
   Sólo con la fresa derecha (3 ejes y 4.º eje radial); con la fresa inclinada no se revisa. */
function holderStockCheck(moves){
  const out={checked:false,hits:0,depth:0,first:-1,why:{},skipped:0};if(!moves||!moves.length||!S.stock)return out;
  const cyl=S.stock.type==='cyl';if(cyl!==(S.frame!=='top'))return out;
  const B=stockTracker(S.stock);if(!B)return out;const G=B.grid(),H=G.H,nx=G.nx,nv=cyl?G.nt:G.ny,cell=G.cell;
  for(const mv of moves)if(mv.t!=='R'&&!B.aligned(mv.p,mv.a)&&!deLado(mv.a))return out; // con la fresa inclinada en algún corte no se revisa (indexado, 3+2, 5 ejes)
  // rejilla gruesa con la altura máxima de cada bloque de casillas: revisar un disco de 80 mm casilla por casilla sería lentísimo
  const K=4,bx=Math.ceil(nx/K),bv=Math.ceil(nv/K),C=new Float32Array(bx*bv),bs=K*cell;
  const block=(bi,bj)=>{let m=-1e9;const i1=Math.min(nx,(bi+1)*K),j1=Math.min(nv,(bj+1)*K);for(let j=bj*K;j<j1;j++)for(let i=bi*K;i<i1;i++){const h=H[j*nx+i];if(h>m)m=h;}C[bj*bx+bi]=m;};
  for(let bj=0;bj<bv;bj++)for(let bi=0;bi<bx;bi++)block(bi,bj);
  // lo más alto que hay en todo el material (sólo puede bajar al cortar): si la cara de abajo del zanco, del porta o del
  // husillo va por encima de eso, no hay nada que revisar ahí y se ahorra recorrer el disco (casi siempre es así)
  let CMAX=-1e9;for(let q=0;q<C.length;q++)if(C[q]>CMAX)CMAX=C[q];
  const wrap=j=>cyl?((j%bv)+bv)%bv:j;
  // coordenadas de la punta en la rejilla: u a lo largo de X; v es Y (bloque) o el ángulo (cilindro). base = altura de la punta
  const at=p=>cyl?{u:(p[0]-G.x0)/cell,v:Math.atan2(p[1],p[2])/G.dT,base:Math.hypot(p[1],p[2])}:{u:(p[0]-G.x0)/cell,v:(p[1]-G.y0)/cell,base:p[2]};
  const vcell=q=>cyl?G.dT*Math.max(q.base,1):cell; // cuánto mide una casilla en la dirección v (en el cilindro depende del radio)
  const refresh=(q,r)=>{const du=r/cell+1,dv=r/vcell(q)+1;const b0=Math.max(0,Math.floor((q.u-du)/K)),b1=Math.min(bx-1,Math.floor((q.u+du)/K));
    const c0=Math.floor((q.v-dv)/K),c1=Math.floor((q.v+dv)/K);for(let cj=c0;cj<=c1;cj++){if(!cyl&&(cj<0||cj>=bv))continue;const bj=wrap(cj);for(let bi=b0;bi<=b1;bi++)block(bi,bj);}};
  // material dentro de un disco de radio r cuya cara de abajo está a `h0` sobre la punta: cuánto se mete (mm)
  const probe=(q,r,h0)=>{const rr=r-bs*0.75;if(rr<=0)return 0;const hv=vcell({base:q.base+h0}),du=rr/cell,dv=rr/hv;let worst=0;
    const b0=Math.max(0,Math.floor((q.u-du)/K)),b1=Math.min(bx-1,Math.floor((q.u+du)/K)),c0=Math.floor((q.v-dv)/K),c1=Math.floor((q.v+dv)/K);
    for(let cj=c0;cj<=c1;cj++){if(!cyl&&(cj<0||cj>=bv))continue;const bj=wrap(cj),dy=((cj+0.5)*K-q.v)*hv;
      for(let bi=b0;bi<=b1;bi++){const dx=((bi+0.5)*K-q.u)*cell;if(dx*dx+dy*dy>rr*rr)continue;
        let top=C[bj*bx+bi];if(cyl)top*=Math.cos(Math.min(1.4,Math.abs(dy)/Math.max(q.base+h0,1))); // altura medida a lo largo de la fresa
        const pen=top-(q.base+h0);if(pen>worst)worst=pen;}}
    return worst;};
  // lo mismo con la fresa corrida de lado (4 ejes moviendo Y): cada bloque de material se pasa al plano de la fresa
  const probeLado=(p,a,r,h0)=>{const rr=r-bs*0.75;if(rr<=0)return 0;const e=p[1]*a[2]-p[2]*a[1],b=p[1]*a[1]+p[2]*a[2]+h0,th=Math.atan2(a[1],a[2]);if(b<1)return 0;let worst=0;
    const u=(p[0]-G.x0)/cell,du=rr/cell,b0=Math.max(0,Math.floor((u-du)/K)),b1=Math.min(bx-1,Math.floor((u+du)/K)),c0=Math.floor((th+Math.asin(clamp((e-rr)/b,-1,1)))/G.dT/K),c1=Math.floor((th+Math.asin(clamp((e+rr)/b,-1,1)))/G.dT/K);
    for(let cj=c0;cj<=c1;cj++){const bj=wrap(cj),f=(cj+0.5)*K*G.dT-th,sf=Math.sin(f),cf=Math.cos(f);if(cf<0.1)continue;
      for(let bi=b0;bi<=b1;bi++){const top=C[bj*bx+bi],pen=top*cf-b;if(pen<=worst)continue;const dx=((bi+0.5)*K-u)*cell,dy=top*sf-e;if(dx*dx+dy*dy<=rr*rr)worst=pen;}}
    return worst;};
  const m=S.machine||{},spR=(m.spD===undefined?80:+m.spD||0)/2,spL=m.spL===undefined?120:+m.spL||0;const tol=0.3;
  out.checked=true;
  for(let i=1;i<moves.length;i++){const mv=moves[i],pv=moves[i-1];if(mv.shold)delete mv.shold;if(mv.t==='R'||pv.tid!==mv.tid)continue;const tl=toolById(mv.tid);
    const lejos=!cyl||(B.height(mv.p)>=tl.D&&B.height(pv.p)>=tl.D);
    const R=tl.D/2,fl=tl.fluteLen,so=Math.max(tl.stickout,fl),shR=tl.shankD/2,hR=tl.holderD/2,hL=tl.holderLen;
    const parts=[];if(shR>R+0.05&&so>fl+0.01)parts.push(['shank',shR,fl]);parts.push(['holder',hR,so]);if(spR>hR&&spL>0)parts.push(['spindle',spR,so+hL]);
    if(!(lejos&&B.aligned(mv.p,mv.a)&&B.aligned(pv.p,pv.a))){(lejos&&deLado(mv.a)&&deLado(pv.a)?cortaDeLado:cutTiltedSeg)(B,pv.p,pv.a,mv.p,mv.a,tl);refresh(at(pv.p),tl.D*2+4);refresh(at(mv.p),tl.D*2+4);
      if(!lejos||!deLado(mv.a)){out.skipped++;continue;}
      const zt=mv.p[1]*mv.a[1]+mv.p[2]*mv.a[2];let worst=0,who='';for(const [name,r,h0] of parts){if(CMAX-(zt+h0)<=worst)continue;const pen=probeLado(mv.p,mv.a,r,h0);if(pen>worst){worst=pen;who=name;}}
      if(worst>tol){out.hits++;if(out.first<0)out.first=i;if(worst>out.depth)out.depth=worst;out.why[who]=(out.why[who]||0)+1;mv.shold=worst;}
      continue;}
    const n=Math.max(1,Math.ceil(V.dist(pv.p,mv.p)/1));let a=pv.p,worst=0,who='';
    for(let q=1;q<=n;q++){const b=q===n?mv.p:V.lerp(pv.p,mv.p,q/n);B.cutSeg(a,b,tl);const g=at(b);refresh(g,R+cell);a=b;
      for(const [name,r,h0] of parts){if(CMAX-(g.base+h0)<=worst)continue;const pen=probe(g,r,h0);if(pen>worst){worst=pen;who=name;}}}
    if(worst>tol){out.hits++;if(out.first<0)out.first=i;if(worst>out.depth)out.depth=worst;out.why[who]=(out.why[who]||0)+1;mv.shold=worst;}
  }
  return out;
}
/* Lo cortado contra la pieza (3 ejes, bloque, fresa vertical): se corre el programa completo sobre el material y
   se compara lo que queda con la pieza, casilla por casilla.
     gouge  = el programa cortó MÁS ABAJO que la pieza (se la comió): es lo grave.
     excess = material que quedó ARRIBA de la pieza (sobrante: crestas, rincones donde la fresa no cabe).
   Para no dar falsas alarmas en paredes inclinadas, cada casilla se compara con la pieza en ella y en sus
   vecinas: sólo cuenta si se sale del rango de todas. Eso deja pasar mordidas chicas en pendientes (en una de 45° hasta
   más de 1 mm en piezas grandes), así que además se hace la medición fina de aquí abajo. */
/* Medición fina de «cortó de más»: en TODAS las casillas cortadas, qué tan adentro de la pieza quedó el corte, medido a la
   cara más cercana. Se puede porque el simulador corta con la forma real de la fresa y nunca marca material que la fresa
   no tocó. Un trabajo bien calculado da 0.02 mm o menos (medido en piezas reales), de ahí el umbral de 0.05 mm. No cuentan
   las casillas que no se tocaron.
   Va por renglones (j0 a j1) para poder repartir la espera; guarda lo peor de cada cuadro de k × k casillas. */
const MORDIDA_MIN=0.05;
function mideMordidas(F,j0,j1){
  const{G,k,gx,P,fino}=F,M=S.M,H=G.Hx||G.H,nx=G.nx,cyl=G.nt!==undefined,cell=G.cell,Ro=S.stock.r+5,zTop=M.bmax[2]+5;
  for(let j=j0;j<j1;j++){const th=cyl?j*G.dT:0,sy=Math.sin(th),cz=Math.cos(th),y=cyl?0:G.y0+(j+0.5)*cell,h0=(cyl?G.h0[j]:G.h0)-1e-4,fj=j%k===0,rj=Math.floor(j/k)*gx;
    for(let i=0;i<nx;i++){const c=j*nx+i,h=H[c],fila=fj&&i%k===0,ver=h<h0;if(!fila&&!ver)continue;
      const x=G.x0+(i+0.5)*cell,p=cyl?(raycast(M,x,Ro*sy,Ro*cz,0,-sy,-cz,Ro)?Ro-HIT.t:NaN):(raycast(M,x,y,zTop,0,0,-1,1e6)?zTop-HIT.t:NaN),g=rj+Math.floor(i/k);
      if(fila)P[g]=p;const L=p-h;if(!ver||!(L>MORDIDA_MIN)||L<=fino[g])continue; // hacia la cara más cercana siempre hay lo mismo o menos que hacia arriba
      // si el corte atravesó la pieza de lado a lado, lo más adentro está en medio: se miran tres alturas
      const q=p-1e-4,hondo=(cyl?raycast(M,x,q*sy,q*cz,0,-sy,-cz,q):raycast(M,x,y,q,0,0,-1,1e6))?Math.min(L,HIT.t+1e-4):L;
      for(let u=hondo===L?1:3;u>0;u--){const r=p-hondo*(hondo===L?1:u/4),d=cyl?distanciaAPieza(M,x,r*sy,r*cz,L):distanciaAPieza(M,x,y,r,L);if(d>fino[g])fino[g]=d;}}}
}
function preparaMordidas(G){
  const nx=G.nx,nv=G.nt!==undefined?G.nt:G.ny,k=Math.max(1,Math.ceil(Math.sqrt(nx*nv/60000))),gx=Math.floor((nx-1)/k)+1,gy=Math.floor((nv-1)/k)+1;
  return{G,k,gx,gy,nv,P:new Float32Array(gx*gy).fill(NaN),fino:new Float32Array(gx*gy)};
}
/* Repite el programa sobre el material, del movimiento `from` al `to`. Devuelve cuántos tramos fueron con la fresa inclinada. */
function cutReplay(B,moves,from,to){
  const cyl=S.stock.type==='cyl';let tilted=0;
  for(let i=Math.max(1,from);i<Math.min(moves.length,to);i++){const mv=moves[i],pv=moves[i-1];if(mv.t==='R'||pv.tid!==mv.tid)continue;const tl=toolById(mv.tid);
    // camino rápido: fresa derecha. En el cilindro sólo vale lejos del eje de giro; cerca (a menos de un diámetro) la fresa
    // abarca muchos ángulos a la vez y hay que calcularla con su forma verdadera
    const lejos=!cyl||(B.height(mv.p)>=tl.D&&B.height(pv.p)>=tl.D);
    if(lejos&&B.aligned(mv.p,mv.a)&&B.aligned(pv.p,pv.a))B.cutSeg(pv.p,mv.p,tl);
    else if(cyl&&lejos&&deLado(mv.a)&&deLado(pv.a))cortaDeLado(B,pv.p,pv.a,mv.p,mv.a,tl); // 4 ejes moviendo Y
    else{cutTiltedSeg(B,pv.p,pv.a,mv.p,mv.a,tl);tilted++;}} // fresa inclinada (indexado, 3+2, 5 ejes)
  return tilted;
}
const cutCompareReady=()=>!!(S.M&&S.stock&&(S.stock.type==='cyl')===(S.frame!=='top'));
/* `pre` (opcional): {B, tilted} con el material ya cortado por tandas con cutReplay, para no congelar la pantalla. */
function cutCompare(moves,pre){
  const out={checked:false};if(!moves||!moves.length||!S.M||!S.stock)return out;
  const cyl=S.stock.type==='cyl';if(!cutCompareReady())return out;
  const B=pre?pre.B:stockTracker(S.stock);if(!B)return out;
  const tilted=pre?pre.tilted:cutReplay(B,moves,1,moves.length);
  const G=B.grid(),H=G.Hx||G.H,nx=G.nx,cell=G.cell;
  // la pieza en la misma cuadrícula (NaN = ahí no hay pieza): vista desde arriba, o su radio visto desde afuera hacia el eje
  let F=pre&&pre.F;if(!F){F=preparaMordidas(G);mideMordidas(F,0,F.nv);}
  const{k,gx,gy,P,fino}=F;
  const tol=0.2;let n=0,ok=0,gougeMax=0,gougeN=0,excessMax=0;const ex=[];let gougeAt=null;
  const dev=new Float32Array(gx*gy).fill(NaN),alt=new Float32Array(gx*gy); // desviación por casilla (+ sobra, − cortó de más) y altura cortada
  for(let j=0;j<gy;j++)for(let i=0;i<gx;i++)alt[j*gx+i]=H[(j*k)*nx+i*k];
  // en el cilindro el ángulo da la vuelta: la última fila es vecina de la primera
  for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){
    const zp=P[j*gx+i],m=fino[j*gx+i]>MORDIDA_MIN?fino[j*gx+i]:0,orilla=i===0||i===gx-1||(!cyl&&(j===0||j===gy-1));
    if((orilla||Number.isNaN(zp))&&!m)continue;
    let lo=zp,hi=zp,edge=orilla||Number.isNaN(zp);if(!edge)for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const jj=cyl?((j+b)%gy+gy)%gy:j+b;const v=P[jj*gx+i+a];if(Number.isNaN(v)){edge=true;continue;}if(v<lo)lo=v;if(v>hi)hi=v;}
    if(edge&&!m)continue; // orilla de la pieza: al lado no hay nada con qué comparar, y ahí sólo cuenta la medición fina
    const h=H[(j*k)*nx+i*k];
    n++;const g=Math.max(edge?0:lo-h>tol?lo-h:0,m),e=edge?0:h-hi; // cuánto más adentro que la pieza / cuánto por fuera de ella
    if(g>0){gougeN++;if(g>gougeMax){gougeMax=g;gougeAt=cyl?[G.x0+(i*k+0.5)*cell,(j*k)*G.dT*RAD]:[G.x0+(i*k+0.5)*cell,G.y0+(j*k+0.5)*cell];}}
    if(e>0){ex.push(e);if(e>excessMax)excessMax=e;}else ex.push(0);
    if(!g&&e<=tol)ok++;
    dev[j*gx+i]=g?-g:e>tol?e:0;
  }
  if(!n)return out;
  ex.sort((a,b)=>a-b);
  const res={checked:true,cyl,tilted,cells:n,within:ok/n*100,tol,gougeMax,gougePct:gougeN/n*100,gougeAt,excessMax,excessP95:ex[Math.min(ex.length-1,Math.floor(ex.length*0.95))]};
  Object.defineProperty(res,'map',{enumerable:false,value:{cyl,gx,gy,dev,alt,x0:G.x0,y0:G.y0,step:cell*k,off:cell*0.5,dT:cyl?G.dT*k:0}});
  return res;
}
function rapidCheck(moves,st){
  const out={hits:0,first:-1,why:{},stock:rapidStockCheck(moves),suj:0};if(!moves||!S.cloudF||!S.cloudC)return out;
  const m=S.machine,tcp=useTCP();const chks={},partes={},rot=S.frame==='rot'&&S.fixtures.length>1;
  // la nube de puntos lleva la pieza y la sujeción juntas: si lo que toca es el plato o el contrapunto, se dice
  const esSujecion=(t,tl)=>{if(!rot||Math.abs(t.a[0])>0.02)return false;let si=false;contraSujecion(S.fixtures,partes[tl.id]||(partes[tl.id]=partesDeFresa(tl,st.clear||0)),t.p,t.a,(l,q,falta,cabe,cerca)=>{if(cerca)si=true;});return si;};
  for(let i=1;i<moves.length;i++){
    const mv=moves[i],pv=moves[i-1];if(mv.t!=='R'||pv.tid!==mv.tid||mv.kfail||pv.kfail)continue;
    const tl=toolById(mv.tid);const chk=chks[tl.id]||(chks[tl.id]=checker(tl,st));
    const d=Math.max(V.dist(pv.p,mv.p),V.dist(pv.pm,mv.pm));if(d<0.05)continue;
    const n=clamp(Math.ceil(d/Math.max(tl.D*0.5,1)),2,48);let w=0;
    for(let q=1;q<n&&!w;q++){const t=tipOnRapid(pv,mv,q/n,m,tl,tcp);w=chk(t.p,t.a,false);if(w&&esSujecion(t,tl)){w='sujecion';out.suj++;}}
    if(w){out.hits++;out.why[w]=(out.why[w]||0)+1;mv.rhit=w;if(out.first<0)out.first=i;}else if(mv.rhit)delete mv.rhit;
  }
  return out;
}
/* ---------------- Tiempo real de máquina ----------------
   Distancia ÷ avance supone que la máquina va siempre a la velocidad pedida. No es cierto: acelera y frena en cada tramo,
   cada eje tiene su tope y en las esquinas baja la velocidad. Aquí se planea el movimiento como lo hace el control:
   tope de velocidad y de aceleración por eje, velocidad de paso por cada esquina y rampas de aceleración y frenado. */
const DIN_DEF=()=>({vxy:6000,axy:500,vz:3500,az:400,va:4500,aa:450,cv:true,tol:0.05,k:1});
const DIN_LLAVE='hetna_lab_dinamica_v1';
function dinLeer(){const d=DIN_DEF();try{const g=JSON.parse(localStorage.getItem(DIN_LLAVE)||'null');if(g&&typeof g==='object')for(const k of Object.keys(d)){if(k==='cv'){if(typeof g.cv==='boolean')d.cv=g.cv;}else{const v=Number(g[k]);if(Number.isFinite(v)&&v>0)d[k]=v;}}}catch(e){}
  d.vxy=clamp(d.vxy,100,200000);d.vz=clamp(d.vz,50,200000);d.va=clamp(d.va,50,2000000);d.axy=clamp(d.axy,5,50000);d.az=clamp(d.az,5,50000);d.aa=clamp(d.aa,5,500000);d.tol=clamp(d.tol,0.001,5);d.k=clamp(d.k,0.2,5);return d;}
function dinGuardar(d){try{localStorage.setItem(DIN_LLAVE,JSON.stringify(d));}catch(e){}}
/* Lo más que el programa le pide girar a los ejes rotativos: 30 vueltas por minuto, o lo que dé el eje del usuario si
   capturó uno más rápido. Con un eje más lento el programa pide lo mismo de siempre y el control lo frena solo; el
   «tiempo real» ya cuenta con el tope capturado. */
function giroDelPrograma(){const d=S.din||(S.din=dinLeer());return Math.max(GIRO_PEDIDO,d.va);}
/* Tiempo (min) de un tramo de largo s: entra a ve, sale a vx, tope v, aceleración a. Perfil trapecio (o triángulo si no alcanza el tope). */
function tiempoTramo(s,ve,vx,v,a){if(!(s>0))return 0;const vp=Math.max(ve,vx,Math.min(v,Math.sqrt(Math.max(0,(2*a*s+ve*ve+vx*vx)/2))));
  const sAcc=(vp*vp-ve*ve)/(2*a),sDec=(vp*vp-vx*vx)/(2*a),sCru=Math.max(0,s-sAcc-sDec);return(vp-ve)/a+(vp-vx)/a+sCru/Math.max(vp,1e-9);}
/* Planea todos los movimientos. dur0[i] = minutos «de papel» del movimiento i (distancia ÷ avance). Devuelve los minutos reales por movimiento. */
function planearTiempos(moves,dur0,din,paro){
  const n=moves.length,out=new Float64Array(n),L=new Float64Array(n),V=new Float64Array(n),A=new Float64Array(n),U=new Array(n).fill(null);
  const vmax=[din.vxy,din.vxy,din.vz],amax=[din.axy*3600,din.axy*3600,din.az*3600]; // a mm/min²
  for(let i=1;i<n;i++){if(paro[i]||!(dur0[i]>0))continue;const a=moves[i-1],b=moves[i],d=[b.pm[0]-a.pm[0],b.pm[1]-a.pm[1],b.pm[2]-a.pm[2]];
    const nr=b.ang?b.ang.length:0;for(let q=0;q<nr;q++)d.push(b.ang[q]-a.ang[q]);
    const len=Math.hypot(...d);if(!(len>1e-9))continue;let v=len/dur0[i],ac=Infinity;
    for(let c=0;c<d.length;c++){const r=Math.abs(d[c])/len;if(r<1e-9)continue;const vm=c<3?vmax[c]:din.va,am=c<3?amax[c]:din.aa*3600;if(vm/r<v)v=vm/r;if(am/r<ac)ac=am/r;}
    L[i]=len;V[i]=v;A[i]=ac;U[i]=d.map(x=>x/len);}
  // velocidad de paso en cada unión (entre el tramo i y el siguiente con largo)
  const sig=new Int32Array(n).fill(-1);{let nx=-1;for(let i=n-1;i>=1;i--){sig[i]=nx;if(paro[i])nx=-1;else if(L[i]>0)nx=i;if(paro[i]&&L[i]>0){/* no ocurre: los paros no llevan largo */}}}
  const vj=new Float64Array(n); // vj[i] = velocidad al terminar el tramo i
  for(let i=1;i<n;i++){if(!(L[i]>0))continue;const j=sig[i];if(j<0||!din.cv){vj[i]=0;continue;}
    // si entre i y j hay un paro (cambio de fresa), sig ya lo cortó
    let cs=0;const u=U[i],w=U[j],m=Math.max(u.length,w.length);for(let c=0;c<m;c++)cs+=(u[c]||0)*(w[c]||0);
    let v=Math.min(V[i],V[j]);if(cs<0.999999){if(cs<=-0.999999)v=0;else{const s2=Math.sqrt(0.5*(1+cs)); // seno de media esquina (1 = recto, 0 = regreso)
        v=Math.min(v,Math.sqrt(Math.min(A[i],A[j])*din.tol*s2/(1-s2)));}}
    vj[i]=v;}
  // de atrás hacia adelante: que siempre alcance a frenar; de adelante hacia atrás: que alcance a acelerar
  const idx=[];for(let i=1;i<n;i++)if(L[i]>0)idx.push(i);
  for(let q=idx.length-2;q>=0;q--){const i=idx[q],j=idx[q+1];const lim=Math.sqrt(vj[j]*vj[j]+2*A[j]*L[j]);if(vj[i]>lim)vj[i]=lim;}
  let ve=0;for(let q=0;q<idx.length;q++){const i=idx[q];const lim=Math.sqrt(ve*ve+2*A[i]*L[i]);if(vj[i]>lim)vj[i]=lim;out[i]=tiempoTramo(L[i],ve,vj[i],V[i],A[i]);ve=vj[i];}
  for(let i=1;i<n;i++)if(paro[i])out[i]=dur0[i];
  return out;}
function annotateMoves(moves){
  const m=S.machine;let prev=null,jumps=0,cum=0,lenCut=0,limFail=0,changes=0;const tcp=useTCP();
  const fds={};const fdOf=id=>fds[id]||(fds[id]=feedsCalc(toolById(id)));const TOOL_CHANGE_MIN=0.5;
  const dur0=new Float64Array(moves.length),paro=new Uint8Array(moves.length);
  // el mismo tope de giro que usa el posprocesador (antes aquí iba 5 400 y allá 10 800: el tiempo no era el del programa)
  const din=S.din||(S.din=dinLeer()),wGiro=giroDelPrograma();let rotPide=0,rotMax=0;
  const rot=KIN_AXES[m.kin].length;const rng=[[Infinity,-Infinity],[Infinity,-Infinity]];const lin=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
  for(let i=0;i<moves.length;i++){
    const mv=moves[i];let k=kinSolve(m,mv.a,prev);
    if(!k){k={ang:prev?prev.slice():new Array(rot).fill(0),...kinMats(m.kin,prev||new Array(rot).fill(0))};mv.kfail=true;if(mv.t!=='R')limFail++;}
    mv.ang=k.ang;mv.R=k.R;mv.ha=k.ha;
    if(prev&&mv.t==='F'&&rot){for(let q=0;q<rot;q++)if(Math.abs(mv.ang[q]-prev[q])>30){jumps++;mv.jump=true;break;}}
    prev=k.ang;
    for(let q=0;q<rot;q++){rng[q][0]=Math.min(rng[q][0],mv.ang[q]);rng[q][1]=Math.max(rng[q][1],mv.ang[q]);}
    const tl=toolById(mv.tid),fd=fdOf(tl.id);
    mv.pm=linearOut(mv,m,tl,tcp);for(let c=0;c<3;c++){lin[c][0]=Math.min(lin[c][0],mv.pm[c]);lin[c][1]=Math.max(lin[c][1],mv.pm[c]);}
    let dur=0;if(i>0){const pv=moves[i-1];const d=V.dist(pv.p,mv.p);mv.len=d;
      const dAng=rot?Math.max(...mv.ang.map((v,q)=>Math.abs(v-pv.ang[q]))):0;
      if(pv.tid!==mv.tid){changes++;dur=TOOL_CHANGE_MIN;paro[i]=1;} // el cambio de fresa también es tiempo de máquina
      else if(mv.t==='R')dur=Math.max(V.dist(pv.pm,mv.pm)/m.rapid,dAng/wGiro);
      else{const f=mv.t==='P'?fd.plunge:fd.feed;dur=Math.max(d/f,dAng/wGiro);if(mv.t==='F')lenCut+=d;
        if(rot&&dAng>1e-6&&dur>0&&dAng/dur>din.va*1.02){rotPide++;if(dAng/dur>rotMax)rotMax=dAng/dur;}}}
    else mv.len=0;
    dur0[i]=dur;cum+=dur;mv.cum=cum;
  }
  // tiempo real: con aceleración, topes por eje y esquinas; el factor k lo ajusta el usuario con un trabajo cronometrado
  const real=planearTiempos(moves,dur0,din,paro);let cr=0;for(let i=0;i<moves.length;i++){cr+=real[i]*din.k;moves[i].cum=cr;}
  // rotPide: tramos de corte donde el programa pide girar más rápido que el tope capturado del eje (ahí el control lo frena)
  return {jumps,total:cr,totalPapel:cum,totalSinAjuste:din.k?cr/din.k:cr,lenCut,limFail,rng,lin,rot,changes,rotPide,rotMax,rotTope:din.va,rotPedido:wGiro};
}

/* =========================================================
   EL CÁLCULO COMPLETO, SIN PANTALLA
   Arma la trayectoria, resuelve los ejes, calcula el tiempo y hace todas las revisiones. No toca el visor ni los
   paneles: sólo lee S y devuelve el resultado. Así corre igual en un hilo aparte (lab-calculo-hilo.js) que aquí mismo.
   ========================================================= */
async function armarTrabajo(){
  const tl=tool(),st=S.strat,t0=now();let res;nPuntos=0;
  const pausa=async(txt,f)=>{setBusy(txt,f);await tick();if(S.cancelar&&S.cancelable)throw new Error(CANCELADO);};
  // desbaste con otra fresa: cada una calcula su trayectoria con su propia forma
  const rt=st.rough&&st.roughTool&&st.roughTool!==tl.id?S.tools.find(t=>t.id===st.roughTool):null;S.rtool=rt||null;
  // repaso de restos: en 3 ejes y en 4.º eje continuo, con una fresa más delgada que la del acabado
  const dt0=st.detail&&st.detailTool&&(st.kind==='top3'||st.kind==='rot4')?S.tools.find(t=>t.id===st.detailTool):null;const dt=dt0&&dt0.id!==tl.id&&dt0.D<tl.D-1e-6?dt0:null;
  if(st.kind==='top5'||st.kind==='rot5')res=await gen5(tl,st);
  else{const gen=st.kind==='top3'?genTop3:st.kind==='idx4'?genIdx4:st.kind==='pos5'?genPos5:genRot4;
    if(rt){const rr=await gen(rt,st,{roughOnly:true}),rf=await gen(tl,{...st,rough:false});rr.passes.forEach(p=>{p.tid=rt.id;p.lk=p.lk||rr.linkOK;});
      res={...rf,passes:rr.passes.concat(rf.passes),maxDepth:Math.max(rr.maxDepth,rf.maxDepth)};}
    else res=await gen(tl,st,dt?{keepLeft:true}:{});
    /* Repaso de restos: una fresa más chica entra sólo donde la del acabado no cupo. */
    if(dt){const left=res.left||(await gen(tl,{...st,rough:false},{keepLeft:true})).left; // con otra fresa de desbaste, el acabado se midió aparte
      const dso=clamp(st.stepover/tl.D*dt.D,0.08,dt.D*0.5);
      const rd=await gen(dt,{...st,rough:false,stepover:dso,step:Math.min(st.step,dso)},{rest:{left,thr:0.1,dd:dt.D*0.5}});
      rd.passes.forEach(p=>{p.tid=dt.id;if(rd.linkOK)p.lk=rd.linkOK;p.detail=true;});
      res={...res,passes:res.passes.concat(rd.passes),rest:{...rd.rest,tool:dt.id,passes:rd.passes.length},left:null,cierres:(res.cierres||0)+(rd.cierres||0),costado:res.costado||rd.costado||null};}}
  // dos caras: los barrenos de registro van primero y sólo en la cara A
  let registro=null;const dos=st.kind==='top3'?dosOf(st):null;
  if(dos&&dos.reg&&dos.lado==='A'&&res.passes.length){const rg=pasadasDeRegistro(dos);res={...res,passes:rg.passes.concat(res.passes)};registro={pts:rg.pts,tool:rg.tool.id,hondo:rg.hondo,rd:dos.rd};}
  await pausa('Enlazando pasadas y resolviendo ejes de máquina…',0.97);
  const moves=buildMoves(res,st);
  const jobStats=annotateMoves(moves);jobStats.rapid=rapidCheck(moves,st);
  await pausa('Comparando lo cortado contra la pieza…',0.98);
  // por tandas: con la fresa inclinada y muchos movimientos tarda, y así se ve el avance y se puede cancelar
  const B=cutCompareReady()?stockTracker(S.stock):null;let tilted=0,t1=now();
  if(B)for(let q=1;q<moves.length;q+=1500){tilted+=cutReplay(B,moves,q,q+1500);if(now()-t1>120){await pausa('Comparando lo cortado contra la pieza…',0.98+0.015*q/moves.length);t1=now();}}
  let F=null;if(B){F=preparaMordidas(B.grid());for(let j=0;j<F.nv;j+=8){mideMordidas(F,j,Math.min(F.nv,j+8));if(now()-t1>120){await pausa('Midiendo si algo se cortó de más…',0.985+0.008*j/F.nv);t1=now();}}}
  const cmp=cutCompare(moves,B?{B,tilted,F}:undefined);
  await pausa('Revisando el portaherramienta contra el material…',0.995);const hold=holderStockCheck(moves);
  // resumen de la estrategia: lo que usa el informe. Las pasadas ya están en `moves`; aquí sólo cuántos puntos chocan
  const resumen={unreachedPct:res.unreachedPct,maxDepth:res.maxDepth,cierres:res.cierres||0,costado:res.costado||null,stats5:res.stats5||null,choques:res.passes.reduce((a,p)=>a+p.pts.filter(q=>q.st>=2).length,0)};
  if(st.kind==='rot4'||st.kind==='idx4')resumen.suj=sujecionCheck(res.passes,st);
  if(res.rest){const r={};for(const k in res.rest){const v=res.rest[k];if(typeof v==='number'||typeof v==='string'||typeof v==='boolean')r[k]=v;}resumen.rest=r;}
  const G=B&&dos&&S.dosInfo&&S.stock.type==='box'?B.grid():null; // dos caras: el material que dejó esta cara, para armar la pieza completa
  return {moves,res:resumen,jobStats,cmp,mapa:cmp.map||null,hold,registro,rtool:rt?rt.id:0,dosInfo:S.dosInfo||null,rejilla:G,kind:st.kind,toolId:tl.id,ms:now()-t0,puntos:nPuntos};
}
/* Todo lo que el cálculo lee de S. `pieza` es lo pesado (malla y nubes de puntos): al hilo se manda sólo cuando cambia. */
function datosDelCalculo(){return {strat:S.strat,machine:S.machine,tools:S.tools,toolId:S.toolId,feeds:S.feeds,post:S.post,zero:S.zero,stk:S.stk,sup:S.sup,din:S.din||(S.din=dinLeer()),stock:S.stock,frame:S.frame,fixtures:S.fixtures,dosInfo:S.dosInfo||null,cloudSpacing:S.cloudSpacing,cloudN:S.cloudN};}
function piezaDelCalculo(){return {M:S.M,cloudF:S.cloudF,cloudC:S.cloudC};}
/* Huella de los parámetros que cambian el resultado. Se compara al empezar y al terminar: si el usuario movió algo a
   medio cálculo, el resultado NO se da por bueno (antes salía «Trayectoria lista» con los valores viejos). */
function firmaDelCalculo(){const st=S.strat,ids=[S.toolId,st.rough?st.roughTool:0,st.detail?st.detailTool:0];
  return JSON.stringify([st,S.machine,ids.map(id=>S.tools.find(t=>t.id===id)||0),S.feeds,S.post.ctrl,S.stk,S.sup,S.din]);}
