'use strict';
/* Premier Tour : sélection des matchs, tickets combinés et bilan. Tes tickets restent sur ton appareil. */
{
const BOOKS={betclic_fr:'Betclic',winamax_fr:'Winamax',unibet_fr:'Unibet',pmu_fr:'PMU',netbet_fr:'NetBet'},AUTRE='Autre';
const SURF={Hard:['dur','dur'],Clay:['terre battue','terre'],Grass:['gazon','gazon']},NB=20,K='atp-bet-spqr-v1';
const RAW='https://raw.githubusercontent.com/brunospqr/atp-bet-spqr/main/data/app.json';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const eur=(n,s)=>{n=Math.round(n*100)/100||0;return(s&&n>0?'+':'')+n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'};
const co=n=>n.toFixed(2).replace('.',','),pct=p=>p>=.1?Math.round(p*100)+' %':(p*100).toFixed(1).replace('.',',')+' %',pl=(n,x)=>n+' '+x+(n>1?'s':''),cap=s=>s[0].toUpperCase()+s.slice(1);
const today=()=>{const d=new Date();return[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const jour=d=>new Date(d).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'}),heure=d=>new Date(d).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

let S={v:'sel',f:'all',a:1.1,b:1.7,mise:10,bk:'betclic_fr',demo:false,sel:{},T:[]},LIVE=null,DEMO=null,hors=false;
try{const x=JSON.parse(localStorage.getItem(K));if(x&&Array.isArray(x.T))S={...S,...x}}catch{}
let plein=false;const save=()=>{try{localStorage.setItem(K,JSON.stringify(S));plein=false}catch{plein=true}};
const src=()=>S.demo?DEMO:LIVE,cle=()=>{const t=src()?.tournoi;return t?(S.demo?'demo ':'')+t.nom+' '+t.annee:''},nomT=x=>x.t.replace('demo ','');
const sel=()=>S.sel[cle()]||(S.sel[cle()]=[]),mine=()=>S.T.filter(x=>!!x.demo==S.demo);

/* ---- calculs ---- */
const split=(l,n)=>{const o=[];for(let i=0;i<l.length;i+=n)o.push(l.slice(i,i+n));return o};
const res=x=>x.l.some(k=>k.r=='P')?'P':x.l.some(k=>!k.r)?'':x.l.every(k=>k.r=='A')?'A':'G';
const tot=l=>l.reduce((a,k)=>a*(k.r=='A'?1:k.c),1),net=x=>({G:x.m*(tot(x.l)-1),P:-x.m})[res(x)]||0;
const kind=n=>n>1?`Combiné de ${n} matchs`:'Pari simple',rate=q=>(q[0]+1)/(q[0]+q[1]+2),wl=q=>q[0]+'-'+q[1];
function matchs(){const d=src();if(!d)return[];const now=Date.now();
 return d.matchs.map(m=>{const os=Object.values(m.cotes||{}).filter(o=>o[0]>1&&o[1]>1);
  const mk=os.length?os.reduce((a,o)=>a+(1/o[0])/(1/o[0]+1/o[1]),0)/os.length:null,p=mk==null||S.demo?m.p:(m.p+mk)/2,i=p>=.5?0:1;
  const F=i?m.b:m.a,O=i?m.a:m.b,mien=m.cotes?.[S.demo?'est':S.bk],c=mien?mien[i]:os.length?os.reduce((a,o)=>a+o[i],0)/os.length:0;
  const pr=i?1-p:p,al=[];
  if(!F.connu||!O.connu)al.push('Joueur absent des statistiques : note peu fiable');else if(F.f[0]+F.f[1]<3||F.s[0]+F.s[1]<3)al.push('Peu de matchs récents : prudence');
  if(mk!=null&&!S.demo&&(i?1-m.p:m.p)-(i?1-mk:mk)>.12)al.push('Le bookmaker y croit nettement moins : vérifie blessure ou forfait');
  return{id:m.id,date:m.date,n:F.n,on:O.n,F,O,pr,c:Math.round(c*100)/100,moy:!mien&&!!c,al,deb:!S.demo&&m.date&&Date.parse(m.date)<=now}}).sort((a,b)=>b.pr-a.pr)}
const rg=r=>r?r+(r>1?'e':'er'):'non classé';
function why(m,sf){const o=[],d=(a,b)=>rate(a)-rate(b),{F,O}=m;
 if(d(F.s,O.s)>.08&&F.s[0]+F.s[1]>4)o.push(`plus solide sur ${sf} (${wl(F.s)} contre ${wl(O.s)} en 2 ans)`);
 if(d(F.f,O.f)>.08&&F.f[0]+F.f[1]>2)o.push(`en meilleure forme (${wl(F.f)} contre ${wl(O.f)} sur 3 mois)`);
 if(F.r&&(O.r||400)>F.r*1.5)o.push(`${rg(F.r)} mondial face ${O.r?'au '+rg(O.r):'à un joueur non classé'}`);
 return cap(o.length?o.slice(0,2).join(', '):"avantage léger sur l'ensemble des critères")+'.'}
const bars=(F,sc)=>`<div class="cr num"><div>Forme<s><u style="width:${rate(F.f)*100}%"></u></s><span>${wl(F.f)}</span></div><div>${cap(sc)}<s><u style="width:${rate(F.s)*100}%"></u></s><span>${wl(F.s)}</span></div><div>Rang<s><u style="width:${F.r?Math.max(4,100-Math.log(F.r)*18):4}%"></u></s><span>${F.r?rg(F.r):'–'}</span></div></div>`;

/* ---- messages ---- */
let undo=null,tm;function toast(x,u){const t=$('toast');t.hidden=false;t.firstChild.textContent=x;undo=u;t.lastChild.hidden=!u;clearTimeout(tm);tm=setTimeout(()=>t.hidden=true,5000)}
$('toast').lastChild.onclick=()=>{undo&&undo();undo=null;$('toast').hidden=true;draw()};

/* ---- écrans ---- */
function draw(){const d=src(),v=S.v;for(const q of['sel','par','bil'])$('v-'+q).hidden=v!=q;for(const b of $('nav').children)b.setAttribute('aria-current',b.dataset.v==v);
 $('demo').hidden=!S.demo;document.body.dataset.t=d?.tournoi.nom||'Australian Open';
 for(const q of['ttl','sub','key','cwrap'])$(q).toggleAttribute('hidden',v!='sel');$('hw').style.paddingBottom=v=='sel'?'':'18px';
 if(d)selection(d);else{$('ttl').textContent='Premier Tour';$('sub').textContent=hors?'Données indisponibles. Vérifie ta connexion, puis rouvre l\'appli.':'Chargement…';$('key').innerHTML='';$('v-sel').hidden=true;$('sb').hidden=true}
 paris();bilan();save();$('full').hidden=!plein}

function selection(d){const t=d.tournoi,[sf,sc]=SURF[t.surface]||SURF.Hard,all=matchs(),B=!!all.length;
 $('ttl').textContent=t.nom+' '+t.annee;$('go').hidden=!B;$('wait').hidden=B;$('bkl').hidden=S.demo;
 $('maj').textContent=S.demo?'Vrais matchs 2025, cotes estimées par l\'appli.':`Données du ${heure(d.maj)}`+(d.resultats?`, résultats jusqu'au tournoi du ${new Date(d.resultats+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`:'')+'.'+(hors?' Hors connexion.':'');
 if(!B){attente(d,sf,sc);$('key').innerHTML='';$('sb').hidden=true;return}
 const jouables=all.filter(m=>!m.deb),L=jouables.filter(m=>m.c&&m.c>=S.a&&m.c<=S.b).slice(0,NB),on=m=>sel().includes(m.id)&&!m.deb,C=all.filter(on),av=C.length?C.reduce((a,m)=>a*m.pr,1):L.reduce((a,m)=>a+m.pr,0)/(L.length||1),mo=C.length?tot(C):L.reduce((a,m)=>a+m.c,0)/(L.length||1);
 const has=m=>S.T.some(x=>x.t==cle()&&x.l.some(k=>k.i==m.id)),box=m=>`<input type="checkbox" class="ck" id="c${esc(m.id)}" data-c="${esc(m.id)}" aria-label="Sélectionner ${esc(m.n)} contre ${esc(m.on)}" ${m.deb||!m.c?'disabled':on(m)?'checked':''}>`;
 $('sub').textContent=`${pl(L.length,'match')} proposé${L.length>1?'s':''} sur les ${all.length} du 1er tour, sur ${sf}. À toi de cocher.`.replace('matchs proposé ','matchs proposés ');
 $('key').innerHTML=`<div><b>${C.length}</b>${C.length>1?'matchs cochés':'match coché'}</div><div><b>${L.length||C.length?pct(av):'–'}</b>${C.length>1?'que tout passe':'chances par match'}</div><div><b>${L.length||C.length?co(mo):'–'}</b>${C.length>1?'cote totale':'cote par match'}</div>`;
 $('bk').value=S.bk;for(const[i,k]of[['cmin','a'],['cmax','b'],['mise','mise']])if(document.activeElement!=$(i))$(i).value=k=='mise'?S[k]:S[k].toFixed(2);
 const notes=m=>m.al.map(x=>`<span class="warn">${x}</span>`).join('')+(m.moy?`<span class="warn mut">Pas de cote ${esc(BOOKS[S.bk]||'chez ce bookmaker')} : moyenne des autres</span>`:'')+(has(m)?'<span class="pl">Déjà dans un ticket</span>':'');
 $('list').innerHTML=L.length?L.map(m=>`<label class="m">${box(m)}<div><div class="hd"><h3>${esc(m.n)}</h3><div class="vs">contre ${esc(m.on)}</div></div><div class="more"><p class="why">${esc(why(m,sf))}</p>${S.demo?'':`<small class="mut">${heure(m.date)}</small>`}${notes(m)}</div></div>${bars(m.F,sc)}<div class="act num"><div><b>${co(m.c)}</b><small class="mut">${pct(m.pr)} de chances</small></div></div></label>`).join(''):`<p class="empty">${jouables.length?'Aucun match dans cette plage de cotes. Élargis-la, ou regarde les matchs écartés.':'Tous les matchs du 1er tour ont commencé.'}</p>`;
 const R=all.filter(m=>!L.includes(m)),rc=R.filter(on).length;$('exs').textContent=`Voir les ${R.length} matchs écartés${rc?` (${rc} coché${rc>1?'s':''})`:''}`;
 $('exl').innerHTML=R.map(m=>`<label class="ex">${box(m)}<span><strong>${esc(m.n)}</strong> <span class="mut">contre ${esc(m.on)}</span><small class="mut num">Forme ${wl(m.F.f)} · ${cap(sc)} ${wl(m.F.s)} · ${rg(m.F.r)} · ${m.deb?'déjà commencé':!m.c?'pas encore de cote':m.c<S.a?'cote trop basse':m.c>S.b?'cote trop haute':'moins bien noté'}</small>${notes(m)}</span><span class="num"><b>${m.c?co(m.c):'–'}</b><small class="mut">${pct(m.pr)}</small></span></label>`).join('');
 $('sb').hidden=S.v!='sel'||!C.length;$('mkt').textContent=C.length>1?'Créer le combiné':'Créer le pari';$('sbn').textContent=C.length+(C.length>1?' matchs cochés':' match coché');$('sbs').textContent=C.length>20?'Au-delà de ta limite de 20 matchs':`Cote ${co(tot(C))} · ${pct(av)} de chances`}

function attente(d,sf,sc){const t=d.tournoi,ti=t.tirage&&t.tirage>=today()?t.tirage:'';
 $('sub').textContent=ti?`Tirage au sort ${new Date(ti+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}. Les 20 matchs s'afficheront dès que les cotes seront ouvertes.`:t.tirage?'Le tirage est fait. Les 20 matchs s\'affichent dès que les bookmakers ouvrent les cotes.':`Tournoi prévu ${t.periode}. Les 20 matchs s'afficheront après le tirage, dès que les cotes seront ouvertes.`;
 const p={sans_cle:'La clé des cotes manque encore : ajoute le secret ODDS_API_KEY dans GitHub.',cle_refusee:'La clé des cotes est refusée : vérifie le secret ODDS_API_KEY dans GitHub.',quota:'Le quota gratuit de cotes est épuisé pour ce mois.',erreur:'Le service de cotes n\'a pas répondu. Nouvel essai à la prochaine mise à jour.'}[d.statut];
 $('pb').hidden=!p;$('pb').textContent=p||'';$('fh').textContent=`Les plus solides sur ${sf} en ce moment`;
 $('fo').innerHTML=(d.forme||[]).map((x,i)=>`<div class="jf"><b class="num">${i+1}</b><h3>${esc(x.n)}</h3>${bars(x,sc)}</div>`).join('')}

function paris(){const A=mine(),T=A.filter(x=>S.f=='all'||(S.f=='wait')==!res(x)).sort((a,b)=>!!res(a)-!!res(b)||b.d.localeCompare(a.d)||b.no-a.no);
 for(const b of $('fil').children)b.setAttribute('aria-pressed',b.dataset.f==S.f);
 $('tk').innerHTML=T.map(x=>{const R=res(x),n=x.l.filter(k=>k.r=='G').length,w=x.l.filter(k=>!k.r).length,c=tot(x.l);return`<article class="tk"><div class="th num"><h3>Ticket ${x.no}</h3><b>${R=='A'?'Remboursé':R?eur(net(x),1):'En cours'}</b><small>${esc(nomT(x))} · ${kind(x.l.length)}<br>Cote ${co(c)} · mise ${eur(x.m)} · ${R=='G'?'gagné':R=='P'?`perdu, ${pl(n,'bon')} sur ${x.l.length}`:R=='A'?'tout annulé':`${pl(n,'bon')}, ${w} en attente · gain net possible ${eur(x.m*(c-1),1)}`}<br>${esc(x.d.split('-').reverse().join('/'))} · ${esc(x.b)}${x.n?' · '+esc(x.n):''}</small></div>
 ${x.l.map((k,j)=>`<div class="l"><div><strong>${esc(k.p)}</strong> <span class="mut">contre ${esc(k.o)}</span></div><div class="r">${[['G','Gagné'],['P','Perdu'],['A','Annulé']].map(([r,y])=>`<button data-r="${r}" data-g="${esc(x.g)}" data-l="${j}" aria-pressed="${k.r==r}">${y}</button>`).join('')}</div><b class="num ${k.r=='P'?'ko':k.r=='G'?'ok':'mut'}">${k.r=='A'?'1,00':co(k.c)}</b></div>`).join('')}
 <div class="tf"><button data-e="${esc(x.g)}">Modifier</button><button data-x="${esc(x.g)}">Supprimer</button></div></article>`}).join('')||`<p class="empty mut">${A.length?'Aucun ticket dans cette catégorie.':'Aucun ticket pour l\'instant. Coche des matchs dans Sélection, puis crée ton combiné.'}</p>`}

function bilan(){const A=mine(),D=A.filter(x=>'GP'.includes(res(x)||'-')).sort((a,b)=>a.d.localeCompare(b.d)||a.no-b.no),won=l=>l.filter(x=>res(x)=='G').length,sum=l=>l.reduce((a,x)=>a+net(x),0),g=won(D),s=sum(D),mi=D.reduce((a,x)=>a+x.m,0),re=D.length?mi/D.reduce((a,x)=>a+x.m*tot(x.l),0):0,w=A.filter(x=>!res(x)),Q=A.flatMap(x=>x.l).filter(k=>k.r=='G'||k.r=='P'),q=Q.filter(k=>k.r=='G').length;
 $('sol').textContent=eur(s,1);$('solt').textContent=D.length?`${(s/mi*100).toFixed(1).replace('.',',')} % des ${eur(mi)} misés`:'Enregistre un ticket et ses résultats pour démarrer.';
 $('st').innerHTML=[[D.length?pct(g/D.length||0):'–',`de tickets gagnés (${g} sur ${D.length})`],[D.length?pct(re):'–','nécessaires pour être à l\'équilibre'],[Q.length?pct(q/Q.length):'–',`de bons matchs (${q} sur ${Q.length})`],[eur(w.reduce((a,x)=>a+x.m,0)),`en jeu sur ${pl(w.length,'ticket')} en cours`]].map(x=>`<div><b>${x[0]}</b>${x[1]}</div>`).join('');
 const G=[...new Set(D.map(x=>x.t))];$('gsh').hidden=$('chh').hidden=!D.length;$('ch').style.display=D.length?'':'none';
 $('gs').innerHTML=G.map(t=>{const d=D.filter(x=>x.t==t),n=won(d),v=sum(d);return`<div class="gs num"><span>${esc(nomT({t}))}<br><small class="mut">${pl(n,'ticket')} gagné${n>1?'s':''} sur ${d.length}</small></span><s><u style="width:${n/d.length*100}%;background:var(--court)"></u></s><span class="${v<0?'ko':'ok'}">${eur(v,1)}</span></div>`}).join('');
 if(!D.length)return;let c=0;const P=[0,...D.map(k=>c+=net(k))],W=$('ch').clientWidth||340,H=220,lo=Math.min(...P,-10),hi=Math.max(...P,10),x=i=>64+i/Math.max(1,P.length-1)*(W-76),y=v=>14+(hi-v)/(hi-lo)*(H-34);
 $('ch').innerHTML=`<path d="M64 ${y(0)}H${W-12}" stroke="var(--mut)" stroke-dasharray="3 5"/><path d="${P.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join('')}" fill="none" stroke="var(--court)" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(P.length-1)}" cy="${y(P.at(-1))}" r="6" fill="var(--court)"/><g fill="var(--mut)" font-size="13"><text x="0" y="${y(0)+4}">0 €</text>${hi>10?`<text x="0" y="${y(hi)+8}">+${Math.round(hi)} €</text>`:''}${lo<-10?`<text x="0" y="${y(lo)}">${Math.round(lo)} €</text>`:''}</g>`}

/* ---- ticket ---- */
let cur=null;const parts=()=>split(cur.l,cur.g?cur.l.length:Math.min(+$('fp').value||cur.l.length,cur.l.length)),keep=()=>cur.l.forEach((k,i)=>{k.c=+$('fc'+i).value}),prob=l=>l.every(k=>k.pr)?l.reduce((a,k)=>a*k.pr,1):0;
function gain(){keep();const m=+$('fm').value,P=parts(),dt=cur.l.map(k=>k.dt).filter(Boolean).sort()[0];cur.l.forEach((k,i)=>{const w=$('fw'+i);if(w)w.hidden=!(k.c>1&&k.c<Math.round(98/k.pr)/100)});
 $('fg').innerHTML=P.map((l,j)=>`<div class="cb"><span>${P.length>1?`<strong>Ticket ${j+1}</strong> · `:''}${kind(l.length)}</span><b>${co(tot(l))}</b><small>${prob(l)?pct(prob(l))+' de chances · ':''}gain net ${eur(m*(tot(l)-1),1)}${P.length>1?'<br>'+l.map(k=>esc(k.p.split(' ').slice(1).join(' ')||k.p)).join(', '):''}</small></div>`).join('')+`<div class="cb"><strong>Mise totale</strong><b>${eur(m*P.length)}</b>${dt&&!cur.g?`<small>À valider chez ton bookmaker avant ${heure(dt)}</small>`:''}</div>`}
function rows(){const n=cur.l.length,o=+$('fp').value||0;$('fpl').hidden=!!cur.g||n<4;
 $('fp').innerHTML=`<option value="0">Un seul ticket de ${n} matchs</option>`+[2,3,4,5,10].filter(x=>x<n).map(x=>`<option value="${x}">Découper en ${Math.ceil(n/x)} tickets de ${x}${n%x?' maximum':''}</option>`).join('');$('fp').value=o<n?o:0;
 $('fl').innerHTML='<div class="fr fh"><span>Match</span><span>Cote</span><span></span></div>'+cur.l.map((k,i)=>`<div class="fr"><span><strong>${esc(k.p)}</strong><br><small class="mut">contre ${esc(k.o)}</small>${k.pr?`<small class="ko" id="fw${i}" hidden><br>Cote faible : équilibre à ${co(Math.round(100/k.pr)/100)}</small>`:''}</span><input id="fc${i}" aria-label="Cote ${esc(k.p)}" type="number" step="0.01" min="1.01" inputmode="decimal" required value="${k.c.toFixed(2)}"><button type="button" data-k="${i}" aria-label="Retirer ${esc(k.p)}" ${n<2?'disabled':''}>×</button></div>`).join('');gain()}
function ouvre(x){const M=x.t==cle()?matchs():[];cur={...x,l:x.l.map(k=>{const m=M.find(m=>m.id==k.i);return{...k,pr:m&&m.n==k.p?m.pr:0,dt:m&&!S.demo?m.date:''}})};$('dt').textContent=x.g?'Modifier le ticket '+x.no:'Ton ticket';$('ds').textContent=nomT(x)+', 1er tour. Mets la cote exacte de ton bookmaker.';$('fm').value=x.m;$('fb').value=x.b;$('fd').value=x.d;$('fn').value=x.n;$('fp').value='';rows();$('dlg').showModal()}
$('fl').oninput=$('fm').oninput=gain;$('fp').onchange=gain;$('fx').onclick=()=>$('dlg').close();
$('frm').onsubmit=e=>{e.preventDefault();if(!cur)return;keep();const q=cur,t=q.t,neu=!q.g,o=S.T,os=[...sel()],id=Date.now(),max=Math.max(0,...S.T.filter(x=>x.t==t).map(x=>x.no));
 const N=parts().map((l,j)=>({g:q.g||'t'+id+'-'+j,no:q.no||max+j+1,t,demo:S.demo,b:$('fb').value,d:$('fd').value,n:$('fn').value.trim(),m:+$('fm').value,l:l.map(({pr,dt,...k})=>k)}));cur=null;
 S.T=neu?o.concat(N):o.map(x=>x.g==q.g?N[0]:x);if(neu){S.sel[t]=[];S.v='par';S.f='all'}$('dlg').close();toast(neu?(N.length>1?N.length+' tickets enregistrés':'Ticket enregistré'):'Ticket modifié',()=>{S.T=o;S.sel[t]=os;if(neu)S.v='sel'});draw();if(neu)scrollTo(0,0)};

/* ---- sauvegarde ---- */
async function exporte(){const nom=`premier-tour-${today()}.json`,f=new File([JSON.stringify({app:'premier-tour',v:1,T:S.T},null,1)],nom,{type:'application/json'});
 try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:'Sauvegarde Premier Tour'});return}}catch(e){if(e.name=='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Sauvegarde téléchargée')}
$('imp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const x=JSON.parse(await f.text()),bon=q=>q&&typeof q.g=='string'&&typeof q.t=='string'&&typeof q.d=='string'&&q.m>0&&q.no>0&&Array.isArray(q.l)&&q.l.length&&q.l.every(k=>k.c>1&&typeof k.p=='string');
 if(x.app!='premier-tour'||!Array.isArray(x.T)||!x.T.every(bon))throw 0;const o=S.T,ids=new Set(x.T.map(q=>q.g));S.T=o.filter(q=>!ids.has(q.g)).concat(x.T);toast(pl(x.T.length,'ticket')+' restauré'+(x.T.length>1?'s':''),()=>S.T=o);draw()}catch{toast('Ce fichier n\'est pas une sauvegarde Premier Tour')}};

