/* Fiches « parrainage d'un lot » et « souscription des familles » :
   saisie à l'écran puis remplissage des formulaires d'origine (images des PDF, positions des champs en points). */
(function(){
const form=document.getElementById('att-form'), choix=document.getElementById('att-doc');
const f=n=>form.elements[n];
const LOTS=['Alarme incendie','Alarme anti-intrusion','Vidéosurveillance','Extincteurs / signalétique','Escaliers','Garde-corps vitré','Isolation extérieure','Châssis vitrés coupe-feu','Moucharabiehs','Sonorisation','Menuiseries intérieures','Bureau d’études fluides','Carrelage et faïence','Tapis de prière','Luminaires / LED / BAES','Peinture','Presto et douchettes','Quincaillerie des portes'];
const num2=i=>String(i+1).padStart(2,'0');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nb=v=>{const n=parseFloat(String(v).replace(/\s/g,'').replace(',','.')); return isFinite(n)?n:0;};
const eur=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+,)/g,' ');
const frDate=s=>s?s.split('-').reverse().join('/'):'';
function today(){const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10);}
/* même jour les mois suivants (31 janvier -> 28 ou 29 février) */
function plusMois(iso,n){
 if(!iso) return '';
 const [a,m,j]=iso.split('-').map(Number);
 const dernier=new Date(Date.UTC(a,m-1+n+1,0)).getUTCDate();
 return new Date(Date.UTC(a,m-1+n,Math.min(j,dernier))).toISOString().slice(0,10);
}
/* partage au centime près, le reste sur le dernier versement */
function parts(total,n){
 const c=Math.round(total*100), q=Math.floor(c/n);
 return Array.from({length:n},(_,i)=>(i<n-1?q:c-q*(n-1))/100);
}

/* ---------- écran ---------- */
const champ=(nom,titre,attrs='')=>`<label><span>${titre}</span><input name="${nom}" ${attrs}></label>`;
const liste=(nom,titre,options)=>`<label><span>${titre}</span><select name="${nom}">${options.map(o=>`<option>${o}</option>`).join('')}</select></label>`;
const coche=(nom,titre)=>`<label class="coche"><input type="checkbox" name="${nom}"><em>${titre}</em></label>`;
const montant=(nom,titre,attrs='')=>champ(nom,titre,`type="number" inputmode="decimal" min="0" step="0.01" ${attrs}`);
const ligne=(...c)=>`<div class="ligne">${c.join('')}</div>`;
const carte=(doc,classe,titre,contenu)=>`<section class="card ${classe}" data-doc="${doc}"><h2>${titre}</h2>${contenu}</section>`;
const MODES_P=['Virement','En ligne / CB','Chèque','Espèces'];
const MODES_F=['CB sur place','CB en ligne','Virement','Chèque','Espèces'];

const [donateur,contribution,temoins]=form.querySelectorAll('.card');
contribution.dataset.doc=temoins.dataset.doc='att';
const bloc=(doc,html)=>`<div data-doc="${doc}">${html}</div>`;
donateur.insertAdjacentHTML('beforeend',
 bloc('fam',champ('autre','Autre représentant de la famille (facultatif)'))+
 bloc('parr fam',champ('adresse','Adresse complète','autocomplete="off"')+
  ligne(champ('cp','Code postal','inputmode="numeric" maxlength="5"'),champ('ville','Ville')))+
 bloc('parr',champ('groupe','Famille / groupe / entreprise (facultatif)'))+
 bloc('fam',champ('tel2','Autre téléphone (facultatif)','type="tel"')));

