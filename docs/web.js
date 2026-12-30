/* Version web (iPhone) : remplace les fonctions Android par leurs équivalents du navigateur. */
(function(){
const msg=()=>document.getElementById('att-msg');

/* ---------- scan : photo puis lecture du texte sur le téléphone (Tesseract) ---------- */
const TESSERACT='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let lecteur=null;
function charger(src){
 return new Promise((ok,ko)=>{const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=()=>{s.remove(); ko(new Error('réseau'));}; document.head.appendChild(s);});
}
async function lire(fichier){
 msg().textContent='Lecture en cours… (la première fois, comptez une minute)';
 try{
  const url=URL.createObjectURL(fichier), img=new Image(); img.src=url; await img.decode();
  const k=Math.min(1,2000/Math.max(img.width,img.height)), c=document.createElement('canvas');
  c.width=img.width*k; c.height=img.height*k; c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(url);
  if(!window.Tesseract) await charger(TESSERACT);
  if(!lecteur) lecteur=await Tesseract.createWorker('fra');
  const {data}=await lecteur.recognize(c);
  window.received(data.lines.map(l=>({t:l.text.trim(),x:l.bbox.x0,y:l.bbox.y0,r:l.bbox.x1,b:l.bbox.y1})).filter(l=>l.t));
 }catch(e){
  msg().textContent='Lecture impossible (vérifiez la connexion) : réessayez ou saisissez à la main.';
 }
}
function scan(){
 const i=document.createElement('input'); i.type='file'; i.accept='image/*'; i.capture='environment';
 i.onchange=()=>{ if(i.files[0]) lire(i.files[0]); };
 i.click();
}

/* ---------- PDF : mêmes blocs et mêmes positions que sur Android (points, A4) ---------- */
const L=595, H=842, M=45, ECH=200/72, MARINE='#0d3b4c', OR='#d8a42f';
const images={};
function image(src){
 return images[src]||(images[src]=new Promise((ok,ko)=>{const i=new Image(); i.onload=()=>ok(i); i.onerror=()=>{delete images[src]; ko(new Error(src));}; i.src=src;}));
}
const police=(taille,gras,italique,famille='Helvetica, Arial, sans-serif')=>`${italique?'italic ':''}${gras?'bold ':''}${taille}px ${famille}`;
/* texte avec <b>, <i>, <br> et <font color>, coupé en lignes puis éventuellement justifié */
function texte(c,html,x,y,taille,largeur,align,style={}){
 const lignes=[[]]; let largeurLigne=0;
 const boite=document.createElement('template'); boite.innerHTML=html;
 (function parcourir(noeud,s){
  for(const n of noeud.childNodes){
   if(n.nodeType===3){
    for(const mot of n.textContent.split(/(\s+)/)){
     if(!mot) continue;
     const espace=/^\s+$/.test(mot), t=espace?' ':mot, ligne=lignes[lignes.length-1];
     c.font=police(taille,s.gras,s.italique);
     const w=c.measureText(t).width;
     if(!espace && largeurLigne+w>largeur && ligne.length){ligne.coupee=true; lignes.push([]); largeurLigne=0;}
     if(espace && !lignes[lignes.length-1].length) continue;
     lignes[lignes.length-1].push({t,w,espace,...s}); largeurLigne+=w;
    }
   }else if(n.nodeName==='BR'){lignes.push([]); largeurLigne=0;}
   else parcourir(n,{gras:s.gras||n.nodeName==='B',italique:s.italique||n.nodeName==='I',couleur:n.getAttribute('color')||s.couleur});
  }
 })(boite.content,{gras:false,italique:false,couleur:'#000',...style});
 const pas=taille*1.22;
 lignes.forEach((ligne,i)=>{
  while(ligne.length && ligne[ligne.length-1].espace) ligne.pop();
  const total=ligne.reduce((a,m)=>a+m.w,0), trous=ligne.filter(m=>m.espace).length;
  const plus=align==='left'&&ligne.coupee&&largeur>300&&trous?(largeur-total)/trous:0;
  let px=x+(align==='center'?(largeur-total)/2:align==='right'?largeur-total:0);
  for(const m of ligne){
   c.font=police(taille,m.gras,m.italique); c.fillStyle=m.couleur;
   c.fillText(m.t,px,y+i*pas+taille*0.92); px+=m.w+(m.espace?plus:0);
  }
 });
 return lignes.length*pas;
}
function ajuste(c,t,taille,max,famille,italique){
 c.font=police(taille,false,italique,famille);
 const w=c.measureText(t).width;
 if(w>max) c.font=police(taille*max/w,false,italique,famille);
}
async function dessiner(blocs){
 const pages=[]; let c, y;
 const nouvelle=()=>{
  const toile=document.createElement('canvas'); toile.width=Math.round(L*ECH); toile.height=Math.round(H*ECH);
  c=toile.getContext('2d'); c.fillStyle='#fff'; c.fillRect(0,0,toile.width,toile.height); c.scale(ECH,ECH);
  pages.push(toile); y=34;
 };
 nouvelle();
 const w=L-2*M;
 for(const b of blocs){
  c.textAlign='left';
  if(b.t==='page') nouvelle();
  else if(b.t==='fond') c.drawImage(await image(b.img),0,0,L,H);
  else if(b.t==='txt'){
   if(b.fond||b.blanc){c.fillStyle=b.blanc?'#fff':'#fbfaf5'; c.fillRect(b.x+1,b.y+1,b.w-2,b.h-2);}
   ajuste(c,b.v,b.it?14:10.5,b.w-6,b.it?'Georgia, serif':undefined,b.it);
   c.fillStyle=MARINE; c.textBaseline='middle'; c.fillText(b.v,b.x+3,b.y+b.h/2); c.textBaseline='alphabetic';
  }else if(b.t==='coche'){
   c.fillStyle=c.strokeStyle='#000'; c.lineWidth=1.3; c.beginPath();
   if(b.c==='rond'){c.arc(b.x+b.w/2,b.y+b.w/2,b.w*0.3,0,7); c.fill();}
   else{c.moveTo(b.x+1,b.y+1); c.lineTo(b.x+b.w-1,b.y+b.w-1); c.moveTo(b.x+b.w-1,b.y+1); c.lineTo(b.x+1,b.y+b.w-1); c.stroke();}
  }else if(b.t==='logo'){
   const logo=await image('logo.png'), h=46, lw=h*logo.width/logo.height;
   c.drawImage(logo,(L-lw)/2,y,lw,h); y+=h+10;
  }else if(b.t==='serie') texte(c,b.h,L-M-200,24,9.5,200,'right');
  else if(b.t==='titre'){
   y+=texte(c,b.h,M,y,11.5,w,'center',{gras:true,couleur:MARINE})+14;
   c.fillStyle=OR; c.fillRect(L/2-60,y-7.75,120,1.5);
  }else if(b.t==='li'){
   texte(c,'•',M+12,y,10.5,10,'left');
   y+=texte(c,b.h,M+26,y,10.5,w-26,'left')+2;
  }else if(b.t==='box'){
   c.strokeStyle='#000'; c.lineWidth=0.8; c.strokeRect(M,y,125,36);
   if(b.n){ajuste(c,b.n,13,117,'Georgia, serif',true); c.fillStyle=MARINE; c.textAlign='center'; c.fillText(b.n,M+62.5,y+22);}
   y+=44;
  }else if(b.t==='sign'){
   y+=6;
   texte(c,'Signature du président :',M+20,y,10.5,200,'left');
   texte(c,'Signature du donateur :',350,y,10.5,200,'left');
   if(b.a) texte(c,b.a,M+20,y+18,14,200,'left',{gras:true,italique:true});
   if(b.d) texte(c,b.d.replace(/&/g,'&amp;').replace(/</g,'&lt;'),350,y+18,14,200,'left',{italique:true});
   y+=60;
  }else if(b.t==='pied'){
   const bas=Math.max(H-30,y+48);
   texte(c,b.g,M,bas-11,8.5,220,'left');
   texte(c,b.d,L-M-220,bas-44,9,220,'center',{gras:true});
  }else{ y+=4; y+=texte(c,b.h,M,y,10.5,w,'left')+4; }
 }
 return pages;
}
/* fichier PDF minimal : une image JPEG par page */
function pdf(toiles,nom){
 const morceaux=[], positions=[]; let longueur=0;
 const ajouter=d=>{const u=typeof d==='string'?Uint8Array.from(d,x=>x.charCodeAt(0)):d; morceaux.push(u); longueur+=u.length;};
 const objet=(n,dico,flux)=>{
  positions[n]=longueur; ajouter(`${n} 0 obj\n${dico}\n`);
  if(flux){ajouter('stream\n'); ajouter(flux); ajouter('\nendstream\n');}
  ajouter('endobj\n');
 };
 ajouter('%PDF-1.4\n');
 objet(1,'<</Type/Catalog/Pages 2 0 R>>');
 objet(2,`<</Type/Pages/Count ${toiles.length}/Kids[${toiles.map((_,i)=>(3+3*i)+' 0 R').join(' ')}]>>`);
 toiles.forEach((t,i)=>{
  const n=3+3*i, jpeg=Uint8Array.from(atob(t.toDataURL('image/jpeg',0.9).split(',')[1]),x=>x.charCodeAt(0));
  const trace=`q ${L} 0 0 ${H} 0 0 cm /I Do Q`;
  objet(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${H}]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);
  objet(n+1,`<</Length ${trace.length}>>`,trace);
  objet(n+2,`<</Type/XObject/Subtype/Image/Width ${t.width}/Height ${t.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>`,jpeg);
 });
 const table=longueur;
 ajouter(`xref\n0 ${positions.length}\n0000000000 65535 f \n`+positions.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join(''));
 ajouter(`trailer\n<</Size ${positions.length}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`);
 return new File(morceaux,nom,{type:'application/pdf'});
}
const fabriquer=async(json,nom)=>pdf(await dessiner(JSON.parse(json)),nom);

/* ---------- panneau d'envoi : chaque partage doit partir d'un appui ---------- */
function panneau(titre){
 document.getElementById('web-panneau')?.remove();
 const fond=document.createElement('div'); fond.id='web-panneau';
 fond.innerHTML='<div><h3></h3><p></p></div>';
 fond.querySelector('h3').textContent=titre;
 document.getElementById('att-app').appendChild(fond);
 const zone=fond.firstChild, info=zone.querySelector('p');
 return {
  info:t=>info.textContent=t,
  bouton(t,action,classe=''){const b=document.createElement('button'); b.type='button'; b.textContent=t; b.className=classe; b.onclick=()=>action(b); zone.appendChild(b); return b;},
  champ(t,valeur){const i=document.createElement('input'); i.placeholder=t; i.value=valeur; zone.appendChild(i); return i;},
  fermer:()=>fond.remove()
 };
}
async function partager(fichier,p){
 if(navigator.canShare&&navigator.canShare({files:[fichier]})){
  try{ await navigator.share({files:[fichier]}); }catch(e){ if(e.name!=='AbortError') p.info('Partage impossible : '+e.message); }
  return;
 }
 const a=document.createElement('a'); a.href=URL.createObjectURL(fichier); a.download=fichier.name; a.click();
}
async function download(json,nom){
 const p=panneau('PDF'); p.info('Préparation…');
 try{
  const fichier=await fabriquer(json,nom);
  p.info(nom);
  p.bouton('Enregistrer ou partager',()=>partager(fichier,p));
 }catch(e){ p.info('Impossible de créer le PDF'); }
 p.bouton('Fermer',p.fermer,'clair');
}

const reglage={get(k){try{return localStorage.getItem(k)||'';}catch(e){return '';}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
/* Lien de réglage : « …/#r=… » contient l'adresse et la clé. La partie après # n'est pas transmise au serveur du site. */
const lienReglage=()=>location.origin+location.pathname+'#r='+btoa(unescape(encodeURIComponent(JSON.stringify([reglage.get('drive-adresse'),reglage.get('drive-cle')])))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function appliquer(texte){
 const code=(String(texte).match(/#r=([\w-]+)/)||[])[1];
 if(!code) return false;
 try{
  const [adresse,cle]=JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g,'+').replace(/_/g,'/')))));
  if(!String(adresse).startsWith('https://script.google.com/')||!cle) return false;
  reglage.set('drive-adresse',adresse); reglage.set('drive-cle',cle); return true;
 }catch(e){ return false; }
}
function partagerReglage(){
 const p=panneau('Régler un autre téléphone');
 p.info('Envoyez ce lien en privé, seulement à un bénévole de confiance : il permet de déposer des fichiers dans votre Drive.');
 p.bouton('Envoyer le lien',async()=>{
  const lien=lienReglage();
  try{
   if(navigator.share) await navigator.share({text:'Attestation ACIR, touchez ce lien une fois pour régler votre téléphone : '+lien});
   else{ await navigator.clipboard.writeText(lien); p.info('Lien copié.'); }
  }catch(e){ if(e.name!=='AbortError') p.info('Partage impossible : '+e.message); }
 });
 p.bouton('Fermer',p.fermer,'clair');
}
function reglerDrive(retour){
 const p=panneau('Réglage Google Drive');
 p.info('Collez le lien de réglage reçu dans le premier champ, puis « Enregistrer ».');
 const adresse=p.champ('Lien de réglage ou adresse du script',reglage.get('drive-adresse'));
 const cle=p.champ('Clé (inutile avec un lien)',reglage.get('drive-cle'));
 p.bouton('Enregistrer',()=>{
  if(!appliquer(adresse.value)){reglage.set('drive-adresse',adresse.value.trim()); reglage.set('drive-cle',cle.value.trim());}
  retour();
 });
 if(reglage.get('drive-cle')) p.bouton('Régler un autre téléphone',partagerReglage,'clair');
 p.bouton('Retour',retour,'clair');
}
/* à l'ouverture : le lien du bénévole règle le téléphone sans rien afficher et reste dans l'adresse,
   pour que l'icône de l'écran d'accueil le conserve. « …/#reglage » est réservé au responsable. */
function ouverture(){
 if(location.hash==='#reglage'){
  reglerDrive(()=>document.getElementById('web-panneau').remove());
  history.replaceState(null,'',location.pathname);
 }else appliquer(location.hash);
}
window.addEventListener('DOMContentLoaded',ouverture);
window.addEventListener('hashchange',ouverture);const base64=fichier=>new Promise((ok,ko)=>{const r=new FileReader(); r.onload=()=>ok(r.result.split(',')[1]); r.onerror=ko; r.readAsDataURL(fichier);});
/* les deux exemplaires en une fois ; le script répond « OK <lien du donateur> » */
async function deposer(asso,don){
 const r=await fetch(reglage.get('drive-adresse'),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
  body:JSON.stringify({cle:reglage.get('drive-cle'),nom:asso.name,pdf:await base64(asso),donNom:don.name,donPdf:await base64(don)})});
 return (await r.text()).trim();
}async function envoyer(donateur,association,nom,numero,contact){
 const attente=panneau('Préparation des documents…');
 let don,asso;
 try{
  don=await fabriquer(donateur,nom+'.pdf');
  asso=await fabriquer(association,nom+' - association.pdf');
 }catch(e){ attente.info('Impossible de créer le PDF'); attente.bouton('Fermer',attente.fermer,'clair'); return; }

 /* Drive part tout seul ; puis un appui ouvre la discussion du donateur, message et lien déjà écrits. */
 async function drive(){
  if(!reglage.get('drive-adresse').startsWith('https://script.google.com/')||!reglage.get('drive-cle')){
   const r=panneau('Téléphone pas encore prêt');
   r.info('Fermez, puis ouvrez le lien envoyé par le responsable.');
   r.bouton('Fermer',r.fermer,'clair');
   return;
  }
  const p=panneau('Préparation de l’envoi…');
  let reponse;
  try{ reponse=await deposer(asso,don); }catch(e){ reponse='Pas de connexion ou adresse incorrecte'; }
  const lien=(reponse.match(/^OK (https:\/\/\S+)$/)||[])[1];
  if(lien) return whatsapp(lien);
  const q=panneau('Envoi non effectué');
  q.info(reponse==='OK'?'Le script Google Drive est l’ancienne version : mettez-le à jour.'
   :reponse.startsWith('<')?'Le script refuse l’accès : vérifiez son déploiement':reponse);
  q.bouton('Réessayer',drive);
  if(reponse==='Clé refusée') q.info('Demandez un nouveau lien au responsable.');
  q.bouton('Annuler',q.fermer,'clair');
 }
 function whatsapp(lien){
  const p=panneau('Envoyer à '+contact);
  p.info('WhatsApp s’ouvre avec le message : touchez la flèche d’envoi, puis revenez ici.');
  const envoi=p.bouton('Envoyer sur WhatsApp',()=>{
   window.open('https://wa.me/'+numero+'?text='+encodeURIComponent('Assalamou alaykoum '+contact+', voici votre document ACIR : '+lien),'_blank');
   envoi.textContent='Renvoyer'; envoi.className='clair'; fini.hidden=false;
  });
  const fini=p.bouton('Terminé, nouveau donateur',()=>{p.fermer(); window.envoiTermine();},'or');
  fini.hidden=true;
  p.bouton('Annuler',p.fermer,'clair');
 }
 attente.fermer(); drive();
}
window.Android={scan,download,envoyer};
})();