/* ---- actions ---- */
document.addEventListener('change',e=>{const c=e.target.dataset.c;if(c==null)return;const l=sel();S.sel[cle()]=e.target.checked?[...l,c]:l.filter(x=>x!=c);draw();document.getElementById('c'+c)?.focus({preventScroll:true})});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.v){S.v=d.v;draw();scrollTo(0,0)}else if(d.f){S.f=d.f;draw()}
 else if(b.id=='mkt'){const L=matchs().filter(m=>sel().includes(m.id)&&!m.deb&&m.c);if(L.length)ouvre({t:cle(),l:L.map(m=>({i:m.id,p:m.n,o:m.on,c:Math.max(1.01,m.c),r:''})),m:S.mise||10,d:today(),b:S.demo?AUTRE:BOOKS[S.bk]||AUTRE,n:''})}
 else if(b.id=='clr'){const k=cle(),o=sel();S.sel[k]=[];toast('Sélection vidée',()=>S.sel[k]=o);draw()}
 else if(d.k){keep();cur.l.splice(+d.k,1);rows()}
 else if(d.r){const k=S.T.find(x=>x.g==d.g).l[+d.l];k.r=k.r==d.r?'':d.r;draw()}
 else if(d.e)ouvre(S.T.find(x=>x.g==d.e))
 else if(d.x){const o=S.T;S.T=o.filter(x=>x.g!=d.x);toast('Ticket supprimé',()=>S.T=o);draw()}
 else if(b.id=='exp')exporte();else if(b.id=='imb')$('imp').click()
 else if(b.id=='train'){DEMO=DEMO||await charge('data/demo.json');if(!DEMO)return toast('Entraînement indisponible hors connexion');S.demo=true;S.v='sel';draw();scrollTo(0,0)}
 else if(b.id=='quit'){S.demo=false;S.v='sel';draw();scrollTo(0,0)}});