form.querySelector('button[type=submit]').insertAdjacentHTML('beforebegin',
 carte('parr','','Lot(s) à parrainer',
  `<div class="lots">${LOTS.map((l,i)=>coche('lot'+i,num2(i)+' '+l)).join('')}</div><p class="info" id="att-info"></p><div id="att-lignes"></div>`)+
 carte('parr','or','Montant et règlement',
  montant('p_total','Total souscrit (€)')+coche('p_libre','Don libre, sans affectation à un lot')+
  ligne(liste('p_fois','Versement',['1 fois','Plusieurs fois']),liste('p_mode','Mode de paiement',['',...MODES_P]))+
  `<div id="att-plusieurs">`+ligne(champ('p_nb','Nombre','type="number" inputmode="numeric" min="2" max="60"'),montant('p_echeance','Montant de chacun (€)'))+
  ligne(champ('p_premier','Premier versement le','type="date"'),liste('p_freq','Fréquence',['Mensuel','Hebdomadaire','Trimestriel']))+
  champ('p_dates','Dates des versements')+
  `</div>`+
  champ('p_date','Fait le','type="date"')+coche('p_anonyme','Ne pas publier mon nom'))+
 carte('parr','nuit','Réservé à l’ACIR',
  ligne(champ('p_fiche','Fiche n°','readonly tabindex="-1"'),montant('p_recu','Reçu ce jour (€)'))+champ('p_benevole','Bénévole'))+
 carte('fam','or','Souscription et versements',
  montant('s_total','Montant total souscrit (€)')+
  ligne(`<label><span>Formule</span><select name="s_fois">${[1,2,3,4,5].map(n=>`<option value="${n}">${n} fois</option>`).join('')}</select></label>`,liste('s_mode','Mode de paiement',['',...MODES_F]))+
  champ('s_premier','Date du premier versement','type="date"')+coche('s_encaisse','Premier versement encaissé aujourd’hui'))+
 carte('fam','','Échéancier',
  `<div id="att-echeances"></div>`+ligne(champ('s_deja','Déjà versé (€)','readonly tabindex="-1"'),champ('s_reste','Reste à verser (€)','readonly tabindex="-1"'))+coche('s_copie','Copie remise au donateur'))+
 carte('fam','nuit','Confirmation',
  ligne(champ('s_lieu','Fait à'),champ('s_date','Le','type="date"'))+champ('s_numero','N° de souscription','readonly tabindex="-1"')+
  champ('s_collecteur','Nom et prénom du bénévole / collecteur')+champ('s_signature','Signature du bénévole / collecteur')+coche('s_anonyme','Ne pas publier mon nom')));

const lignes=document.getElementById('att-lignes'), echeances=document.getElementById('att-echeances');
const choisis=()=>LOTS.map((_,i)=>i).filter(i=>f('lot'+i).checked);

/* une ligne du tableau par lot coché, saisie conservée */
function majLignes(){
 const gardes={};
 for(const d of lignes.children) gardes[d.dataset.lot]=d;
 lignes.textContent='';
 for(const i of choisis()){
  let d=gardes[i];
  if(!d){
   d=document.createElement('div'); d.className='rang'; d.dataset.lot=i;
   d.innerHTML=`<b>Lot ${num2(i)}</b>`+champ('des'+i,'Désignation / élément choisi')+champ('qte'+i,'Quantité / part / unité')+
    ligne(montant('pu'+i,'Prix unitaire (€)'),montant('mt'+i,'Montant (€)'));
   d.querySelector('input').value=LOTS[i];
  }
  lignes.appendChild(d);
 }
 majTotal();
}
/* dates des versements : toutes si elles tiennent dans la case, sinon la période */
function dates(){
 const n=Math.min(60,Math.floor(nb(f('p_nb').value))), debut=f('p_premier').value;
 if(!debut||n<1) return '';
 const pas={Hebdomadaire:i=>{const d=new Date(debut+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+7*i); return d.toISOString().slice(0,10);},
  Trimestriel:i=>plusMois(debut,3*i), Mensuel:i=>plusMois(debut,i)}[f('p_freq').value];
 const l=Array.from({length:n},(_,i)=>frDate(pas(i)));
 return n<=3?l.join(', '):`du ${l[0]} au ${l[n-1]}`;
}
function majTotal(){
 if(!f('p_dates').dataset.saisi) f('p_dates').value=dates();
 let total=0;
 for(const i of choisis()){
  const q=nb(f('qte'+i).value), pu=nb(f('pu'+i).value), mt=f('mt'+i);
  if(!mt.dataset.saisi) mt.value=q&&pu?(q*pu).toFixed(2):(pu||'');
  total+=nb(mt.value);
 }
 const t=f('p_total');
 if(!t.dataset.saisi) t.value=total?total.toFixed(2):'';
 const e=f('p_echeance'), n=nb(f('p_nb').value);
 if(!e.dataset.saisi) e.value=n&&nb(t.value)?(nb(t.value)/n).toFixed(2):'';
 document.getElementById('att-plusieurs').hidden=f('p_fois').selectedIndex!==1;
}

/* échéancier : date, montant et mode calculés, encaissement et référence conservés */
function majEcheances(){
 const n=+f('s_fois').value, total=nb(f('s_total').value), p=parts(total,n);
 while(echeances.children.length>n) echeances.lastElementChild.remove();
 while(echeances.children.length<n){
  const i=echeances.children.length, d=document.createElement('div'); d.className='rang';
  d.innerHTML=`<b>Versement ${i+1}</b>`+ligne(champ('ed'+i,'Date prévue','type="date"'),montant('em'+i,'Montant (€)'))+
   ligne(liste('eo'+i,'Mode',['',...MODES_F]),champ('ee'+i,'Encaissé le','type="date"'))+champ('er'+i,'Référence / reçu n°');
  echeances.appendChild(d);
 }
 for(let i=0;i<n;i++){
  f('ed'+i).value=plusMois(f('s_premier').value,i);
  f('em'+i).value=p[i].toFixed(2);
  f('eo'+i).value=f('s_mode').value;
 }
 f('ee0').value=f('s_encaisse').checked?today():'';
 majSolde();
}
function majSolde(){
 let deja=0;
 for(let i=0;i<echeances.children.length;i++) if(f('ee'+i).value) deja+=nb(f('em'+i).value);
 f('s_deja').value=eur(deja);
 f('s_reste').value=eur(Math.max(0,nb(f('s_total').value)-deja));
}