$('bk').innerHTML=Object.entries(BOOKS).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')+'<option value="autre">Autre (cote moyenne)</option>';$('fb').innerHTML=[...Object.values(BOOKS),'Parions Sport',AUTRE].map(n=>`<option>${n}</option>`).join('');
$('bk').onchange=e=>{S.bk=e.target.value;draw()};
for(const[i,k]of[['cmin','a'],['cmax','b'],['mise','mise']]){$(i).oninput=e=>{const v=+e.target.value;if(v>0){S[k]=v;draw()}};$(i).onblur=draw}

/* ---- données ---- */
async function charge(u){try{const r=await fetch(u,{cache:'no-store'});return r.ok?await r.json():null}catch{return null}}
async function frais(){const L=(await Promise.all([charge('data/app.json'),charge(RAW)])).filter(x=>x&&x.tournoi&&Array.isArray(x.matchs)).sort((a,b)=>a.maj<b.maj?1:-1);hors=!navigator.onLine||!L.length;if(L[0]&&(!LIVE||L[0].maj>=LIVE.maj))LIVE=L[0];if(!$('dlg').open&&!/INPUT|SELECT/.test(document.activeElement?.tagName))draw();else if(!$('dlg').open)draw()}
new ResizeObserver(()=>S.v=='bil'&&bilan()).observe($('v-bil'));
(async()=>{draw();if(S.demo){DEMO=await charge('data/demo.json');if(!DEMO)S.demo=false}await frais()})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)frais()});
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