/* numéro tiré au hasard, jamais redonné sur ce téléphone (sans 0/O ni 1/I, faciles à confondre) */
function numero(prefixe){
 const lettres='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
 const deja=memoire.get('numeros').split(',');
 let n;
 do n=prefixe+'-'+Array.from(crypto.getRandomValues(new Uint8Array(6)),o=>lettres[o%32]).join('');
 while(deja.includes(n));
 memoire.set('numeros',[...deja,n].filter(Boolean).join(','));
 return n;
}
const TEMOINS=['Ahmed BOUZAZI','Aziz Boukarfada'], BENEVOLE='Ahmed BOUZAZI';

/* valeurs par défaut */
const memoire={get(k){try{return localStorage.getItem(k)||'';}catch(e){return '';}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
function reinit(){
 for(const i of form.querySelectorAll('[data-saisi]')) delete i.dataset.saisi;
 lignes.textContent=''; echeances.textContent='';
 document.getElementById('att-info').textContent='';
 f('p_date').value=f('s_date').value=f('s_premier').value=today();
 f('p_freq').value='Mensuel'; f('p_nb').value='2';
 f('s_total').value='550'; f('s_lieu').value='Romans-sur-Isère';
 f('p_benevole').value=f('s_collecteur').value=memoire.get('benevole')||BENEVOLE;
 f('serie').value=numero('A'); f('p_fiche').value=numero('P'); f('s_numero').value=numero('F');
 f('t1').value=TEMOINS[0]; f('t2').value=TEMOINS[1];
 f('s_signature').value=f('s_collecteur').value;
 majLignes(); majEcheances(); montrer();
}
/* n'affiche (et ne vérifie) que les champs du document choisi */
function montrer(){
 const d=choix.value;
 /* bénévole vide : la valeur par défaut revient */
 for(const n of ['p_benevole','s_collecteur']) if(!f(n).value.trim()) f(n).value=BENEVOLE;
 if(!f('s_signature').value.trim()) f('s_signature').value=f('s_collecteur').value;
 for(const el of form.querySelectorAll('[data-doc]')){
  el.hidden=!el.dataset.doc.split(' ').includes(d);
  for(const i of el.querySelectorAll('input,select')) i.disabled=el.hidden;
 }
 document.querySelector('#att-app header p').textContent={att:'Attestation de participation financière',parr:'Souscription / parrainage d’un lot',fam:'Souscription des familles · 550 €'}[d];
}

form.addEventListener('input',ev=>{
 const n=ev.target.name||'';
 if(/^lot\d/.test(n)){
  const info=document.getElementById('att-info'); info.textContent='';
  if(choisis().length>3){ev.target.checked=false; info.textContent='3 lots maximum par fiche (3 lignes au tableau).';}
  return majLignes();
 }
 /* un montant tapé à la main n'est plus recalculé ; vidé, il redevient automatique */
 if(/^(mt\d|p_total|p_echeance|p_dates)/.test(n)) ev.target.value?ev.target.dataset.saisi='1':delete ev.target.dataset.saisi;
 if(/^(mt|qte|pu|p_)/.test(n)) majTotal();
 if(/^(s_total|s_fois|s_mode|s_premier|s_encaisse)$/.test(n)) majEcheances();
 if(/^e[em]\d/.test(n)) majSolde();
 if(n==='cp'&&!f('ville').value){const v={26100:'Romans-sur-Isère',26300:'Bourg-de-Péage'}[ev.target.value]; if(v) f('ville').value=v;}
 if(/benevole|collecteur/.test(n)) memoire.set('benevole',ev.target.value);
 /* la signature reprend le nom tant qu'elle n'a pas été modifiée */
 if(n==='s_signature') ev.target.value?ev.target.dataset.saisi='1':delete ev.target.dataset.saisi;
 if(n==='s_collecteur'&&!f('s_signature').dataset.saisi) f('s_signature').value=ev.target.value;
});
choix.addEventListener('change',montrer);

/* ---------- remplissage des formulaires (positions en points, page A4) ---------- */
const pages=d=>d==='parr'?['parrainage1.jpg','parrainage2.jpg']:['famille1.jpg','famille2.jpg'];
function contenu(d){
 const out=[], v=n=>f(n).value.trim();
 const texte=(x,y,w,h,t,plus)=>{ if(t) out.push({x,y,w,h,v:String(t),...plus}); };
 const croix=(x,y,c,oui,rond)=>{ if(oui) out.push({x:rond?x-2.3:x,y:rond?y+2.5:y,w:c,h:c,c:rond?'rond':'croix'}); };
 const somme=n=>v(n)?eur(nb(v(n))):'';
 if(d==='parr'){
  [['nom',28,192,252],['prenom',292,192,275],['adresse',28,230,539],['cp',28,268,73],['ville',111,268,176],['tel',300,268,267],['email',28,306,300],['groupe',340,306,227]]
   .forEach(([n,x,y,w])=>texte(x,y,w,19,v(n)));
  const lots=choisis();
  for(const i of lots) croix([31,210.8,390.5][i%3],376+23*Math.floor(i/3),8,true);
  lots.forEach((i,r)=>{const y=533+23*r;
   texte(29,y,39,20,num2(i)); texte(71,y,172,20,v('des'+i)); texte(246,y,105,20,v('qte'+i));
   texte(354,y,90,20,somme('pu'+i)); texte(447,y,118,20,somme('mt'+i));});
  texte(133,638,92,19,somme('p_total'));
  croix(242,646,9,f('p_libre').checked);
  const plusieurs=f('p_fois').selectedIndex===1;
  croix(28,670,9,!plusieurs); croix(139,670,9,plusieurs);
  if(plusieurs){
   texte(323,665,36,17,v('p_nb')); texte(383,665,63,17,somme('p_echeance'));
   texte(181,690,97,17,frDate(v('p_premier'))); texte(396,690,171,17,[v('p_freq'),v('p_dates')].filter(Boolean).join(' : '));
  }
  MODES_P.forEach((m,i)=>croix([28,130,256,361][i],718,9,v('p_mode')===m));
  texte(68,732,95,18,frDate(v('p_date')));
  /* signature du donateur : la mention « après impression » de l'original est recouverte */
  texte(329,748,135,13,' ',{blanc:1});
  texte(332,736,230,22,(v('nom')+' '+v('prenom')).trim(),{it:1});
  croix(28,762,8,f('p_anonyme').checked);
  texte(180,774,58,14,v('p_fiche')); texte(331,774,62,14,somme('p_recu')); texte(453,774,108,14,v('p_benevole'));
 }else{
  [['nom',28,191,253],['prenom',293,191,274],['autre',28,229,539],['adresse',28,267,539],['cp',28,305,70],['ville',110,305,177],['tel',300,305,267],['email',28,343,310],['tel2',351,343,216]]
   .forEach(([n,x,y,w])=>texte(x,y,w,19,v(n)));
  /* le montant imprimé d'origine est recouvert avant d'écrire */
  out.push({x:189,y:397,w:80,h:21,v:somme('s_total'),fond:1});
  const n=+v('s_fois'), [rx,ry]=[[28,432],[199,432],[368,432],[28,450],[199,450]][n-1];
  croix(rx,ry,9,true,true);
  const modes=new Set([v('s_mode')]);
  for(let i=0;i<n;i++){
   const y=520+20*i; modes.add(v('eo'+i));
   texte(53,y,72,18,frDate(v('ed'+i))); texte(128,y,70,18,somme('em'+i)); texte(201,y,90,18,v('eo'+i));
   texte(294,y,91,18,frDate(v('ee'+i))); texte(388,y,177,18,v('er'+i));
  }
  MODES_F.forEach((m,i)=>croix([28,139,250,355,449][i],489,8,modes.has(m)));
  texte(116,620,70,19,v('s_deja')); texte(308,620,70,19,v('s_reste'));
  croix(398,626,8,f('s_copie').checked);
  texte(64,683,165,19,v('s_lieu')); texte(266,683,90,19,frDate(v('s_date'))); texte(480,683,87,19,v('s_numero'));
  texte(308,729,259,17,v('s_collecteur'));
  texte(308,766,259,18,v('s_signature'),{it:1});
  texte(32,744,244,24,(v('nom')+' '+v('prenom')).trim(),{it:1});
  croix(28,785,8,f('s_anonyme').checked);
 }
 return out;
}

window.fiches={
 actif:()=>choix.value!=='att',
 reinit,
 type:()=>choix.value==='parr'?'Parrainage':'Souscription',
 /* [donateur, association] : la 1re image de chaque formulaire est l'exemplaire association */
 exemplaires(){
  const d=choix.value, valeurs=contenu(d).map(e=>({t:e.c?'coche':'txt',...e})), [asso,don]=pages(d);
  return [don,asso].map(img=>[{t:'fond',img},...valeurs]);
 }
};
reinit();
})();
