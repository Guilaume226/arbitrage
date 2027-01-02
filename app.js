'use strict';
const $=id=>document.getElementById(id),v=id=>$(id).value.trim(),all=s=>[...document.querySelectorAll(s)],types=['Plateau','Amical','Championnat','Tournoi','3vs3'],profile=['first','last','lic','street','zip','city','pay'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const date=s=>s?s.slice(0,10).split('-').reverse().join('/'):'',stamp=s=>new Date(s).toLocaleString('fr-FR'),today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}),money=n=>Number(n).toFixed(2).replace('.',',')+' €',sum=rows=>rows.reduce((a,x)=>a+Math.round(x.price*100),0)/100;
let personal={},api,user,role,cfg,rates,rows=[],busy=false,page='home',last,edit=false;
const nameOf=x=>x.data.first+' '+x.data.last,season=x=>{let [y,m]=x.data.day.split('-').map(Number);if(m<7)y--;return y+'–'+(y+1)};
function notice(s='',bad=false){$('notice').hidden=!s;$('notice').textContent=s;$('notice').className=bad?'warn':''}
function button(parent,label,fn,style='alt'){let b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.onclick=fn;parent.append(b);return b}
function html(parent,tag,content){let el=document.createElement(tag);el.innerHTML=content;parent.append(el);return el}
async function run(fn,msg=''){if(busy)return;busy=true;notice('Traitement en cours…');try{let result=await fn();notice(typeof result==='string'?result:msg)}catch(e){console.error(e);notice(e.code==='23505'?'Un dossier existe déjà à cette heure et à ce lieu.':e.message==='Invalid login credentials'?'E-mail ou mot de passe incorrect.':e.message,true)}finally{busy=false;refresh43()}}
async function rpc(op,p={}){let {data,error}=await api.rpc('arbitrage',{op,p:role?{_active:role,...p}:p});if(error?.message==='Validation impossible'&&['approve','reject'].includes(op)){
 await load();throw Error('Le dossier a déjà été traité. La liste a été actualisée. Consulte son statut dans l’historique.')}
 if(error)throw error;return data}
function change(op,p,msg){return run(async()=>{await rpc(op,p);await load()},msg)}
const protectedFields=['first','last','lic'];
let profileSaved=false,birth26='',isRef26=false;
function age26(b,day){return Number(statSeason(day).slice(0,4))-Number(b.slice(0,4))}
function level26(b,day){
 const n=[7,9,11,13,15,18,20].find(n=>age26(b,day)<n);return n?'U'+n:'Senior'
}
function valid26(b,day,c){
 if(!day||!b||day<b)return false;
 c=c.trim().toLowerCase();
 if(/^loisirs?$/.test(c)){
 const y=Number(b.slice(0,4))+18;
 return day>=String(y)+(b.endsWith('-02-29')?'-02-28':b.slice(4))
 }
 return /^u[0-9]{1,2}$/.test(c)&&age26(b,day)>=Number(c.slice(1))
}
function adapt26(){
 const day=v('day'),select=$('cat');
 for(const opt of select.options)opt.disabled=!!opt.value&&!valid26(birth26,day,opt.value);
 const first=[...select.options].find(o=>o.value&&!o.disabled);
 if(!valid26(birth26,day,v('cat')))select.value='';
 select.disabled=!first;
 $('rule26').textContent=!birth26?'Complète ta date de naissance dans Ma fiche.':!day?'Indique la date du match.':'Saison '+statSeason(day)+' · '+level26(birth26,day)+(first?' · Loisirs à partir de 18 ans révolus.':' · Aucune catégorie autorisée.');
}
$('day').onchange=()=>{adapt26();category()};
$('birth26').onchange=()=>{$('birthInfo').textContent=v('birth26')?'Saison '+statSeason(today())+' · '+level26(v('birth26'),today()):''};
let nextGame29=null;
$('lookup26').oninput=()=>{nextGame29=null;$('results26').replaceChildren()};
$('lookup26').onsubmit=e=>{e.preventDefault();run(async()=>{
 const day=v('match26'),cat=v('target26'),rank=v('rank27'),root=$('results26');
 root.replaceChildren();
 const r=simulation?{missing:0,refs:valid26('1990-01-01',day,cat)?[{first:'Camille',last:'TEST',level:'Senior'}]:[]}:await rpc('eligible26',{day,cat,rank});
 if(rank!==v('rank27')||day!==v('match26')||cat!==v('target26')||page!=='scout')return;
 const box=html(root,'article','<h2>'+esc(cat)+' · '+date(day)+'</h2>');
 html(box,'small','Saison '+statSeason(day)+' · '+r.refs.length+' arbitre(s) répondant au critère d’âge');
 if(!/^u[0-9]{1,2}$|^loisirs?$/i.test(cat.trim()))html(box,'p','Catégorie sans règle d’âge définie.').className='warn';
 select27(box,r.refs,{day,cat,rank});
 if(r.missing){
 const el=html(box,'details','<summary>'+r.missing+' arbitre(s) sans date de naissance · voir les noms</summary>');el.className='warn';
 for(const name of r.names||[])html(el,'p',esc(name))
 }
})};
function readyForFee(){
 if(birth26&&profileSaved&&protectedFields.every(k=>String(personal[k]||'').trim()))return true;
 show('personal');notice('Enregistre ton nom, ton prénom, ta date de naissance et ta licence dans Ma fiche avant de saisir une indemnité.',true);return false
}
function show(k){page=k;for(let s of all('section'))s.hidden=s.id!==k;for(let b of all('nav button'))b.classList.toggle('on',b.dataset.tab===k);window.scrollTo(0,0)}
const authStorageKey='char-arbitrage-v13-auth',rememberFlag='char-arbitrage-v13-remember';
const memory=new Map();
const localRead=k=>{try{return localStorage.getItem(k)}catch{return null}};
const localWrite=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
const localRemove=k=>{try{localStorage.removeItem(k)}catch{}};
let rememberDevice=localRead(rememberFlag)==='1',recovering=false;
function clearRemembered(){rememberDevice=false;localRemove(rememberFlag);localRemove(authStorageKey);localRemove(authStorageKey+'-user');localRemove(authStorageKey+'-code-verifier');memory.clear()}
const authStorage={
 getItem:k=>rememberDevice?localRead(k):memory.get(k)??null,
 setItem:(k,value)=>{if(rememberDevice){if(!localWrite(k,value)){clearRemembered();memory.set(k,value)}}else{memory.set(k,value);localRemove(k)}},
 removeItem:k=>{memory.delete(k);localRemove(k)}
};
const authUrl=()=>location.origin+location.pathname;
function loginPanel(panel='login'){
 for(const id of ['login','signup','forgotForm','recoveryForm'])$(id).hidden=id!==panel;
}
function passwordValue(a,b){
 const password=$(a).value;
 if(password.length<12)throw Error('Choisis au moins 12 caractères.');
 if(password!==$(b).value)throw Error('Les mots de passe ne correspondent pas.');
 return password
}
async function logout(scope='local',changed=false){
 try{await api.auth.signOut({scope})}catch{}
 clearRemembered();
 location.replace(authUrl()+(changed?'?password=changed':''));
}
function authMessage(error){
 if(['over_email_send_rate_limit','over_request_rate_limit'].includes(error?.code))return 'Trop de demandes. Patiente avant de recommencer.';
 if(error?.code==='email_address_not_authorized'||error?.code==='unexpected_failure')return 'Envoi indisponible. Contacte l’administrateur du club.';
 if(error?.code==='same_password')return 'Choisis un mot de passe différent.';
 if(error?.code==='weak_password')return 'Le mot de passe ne respecte pas les critères de sécurité.';
 return 'Opération non aboutie. Vérifie les informations ou contacte le club.'
}
async function start(){
 if(CLUB.key.includes('VOTRE')||!CLUB.url.startsWith('https://')||!(/^(sb_publishable_|eyJ)/.test(CLUB.key))){notice('Installation • renseigne l’URL Supabase et la clé publique dans config.js.',true);$('login').hidden=true;return}
 const hash=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
 const incomingAuth=hash.get('type')==='email_change'||query.get('type')==='email_change'||hash.has('message')||query.has('message')||hash.has('access_token')||hash.has('refresh_token')||hash.has('error')||hash.has('error_code')||query.has('error')||query.has('error_code');
 const changed=query.get('password')==='changed';
 if(incomingAuth){clearRemembered();history.replaceState(null,'',location.pathname)}
 else if(changed)history.replaceState(null,'',location.pathname);
 $('rememberLogin').checked=rememberDevice;
 api=supabase.createClient(CLUB.url,CLUB.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'implicit',storageKey:authStorageKey,storage:authStorage}});
 $('login').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(recovering)throw Error('Termine ou annule la réinitialisation.');
 clearRemembered();
 rememberDevice=$('rememberLogin').checked&&localWrite(rememberFlag,'1');
 let {data,error}=await api.auth.signInWithPassword({email:v('email'),password:$('password').value});
 if(error){clearRemembered();throw error.code==='email_not_confirmed'?Error('Confirme ton e-mail avant de te connecter.'):error}
 user=data.user;$('password').value='';
 try{await load(true)}catch(err){await api.auth.signOut({scope:'local'});clearRemembered();throw err}
 })};
 $('out').onclick=()=>logout();
 $('forgot').onclick=()=>{loginPanel('forgotForm');$('forgotEmail').value=v('email');notice();$('forgotEmail').focus()};
 $('forgotBack').onclick=()=>{loginPanel();$('forgotForm').reset();notice()};
 $('forgotForm').onsubmit=e=>{e.preventDefault();run(async()=>{
 const email=v('forgotEmail');
 const {error}=await api.auth.resetPasswordForEmail(email,{redirectTo:authUrl()});
 if(error)throw Error(authMessage(error));
 loginPanel();$('email').value=email;$('forgotForm').reset();
 return 'Si cette adresse est associée à un compte, consulte ta boîte e-mail et tes indésirables. Le lien reçu permet de définir un nouveau mot de passe.'
 })};
 $('recoveryCancel').onclick=()=>logout();
 $('recoveryForm').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(!recovering)throw Error('Lien expiré. Demande un nouveau lien.');
 const password=passwordValue('recoveryPassword','recoveryAgain');
 const {error}=await api.auth.updateUser({password});
 if(error)throw Error(authMessage(error));
 recovering=false;$('recoveryForm').reset();await logout('global',true)
 })};
 $('emailForm').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(simulation||!user?.email)throw Error('Action non disponible.');
 const email=v('newEmail').toLowerCase(),pass=$('emailPassword').value;
 $('emailPassword').value='';
 const status=$('emailStatus');status.hidden=false;
 try{
 if(email!==v('repeatEmail').toLowerCase())throw Error('Les deux adresses ne correspondent pas.');
 if(email===user.email.toLowerCase())throw Error('Cette adresse est déjà utilisée pour ton compte.');
 const {data,error}=await api.auth.signInWithPassword({email:user.email,password:pass});
 if(error||data?.user?.id!==user.id)throw Error('Mot de passe incorrect ou session expirée. Reconnecte-toi si nécessaire.');
 const result=await api.auth.updateUser({email},{emailRedirectTo:authUrl()});
 if(result.error)throw Error(['email_exists','user_already_exists'].includes(result.error.code)?'Adresse indisponible.':authMessage(result.error));
 $('emailForm').reset();$('emailChange').open=false;
 user=result.data?.user||user;
 $('accountEmail').textContent=user.email;
 status.textContent=user.email?.toLowerCase()===email?'Adresse modifiée. Reconnecte-toi avec ta nouvelle adresse.':'Demande envoyée. Consulte tes deux boîtes, y compris les indésirables, et confirme chaque lien reçu. Reconnecte-toi ensuite avec ta nouvelle adresse.';
 return status.textContent
 }catch(err){status.textContent=err.message;throw err}
 })};
 $('changePasswordForm').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(simulation||!user?.email)throw Error('Action non disponible.');
 const password=passwordValue('changePassword','changeAgain'),current=$('currentPassword').value;
 const {data,error}=await api.auth.signInWithPassword({email:user.email,password:current});
 if(error||data.user?.id!==user.id)throw Error('Mot de passe actuel incorrect, ou reconnexion impossible.');
 const result=await api.auth.updateUser({password});
 if(result.error)throw Error(authMessage(result.error));
 $('changePasswordForm').reset();await logout('global',true)
 })};
 if(incomingAuth){
  if(hash.get('type')==='recovery'&&hash.get('access_token')&&hash.get('refresh_token')){
   loginPanel('recoveryForm');$('recoveryForm').querySelectorAll('input,button').forEach(el=>el.disabled=true);
   notice('Vérification du lien…');
   try{
    const {data,error}=await api.auth.setSession({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token')});
    if(error||!data?.session)throw Error('Lien invalide');
    recovering=true;notice();$('recoveryPassword').focus();
   }catch{
    try{await api.auth.signOut({scope:'local'})}catch{}
    clearRemembered();loginPanel();notice('Lien invalide ou expiré. Demande un nouveau lien avec Mot de passe oublié.',true)
   }finally{$('recoveryForm').querySelectorAll('input,button').forEach(el=>el.disabled=false)}
  }else if(hash.has('error')||hash.has('error_code')||query.has('error')||query.has('error_code'))notice('Lien invalide ou expiré. Demande un nouveau lien si nécessaire.',true);
  else if(hash.get('type')==='email_change'||query.get('type')==='email_change'||hash.has('message')||query.has('message'))notice('Vérifie si une seconde confirmation est attendue dans ton autre boîte. Une fois le changement terminé, connecte-toi avec ta nouvelle adresse.');
  else notice('Tu peux maintenant te connecter. Le club doit avoir validé ton inscription.');
  return
 }
 if(changed){notice('Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.');return}
 if(rememberDevice){
  busy=true;$('login').hidden=true;
  try{
   const {data,error}=await api.auth.getUser();
   if(error||!data?.user)throw Error('Reconnecte-toi.');
   user=data.user;await load(true);notice()
  }catch(e){try{await api.auth.signOut({scope:'local'})}catch{}clearRemembered();loginPanel();notice(e.message||'Reconnecte-toi.',true)}
  finally{busy=false}
 }
}
$('active').onchange=()=>{
 const next=v('active');$('active').value=role;
 if(page==='newfee'&&!confirm('Changer de profil et abandonner la saisie en cours ?'))return;
 run(()=>load(true,next))
};
let season22,held15=false,blocked15=[],statsData=[],statsFilters={};
const statSeason=d=>{const y=Number(d.slice(0,4))-(Number(d.slice(5,7))<7?1:0);return y+'–'+(y+1)};
const statMatch=r=>['Amical','Championnat','3vs3'].includes(r.kind);
function metrics15(list){
 const ok=list.filter(r=>['Payé','Validé'].includes(r.state)),done=ok.concat(list.filter(r=>r.state==='Hors cagnotte')),due=ok.filter(r=>r.state==='Validé');
 const cost=a=>a.reduce((n,r)=>n+Math.round(r.price*100),0)/100;
 return {cost:cost(ok.filter(r=>r.route!=='via'&&!r.charge)),paid:cost(ok.filter(r=>r.state==='Payé')),due:cost(due),locked:cost(due.filter(r=>r.held)),free:cost(due.filter(r=>!r.held)),charge:cost(ok.filter(r=>r.charge)),count:done.length,matches:done.filter(statMatch).length,plateaux:done.filter(r=>r.kind==='Plateau').length,tournaments:done.filter(r=>r.kind==='Tournoi').length,refs:new Set(done.map(r=>r.owner_id)).size,waiting:list.filter(r=>r.state==='En attente').length,rejected:list.filter(r=>r.state==='Refusé').length}
}
function statGroups(list,key){
 const groups=new Map();
 for(const r of list){let k=r[key];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return Array.from(groups,([id,items])=>({id,label:key==='owner_id'?items[0].name:id,...metrics15(items)})).sort((a,b)=>b.cost-a.cost||a.label.localeCompare(b.label,'fr'))
}
async function openStats(){
 const result=await rpc('stats');statsData=result;
 const root=$('statistics');root.replaceChildren();
 html(root,'h1','Statistiques');
 const form=html(root,'article','');const filters=html(form,'div','');filters.className='filters15';
 function select(key,label,choices,def=''){
  const wrap=html(filters,'label',label),el=document.createElement('select');wrap.append(el);el.id='stat_'+key;
  for(const [id,name] of choices)el.add(new Option(name,id));
  el.value=choices.some(([id])=>id===statsFilters[key])?statsFilters[key]:def;
  statsFilters[key]=el.value;el.onchange=()=>{statsFilters[key]=el.value;draw()}
 }
 const unique=k=>[...new Set(result.map(r=>r[k]))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})).map(x=>[x,x]);
 const years=[...new Set([today().slice(0,4),...result.map(r=>r.day.slice(0,4))])].sort().reverse();
 const seasons=[...new Set(result.map(r=>statSeason(r.day)))].sort().reverse();
 select('period','Période',[['','Toutes les dates'],...years.map(y=>[y,'Année '+y]),...seasons.map(y=>[y,'Saison '+y])],years.includes(today().slice(0,4))?today().slice(0,4):'');
 select('cat','Catégorie',[['','Toutes'],...unique('cat')]);
 select('kind','Type',[['','Tous'],...unique('kind')]);
 const refs=statGroups(result,'owner_id').sort((a,b)=>a.label.localeCompare(b.label,'fr'));
 for(const r of refs)if(refs.some(s=>s.id!==r.id&&s.label===r.label))r.label+=' · '+r.id.slice(0,6);
 select('owner_id','Arbitre',[['','Tous'],...refs.map(r=>[r.id,r.label])]);
 html(form,'small','Période de la rencontre. Saison de juillet à juin.');
 button(form,'Réinitialiser les filtres',()=>{statsFilters={period:''};run(openStats)});
 const body=html(root,'div','');
 function draw(){
  body.replaceChildren();const f=statsFilters;
  const list=result.filter(r=>(!f.period||r.day.slice(0,4)===f.period||statSeason(r.day)===f.period)&&['cat','kind','owner_id'].every(k=>!f[k]||r[k]===f[k]));
  if(!list.length){html(body,'article','Aucun arbitrage sur cette sélection.');return}
  const m=metrics15(list);
  const approved=list.filter(x=>['Payé','Validé','Hors cagnotte'].includes(x.state));
  const sum34=fn=>approved.filter(fn).reduce((n,x)=>n+Math.round(x.price*100),0)/100;
  const via=sum34(x=>x.route==='via'),received=sum34(x=>x.route==='via'&&x.received);
  html(body,'article','<h2>Financement des catégories</h2><p>Direct · '+money(sum34(x=>x.state==='Hors cagnotte'))+' dont confirmé · '+money(sum34(x=>x.directpaid))+'</p><p>Via le club · '+money(via)+'<br>Reçu · '+money(received)+'<br>À recevoir · '+money(via-received)+'</p>');

  html(body,'div','<div class="hero"><div>Coût pour le club</div><strong>'+money(m.cost)+'</strong><small>Hors financements des catégories · '+money(m.charge)+' imputés aux catégories sur budget interne</small></div>');
  const cards=html(body,'div','');cards.className='tiles15';
  for(const [title,value] of [['Déjà payé',money(m.paid)],['Reste dû',money(m.due)],['Dont bloqué',money(m.locked)],['Payable maintenant',money(m.free)],['Arbitres actifs',m.refs],['Arbitrages',m.count],['Matchs arbitrés',m.matches],['Plateaux',m.plateaux],['Tournois',m.tournaments],['En attente',m.waiting],['Refusés',m.rejected],['Coût moyen¹',money(m.cost/Math.max(1,list.filter(r=>['Payé','Validé'].includes(r.state)).length))]])html(cards,'div','<small>'+title+'</small><b>'+value+'</b>');
  html(body,'p','Un arbitrage correspond à une fiche validée, payée ou hors cagnotte. Un match à deux arbitres compte deux arbitrages. ¹ Par indemnité à la charge du club.');
  for(const [key,title] of [['owner_id','Par arbitre'],['cat','Par catégorie'],['kind','Par type'],['year','Par année'],['month','Par mois']]){
   const groups=statGroups(list.map(r=>({...r,year:r.day.slice(0,4),month:r.day.slice(0,7)})),key);
   if(['year','month'].includes(key))groups.sort((a,b)=>b.id.localeCompare(a.id));
   const section=html(body,'article','<h2>'+title+'</h2>'),max=Math.max(...groups.map(g=>g.cost),1);
   for(const g of groups){
    const name=key==='owner_id'?refs.find(a=>a.id===g.id).label:key==='month'?g.id.split('-').reverse().join('/'):g.label;
    const line=html(section,'details','<summary><span>'+money(g.cost)+'</span>'+esc(name)+'<small>'+g.matches+' match(s) · '+g.plateaux+' plateau(x) · '+g.tournaments+' tournoi(s)</small><div class="bar15"><div style="width:'+100*g.cost/max+'%"></div></div></summary>');
    html(line,'p',g.count+' arbitrage(s) · '+g.refs+' arbitre(s) actif(s)<br>Payé : '+money(g.paid)+' · Dû : '+money(g.due)+'<br>Bloqué : '+money(g.locked)+' · Payable : '+money(g.free)+'<br>Imputé aux catégories : '+money(g.charge)+'<br>'+g.waiting+' en attente · '+g.rejected+' refusé(s)');
    if(['owner_id','cat','kind'].includes(key)&&!f[key])button(line,'Voir le détail',()=>{const el=$('stat_'+key);el.value=g.id;el.onchange();window.scrollTo(0,0)})
   }
  }
 }
 draw();show('statistics')
}

let draft30=null,calls30=[],rev30=null,polling30=false;
function manage30(box,x){
 if(!x.gid||x.expired||x.cancelled)return;
 const wrap=html(box,'details','<summary>Modifier ou annuler le match</summary>');
 const f=html(wrap,'form','<label>Date<input type=date required name=day></label><label>Heure de Paris<input type=time required name=hour></label><small>Les arbitres convoqués restent désignés. Les autres seront sollicités à nouveau.</small><button>Modifier le créneau</button>');
 f.elements.day.value=x.game.day;f.elements.hour.value=x.game.hour;
 function apply(cancel){const p={gid:x.gid,before:x.game,day:f.elements.day.value,hour:f.elements.hour.value};
 if(!confirm((cancel?'Annuler définitivement cette rencontre ?':'Déplacer le match au '+date(p.day)+' à '+p.hour+' ?')+' Les arbitres convoqués seront prévenus.'))return;
 run(async()=>{await rpc(cancel?'cancel30':'move30',p);const here=page==='planning34';await load();if(here)await planning34(x.gid);else{show('scout');await track27()}return 'Calendrier actualisé. Notifications enregistrées.'})}
 f.onsubmit=e=>{e.preventDefault();apply(false)};button(wrap,'Annuler le match',()=>apply(true),'bad')
}
function link30(g){
 draft30=g||null;$('kind').disabled=false;$('paid34').checked=false;$('suggest34').replaceChildren();
 for(const k of ['day','hour','place','teams','cat']){
 const el=$(k);if(g)el.value=g[k];el.readOnly=!!g
 }
 if(g){
 adapt26();category();$('cat').disabled=true;
 $('kind').value=g.plan?.type34||g.type34||'';$('kind').required=true;sync()
 }else $('cat').disabled=false;
}
function drafts30(list){
 list=list.filter(g=>!g.excluded35&&!g.hidden30);calls30=list;
 const pick=$('link30');pick.replaceChildren(new Option('Nouvelle rencontre indépendante',''));
 for(const g of list)pick.add(new Option(game27(g),g.gid));
 pick.parentElement.hidden=!list.length;
 pick.onchange=()=>{const g=calls30.find(x=>x.gid===pick.value);if(g)link30(g);else{link30(null);$('cat').value='';$('kind').value='';$('day').value=today();for(const k of ['place','teams','hour'])$(k).value='';adapt26();category()}}
}
function open30(g){
 if(!readyForFee())return;
 resetForm();$('link30').value=g.gid;link30(g);show('newfee');notice(g.plan?.type34?'Vérifie les informations et complète ta feuille d’indemnité.':'Choisis le type de rencontre, puis complète la feuille d’indemnité avant envoi.')
}
async function poll30(){
 if(!api||!user||!role||busy||simulation||document.hidden||polling30||$('alert30').open)return;
 polling30=true;
 try{
 const {data,error}=await api.rpc('feed30',{});if(error||!data?.rev&&data?.rev!==0)return;
 if(data.pending36!=null)badge36(data.pending36);
 const changed=rev30!==null&&rev30!==data.rev;
 if(changed&&page==='newfee'&&role==='Arbitre'&&!draft30&&!busy){await refresh42();rev30=data.rev}
 if(changed&&['home','calendar'].includes(page)&&!busy){
 const updated=await rpc('read');if(updated.role!==role)return;
 if(page==='calendar'){setFixtures30(updated);calendar23()}
 if(page==='home'&&role==='Arbitre')away28(updated)
 rev30=data.rev
 }else if(!changed)rev30=data.rev;
 if(!data.alerts?.length&&data.pairs40)inboxUpdate40(data.pairs40);
 if(data.alerts?.length){
 const dlg=$('alert30');dlg.replaceChildren();
 for(const a of data.alerts){
 html(dlg,'h2',a.newgame?'Horaire modifié':'Match annulé');
 html(dlg,'p',esc(game27(a.oldgame)));
 if(a.newgame)html(dlg,'p','<b>Nouveau créneau · '+date(a.newgame.day)+' à '+esc(a.newgame.hour)+'</b>')
 }
 button(dlg,'J’ai lu',()=>run(async()=>{await rpc('seen30',{ids:data.alerts.map(x=>x.id)});dlg.close()}),'');
 dlg.showModal()
 }
 }finally{polling30=false}
}
setInterval(()=>poll30().catch(()=>{}),30000);
document.addEventListener('visibilitychange',()=>poll30().catch(()=>{}));

let super35=false,bin35=[];
async function calendarAction35(op,p){
 await rpc(op,p);
 const fresh=await rpc('read');
 if(role!==fresh.role)return;
 setFixtures30(fresh);calendar23();
 return op==='archive35'?'Événement retiré de tous les calendriers.':'Événement restauré.'
}
function setFixtures30(state){
 super35=!!(state.v35&&state.superAdmin&&role==='Admin'&&!simulation);
 bin35=super35?state.bin35||[]:[];
 fixtures23=role==='Arbitre'?state.rows.filter(x=>!x.excluded35&&x.owner_id===user.id&&!['Refusé','Supprimé'].includes(x.state)).map(x=>({...x.data,status24:x.state})):state.fixtures||(simulation?rows.filter(x=>!['Refusé','Supprimé'].includes(x.state)).map(x=>x.data):[]);

 for(const g of state.upcoming34||[])if(!fixtures23.some(x=>x.gid===g.gid)&&!state.calls?.some(x=>x.gid===g.gid))fixtures23.push({...g,first:'À désigner'});
 for(const g of state.calls||[]){
 if(g.excluded35)continue;
 const filed=fixtures23.find(x=>!x.called&&x.gid===g.gid&&['day','hour','teams','place','cat','first','last'].every(k=>x[k]===g[k]));
 if(filed)filed.called=true;else fixtures23.push(g)
 }
}
let fixtures23=[],selected23=today(),query23='';
function calendar23(){
 const root=$('calendar');root.replaceChildren();
 const panel=html(root,'article','<h2>Calendrier des rencontres</h2><small>Convocations et feuilles d’indemnité déposées, hors refus et corbeille. Les arbitres sont regroupés par rencontre.</small><label>Rechercher dans le mois<input type="search" placeholder="Arbitre, équipe, lieu ou catégorie"></label><div class="month23"></div><div class="days23"></div><div class="list23"></div>');
 if(role==='Arbitre'){
 panel.querySelector('h2').textContent='Mes arbitrages';
 panel.querySelector('small').textContent='Tes convocations et tes feuilles d’indemnité déposées, hors refus et corbeille.';
 panel.querySelector('input').placeholder='Équipe, lieu ou catégorie';
 }
 if(super35&&bin35.length){
 const bin=html(root,'details','<summary>Corbeille du calendrier · '+bin35.length+'</summary>');
 for(const entry of bin35){
 const row=html(bin,'article',esc(game27({...entry,day:entry.day35})));
 button(row,'Restaurer dans le calendrier',()=>run(()=>calendarAction35('restore35',{batch:entry.batch})))
 }
 }
 const input=panel.querySelector('input'),bar=panel.querySelector('.month23'),grid=panel.querySelector('.days23'),list=panel.querySelector('.list23');
 input.value=query23;
 const fold=t=>t.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
 const iso=d=>d.toLocaleDateString('sv-SE'),fmt=(d,opt)=>d.toLocaleDateString('fr-FR',opt);
 function paint(){
 const [y,m]=selected23.split('-').map(Number),start=new Date(y,m-1,1,12),month=selected23.slice(0,7);
 const groups=new Map();
 for(const x of fixtures23){
 if(!x.day?.startsWith(month))continue;
 const key=x.gid||JSON.stringify([x.day,x.hour,x.cat,x.kind,x.place,x.teams].map(v=>fold(v||'')));
 if(!groups.has(key))groups.set(key,{...x,refs:[],pieces31:[],ids43:[],fees35:[]});
 if(x.docs31?.length)groups.get(key).ids43.push(x.docs31[0].split('/')[1]);
 if(x.fid35)groups.get(key).fees35.push(x.fid35);
 if(role==='Table')for(const path of x.docs31||[])groups.get(key).pieces31.push({path,who:[x.first,x.last].filter(Boolean).join(' ')})
 groups.get(key).refs.push([x.first,x.last].filter(Boolean).join(' ')||'Nom indisponible')
 }
 const matches=[...groups.values()].filter(x=>fold([x.place,x.teams,x.cat,x.kind,...x.refs].join(' ')).includes(fold(query23))).sort((a,b)=>(a.day+a.hour).localeCompare(b.day+b.hour));
 bar.replaceChildren();grid.replaceChildren();list.replaceChildren();
 function move(n){selected23=iso(new Date(y,m-1+n,1,12));paint()}
 button(bar,'‹',()=>move(-1)).ariaLabel='Mois précédent';
 html(bar,'b',fmt(start,{month:'long',year:'numeric'}));
 button(bar,'›',()=>move(1)).ariaLabel='Mois suivant';
 for(const day of ['Lu','Ma','Me','Je','Ve','Sa','Di'])html(grid,'small',day);
 for(let i=0;i<(start.getDay()+6)%7;i++)html(grid,'span','');
 for(let i=1;i<=new Date(y,m,0).getDate();i++){
 const day=month+'-'+String(i).padStart(2,'0'),n=matches.filter(x=>x.day===day).length;
 const b=button(grid,i,()=>{selected23=day;paint();list.scrollIntoView({block:'nearest'})},day===selected23?'chosen23':n?'has23':'empty23');
 b.setAttribute('aria-label',date(day)+' · '+n+' rencontre(s)');b.setAttribute('aria-pressed',String(day===selected23));
 if(n)html(b,'span',String(n));
 }
 const nav=html(list,'div','');nav.className='month23';
 button(nav,'Aujourd’hui',()=>{selected23=today();query23=input.value='';paint()});
 button(nav,'Tout le mois · '+matches.length,()=>{selected23=month+'-00';paint()});
 const visible=matches.filter(x=>selected23.endsWith('-00')||x.day===selected23);
 if(!visible.length)html(list,'p',selected23.endsWith('-00')?'Aucune rencontre ce mois-ci.':'Aucune rencontre le '+date(selected23)+'.');
 for(const x of visible){
 const item=html(list,'div','');item.className='game23';item.dataset.gid43=x.gid||'';item.dataset.ids43=(x.ids43||[]).join(',');
 html(item,'small',esc(date(x.day)+' · '+x.hour+' · '+x.cat+' · '+x.kind));
 html(item,'b',esc(x.teams));html(item,'div',esc(x.place+(x.score?' · '+x.score:'')));
 if(role==='Arbitre'&&x.gid&&page==='calendar'){const hit=alerts43.filter(n=>n.kind==='call'&&n.id===x.gid);if(hit.length)refresh43(hit.map(n=>n.token))}
 if(role==='Arbitre')html(item,'p',x.status24==='Convoqué'?'<b>Convocation confirmée</b>':'<b>Ma feuille d’indemnité</b> · '+esc(x.status24));
 else html(item,'p','<b>'+ (x.refs.length>1?'Arbitres':'Arbitre')+'</b> · '+esc(x.refs.join(', ')))
 if(super35&&(x.gid||x.fees35.length)){
 button(item,'Supprimer du calendrier',()=>{
 if(confirm('Retirer cette rencontre de tous les calendriers ?\n\n'+game27(x)+'\n'+x.refs.join(', ')+'\n\nLa rencontre disparaîtra aussi de la saisie des arbitres. Le suivi administratif, les accès QR et les feuilles existantes sont conservés. Aucun mail ne sera envoyé. Restauration possible dans la corbeille du calendrier.'))run(()=>calendarAction35('archive35',x.gid?{gid:x.gid}:{fees:x.fees35}))
 },'bad')
 }
 if(role==='Table'){
 const docs=x.pieces31;
 if(!docs.length)html(item,'small',x.kind==='Plateau'?'Plateau · aucune pièce déposée.':'Aucune pièce déposée pour cette rencontre.');
 else{
 const box=html(item,'details','<summary style="cursor:pointer;padding:12px 0;font-weight:700">Documents du match ('+docs.length+')</summary>');
 box.ontoggle=()=>{if(box.open)refresh43((x.ids43||[]).map(id=>'table/'+id))};
 for(const {path,who} of docs){
 const name=path.split('/').pop(),[kind,no]=name.split('.')[0].split('-');
 const label=docLabel41(path);
 const row=html(box,'div','<p>'+esc(who)+'</p>');
 button(row,label,()=>run(async()=>{
 const {data,error}=await api.storage.from('arbitrage').download(path);
 if(error)throw Error('Document indisponible. Actualise le calendrier et réessaie.');
 if(!row.isConnected||role!=='Table')return;
 const modal=document.createElement('dialog');modal.style.cssText='max-width:94vw;max-height:90vh;padding:14px;border:0;border-radius:14px;overflow:auto';
 html(modal,'h3',esc(label+' · '+who));
 button(modal,'Fermer',()=>modal.close());
 button(modal,'Télécharger',()=>download(data,name));
 const url=URL.createObjectURL(name.endsWith('.pdf')?data.slice(0,data.size,'application/pdf'):data);
 if(name.endsWith('.pdf')){
 const pdf=document.createElement('iframe');pdf.title=label;pdf.src=url;pdf.style.cssText='display:block;width:82vw;height:60vh;border:none';modal.append(pdf)
 }else{
 const pic=new Image();pic.alt=label;pic.style.cssText='display:block;max-width:100%;max-height:65vh;margin-top:12px;object-fit:contain';pic.onerror=()=>pic.replaceWith('Aperçu indisponible. Télécharge la photo pour la consulter.');pic.src=url;modal.append(pic)
 }
 modal.onclose=()=>{URL.revokeObjectURL(url);modal.remove()};
 row.append(modal);modal.showModal()
 }))
 }
 }
 }
 }
 }
 input.oninput=()=>{query23=input.value;selected23=selected23.slice(0,7)+'-00';paint()};paint()
}

let incoming36=new URLSearchParams(location.search).get('demandes')==='1';
function badge36(count){
 const tab=document.querySelector('#nav [data-tab=admin]');
 if(!tab||role!=='Admin'||simulation)return;
 tab.querySelector('.badge36')?.remove();
 if(count)html(tab,'span',String(count)).className='badge36';
 $('pending').textContent='Demandes en attente · '+count;
}
function open36(){
 if(role!=='Admin')return;
 show('admin');$('users33').open=true;$('findUser').value='';$('whichUser').value='Non activé';filterUsers();
 $('pending').scrollIntoView({block:'start'});$('pending').focus({preventScroll:true})
}
function alert36(state,initial){
 if(simulation||role!=='Admin')return;
 const pending=(state.users||[]).filter(u=>u.profil==='Non activé'),n=pending.length;
 badge36(n);
 if(incoming36){
 incoming36=false;history.replaceState(null,'',location.pathname);open36();return
 }
 if(!initial||!n)return;
 const dialog=document.createElement('dialog');dialog.id='requests36';document.body.append(dialog);
 html(dialog,'h2',n===1?'Une inscription en attente':n+' inscriptions en attente');
 const verified=pending.filter(u=>u.confirmed).length;
 html(dialog,'p',verified===n?'Vérifie les identités avant d’attribuer les profils.':verified+' sur '+n+' avec une adresse e-mail confirmée.');
 button(dialog,'Voir les demandes',()=>{dialog.close();open36()},'');
 button(dialog,'Plus tard',()=>dialog.close());
 dialog.onclose=()=>dialog.remove();dialog.showModal()
}
async function load(initial=false,next=role){
 let state=await rpc('read',next?{_active:next}:{});
 const trainingLink=new URLSearchParams(location.search).get('formation');
 if(initial&&!simulation&&['docs','quiz'].includes(trainingLink)&&state.role!=='Arbitre'&&state.roles?.includes('Arbitre'))state=await rpc('read',{_active:'Arbitre'});
 if(incoming36&&initial&&!simulation&&state.role!=='Admin'&&state.roles?.includes('Admin'))state=await rpc('read',{_active:'Admin'});
 if(state.version!==10)throw Error('Exécute le script 10_tresorerie.sql dans Supabase.');
 if(!state.v19&&!simulation)throw Error('Exécute 19_admin.sql dans Supabase.');
 if(!state.v16)throw Error('Exécute 16_identite.sql dans Supabase après la migration V15.');
 if(!state.v15)throw Error('Mise à jour nécessaire : exécute 15_cagnotte_stats.sql dans Supabase.');
 if(!simulation&&!state.v30)throw Error('Exécute 30_rencontres.sql dans Supabase.');
 if(!simulation&&!state.v29)throw Error('Exécute 29_remplacements.sql dans Supabase.');
 if(!simulation&&!state.v28)throw Error('Exécute 28_depuis_V24.sql dans Supabase.');
 if(!simulation&&!state.v27)throw Error('Exécute 27_depuis_V24.sql dans Supabase.');
 if(!simulation&&!state.v26)throw Error('Exécute 26_arbitres.sql dans Supabase.');
 if(!simulation&&!state.v34)throw Error('Exécute 34_tournois.sql dans Supabase.');if(!simulation&&!state.v23)throw Error('Exécute 23_profils_calendrier.sql dans Supabase.');
 if(!simulation&&!state.v22)throw Error('Exécute 22_saison.sql dans Supabase.');
 season22=state.sy?state.sy+'–'+(state.sy+1):statSeason(today());
 held15=!!state.held;blocked15=state.blocked||[];statsData=[];$('statistics').replaceChildren();if(initial)statsFilters={};
 $('active').replaceChildren(...state.roles.map(r=>new Option(state.superAdmin&&r==='Admin'?'Super Admin':roleLabel(r),r,false,r===state.role)));
 $('switcher').hidden=state.roles.length<2;
 if(initial){$('search').value=$('filter').value=$('season').value='';$('sheet').reset();for(let k of ['entries','balance','groups','accounts','grid','log'])$(k).replaceChildren()}
({role,cfg,rows}=state);rates=cfg.rates||{};
 $('login').hidden=true;$('signup').hidden=true;$('forgotForm').hidden=true;$('recoveryForm').hidden=true;$('accountSecurity').hidden=simulation;$('changePasswordForm').reset();$('nav').hidden=false;$('out').hidden=simulation;$('who').textContent=[state.superAdmin&&role==='Admin'?'Super Admin':roleLabel(role),[state.identity?.first,state.identity?.last].filter(Boolean).join(' ')||'Identité à compléter',state.identity?.lic?'Licence n° '+state.identity.lic:'Licence non renseignée'].join(' · ');
 $('reader45').close();$('memo44').close();$('panel43').close();$('items43').replaceChildren();alerts43=[];seq43++;$('bell43').hidden=!!simulation;paint43();refresh43();
 $('pairDlg40').close();$('pairDlg40').replaceChildren();inbox40=[];
 $('planning34').replaceChildren();$('nav').replaceChildren();let root=role==='Admin'?'admin':'home';
 setFixtures30(state);away28(state);
 if(!simulation&&['Admin','Responsable'].includes(role))button($('nav'),'Planning et QR',()=>run(()=>planning34()),'').dataset.tab='planning34';

 setTimeout(()=>{if(inbox40.length)inboxUpdate40(inbox40);poll30().catch(()=>{})},350);
 $('calendar').replaceChildren();if(initial){selected23=today();query23=''}
 if(role!=='Table')button($('nav'),role==='Admin'?'Administration':'Suivi',()=>show(root),'').dataset.tab=root;
 if(role==='Arbitre')button($('nav'),'+ Saisir',()=>{if(readyForFee()){if(draft30)resetForm();show('newfee');if(!simulation)refresh42().catch(e=>notice(e.message,true))}},'').dataset.tab='newfee';
 birth26=simulation?'1990-01-01':state.dob||'';isRef26=state.roles.includes('Arbitre');
 $('results26').replaceChildren();
 $('training27').replaceChildren();$('track27').replaceChildren();
 if(['Arbitre','Admin','Responsable'].includes(role))button($('nav'),'Formation',()=>run(courses27),'').dataset.tab='training27';
 if(['Admin','Responsable'].includes(role))button($('nav'),'Recherche arbitres',()=>{
 nextGame29=null;$('match26').value=today();$('target26').replaceChildren(...Object.keys(rates).map(c=>new Option(c,c)));
 $('results26').replaceChildren();show('scout');run(track27)},'').dataset.tab='scout';
 profileSaved=state.saved;personal=state.identity||{};fillPersonal();
 if(['Admin','Responsable','Trésorier'].includes(role))button($('nav'),'Statistiques',()=>run(openStats),'').dataset.tab='statistics';
 {
 button($('nav'),role==='Arbitre'?'Mon calendrier':'Calendrier',()=>{show('calendar');calendar23()},'').dataset.tab='calendar';
 }
 $('personalForm').closest('article').hidden=role==='Table';
 button($('nav'),role==='Table'?'Mon compte':'Ma fiche',()=>show('personal'),'').dataset.tab='personal';
 button($('nav'),'Actualiser',()=>run(()=>page==='statistics'?openStats():load()),'');
 if(role==='Admin'&&!simulation){
 const tab=document.querySelector('#nav [data-tab=admin]');
 tab.onclick=ev=>{if(ev.target.closest('.badge36'))run(async()=>{await load();open36()});else show('admin')}
 }
 if(role==='Table'){calendar23();show('calendar');return}
 if(!initial&&page==='calendar'){calendar23();root='calendar'}
 const filterBefore=v('filter');const manager=role==='Admin';
 $('filter').querySelectorAll('[data-admin]').forEach(o=>o.remove());
 $('historyTitle').textContent=manager?'Toutes les feuilles d’indemnité':'Historique des feuilles d’indemnité';
 if(manager){
 admin(state);
 for(const [text,key] of [['En cours','open'],['Corbeille','Supprimé']]){
 const o=new Option(text,key);o.dataset.admin='1';$('filter').add(o)}
 $('filter').value=initial?'open':filterBefore;
 button($('nav'),'Feuilles d’indemnité · '+rows.filter(inProgress).length,()=>show('home'),'').dataset.tab='home';
 $('balance').replaceChildren();$('groups').replaceChildren();
 }
 {
 if(role==='Arbitre'&&initial)resetForm();
 let selected=v('season');$('season').replaceChildren(new Option('Toutes saisons',''));for(let s of [...new Set(rows.map(season))].sort().reverse())$('season').add(new Option(s,s,false,s===selected));
 if(!manager)dashboard();historyList()}
 show(manager&&!initial&&page==='home'?'home':root);alert36(state,initial);
 if(!simulation&&isRef26){inboxUpdate40(state.pairs40);partners40()}
 if(initial&&!simulation&&role==='Arbitre'&&['docs','quiz'].includes(trainingLink)){history.replaceState(null,'',location.pathname);await learnOpen38(trainingLink)}
}
function next22(y){const a=Number(y.slice(0,4))+1;return a+'–'+(a+1)}
function dashboard(){
 const current=rows.filter(x=>season(x)===season22),past=rows.filter(x=>season(x)<season22&&x.state==='Validé');
 let due=current.filter(x=>x.state==='Validé'),wait=current.filter(x=>x.state==='En attente'),paid=current.filter(x=>x.state==='Payé');
 $('balance').innerHTML='<div class=hero><div>'+(role==='Arbitre'?'Ma cagnotte':'Total à régler')+' · '+season22+'</div><strong>'+money(sum(due))+'</strong><small>'+due.length+' indemnité(s) validée(s) · '+money(sum(paid))+' versés</small>'+(role==='Trésorier'?'':'<small>'+wait.length+' dossier(s) à vérifier · '+money(sum(wait))+' en attente</small>')+'</div>';
 const hero=$('balance').firstChild;
 if(role==='Arbitre')button(hero,'Accès rapide arbitrage',memo44,'');
 html(hero,'small','Clôture le 30 juin '+season22.slice(-4)+'. Le solde restant est réservé à la licence de la saison suivante.');
 for(const yr of [...new Set(past.map(season))].sort().reverse())html($('balance'),'article','<b>'+yr+' · '+money(sum(past.filter(x=>season(x)===yr)))+'</b><br>Réservé à la licence '+next22(yr)+' · à confirmer par la trésorerie.');
 if(role==='Arbitre'){
  html(hero,'small',held15?'Paiement bloqué à ta demande. Les nouvelles indemnités continuent de s’ajouter.':'Tu peux laisser tes indemnités s’accumuler pour ta licence annuelle.');
  button(hero,held15?(due.length?'Débloquer et demander '+money(sum(due)):'Débloquer la cagnotte'):'Bloquer ma cagnotte',()=>{
   if(confirm(held15?'Lever le blocage pour les indemnités actuelles et futures et demander le paiement de tout le solde validé ?':'Suspendre le paiement de tes indemnités de la saison en cours ? Les demandes en cours seront annulées. Préviens le trésorier si un virement est déjà prévu.'))change(held15?'release':'hold',{},held15?(due.length?'Cagnotte débloquée et paiement demandé.':'Cagnotte débloquée.'):'Cagnotte bloquée. Les indemnités continuent de se cumuler.')
  },held15?'hold15':'alt15')
 }else{
  html(hero,'small','Payable maintenant : '+money(sum(due.filter(x=>!blocked15.includes(x.owner_id))))+' · Bloqué : '+money(sum(due.filter(x=>blocked15.includes(x.owner_id)))))
 }
 if(role==='Arbitre'&&due.length&&!held15){
 let b=button($('balance').firstChild,due.some(x=>!x.requested)?'Demander le paiement':'Paiement demandé',()=>{if(confirm('Demander le règlement des indemnités validées de la saison en cours ?'))change('request',{},'Demande enregistrée.')});b.disabled=due.every(x=>x.requested)}
 $('groups').replaceChildren();
 for(const yr of [season22,...new Set(past.map(season))])for(let uid of new Set([...due,...past].filter(x=>season(x)===yr).map(x=>x.owner_id))){
 const closed=yr!==season22;
 let lot=[...due,...past].filter(x=>x.owner_id===uid&&season(x)===yr),age=Math.floor((Date.now()-Math.min(...lot.map(x=>Date.parse(x.reviewed))))/86400000);
 let group=html($('groups'),'details','<summary><span>'+money(sum(lot))+'</span>'+esc(nameOf(lot[0])+' · '+yr)+'</summary><small>'+lot.length+' à régler · depuis '+age+' j</small>');
 group.dataset.fees43=lot.map(x=>x.id).join(',');
 if(!closed&&(blocked15.includes(uid)||(role==='Arbitre'&&held15))){
 html(group.querySelector('summary'),'small','Paiement bloqué par l’arbitre').className='warn';
 for(const x of lot)html(group,'p',esc(date(x.data.day)+' · '+x.data.cat+' · '+x.data.teams+' · '+money(x.price)));
 continue}
 if(!closed&&lot.some(x=>x.requested))html(group.querySelector('summary'),'small','Paiement demandé · '+money(sum(lot.filter(x=>x.requested))));
 if(age>=cfg.delai||sum(lot)>=cfg.seuil)html(group.querySelector('summary'),'small','Seuil ou délai atteint');
 if(role!=='Trésorier'){for(let x of lot)html(group,'p',date(x.data.day)+' · '+esc(x.data.cat)+' · '+money(x.price));continue}
 let form=html(group,'form','<small>Les lignes cochées seront réglées en une seule fois. Décoche une ligne pour la laisser en attente.</small>');
 for(let x of lot)html(form,'label','<input type=checkbox checked>'+esc(date(x.data.day)+' · '+x.data.teams+' · '+x.data.pay+' · '+money(x.price))+(x.requested?' · demandé':'')+(x.charge_category?'<small>À déduire du budget '+esc(x.data.cat)+' · '+money(x.price)+'</small>':'')+(x.treasury_note?'<small>Responsable arbitrage · '+esc(x.treasury_note)+'</small>':''));
 const boxes=[...form.querySelectorAll('input')],chosen=()=>lot.filter((x,i)=>boxes[i].checked);
 button(form,'Tout cocher / décocher',()=>{let on=chosen().length!==lot.length;boxes.forEach(b=>b.checked=on);update()});
 html(form,'div','<label>Mode de règlement<select name=mode><option>Virement</option><option>Chèque</option><option>Espèces</option></select></label><label>Date<input type=date required name=date max="'+today()+'" value="'+today()+'"></label><label>Référence facultative<input name=ref maxlength=80></label>');
 const mode=form.elements.mode,reference=form.elements.ref;
 if(closed)mode.replaceChildren();
 mode.add(new Option('Licence '+next22(yr),'Licence'));
 function updateRef(){reference.required=mode.value==='Licence';reference.parentNode.firstChild.textContent=reference.required?'Référence de licence obligatoire':'Référence facultative'}
 mode.onchange=updateRef;updateRef();
 if(!closed&&!simulation)for(const x of lot)if(x.data.pay==='Virement')button(form,'Consulter l’IBAN · '+date(x.data.day)+' · '+x.id.slice(0,8),()=>run(async()=>{
 const bank=await rpc('bank22',{id:x.id});alert(bank.value||'IBAN non fourni. Contacte l’arbitre.')}))
 button(form,'PDF de la sélection',()=>{if(chosen().length)pdf(chosen())});
 let b=html(form,'button','');function update(){b.textContent=(simulation?'Simuler le paiement · ':'Marquer comme payé · ')+money(sum(chosen()));b.disabled=!chosen().length}form.onchange=update;update();
 form.onsubmit=e=>{e.preventDefault();let list=chosen(),p={...Object.fromEntries(new FormData(form)),ids:list.map(x=>x.id),total:sum(list)};
 if(confirm((p.mode==='Licence'?'Confirmer la déduction déjà effectuée sur la licence '+next22(yr)+' de ':simulation?'Simuler le règlement de ':'Confirmer le règlement déjà effectué de ')+money(p.total)+' à '+nameOf(lot[0])+' ? Cette action est définitive et ne déclenche aucun virement.'))change('pay',p,'Paiement enregistré. Le justificatif est dans l’historique.')}
 }
}
function inProgress(x){return ['En attente','Validé'].includes(x.state)}
function manageFee(x,op){
 const action={trash:'Supprimer',restore:'Restaurer en attente',reopen:'Remettre en attente'}[op];
 const reason=prompt(action+' • motif obligatoire pour le journal (300 caractères maximum)')?.trim();
 if(!reason)return;
 const note=op==='trash'?'La feuille d’indemnité ira dans la corbeille et sera exclue des soldes et statistiques.':'La feuille d’indemnité devra être validée à nouveau.';
 if(confirm(action+' la feuille d’indemnité de '+nameOf(x)+' du '+date(x.data.day)+' • '+money(x.price)+' ?\n'+note+'\nLes mails déjà envoyés restent valables dans les boîtes de réception. Préviens les personnes concernées.'))change(op,{id:x.id,expected:x.state,reason},op==='trash'?'Feuille d’indemnité déplacée dans la corbeille.':'Feuille d’indemnité en attente de validation.')
}
function filtered(){return rows.filter(x=>(['catPaid','catDue'].includes(v('filter'))?x.payer==='Catégorie'&&['En attente','Hors cagnotte'].includes(x.state)&&Boolean(x.paid32)===(v('filter')==='catPaid'):v('filter')==='open'?inProgress(x):v('filter')?x.state===v('filter'):x.state!=='Supprimé')&&(!v('season')||season(x)===v('season'))&&[x.id,nameOf(x),x.data.cat,x.data.place,x.data.teams,x.data.kind,x.data.day,x.data.lic].join(' ').toLowerCase().includes(v('search').toLowerCase()))}
function historyList(){
 $('entries').replaceChildren();tickets32($('entries'));let list=filtered();if(!list.length)html($('entries'),'p','Aucun dossier pour cette sélection.');
 for(let x of list){
 let d=x.data,p=x.payment,cls={'Validé':'','Payé':'paid','En attente':'wait','Refusé':'bad'}[x.state]||'';
 let el=html($('entries'),'details','<summary><span>'+money(x.price)+'</span>'+esc(d.cat+' · '+d.kind)+'<small>'+esc(date(d.day)+' · '+nameOf(x))+'</small><small>'+esc(d.teams)+'</small><div class="tag '+cls+'">'+esc(x.state)+'</div></summary>');
 el.dataset.item43=x.id;el.ontoggle=()=>{if(el.open&&role==='Arbitre'){const n=alerts43.find(a=>a.kind==='fee'&&a.id===x.id);if(n)refresh43([n.token])}};
 for(let line of ['Dossier '+x.id.slice(0,8)+' · déposé le '+stamp(x.created),d.hour+' · '+d.place+(d.score?' · '+d.score:''),'Licence '+d.lic+' · '+d.pay,d.note,d.incident?'Rapport d’incident joint':'',x.reason,x.reviewed?'Décision le '+stamp(x.reviewed):'',x.requested?'Paiement demandé le '+stamp(x.requested):'',p?'Réglé le '+date(p.date)+' · '+p.mode+' '+p.ref+' · lot '+p.id.slice(0,8):''])if(line)html(el,'p',esc(line));
 if(x.charge_category&&role!=='Arbitre')html(el,'p',esc('Budget '+d.cat+' · '+money(x.price)+' à déduire. Paiement intégral par le club.'));
 if(d.teamA42&&d.teamB42&&!d.score)html(el,'p',esc(d.teamA42+' – '+d.teamB42));
 if(d.partner40)html(el,'p','Binôme · '+esc(d.partner40)+' · '+esc(d.pairStatus40));
 payment32(el,x);
 if(x.route34==='via'){
 html(el,'p',esc(x.received34?'Fonds reçus le '+stamp(x.received34):'Financement catégorie via le club · fonds à recevoir'));
 if(role==='Trésorier'&&!x.received34&&['Validé','Payé'].includes(x.state))button(el,'Confirmer les fonds reçus',()=>{if(confirm('Confirmer la réception de '+money(x.price)+' pour cette feuille ?'))change('receipt34',{id:x.id},'Réception enregistrée.')})
 }

 if(x.payer&&x.route34!=='via')html(el,'output',x.payer==='Catégorie'?'Catégorie · aucun règlement du club':'Pris en charge par le club');
 if(x.treasury_note&&role!=='Arbitre')html(el,'p','<b>Message à la trésorerie</b><br>'+esc(x.treasury_note));
 button(el,'Feuille d’indemnité PDF',()=>pdf([x]));
 if(p)button(el,'Récapitulatif du paiement',()=>pdf(rows.filter(y=>y.payment?.id===p.id)));
 for(let path of d.files||[])button(el,docLabel41(path),()=>run(async()=>{let {data,error}=await api.storage.from('arbitrage').download(path);if(error)throw error;download(data,path.split('/').pop())}));
 if(role==='Admin'){
 if(x.state==='Validé'&&season(x)===season22&&blocked15.includes(x.owner_id))html(el,'p','Cagnotte bloquée par l’arbitre. Seul l’arbitre peut la débloquer.').className='warn';
 if(x.state==='Validé')button(el,'Remettre en attente',()=>manageFee(x,'reopen'));
 if(inProgress(x))button(el,'Supprimer la feuille d’indemnité',()=>manageFee(x,'trash'),'bad');
 if(x.state==='Supprimé')button(el,'Restaurer en attente',()=>manageFee(x,'restore'));
 }
 if(['Admin','Responsable'].includes(role)&&x.state==='En attente'&&x.owner_id===user.id){
 html(el,'p','Tu as déposé cette fiche avec ce compte. Un autre responsable arbitrage ou admin doit la valider ou la refuser. Changer de profil ne change pas le compte.').className='warn';
 }else if(['Admin','Responsable'].includes(role)&&x.state==='En attente'){
 if(x.payer==='Catégorie'){
 button(el,'Valider hors cagnotte',()=>{if(confirm('Valider cette feuille d’indemnité sans demander de paiement au club ?'))change('approve',{id:x.id},'Feuille d’indemnité validée hors cagnotte.')},'')
 }else{
 const charge=html(el,'label','<input type=checkbox>À déduire du budget '+esc(d.cat)).firstElementChild;
 if(x.route34==='via')charge.parentElement.hidden=true;
 html(el,'small','Le club verse la totalité à l’arbitre, même si la case est cochée.');
 const note=html(el,'label','Message au trésorier (facultatif)<textarea rows=2 maxlength=600 placeholder="Ex. Imputer au budget du tournoi"></textarea>').firstElementChild;
 html(el,'small','Visible du responsable arbitrage et du trésorier, ainsi que de l’admin en copie du mail.');
 button(el,'Valider',()=>{if(confirm('Valider '+money(x.price)+' pour '+nameOf(x)+' à payer par le club ?'+(charge.checked?' À déduire du budget '+d.cat+'.':'')))change('approve',{id:x.id,charge_category:charge.checked,treasury_note:note.value.trim()},'Dossier validé.')},'');
 }
 button(el,'Refuser avec un motif',()=>{let reason=prompt('Motif du refus');if(reason?.trim())change('reject',{id:x.id,reason},'Refus enregistré.')},'bad')}
 if(role==='Arbitre'&&x.state==='Refusé')button(el,'Corriger et redéposer',()=>{if(!readyForFee())return;resetForm(d);show('newfee');notice('Joins de nouveau les justificatifs. Le dossier refusé reste archivé.')});
 }}
for(let k of ['filter','season','search'])$(k).oninput=historyList;
function download(blob,name){let link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)}
$('csv').onclick=()=>{
 let lines=[['Dossier','Arbitre','Licence','Date','Type','Catégorie','Lieu','Affiche','Résultat','Montant EUR','Statut','Lot','Règlement','Mode','Référence'],...filtered().map(x=>[x.id,nameOf(x),x.data.lic,date(x.data.day),x.data.kind,x.data.cat,x.data.place,x.data.teams,x.data.score,x.price.toFixed(2).replace('.',','),x.state,x.payment?.id,x.payment?.date,x.payment?.mode,x.payment?.ref])];
 lines[0].push('Circuit','Fonds catégorie reçus le');filtered().forEach((x,i)=>lines[i+1].push(routes34[x.route34]||'',x.received34?stamp(x.received34):''));lines[0].push('Payeur','Règlement catégorie déclaré le','Déclaré par');filtered().forEach((x,i)=>lines[i+1].push(x.payer||'',x.paid32?stamp(x.paid32):'',x.via32||''))
 if(role!=='Arbitre'){lines[0].push('Budget à imputer','À déduire EUR','Message trésorerie');filtered().forEach((x,i)=>lines[i+1].push(x.charge_category?x.data.cat:'',x.charge_category?money(x.price).replace(' €',''):'',x.treasury_note||''))}
 download(new Blob(['\ufeff'+lines.map(l=>l.map(a=>'"'+String(a??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n')],{type:'text/csv'}),'Arbitrage.csv')};
const photos14={match:[],roster:[],roster2:[],report:[]};
let photoTasks=0,photoGeneration=0;
function resetPhotos(){
 photoGeneration++;
 for(const k of Object.keys(photos14)){photos14[k]=[];renderPhotos(k)}
}
function renderPhotos(k){
 const box=$(k+'List');for(const img of box.querySelectorAll('img'))URL.revokeObjectURL(img.src);
 box.replaceChildren();
 photos14[k].forEach((file,i)=>{
 const row=html(box,'div','');row.className='photoRow';
 if(file.type.startsWith('image/')){const img=document.createElement('img');img.src=URL.createObjectURL(file);img.alt='Photo '+(i+1);row.append(img)}
 const label=document.createElement('span');label.textContent='Pièce '+(i+1)+' · '+Math.ceil(file.size/1024)+' Ko';row.append(label);
 button(row,'Retirer',()=>{photos14[k].splice(i,1);renderPhotos(k)},'bad')
 })
}
async function preparePhoto(f){
 if(!f.type.startsWith('image/'))return f;
 let image;
 try{
 image=await createImageBitmap(f,{imageOrientation:'from-image'});
 const ratio=Math.min(1,2600/Math.max(image.width,image.height));
 const c=document.createElement('canvas');c.width=Math.round(image.width*ratio);c.height=Math.round(image.height*ratio);
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.91));
 if(blob)return new File([blob],'photo.jpg',{type:'image/jpeg'})
 }catch{}finally{image?.close()}
 return f
}
for(const k of Object.keys(photos14)){
 const box=$(k+'Box'),file=$(k),cam=$(k+'Camera');
 for(const el of [file,cam])el.onchange=async()=>{
 const generation=photoGeneration,files=Array.from(el.files);el.value='';photoTasks++;
 const indicator=$(k+'Progress');indicator.hidden=false;
 try{for(const f of files){
 const result=await preparePhoto(f);
 if(generation!==photoGeneration||file.disabled)break;
 if(!result.size||result.size>12582912||(!/^image\/(jpeg|png|heic|heif|webp)$/.test(result.type)&&!(k==='report'&&result.type==='application/pdf'))){notice('Pièce non acceptée. Choisis une image compatible de 12 Mo maximum ou un PDF pour le rapport.',true);continue}
 photos14[k].push(result);renderPhotos(k)
 }}finally{photoTasks--;indicator.hidden=true}
 };
 $(k+'Take').onclick=()=>cam.click();$(k+'Pick').onclick=()=>file.click()
}
$('sheet').addEventListener('reset',resetPhotos)

function category(){partners40();let s=$('kind'),old=s.value;s.replaceChildren(new Option('Choisir le type','',true,true));if(v('cat'))types.forEach((t,i)=>{if(i>=3||rates[v('cat')]?.[i]!=null||t===(draft30?.plan?.type34||draft30?.type34))s.add(new Option(t,t,false,t===old))});sync()}
function required(k,on){$(k).disabled=!on;$(k).required=on&&!(k in photos14)}
const tour=()=>['Tournoi','3vs3'].includes(v('kind')),amount=()=>(draft30?.plan?.rate??draft30?.rate)??(tour()?+v('fee'):rates[v('cat')][types.indexOf(v('kind'))]);
function sync(){
let p=!v('kind')||v('kind')==='Plateau';$('photos').hidden=p;$('hint').hidden=v('kind')!=='Plateau';for(let k of ['match','roster','roster2'])required(k,!p);
$('custom').hidden=!tour();required('fee',tour());$('total').textContent=!v('kind')?'Choisis un type de rencontre':(['Tournoi','Amical'].includes(v('kind'))||/^loisirs?$/i.test(v('cat')))?'Paiement direct par la catégorie · hors cagnotte'+(tour()?'':' · '+money(amount())):tour()?'Montant libre · paiement par le club.':'Indemnité • '+money(amount());
form34();$('reportbox').hidden=!$('incident').checked;required('report',$('incident').checked);$('keepLabel').hidden=$('bank').hidden=v('pay')!=='Virement';$('iban').required=false;$('iban').disabled=$('bank').hidden}
$('cat').onchange=()=>{$('kind').value='';category()};for(let k of ['kind','pay','incident'])$(k).onchange=sync;
function labels42(){
 for(const [side,fallback] of [['A','Équipe 1'],['B','Équipe 2']]){
 const label=v('team'+side+'42')||fallback
 for(const prefix of ['roster','score'])$(prefix+side+'42').textContent=label
 }
}
for(const side of ['A','B'])$('team'+side+'42').oninput=labels42
const fields=['day','hour','place','teams','rouen','visiteur','note',...profile];
function resetForm(d){
 link30(null);
 key40='';$('sheet').reset();$('cat').replaceChildren(new Option('Choisir la catégorie','',true,true));for(let c of Object.keys(rates))$('cat').add(new Option(c,c));
 $('day').value=today();fillSheet();
 if(d){for(let k of fields)if(!protectedFields.includes(k))$(k).value=d[k]??'';$('cat').value=d.cat;$('incident').checked=d.incident;$('iban').value=d.iban||''}
 $('teamA42').value=d?.teamA42||'Rouen';$('teamB42').value=d?.teamB42||'Visiteur';labels42();
 adapt26();category();if(d){$('kind').value=d.kind;sync()}
 if(!d&&!simulation&&role==='Arbitre')match34().catch(()=>{});
 $('identity').open=!personal.lic||!!d||(v('pay')==='Virement'&&!v('iban'))
}
$('sheet').addEventListener('invalid',e=>{if($('identity').contains(e.target))$('identity').open=true},true);
$('sheet').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(!readyForFee())return;
 if(!v('cat')||!v('kind'))throw Error('Choisis la catégorie et le type de rencontre.');
 if(!valid26(birth26,v('day'),v('cat')))throw Error('Catégorie non autorisée à cette date.');
 if(protectedFields.some(k=>v(k)!==String(personal[k]).trim()))throw Error('Identité différente de Ma fiche. Actualise la page.');
 let id=crypto.randomUUID(),data=Object.fromEntries([...fields,'cat','kind'].map(k=>[k,v(k)])),price=amount();
 data.teamA42=v('teamA42');data.teamB42=v('teamB42')
 if(!data.teamA42||!data.teamB42)throw Error('Indique le nom des deux équipes.')
 if(!!data.rouen!==!!data.visiteur){$(data.rouen?'visiteur':'rouen').focus();throw Error('Renseigne les deux scores ou laisse les deux cases vides.')}
 if(draft30)data.gid=draft30.gid;
 else if(!simulation){
 const same=(await rpc('plans34',{day:data.day})).filter(g=>g.day===data.day&&g.cat===data.cat&&g.hour===data.hour);
 if(same.length&&!confirm('Rencontre possible • '+same.map(game27).join(', ')+' — Continuer avec une déclaration indépendante ? Annule pour rattacher ta feuille.')){await match34();return 'Choisis la rencontre proposée au-dessus du financement.'}
 }
 data.iban=$('iban').disabled?'':v('iban');data.incident=$('incident').checked;data.files=[];
 if(photoTasks)throw Error('Patiente pendant la préparation des photos.')
 const selected40=v('partner40')
 if(selected40&&!confirm('Déclarer ce match avec '+$('partner40').selectedOptions[0].text+' ? Son nom sera indiqué comme étant à confirmer dans le mail.'))return
 let uploads=[];
 for(let k of ['match','roster','roster2','report'])if(!$(k).disabled){
 if(photoTasks)throw Error('Patiente pendant la préparation des photos.')
 if(!photos14[k].length)throw Error('Ajoute une pièce pour : '+({match:'feuille de match',roster:'roster de l’équipe 1',roster2:'roster de l’équipe 2',report:'rapport d’incident'})[k])
 let i=0;for(let file of photos14[k]){
 let ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif','application/pdf':'pdf'}[file.type];
 if(!ext||(ext==='pdf'&&k!=='report')||!file.size||file.size>12582912)throw Error('Fichier invalide. Photo JPEG, PNG, WebP, HEIC ou HEIF, rapport PDF accepté. Maximum 12 Mo.');
 let path=user.id+'/'+id+'/'+(k==='roster2'?'roster':k)+'-'+((k==='roster'?10000:k==='roster2'?20000:0)+(++i))+'.'+ext;uploads.push({file,path});data.files.push(path)}}
 for(let {file,path} of uploads){notice('Dépôt des documents…');let {error}=await api.storage.from('arbitrage').upload(path,file);if(error)throw error}
 await rpc('submit',{id,data,price,partner40:selected40||null,route:v('route34'),paid:$('paid34').checked,remember:$('keep').checked});await load();resetForm()
 },'Dossier enregistré et transmis au responsable arbitrage dans son espace.')};
function indemnityPDF(PDF,list,test=false){
 const doc=new PDF({unit:'mm',format:'a4',compress:true}),navy='#10263F',teal='#006B5B',mint='#78E3C4',gray='#486079',light='#EFF5F7',white='#FFFFFF'
 const clean=t=>String(t??'').normalize('NFC').replace(/[\u00a0\u202f]/g,' ').replace(/[^\x20-\xff€’–—œŒ•]/g,' ').replace(/ +/g,' ').trim()||'—'
 const eur=n=>Number(n).toFixed(2).replace('.',',')+' €'
 const day=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'—'
 const when=s=>s?new Date(s).toLocaleString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'}):'—'
 const total=list.reduce((a,r)=>a+Math.round(r.price*100),0)/100
 const rect=(x,y,w,h,c,r=0)=>{doc.setFillColor(c);if(r)doc.roundedRect(x,y,w,h,r,r,'F');else doc.rect(x,y,w,h,'F')}
 function text(t,x,y,size=10,color=navy,bold=false,width=180,right=false){
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color)
  const v=clean(t);if(doc.getTextWidth(v)>width)doc.setFontSize(size*width/doc.getTextWidth(v))
  doc.text(v,x,y,{align:right?'right':'left'})
 }
 const label=(t,x,y)=>text(t,x,y,8,gray,true)
 const rule=(y)=>rect(15,y,180,.3,'#D6E2E7')
 doc.setProperties({title:'CHAR Rouen - Indemnités d’arbitrage',author:'CHAR Rouen'})
 for(const [i,x] of list.entries()){
  const d=x.data,p=x.payment,ref=x.id.slice(0,8).toUpperCase(),cat=x.payer==='Catégorie',paid=x.state==='Payé'
  let y=0
  function top(){
   if(doc.getNumberOfPages()>1||i||y)doc.addPage()
   rect(0,0,210,39,navy);rect(0,39,210,1.3,mint)
   text('///',15,13,19,mint,true);text('CHAR   /   ROUEN',27,12,10,white,true)
   text(test?'TEST - DOCUMENT FICTIF':'DOSSIER   /   '+ref,195,12,10,test?'#FFDA76':mint,true,85,true)
   text('Feuille d’indemnité',15,29,25,white,true)
   text('ARBITRAGE',195,29,10,white,true,50,true)
   rule(280);text('CHAR Rouen   /   '+ref+'   /   Document confidentiel',15,287,8,gray)
   text('Page '+doc.getNumberOfPages(),195,287,8,gray,true,30,true)
   y=49
  }
  top()
  rect(15,48,180,25,'#DCF5ED',3)
  text(cat?'Règlement par la catégorie':paid?'Indemnité réglée':x.state==='Refusé'?'Indemnité refusée':'Indemnité forfaitaire',20,58,12,teal,true)
  text(x.state+'   /   '+d.cat+'   /   '+d.kind,20,66,10,teal,false,100)
  text(eur(x.price),190,64,23,teal,true,61,true)
  y=80
  function room(h){if(y+h>277){top();text('Suite   /   '+ref+'   /   '+d.first+' '+d.last,15,y,11,teal,true);y+=10}}
  function title(t){room(20);text(t,15,y+4,12,teal,true);y+=7;rule(y);y+=6}
  function row(a,b,c='',e=''){
   room(15);label(a,15,y);text(b,15,y+6,10.5,navy,true,c?85:180)
   if(c){label(c,108,y);text(e,108,y+6,10.5,navy,true,87)}y+=14
  }
  function note(a,b){
   if(!b)return
   doc.setFont('helvetica','normal');doc.setFontSize(10)
   const lines=doc.splitTextToSize(clean(b),177)
   room(12);label(a,15,y);y+=5
   for(const line of lines){room(6);text(line,15,y,10);y+=5}y+=3
  }
  title('Arbitre')
  row('NOM ET PRÉNOM',d.last+' '+d.first,'LICENCE',d.lic)
  row('ADRESSE',[d.street,d.zip,d.city].filter(Boolean).join('  '))
  title('Rencontre')
  row('DATE ET HEURE',day(d.day)+' à '+d.hour,'PATINOIRE OU VILLE',d.place)
  row('ÉQUIPES OU ÉVÉNEMENT',d.teams)
  if(d.teamA42&&d.teamB42)row('ÉQUIPES ET RÉSULTAT',d.score||d.teamA42+' – '+d.teamB42)
  title('Règlement et suivi')
  row('MODE DEMANDÉ',d.pay,'IMPUTATION',cat?'Règlement direct par la catégorie':x.route34==='via'?'Catégorie via le club':x.charge_category?'Club • budget '+d.cat:'Club')

  row('DÉPÔT',when(x.created),'DÉCISION',when(x.reviewed))
  if(p){row('RÈGLEMENT',day(p.date)+' • '+p.mode,'RÉFÉRENCE',p.ref);row('LOT',p.id)}
  if(list.length>1)row('TOTAL DES '+list.length+' INDEMNITÉS',eur(total),'FICHE',String(i+1)+' / '+list.length)
  if(x.charge_category)note('BUDGET','Le club verse la totalité à l’arbitre. Déduire '+eur(x.price)+' du budget '+d.cat+'.')
  note('MOTIF DU REFUS',x.reason)
  note('COMMENTAIRE DE L’ARBITRE',d.note)
  note('MESSAGE À LA TRÉSORERIE',x.treasury_note)
  room(36);y=Math.max(y,239)
  rect(15,y,87,24,light,2);rect(108,y,87,24,light,2)
  label('SIGNATURE DE L’ARBITRE',20,y+6);label('VISA DU RESPONSABLE ARBITRAGE',113,y+6)
  text('Trésorerie     /     Reçu le  ........................     Réglé le  ........................     Mode  ................................',15,y+32,9,gray)
 }
 return doc
}
function pdf(list,raw=false){
 const doc=indemnityPDF(jspdf.jsPDF,list,simulation)
 if(raw)return doc.output('arraybuffer')
 doc.save((simulation?'TEST-':'')+'Indemnite-'+list[0].id.slice(0,8)+'.pdf')
}
function addRate(c,values){
 let row=$('grid').insertRow();row.dataset.cat=c;row.insertCell().textContent=c;
 for(let a of values){let input=document.createElement('input');input.type='number';input.min=0;input.max=9999;input.step='.01';input.value=a??'';row.insertCell().append(input)}}
$('add').onclick=()=>{let c=prompt('Nom de la catégorie')?.trim();if(c&&/^[\p{L}\d .-]{1,14}$/u.test(c)&&!all('#grid tr').some(x=>x.dataset.cat===c))addRate(c,[null,null,null])};
function roleLabel(r){return r==='Table'?'Référent table de marque':r==='Responsable'?'Responsable arbitrage':r}
function hasRefRole(u){return u.confirmed&&u.profil!=='Suspendu'&&u.profil!=='Non activé'&&u.roles.includes('Responsable')}
function admin(state){
 for(let k of ['seuil','delai'])$(k).value=cfg[k]??'';
 $('mails').replaceChildren();for(let x of state.mailhistory||[]){let line=html($('mails'),'p',esc(stamp(x.created)+' · '+({request36:'Nouvelle inscription',accept36:'Inscription validée',decline36:'Inscription refusée',schedule30:'Changement de match',away29:'Alerte indisponibilité',cancel29:'Annulation de convocation',call28:'Convocation',invite27:'Disponibilité',summary27:'Récapitulatif invitations',submit:'Arbitrage',table:'Table de marque',validated:'Trésorerie',request:'Demande',pay:'Paiement',approve:'Validation',reject:'Refus'}[x.action]||x.action)+' · '+x.dest+(x.copie?' · Cc '+x.copie:'')+' · '+x.statut));if(!['schedule30','away29','cancel29','call28','invite27','summary27'].includes(x.action)&&state.roles.includes('Responsable')&&!['Accepté par Resend','Accepté par Outlook'].includes(x.statut)&&!x.statut?.startsWith('En cours'))button(line,'Préparer le mail Outlook (.eml)',()=>run(()=>draft(x.id),'Ouvre le fichier .eml et vérifie les pièces avant envoi.'))}
 $('grid').replaceChildren();for(let [c,a] of Object.entries(rates))addRate(c,a);
 $('accounts').replaceChildren();
 let users=state.users||[],waiting=u=>u.profil==='Non activé';
 $('ownerAlert').hidden=state.superAdmin!==undefined;
 const countRefs=users.filter(hasRefRole).length;
 const warning=$('refsWarning');
 warning.hidden=countRefs>=2;
 warning.textContent=warning.hidden?'':(countRefs===0?'Aucun responsable arbitrage actif.':'Un seul responsable arbitrage actif.')+' Attribue le profil « Responsable arbitrage » à au moins deux comptes distincts. Personne ne peut valider sa propre feuille d’indemnité, même en profil Admin.';
 $('pending').textContent='Demandes en attente · '+users.filter(waiting).length;
 $('pending').onclick=()=>{if(!simulation&&Number($('pending').textContent.split('·').pop())!==users.filter(waiting).length){run(async()=>{await load();open36()});return}const wasOpen=$('users33').open;$('users33').open=true;$('findUser').value='';$('whichUser').value=wasOpen&&v('whichUser')==='Non activé'?'':'Non activé';filterUsers()};
 for(let u of users.sort((a,b)=>Number(waiting(b))-Number(waiting(a)))){
 let own=u.email===user.email,l=html($('accounts'),'article','<b>'+esc([u.first,u.last,u.lic].filter(Boolean).join(' ')||'Identité à compléter')+'</b><br><b>'+esc(u.email)+'</b><small>'+esc(u.roles.length?u.roles.map(roleLabel).join(' · '):roleLabel(u.profil))+'</small>');
 l.dataset.roles=u.roles.length?u.roles.join('|'):u.profil;
 l.dataset.query=[u.first,u.last,u.email,u.lic].join(' ').toLowerCase();
 if(u.uid28&&(!u.protectedAdmin||own))edit28(l,u);
 if(u.protectedAdmin){
 html(l,'p','🔒 Super Admin · Accès Admin permanent').className='tag';
 if(!own){html(l,'small','Seul le titulaire peut modifier ses profils complémentaires.');continue}
 }
 if(waiting(u)){
 html(l,'p',u.confirmed?'Vérifie l’identité du demandeur auprès du club avant de valider.':'Ancienne demande non confirmée. Utiliser le lien reçu ou contacter le club. Validation bloquée.');
 button(l,'Refuser la demande',()=>{if(confirm('Refuser la demande de '+u.email+' ?'))change('role',{email:u.email,roles:[],pending:true},'Accès refusé. Compte suspendu.')},'bad');
 if(!u.confirmed)continue}
 for(let r of ['Admin','Responsable','Arbitre','Trésorier','Table']){
 let label=html(l,'label','<input type=checkbox value="'+r+'">'+roleLabel(r)),box=label.firstChild;box.checked=u.roles.includes(r);box.disabled=own&&r==='Admin'}
 button(l,waiting(u)?'Valider et attribuer les profils':'Enregistrer les profils',()=>{
 let roles=[...l.querySelectorAll('input:checked')].map(b=>b.value);
 if(waiting(u)&&!roles.length){alert('Coche au moins un profil.');return}
 const remaining=countRefs-Number(!!hasRefRole(u))+Number(roles.includes('Responsable')&&!!u.confirmed);
 const caution=remaining<2&&(hasRefRole(u)||roles.includes('Responsable'))?'\n\nAttention, après cette modification, '+remaining+' compte(s) sur les 2 recommandés auront le profil « Responsable arbitrage ». La validation de sa propre feuille d’indemnité reste interdite. Continuer ?':'';
 if(confirm(u.email+' — '+(roles.map(roleLabel).join(', ')||'Suspendre le compte')+' ?'+caution))change('role',{email:u.email,roles,pending:waiting(u)},'Profils enregistrés.')})}
 filterUsers();$('log').replaceChildren();for(const e of state.events||[]){
 const labels={away28:'Indisponibilité déclarée',back28:'Indisponibilité retirée',hold:'Cagnotte bloquée',release:'Cagnotte débloquée',identity:'Fiche personnelle enregistrée',submit:'Feuille d’indemnité déposée',pay:'Paiement enregistré',settings:'Paramètres modifiés',request:'Demande de règlement',approve:'Feuille d’indemnité validée',reject:'Feuille d’indemnité refusée'};
 const action=labels[e.action]||(e.action.startsWith('Accès ')?e.action.replace(/\bTable\b/g,'Référent table de marque').replace(/Responsable(?! arbitrage)/g,'Responsable arbitrage'):e.action);
 const card=html($('log'),'article','<small>'+esc(stamp(e.at)+' • '+(e.auteur||e.email||'Compte supprimé'))+'</small><br><strong>'+esc(action)+'</strong>');
 (e.details||[]).forEach((x,i)=>{
 const text=[e.action==='Remplacement'?(i?'Remplaçant':'Arbitre remplacé'):'',x.name,x.teams,x.cat,x.day?date(x.day):'',x.hour].filter(Boolean).join(' • ');
 html(card,'div',esc(text||'Référence indisponible'))
 })
}
}
$('settings').onsubmit=e=>{e.preventDefault();
 let next=Object.fromEntries(all('#grid tr').map(row=>[row.dataset.cat,[...row.querySelectorAll('input')].map(i=>i.value===''?null:+i.value)]));change('settings',{delai:+v('delai'),seuil:+v('seuil'),rates:next},'Seuils et barèmes enregistrés. Les anciens dossiers conservent leurs montants.')};
$('users33').ontoggle=()=>{$('toggle33').textContent=$('users33').open?'Réduire':'Afficher'};
function filterUsers(){
 let n=0,allUsers=all('#accounts article');
 for(let a of allUsers){a.hidden=!a.dataset.query.includes(v('findUser').toLowerCase())||!!v('whichUser')&&!a.dataset.roles.split('|').includes(v('whichUser'));if(!a.hidden)n++}
 $('countUsers').textContent='Utilisateurs · '+n+' / '+allUsers.length;
}
$('findUser').oninput=$('whichUser').onchange=filterUsers;
function bank(){let on=v('m_pay')==='Virement';$('m_bank').hidden=$('m_keepLabel').hidden=!on}
$('m_pay').onchange=bank;
function fillPersonal(){
 $('birthBox').hidden=!isRef26;$('birth26').required=isRef26;$('birth26').max=today();$('birth26').value=birth26;$('birth26').readOnly=!!birth26;$('birth26').onchange();
 for(const k of protectedFields){
 $('m_'+k).readOnly=!!String(personal[k]||'').trim();
 $(k).readOnly=true;
 }
 $('m_lic').required=role==='Arbitre';
 $('emailPanel').hidden=simulation;$('emailForm').reset();$('emailChange').open=false;
 $('emailStatus').hidden=!user.new_email;$('emailStatus').textContent=user.new_email?'Confirmation en attente pour '+user.new_email:'';
 $('accountEmail').textContent=user.email;
 for(let k of [...profile,'iban'])$('m_'+k).value=personal[k]||(k==='pay'?'Espèces':'');
 $('m_keep').checked=!!personal.iban;bank()
}
function fillSheet(){
 for(let k of [...profile,'iban'])$(k).value=personal[k]||(k==='pay'?'Espèces':'');
 $('keep').checked=!!personal.iban;sync()
}
$('m_first').required=$('m_last').required=true;
$('personalForm').onsubmit=e=>{e.preventDefault();run(async()=>{
 let data=Object.fromEntries([...profile,'iban'].map(k=>[k,v('m_'+k)]));
 let remember=$('m_keep').checked&&data.pay==='Virement';
 if(!remember)data.iban='';
 if(isRef26&&!birth26&&!confirm('Confirmer la date de naissance du '+date(v('birth26'))+' ? Elle sera verrouillée.'))return;await rpc('identity',{data,remember,dob:v('birth26')});await load();if(role==='Arbitre'){fillSheet();adapt26();category()}
},'Fiche enregistrée sur ton compte.')};
function registration(on){loginPanel(on?'signup':'login');if(!on)$('signup').reset();notice()}
$('join').onclick=()=>registration(true);
$('cancelJoin').onclick=()=>registration(false);
$('signupBirth').max=today();
$('signup').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(!v('given')||!v('family'))throw Error('Indique ton nom et ton prénom.');
 if($('pwNew').value!==$('pwAgain').value)throw Error('Les mots de passe ne correspondent pas.');
 let email=v('mailNew');
 const {data,error}=await api.auth.signUp({email,password:$('pwNew').value,options:{emailRedirectTo:location.origin+location.pathname,data:{first:v('given'),last:v('family'),lic:v('licence'),dob:v('signupBirth')}}});
 if(error)throw Error(({user_already_exists:'Compte déjà enregistré. Utilise la connexion.',signup_disabled:'Inscriptions désactivées. Contacte le club.',over_email_send_rate_limit:'Limite de courriels atteinte. Réessaie plus tard.',email_address_not_authorized:'Le club doit configurer le serveur SMTP pour les confirmations.'})[error.code]||error.message);
 if(data.session)await api.auth.signOut({scope:'local'});
 registration(false);$('email').value=email
 return data.session?'Demande enregistrée. Le club doit valider ton inscription. Aucun e-mail de confirmation à attendre. Reconnecte-toi après validation.':'Si cette adresse est nouvelle, vérifie tes e-mails puis attends la validation du club.';
 })};

const testAddress='g.roussel@char76.fr';
let testClient,letters=[];
const recipients={submit:'Responsable arbitrage',table:'Table de marque',validated:'Trésorier',request:'Trésorier',approve:'Arbitre',reject:'Arbitre',pay:'Arbitre'};
function queueTest(action,items,list){
 const due=list.filter(x=>x.state==='Validé'&&season(x)===season(items[0])).map(x=>({id:x.id,day:x.data.day,kind:x.data.kind,cat:x.data.cat,price:x.price}));
 let entry=structuredClone({action,items,due,closed:season(items[0])<season22,held:season(items[0])===season22&&blocked15.includes(items[0].owner_id),dest:testAddress,cc:null,id:letters.length+1});
 letters.push(entry);
 $('testCount').textContent='Mails · '+letters.length;
 const el=document.createElement('details');$('letters').prepend(el);
 html(el,'summary',esc(recipients[action])+'<small>'+esc(({submit:'Dépôt',table:'Documents du match',validated:'Validation et solde',request:'Demande de paiement',approve:'Accord',reject:'Refus',pay:'Paiement'})[action])+' · '+entry.id+'</small>');
 let preview=html(el,'div','');
 el.ontoggle=async()=>{if(!el.open||preview.childElementCount)return;
 try{
 const msg=await draft(entry.id,true);
 html(preview,'div',msg.markup);
 for(const [name,bytes] of msg.files)button(preview,'Voir · '+name,()=>download(new Blob([bytes]),'TEST-'+name));
 button(preview,'Brouillon Outlook (.eml)',()=>run(()=>draft(entry.id)));
 button(preview,'Envoyer un test via Outlook',()=>run(async()=>{
 if(!confirm('Envoi réel à '+testAddress+' uniquement, sans copie. Continuer ?'))return;
 if(msg.files.reduce((s,f)=>s+f[1].length,0)>2500000)throw Error('Pièces trop lourdes pour le test direct. Utilise le brouillon.');
 let result=await testClient.functions.invoke('arb-test',{body:{subject:msg.subject,text:msg.text,view:msg.view,files:msg.files.map(([name,bytes])=>({name,content:base64(bytes)}))}});
 if(result.error||!result.data?.ok)throw Error(result.data?.message||'Envoi non confirmé. Vérifie la fonction arb-test et le flux Power Automate. Le brouillon reste disponible.');
 html(preview,'output','Test accepté par Outlook · '+new Date().toLocaleTimeString('fr-FR'));return 'Demande acceptée par Outlook. Vérifie ta boîte mail.'
 }),'');
 }catch(e){notice(e.message,true)}
 }
}
$('testCount').onclick=()=>$('mailPanel').showModal();
$('testClose').onclick=()=>$('mailPanel').close();

let simulation=false;
function launchDemo(){
 if(busy||role!=='Admin'||simulation)return;
 if(!testClient)testClient=api;
 simulation=true;letters=[];$('letters').replaceChildren();
 const now=()=>new Date().toISOString(),roles=['Arbitre','Responsable','Trésorier'],blobs=new Map();
 let locked=false;let identity={first:'Camille',last:'TEST',lic:'TEST-01',street:'1 rue Exemple',zip:'76000',city:'Rouen',pay:'Espèces'},list=[];
 const config={rates:structuredClone(cfg.rates),delai:cfg.delai,seuil:cfg.seuil};
 const sample=(state,h)=>({id:crypto.randomUUID(),owner_id:'test-Arbitre',state,created:now(),reviewed:state==='Validé'?now():null,price:config.rates.U11?.[0]??25,data:{...identity,day:today(),hour:h,cat:'U11',kind:'Plateau',place:'Rouen',teams:'TEST · Plateau U11',score:'',note:'Simulation locale',files:[]}});
 list=[sample('En attente','12:15'),sample('Validé','09:00')];
 queueTest('submit',[list[0]],list);
 const fake=sample('En attente','16:00');fake.data.kind='Championnat';fake.data.teams='Rouen – Visiteur (démo)';fake.data.score='Rouen 5 – 5 Visiteur';fake.data.incident=true;
 for(let [key,label] of [['match','Feuille de match'],['roster-10001','Roster équipe 1'],['roster-20001','Roster équipe 2'],['report','Rapport incident']]){
 const file='test/'+fake.id+'/'+key+(key.startsWith('roster-')?'.png':'-1.png'),c=document.createElement('canvas');c.width=650;c.height=230;let ctx=c.getContext('2d');ctx.fillStyle='#10263f';ctx.fillRect(0,0,650,230);ctx.fillStyle='#ffcd62';ctx.font='bold 24px sans-serif';ctx.fillText('TEST • DOCUMENT FICTIF',24,52);ctx.fillStyle='white';ctx.fillText(label,24,110);ctx.fillText(fake.data.teams,24,167);
 blobs.set(file,new Blob([Uint8Array.from(atob(c.toDataURL().split(',')[1]),ch=>ch.charCodeAt(0))],{type:'image/png'}));fake.data.files.push(file)}
 queueTest('table',[fake],list);
 function act(op,p){
  if(op==='draft')return letters[p.id-1];
  if(op==='read'){
   let active=p._active||'Responsable';
   if(!roles.includes(active))throw Error('Profil de test invalide');
   user={id:'test-'+active,email:'simulation locale'};
   return {role:active,roles,version:10,v15:true,v16:true,saved:true,held:locked,blocked:locked?["test-Arbitre"]:[],cfg:config,identity:{...identity},rows:list.filter(x=>active!=='Trésorier'||['Payé','Validé','Hors cagnotte'].includes(x.state)).map(x=>{let y=structuredClone(x);if(active==='Arbitre')delete y.treasury_note;if(active==='Trésorier'){delete y.data.files;delete y.data.note;delete y.data.incident}return y})}
  }
  if(op==='stats'&&['Responsable','Trésorier'].includes(role))return list.map(x=>({owner_id:x.owner_id,name:nameOf(x),price:x.price,state:x.state,held:locked,charge:x.charge_category,cat:x.data.cat,kind:x.data.kind,day:x.data.day}));
  if(op==='hold'&&role==='Arbitre'){locked=true;for(const x of list)if(x.state==='Validé')x.requested=null;return true}
  if(op==='release'&&role==='Arbitre'){locked=false;return act('request',p)}
  if(locked&&['pay','request'].includes(op))throw Error('Cagnotte bloquée.');
  if(op==='identity'){identity={...p.data};return true}
  if(op==='submit'&&role==='Arbitre'){
   const d=p.data;
   if(list.some(x=>x.state!=='Refusé'&&x.data.day===d.day&&x.data.hour===d.hour&&x.data.place.toLowerCase()===d.place.toLowerCase()))throw Error('Une fiche existe déjà pour ce lieu à cette heure.');
   d.score=d.rouen!==''?d.teamA42+' '+d.rouen+' – '+d.visiteur+' '+d.teamB42:'';
   identity=Object.fromEntries(profile.map(k=>[k,d[k]]));if(p.remember)identity.iban=d.iban;
   list.unshift({id:p.id,owner_id:user.id,state:'En attente',created:now(),data:d,price:p.price});queueTest('submit',[list[0]],list);if(d.files.length)queueTest('table',[list[0]],list);return true
  }
  if(['approve','reject'].includes(op)&&role==='Responsable'){
   const x=list.find(x=>x.id===p.id&&x.state==='En attente');if(!x)throw Error('Dossier déjà traité');
   Object.assign(x,{state:op==='reject'?'Refusé':'Validé',payer:op==='approve'?'Club':null,charge_category:p.charge_category,treasury_note:p.treasury_note,reason:p.reason,reviewed:now()});queueTest(op,[x],list);if(op==='approve')queueTest('validated',[x],list);return true
  }
  if(op==='request'&&role==='Arbitre'){let group=list.filter(x=>x.state==='Validé'&&season(x)===season22&&!x.requested);for(const x of group)x.requested=now();if(group.length)queueTest('request',group,list);return true}
  if(op==='pay'&&role==='Trésorier'){
   const lot=list.filter(x=>p.ids.includes(x.id)&&x.state==='Validé');
   if(!lot.length||lot.length!==p.ids.length||sum(lot)!==p.total)throw Error('Sélection invalide');
   let payment={id:crypto.randomUUID(),date:p.date,mode:p.mode,ref:p.ref,at:now()};
   for(let x of lot)Object.assign(x,{payment,state:'Payé'});queueTest('pay',lot,list);return true
  }
  throw Error('Action indisponible en simulation')
 }
 api={rpc:async(_,q)=>({data:act(q.op,q.p)}),storage:{from:()=>({upload:async(path,f)=>{blobs.set(path,f);return {}},download:async path=>({data:blobs.get(path)})})}};
 $('demoBanner').hidden=false;$('out').hidden=true;$('mails').replaceChildren();$('settings').reset();$('login').reset();$('signup').reset();
 $('csv').hidden=true;
 run(()=>load(true,'Responsable'),'Ouvre le plateau en attente pour le valider, puis sélectionne Trésorier.')
}
$('demoStart').onclick=launchDemo;
$('demoExit').onclick=()=>{if(confirm('Effacer les essais et revenir à la connexion du club ?')){api=testClient;logout()}};
$('demoReset').onclick=()=>{if(!busy&&simulation&&confirm('Recommencer avec les deux dossiers fictifs ?')){simulation=false;role='Admin';launchDemo()}};

window.addEventListener('hashchange',()=>{const h=new URLSearchParams(location.hash.slice(1));if(h.has('access_token')||h.has('refresh_token')||h.has('error')||h.has('error_code'))location.reload()});
const rankOptions='<option value="">Tous les niveaux</option><option>Club</option><option>Régional</option>';
function game27(g){return [date(g.day),g.hour,g.cat,g.teams,g.place].join(' · ')}
async function courses27(){
 const owner=role==='Arbitre',root=$('training27');root.replaceChildren();
 const data=simulation?[{name:'Camille TEST',course:{rank:'Club',initial:'2024-09-01'}}]:await rpc('courses27');
 show('training27');if(!simulation)tabs38(root);
 if(!owner)html(root,'h2','Formations des arbitres');
 if(!data.length)html(root,'p','Aucun arbitre actif.');
 for(const row of data){
 const c=row.course,box=html(root,owner?'article':'details',owner?'':'<summary>'+esc(row.name)+' · '+esc(c.rank||'À renseigner')+'</summary>');
 if(owner){
 box.className='course451'
 html(box,'h3','Ma formation')
 html(box,'p','Niveau · <b>'+esc(c.rank||'Non renseigné')+'</b>')
 html(box,'p','Formation initiale · '+(date(c.initial)||'Non renseignée'))
 for(const t of c.more||[]){
 const card=html(root,'article','')
 card.className='course451'
 html(card,'h3','Formation complémentaire')
 html(card,'p',date(t.day)+' · '+esc(t.title))
 }
 if(!c.more?.length)html(root,'p','Aucune formation complémentaire enregistrée.').className='hint451'
 html(root,'p','Pour une correction, contacte le responsable arbitrage.').className='hint451'
 continue
 }
 if(simulation){
 html(box,'p','Niveau · <b>'+esc(c.rank||'Non renseigné')+'</b>');
 html(box,'p','Formation initiale · '+(date(c.initial)||'Non renseignée'));
 html(box,'h3','Formations complémentaires');
 for(const t of c.more||[])html(box,'p',date(t.day)+' · '+esc(t.title));
 if(!c.more?.length)html(box,'small','Aucune formation complémentaire enregistrée.');
 html(box,'p','Pour une correction, contacte le responsable arbitrage.');continue
 }
 const form=html(box,'form','<label>Niveau<select name=rank>'+rankOptions.replace('Tous les niveaux','Non renseigné')+'</select></label><label>Formation initiale<input type=date name=initial max="'+today()+'"></label><h3>Formations complémentaires</h3>');
 form.elements.rank.value=c.rank||'';form.elements.initial.value=c.initial||'';
 const more=html(form,'div','');
 function add(t={}){
 const line=html(more,'article','<label>Intitulé<input required maxlength=120></label><label>Date<input required type=date max="'+today()+'"></label>');
 line.children[0].firstChild.nextSibling.value=t.title||'';line.querySelector('[type=date]').value=t.day||'';
 button(line,'Retirer',()=>line.remove(),'bad')
 }
 for(const t of c.more||[])add(t);
 button(form,'+ Ajouter une formation',()=>add());html(form,'button','Enregistrer');
 form.onsubmit=e=>{e.preventDefault();run(async()=>{
 const changes={initial:form.elements.initial.value,rank:form.elements.rank.value,more:[...more.children].map(line=>({title:line.querySelector('input').value.trim(),day:line.querySelector('[type=date]').value}))};
 await rpc('save27',{uid:row.uid,before:c,...changes});Object.assign(c,changes);
 box.querySelector('summary').textContent=row.name+' · '+(c.rank||'À renseigner');return 'Formation enregistrée.'
 })}
 }
}
async function track27(){
 const root=$('track27');root.replaceChildren();if(simulation)return;
 const rows=await rpc('tracking27');
 if(page!=='scout')return;
 html(root,'h2','Réponses aux invitations');
 if(!rows.length)html(root,'p','Aucune demande récente.');
 const groups=new Map();
 const conflicts=rows.filter(x=>x.away&&x.selected&&!x.expired);
 const available=x=>x.answer===true&&!x.expired&&!x.selected&&!x.away&&!x.replaced&&x.eligible!==false;
 if(conflicts.length)html(root,'p',conflicts.length+' remplacement(s) à organiser').className='red28';
 for(const x of conflicts){
 const box=html(root,'article','<b>'+esc(game27(x.game))+'</b><p>'+esc(x.name)+' · indisponible</p>');
 box.dataset.item43=x.iid;
 const candidates=rows.filter(r=>available(r)&&game27(r.game)===game27(x.game));
 if(candidates.length){
 const pick=html(box,'label','Remplaçant ayant répondu oui<select><option value="">Choisir un arbitre</option></select>').lastChild;
 for(const r of candidates)pick.add(new Option(r.name,r.iid));
 button(box,'Confirmer le remplacement',()=>run(async()=>{
 if(!pick.value)throw Error('Sélectionne le remplaçant.');
 if(!confirm('Remplacer '+x.name+' par '+pick.selectedOptions[0].text+' pour '+game27(x.game)+' ? Les deux arbitres seront prévenus par mail.'))return;
 await rpc('replace29',{former:x.iid,ids:[pick.value]});await load();show('scout');await track27();return 'Remplacement enregistré. Convocation et annulation mises en file.'
 }),'')
 }else html(box,'small','Aucune autre réponse positive disponible pour le moment.');
 button(box,'Solliciter d’autres arbitres',()=>{
 $('match26').value=x.game.day;$('target26').value=x.game.cat;$('rank27').value='';
 if(!v('target26'))return notice('Cette catégorie ne figure plus dans les barèmes.',true);
 nextGame29=x.game;$('lookup26').requestSubmit();$('lookup26').scrollIntoView()
 })
 }
 for(const x of rows){
 const key=game27(x.game);
 if(!groups.has(key)){
 const item=html(root,'article','<b>'+esc(key)+'</b>');groups.set(key,item);
 if(x.cancelled)html(item,'p','Match annulé').className='warn';else manage30(item,x)
 }
 if(x.cancelled)continue;
 const box=groups.get(key);html(box,'span','').dataset.item43=x.iid;
 if(x.replaced){html(box,'p',esc(x.name)+' · Remplacé');continue}
 if(available(x)&&!conflicts.some(y=>game27(y.game)===key)){
 const check=html(box,'label','<input type=checkbox> Retenir '+esc(x.name)+' · Oui').firstChild;check.value=x.iid;
 }else{
 const line=html(box,'p',esc(x.name)+' · <b>'+ (x.answer===true?'Oui':x.answer===false?'Non':x.expired?'Sans réponse':'En attente')+'</b>');
 html(line,'small',esc(x.selected?'Convoqué · '+(x.delivery||'En attente'):x.when?stamp(x.when):x.status));
 if(x.away&&!x.expired)html(line,'small','Indisponible sur cette date').className='red28'
 }
 }
 for(const [key,box] of groups)if(box.querySelector('input'))button(box,'Envoyer les convocations',()=>run(async()=>{
 const checked=[...box.querySelectorAll('input:checked')];if(!checked.length)throw Error('Coche au moins un arbitre ayant répondu oui.');
 if(!confirm('Convoquer '+checked.map(c=>c.parentNode.textContent.replace('Retenir ','').replace(' · Oui','')).join(', ')+' pour '+key+' ?'))return;
 await rpc('select28',{ids:checked.map(c=>c.value)});await load();show('scout');await track27();return 'Convocations enregistrées et mises en file d’envoi.'
 }),'' )
}
function select27(box,refs,params){
 const form=html(box,'form','');
 for(const x of refs){
 const label=html(form,'label','<input type=checkbox> <b>'+esc([x.first,x.last].filter(Boolean).join(' '))+'</b> · '+esc(x.level)+' · '+esc(x.rank||'Niveau non renseigné'));
 label.firstChild.value=x.uid||'';
 }
 if(!refs.length||simulation)return;
 const checks=[...form.querySelectorAll('input')];
 button(form,'Tout cocher / décocher',()=>{const on=checks.some(c=>!c.checked);checks.forEach(c=>c.checked=on)});
 html(form,'label','Heure du match (Paris)<input required type=time name=hour>');
 html(form,'label','Rencontre<input name=teams required maxlength=120 placeholder="Rouen – Amiens">');
 html(form,'label','Lieu<input name=place required maxlength=120 placeholder="Patinoire">');
 if(nextGame29&&nextGame29.day===params.day&&nextGame29.cat===params.cat){
 for(const k of ['teams','place','hour']){form.elements[k].value=nextGame29[k];form.elements[k].readOnly=true}
 html(form,'small','Données de la rencontre reprises. Les arbitres déjà sollicités ne recevront pas de doublon.')
 }
 const send=html(form,'button','Demander les disponibilités');
 form.onsubmit=e=>{e.preventDefault();run(async()=>{
 const ids=checks.filter(c=>c.checked).map(c=>c.value);
 if(!ids.length)throw Error('Sélectionne au moins un arbitre.');
 const payload={...params,ids,...Object.fromEntries(new FormData(form))};
 if(!confirm('Envoyer une invitation individuelle à '+ids.length+' arbitre(s) pour '+game27(payload)+' ?'))return;
 const result=await rpc('invite27',payload);
 send.disabled=true;await track27();return result.count+' invitation(s) mise(s) en file. '+(ids.length-result.count)+' déjà demandée(s).'
 })}
}
async function reply27(){
 const args=new URLSearchParams(location.hash.slice(1)),ticket=args.get('invite27'),choice=args.get('answer');
 history.replaceState(null,'',location.pathname);
 const root=document.querySelector('main');for(const child of root.children)child.style.display='none';
 const panel=html(root,'article','<h1>Disponibilité</h1>');
 try{
 if(!['oui','non'].includes(choice))throw Error();
 const db=supabase.createClient(CLUB.url,CLUB.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const submit=async value=>{const r=await db.rpc('respond27',{ticket,choice:value});if(r.error)throw Error();return r.data};
 const info=await submit(null);
 html(panel,'p',esc(game27(info.game)));
 html(panel,'p','Réponse choisie · <b>'+esc(choice.toUpperCase())+'</b>');
 html(panel,'small','Une seule réponse possible. Elle indique ta disponibilité et ne vaut pas désignation.');
 const b=button(panel,'Confirmer • '+choice,async()=>{
 b.disabled=true;
 try{await submit(choice==='oui');panel.replaceChildren();html(panel,'h2','Merci, réponse enregistrée · '+esc(choice.toUpperCase()));html(panel,'p',esc(game27(info.game)))}
 catch{html(panel,'p','Réponse non confirmée. Vérifie auprès du responsable arbitrage.')}
 },'')
 }catch{html(panel,'p','Lien expiré, déjà utilisé ou indisponible. Contacte le responsable arbitrage.')}
}

$('rank27').innerHTML=rankOptions;$('refresh27').onclick=()=>run(track27);
function paris32(){return new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'})}
function payment32(el,x){
 if(x.payer!=='Catégorie'||!['En attente','Hors cagnotte'].includes(x.state))return;
 html(el.querySelector('summary'),'small',x.paid32?'✓ Payé par la catégorie · '+esc(stamp(x.paid32)):'Catégorie · paiement à confirmer');
 if(x.paid32)html(el,'p',esc('Déclaration • '+x.via32+' · '+stamp(x.paid32)));
 else if(!simulation&&x.data.day<=paris32()&&['Arbitre','Responsable','Admin'].includes(role))button(el,role==='Arbitre'?'J’ai reçu le paiement':'Déclarer le paiement',()=>{
 if(confirm('Confirmer le règlement intégral de '+money(x.price)+' à '+nameOf(x)+' par la catégorie ? Cette déclaration ne déclenche aucun virement.'))change('paid32',{id:x.id},'Règlement enregistré.')
 },'')
}
function tickets32(root){
 if(simulation||!['Responsable','Admin'].includes(role))return;
 const list=rows.filter(x=>x.payer==='Catégorie'&&x.data.day===paris32()&&['En attente','Hors cagnotte'].includes(x.state));
 const box=html(root,'details','<summary>QR complémentaire · feuilles d’indemnité du jour</summary><p>Coche les feuilles d’indemnité déjà envoyées par les arbitres du tournoi. Chaque nouveau code remplace le précédent pour cette catégorie. Toute personne ayant le code peut confirmer les paiements jusqu’à minuit, heure de Paris.</p>');
 if(!list.length)html(box,'p','Aucune feuille d’indemnité pour les rencontres du jour.');
 for(const cat of new Set([...Object.keys(rates),...list.map(x=>x.data.cat)])){
 const group=list.filter(x=>x.data.cat===cat);
 const block=html(box,'details','<summary>'+esc(cat)+' · '+group.length+' feuille(s) d’indemnité</summary>');
 const selected=group.map(x=>[html(block,'label','<input type="checkbox">'+esc(nameOf(x)+' · '+x.data.hour+' · '+x.data.teams+(x.paid32?' · payé':''))).firstElementChild,x.id]);
 const view=html(block,'div','');
 if(group.length)button(block,'Créer le QR et le lien',()=>run(async()=>{
 const ids=selected.filter(([c])=>c.checked).map(v=>v[1]);
 if(!ids.length)throw Error('Coche au moins une feuille d’indemnité.');
 if(!confirm('Autoriser la consultation et la confirmation de paiement pour '+ids.length+' feuille(s) d’indemnité ? Le précédent accès pour '+cat+' sera révoqué.'))return;
 const ticket=await rpc('qr32',{cat,ids});
 const code=new QR32(-1,0);const accessURL=location.origin+location.pathname+'#tournoi32='+ticket;code.addData(accessURL);code.make();
 view.replaceChildren();const canvas=document.createElement('canvas'),n=code.getModuleCount();canvas.height=canvas.width=(n+8)*8;
 canvas.style.cssText='display:block;width:100%;max-width:340px;margin:auto';const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8);
 view.append(canvas);share341(view,canvas,accessURL,{cat,day:paris32()});html(view,'small','Accès privé · '+ids.length+' feuille(s) d’indemnité · expire à minuit');
 }),'');
 button(block,'Révoquer l’accès '+cat,()=>{if(confirm('Révoquer les accès du jour pour '+cat+' ?'))run(async()=>{await rpc('stop32',{cat});view.replaceChildren();return 'Accès révoqué.'})},'bad')
 }
}
async function guest32(){
 const ticket=location.hash.slice(11);history.replaceState(null,'',location.pathname);
 const root=document.querySelector('main');document.body.replaceChildren(root);root.replaceChildren();
 const db=supabase.createClient(CLUB.url,CLUB.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 let locked=false;
 async function render(sheet=null){
 if(locked)return;locked=true;root.textContent='Vérification…';
 try{
 const {error,data}=await db.rpc('tournament32',{ticket,sheet});if(error||!data)throw Error();
 root.replaceChildren();html(root,'h2','V45.2 · Règlements '+esc(data.cat)+' · '+esc(date(data.day)));
 for(const x of data.list||[]){
 const card=html(root,'article','<strong>'+esc(x.name)+' · '+esc(x.hour)+'</strong>');
 if(x.paid)html(card,'p','✓ Payé · '+esc(stamp(x.paid)));
 else button(card,'Déclarer payé',()=>{if(confirm('Confirmer que '+x.name+' a reçu la totalité de son indemnité pour '+x.hour+' ?'))render(x.id)},'')
 }
 }catch{root.textContent='Accès expiré, paiement déjà enregistré ou connexion interrompue.'}
 finally{locked=false;button(root,'Actualiser',()=>render())}
 }
 await render()
}

const routes34={direct:'Catégorie · paiement direct',via:'Catégorie · via le club',club:'Club'};
function options34(k,c){
 const leisure=/^loisirs?$/i.test(c);
 return leisure||['Amical','Tournoi'].includes(k)?['direct','via']:k==='3vs3'?['club','direct','via']:['club']
}
function fill34(sel,k,c,fixed){
 const old=sel.value,opts=options34(k,c);
 sel.replaceChildren(...opts.map(x=>new Option(routes34[x],x)));
 if(fixed||opts.includes(old))sel.value=fixed||old;
 sel.disabled=!!fixed||opts.length===1
}
function form34(){
 const g=draft30?.plan||draft30,locked=g?.type34;
 const sel=$('route34');
 fill34(sel,v('kind'),v('cat'),locked?g.route:null);
 $('kind').disabled=!!locked||!v('cat');if(!v('kind')){sel.replaceChildren(new Option('Choisir le type de rencontre',''));sel.disabled=true}$('fee').readOnly=!!locked;
 if(locked&&tour())$('fee').value=g.rate;
 const direct=sel.value==='direct';
 $('confirm34').hidden=!direct||!!g?.paid||v('day')>paris32();
 if($('confirm34').hidden)$('paid34').checked=false;
 if(v('kind'))$('total').textContent=(g?.paid?'Déjà payé · '+stamp(g.paid):routes34[sel.value])+(tour()&&!locked?'':' · '+money(amount()))
}
$('route34').onchange=form34;
async function match34(){
 const root=$('suggest34');root.replaceChildren();
 const day=v('day'),cat=v('cat');if(!day||!cat||simulation||draft30||role!=='Arbitre')return;
 const res=await rpc('plans34',{day});
 if(day!==v('day')||cat!==v('cat')||draft30||role!=='Arbitre')return;
 for(const g of res.filter(x=>x.day===day&&x.cat===cat&&!rows.some(r=>r.data.gid===x.gid&&!['Supprimé','Refusé'].includes(r.state)))){
 button(root,'Rattacher à '+game27(g),()=>{
 if(!confirm('Reprendre les informations de cette rencontre et son indemnité de '+money(g.rate)+' ?'))return;
 const sel=$('link30');sel.parentElement.hidden=false;
 if(![...sel.options].some(o=>o.value===g.gid)){sel.add(new Option(game27(g),g.gid));calls30.push(g)}
 sel.value=g.gid;g.paid=g.refs?.[0]?.paid;link30(g);root.replaceChildren()
 })
 }
}
for(const k of ['day','cat'])$(k).addEventListener('change',()=>{setTimeout(()=>{form34();match34().catch(()=>{})},0)});
function planForm34(root){
 const block=html(root,'details','<summary>Créer une rencontre sans obligation de convoquer</summary>');
 const f=html(block,'form','<label>Rencontre ou nom du tournoi<input name=teams maxlength=120 required></label><label>Lieu<input name=place required maxlength=120></label><label>Date<input type=date required name=day></label><label>Heure de Paris<input type=time required name=hour></label><label>Catégorie<select name=cat></select></label><label>Type<select name=kind></select></label><label>Financement<select name=route></select></label><label>Indemnité par arbitre (€) · forfait journée en tournoi<input type=number min=0 max=9999 step=.01 required name=rate></label><button>Inscrire au calendrier</button>');
 const e=f.elements;e.day.value=e.day.min=paris32();
 e.cat.required=e.kind.required=true;e.cat.add(new Option("Choisir la catégorie",""));Object.keys(rates).forEach(c=>e.cat.add(new Option(c,c)));
 function calc(){
 const k=e.kind.value,c=e.cat.value;if(!k){e.rate.value='';e.route.replaceChildren();return}fill34(e.route,k,c);
 e.rate.readOnly=types.indexOf(k)<3;e.rate.value=e.rate.readOnly?rates[c]?.[types.indexOf(k)]??'':''
 }
 e.kind.onchange=calc;e.cat.onchange=()=>{e.kind.disabled=!e.cat.value;e.kind.replaceChildren(new Option("Choisir le type",""),...types.filter((t,i)=>e.cat.value&&(i>=3||rates[e.cat.value]?.[i]!=null)).map(t=>new Option(t,t)));calc()};e.cat.onchange();
 f.onsubmit=ev=>{ev.preventDefault();run(async()=>{const id=await rpc('plan34',{...Object.fromEntries(new FormData(f)),route:e.route.value});await load();await planning34(id);return 'Rencontre créée.'})}
}
async function planning34(open){
 const root=$('planning34');show('planning34');root.replaceChildren();
 const plans=await rpc('plans34');if(page!=='planning34'||!['Responsable','Admin'].includes(role))return;
 html(root,'h1','Rencontres et règlements');planForm34(root);
 button(root,'Actualiser le suivi',()=>run(()=>planning34()));
 const views=new Map();watch38(root,views,html(root,'small','Suivi automatique toutes les 15 s'));
 const alerts=plans.filter(g=>g.notes?.some(x=>!x.done)||g.refs?.some(x=>x.status==='absent'||(g.expired&&!x.file)||x.amount!=null&&x.amount!==g.rate));
 if(alerts.length)html(root,'p',alerts.length+' rencontre(s) à vérifier • absence, signalement, montant ou feuille manquante').className='warn';
 if(!plans.length)html(root,'p','Aucune rencontre créée dans ce planning. Les déclarations libres restent dans le suivi des feuilles d’indemnité.');
 for(const g of plans.sort((a,b)=>Number(alerts.includes(b))-Number(alerts.includes(a)))){
 const box=html(root,'details','<summary>'+esc((alerts.includes(g)?'⚠ ':'')+game27(g))+'</summary>');box.dataset.item43=g.gid;box.open=g.gid===open;
 html(box,'p',esc(g.type34+' · '+routes34[g.route]+' · '+money(g.rate)+' par arbitre'));
 const area38=html(box,'div','');drawLive38(area38,g);views.set(g.gid,area38);
 if(!g.expired){
 const area=html(box,'div','');
 button(box,'Générer le QR et le lien du RE',()=>{if(confirm('Créer un accès privé pour cette rencontre et révoquer le code précédent ?'))run(async()=>{
 const {token}=await rpc('key34',{gid:g.gid});draw34(area,token,g)
 })},'');
 button(box,'Révoquer le QR et le lien',()=>run(async()=>{await rpc('stop34',{gid:g.gid});area.replaceChildren();return 'Accès révoqué.'}),'bad');
 if(!g.expired){
 button(box,'Désigner ou demander les disponibilités',()=>run(async()=>{
 const list=await rpc('eligible26',{day:g.day,cat:g.cat,rank:''});
 area.replaceChildren();const checks=(list.refs||[]).map(u=>[html(area,'label','<input type=checkbox>'+esc([u.first,u.last,u.rank].filter(Boolean).join(' '))).firstChild,u.uid]);
 if(!checks.length){html(area,'p','Aucun arbitre éligible.');return}
 for(const [op,label] of [['direct34','Convoquer directement'],['invite27','Demander les disponibilités']])button(area,label,()=>{
 const ids=checks.filter(([c])=>c.checked).map(x=>x[1]);if(ids.length&&confirm(label+' • '+ids.length+' arbitre(s) par mail ?'))run(async()=>{await rpc(op,{day:g.day,hour:g.hour,cat:g.cat,place:g.place,teams:g.teams,ids});await load();await planning34(g.gid);return 'Envoi enregistré. Réponses dans Recherche arbitres.'})
 })
 }));
 manage30(box,{...g,game:{cat:g.cat,hour:g.hour,place:g.place,teams:g.teams,day:g.day}})
 }
 }
 }
}
function totals34(root,g,refs){
 const paid=refs.filter(x=>x.paid).length,missing=refs.filter(x=>x.status==='absent'&&!x.paid).length;
 html(root,'p','Prévu · '+money(g.rate*refs.length)+(g.route==='direct'?' &nbsp; Payé · '+money(g.rate*paid)+'<br>Reste hors absents · '+money(g.rate*(refs.length-paid-missing)):'<br>Indemnisation par le club')+'<br><small>Hors signalements non prévus</small>')
}
function share341(view,canvas,url,g){
 const folder=html(view,'div','<label>Lien privé du responsable d’équipe<input readonly type="url" autocomplete="off"></label>');
 const input=folder.querySelector('input');input.value=url;input.onclick=()=>input.select();
 const copy=button(folder,'Copier le lien',async()=>{
 let ok=false;
 try{await navigator.clipboard.writeText(url);ok=true}catch{
 input.focus();input.select();input.setSelectionRange(0,url.length);
 try{ok=document.execCommand('copy')}catch{}
 }
 status.textContent=ok?'Lien copié. Tu peux le coller dans ton message.':'Lien sélectionné. Utilise la commande Copier de ton appareil.';
 copy.textContent=ok?'✓ Lien copié':'Copier le lien';
 setTimeout(()=>copy.textContent='Copier le lien',2600)
 },'');
 const status=html(folder,'small','');status.setAttribute('role','status');
 const day=date(g.day),title='CHAR • '+g.cat+' • '+day;
 const label='QR-CHAR-'+g.day;
 const pdf=()=>{
 const doc=new jspdf.jsPDF({unit:'mm',format:'a5'});
 const center=(text,y,size,color='#10263f')=>{doc.setFontSize(size);doc.setTextColor(color);doc.text(text,74,y,{align:'center'})};
 doc.setFillColor('#10263f');doc.rect(0,0,148,34,'F');doc.setFont('helvetica','bold');
 center('CHAR   /   ARBITRAGE',13,11,'#87eee0');center('Accès responsable d’équipe',25,18,'#ffffff');
 const lines=doc.splitTextToSize(g.teams||'Paiements du jour',128);
 const info=[g.cat,day,g.hour,g.place].filter(Boolean).join('  /  ');
 const headline=lines.length>2?[lines[0],lines[1].slice(0,-3)+'...']:lines;
 center(headline,45,15);doc.setFont('helvetica','normal');
 center(doc.splitTextToSize(info,155).slice(0,2),61,11);
 doc.addImage(canvas.toDataURL('image/png'),'PNG',36,70,76,76);
 doc.setFillColor('#007565');doc.roundedRect(19,149,110,15,3,3,'F');
 doc.setFont('helvetica','bold');center('Ouvrir la liste des arbitres',158.5,13,'#ffffff');
 doc.link(19,149,110,15,{url});
 doc.setFont('helvetica','normal');center('Scanne le QR code ou clique sur le bouton.',175,11);
 center('Accès privé • valable jusqu’au '+day+' à minuit (Paris)',188,10);
 center('Réservé au responsable d’équipe. Ne pas diffuser.',195,9);
 return new File([doc.output('blob')],label+'.pdf',{type:'application/pdf'})
 };
 button(folder,'Télécharger le PDF · QR + lien',()=>download(pdf(),label+'.pdf'));
 if(navigator.share)button(folder,'Partager le QR et le lien',async()=>{
 try{
 const file=pdf();
 if(!navigator.canShare?.({files:[file]})){status.textContent='Télécharge le PDF et joins-le à ton message. Le lien est cliquable dans le PDF.';return}
 await navigator.share({title,text:title+' — Accès privé '+url,files:[file]})
 }catch(e){if(e.name!=='AbortError')status.textContent='Télécharge le PDF et copie le lien pour les joindre à ton message.'}
 });
 if(!g.teams)button(folder,'Télécharger le QR seul',()=>canvas.toBlob(b=>download(b,label+'.png')))
}

function draw34(view,ticket,g){
 const code=new QR32(-1,0);const accessURL=location.origin+location.pathname+'#re34='+ticket;code.addData(accessURL);code.make();
 view.replaceChildren();const canvas=document.createElement('canvas'),n=code.getModuleCount();canvas.height=canvas.width=(n+8)*8;
 canvas.style.cssText='display:block;width:100%;max-width:340px;margin:auto';const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8);
 view.append(canvas);share341(view,canvas,accessURL,g);html(view,'small','Accès privé jusqu’au '+date(g.day)+' à minuit, heure de Paris. Le RE peut consulter la liste avant le tournoi.');button(view,'Télécharger le QR seul',()=>canvas.toBlob(b=>download(b,'QR-RE-'+g.day+'.png')))
}
async function guest34(){
 const ticket=new URLSearchParams(location.hash.slice(1)).get('re34');
 history.replaceState(null,'',location.pathname);
 const root=document.querySelector('main');document.body.replaceChildren(root);root.replaceChildren();
 const db=supabase.createClient(CLUB.url,CLUB.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 let locked=false,prev='',feedback='';
 async function refresh(change34={},timer=false){
 if(locked||timer&&document.hidden)return;locked=true;
 try{
 const {error,data}=await db.rpc('re34',{ticket,change34});if(error||!data)throw Error(error?.message||'Accès indisponible');
 const sig=JSON.stringify(data);
 if(timer&&prev===sig)return;
 const draft=Object.fromEntries([...root.querySelectorAll('textarea,input')].map(e=>[e.name,e.type==='checkbox'?e.checked:e.value]));
 const focus=document.activeElement?.name;
 const expanded=root.querySelector('details')?.open;
 prev=sig;root.replaceChildren();
 const g={...data.game,...data};
 html(root,'article','<img width=48 alt="CHAR" src="icon-192.png"><small> CHAR · V45.2 · Responsable d’équipe</small><h1>'+esc(g.teams)+'</h1><p>'+esc(g.cat+' · '+date(g.day)+' · '+g.hour+' · '+g.place)+'</p><b>'+esc(routes34[g.route])+'</b>');
 if(!g.active)html(root,'p','Consultation seule avant le jour de la rencontre.');
 if(change34.status)feedback='Déclaration enregistrée.';
 if(feedback)html(root,'p',esc(feedback));
 totals34(root,g,g.list);
 if(!g.list.length)html(root,'p','Aucun arbitre désigné pour le moment.');
 for(const x of g.list){
 const b=html(root,'article','<h2>'+esc(x.name)+'</h2><strong>'+money(g.rate)+'</strong><p>'+esc(x.paid?'Payé · '+stamp(x.paid):x.status==='absent'?'Absent':x.status==='present'?(g.route==='direct'?'Présent · non payé':'Présent'):'À pointer')+'</p>');
 if(x.memo)html(b,'p',esc(x.memo));
 if(x.paid||!g.active)continue;
 const note=html(b,'label','Mémo facultatif<textarea maxlength=600></textarea>').lastChild;note.name=x.id;note.value=draft[x.id]??x.memo??'';
 for(const [status,label] of [['paid','Présent et payé'],['present',g.route==='direct'?'Présent · non payé':'Présent'],['absent','Absent']]){
 if(status==='paid'&&g.route!=='direct')continue;
 button(b,label,()=>{if(confirm(x.name+' · '+label+(status==='paid'?' · '+money(g.rate)+' reçus en totalité':'')+' ?'))refresh({id:x.id,status,memo:note.value})},status==='paid'?'':'alt')
 }
 }
 if(g.active){
 const d=html(root,'details','<summary>Signaler un arbitrage non prévu</summary><p>Ce mémo sera transmis au responsable arbitrage. Il ne crée ni désignation ni indemnité.</p>');
 const form=html(d,'form','<label>Prénom et nom<input name=person minlength=2 maxlength=100 required></label><label>Montant (€)<input type=number min=0 step=.01 max=9999 name=amount required></label><label><input type=checkbox name=paid> Déjà payé</label><label>Mémo<textarea name=memo maxlength=600 required></textarea></label><button>Transmettre</button>');
 if(change34.status!=='extra'){d.open=!!expanded;for(const e of form.elements)if(e.name in draft){if(e.type==='checkbox')e.checked=draft[e.name];else e.value=draft[e.name]}}
 form.onsubmit=e=>{e.preventDefault();const f=form.elements;if(confirm('Transmettre ce signalement ?'))refresh({status:'extra',name:f.person.value,amount:f.amount.value,paid:f.paid.checked,memo:f.memo.value})};
 }
 if(timer&&focus)document.getElementsByName(focus)[0]?.focus();
 }catch(e){prev='';root.replaceChildren();html(root,'p',esc(e.message)+' · Vérifie la liste avant de réessayer.').className='warn'}
 finally{locked=false}
 if(!root.querySelector('[data-refresh]'))button(root,'Actualiser',()=>refresh()).dataset.refresh='1'
 }
 await refresh();setInterval(()=>refresh({},true),20000)
}

if(location.hash.startsWith('#re34='))window.addEventListener('DOMContentLoaded',guest34);else if(location.hash.startsWith('#tournoi32='))window.addEventListener('DOMContentLoaded',guest32);else if(location.hash.startsWith('#invite27='))reply27();else start().catch(()=>{clearRemembered();loginPanel();notice('Connexion indisponible. Recharge la page.',true)});

function base64(bytes){
 let s='';for(let i=0;i<bytes.length;i+=16000)s+=String.fromCharCode(...bytes.subarray(i,i+16000));return btoa(s)
}
function mailModel(m, names) {
  const a = m.action, x = m.items[0], d = x.data, who = [d.first, d.last].filter(Boolean).join(" "), finance = ["request", "validated"].includes(a), locked = finance && m.held;
  const euros = (n) => Number(n).toFixed(2).replace(".", ",") + " \u20AC", sum18 = (xs) => euros(xs.reduce((n, r) => n + Math.round(Number(r.price) * 100), 0) / 100);
  const types = {
    submit: ["Indemnit\xE9 \xE0 valider", "Une nouvelle feuille d’indemnité attend votre validation.", "Consulter les dossiers"],
    table: ["Table de marque", "Voici les documents de la rencontre du " + (/* @__PURE__ */ new Date(d.day + "T12:00:00Z")).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) + " \xE0 " + d.hour + ".", "Ouvrir Arbitrage"],
    validated: ["Indemnit\xE9 valid\xE9e", "Le responsable arbitrage a valid\xE9 cette indemnit\xE9.", "Acc\xE9der \xE0 la tr\xE9sorerie"],
    request: ["Demande de paiement", "Une demande de r\xE8glement a \xE9t\xE9 enregistr\xE9e.", "Acc\xE9der \xE0 la tr\xE9sorerie"],
    approve: ["Dossier valid\xE9", "Votre feuille d’indemnité a \xE9t\xE9 valid\xE9e par le responsable arbitrage.", "Consulter ma cagnotte"],
    reject: ["Dossier refus\xE9", "Votre dossier n\xE9cessite une correction. Vous pouvez le modifier et le red\xE9poser depuis le suivi.", "Consulter mon dossier"],
    pay: ["R\xE8glement enregistr\xE9", "Le tr\xE9sorier a enregistr\xE9 le r\xE8glement des indemnit\xE9s ci-dessous.", "Consulter mes paiements"]
  };
  const [title, intro, button] = types[a], rows = [], notes = [];
  const add = (k, v) => {
    if (v != null && v !== "") rows.push([k, String(v)]);
  };
  const fixture = [d.cat, d.teams, date(d.day) + " \xE0 " + d.hour].join(" \u2022 ");
  if (who) add("Arbitre", who);
  if (a !== "table") add("Licence", d.lic);
  if (m.items.length === 1) {
    add("Date et heure", date(d.day) + " \xE0 " + d.hour);
    add("Rencontre", d.teams);if(d.teamA42&&d.teamB42)add("Équipes 1 et 2",d.teamA42+" – "+d.teamB42);
    add("Cat\xE9gorie", [d.cat, d.kind].filter(Boolean).join(" \u2022 "));
    add("Lieu", d.place);
    add("R\xE9sultat", d.score || "Non renseign\xE9");
  } else for (const r of m.items) add(date(r.data.day) + " \u2022 " + r.data.cat, [r.data.teams, euros(r.price)].filter(Boolean).join(" \u2022 "));
  if (a === "table") {
    const docs = [["match", "la feuille de match"], ["roster", names.some(n=>n.startsWith("roster-Equipe-2-"))?"les rosters des deux équipes":"le roster"], ["report", "le rapport d\u2019arbitrage"]].filter(([key]) => names.some((n) => n.startsWith(key + "-"))).map((t) => t[1]);
    if (docs.length) notes.push("Vous trouverez en pi\xE8ces jointes " + (docs.length === 1 ? docs[0] : docs.slice(0, -1).join(", ") + " et " + docs[docs.length - 1]) + ".");
  } else {
    add("R\xE9f\xE9rence", m.items.map((r) => r.id.slice(0, 8)).join(", "));
    if (a === "submit") add("Commentaire", d.note);
    if (a === "reject") add("Motif du refus", x.reason || "Contactez le responsable arbitrage.");
    if (a === "submit" || finance) notes.push("Vous trouverez la feuille d’indemnité au format PDF en pi\xE8ce jointe.");
    if (finance) {
      const previous = m.due.filter((r) => !m.items.some((z) => r.id === z.id));
      add("Mode demand\xE9", [...new Set(m.items.map((r) => r.data.pay).filter(Boolean))].join(", "));
      add(a === "validated" ? "Indemnit\xE9 valid\xE9e" : "Montant demand\xE9", sum18(m.items));
      add("Autres impay\xE9s", sum18(previous));
      for (const r of m.items) {
        if (r.charge_category) notes.push("Dossier " + r.id.slice(0, 8) + " \u2022 " + euros(r.price) + " \xE0 d\xE9duire du budget " + r.data.cat + ". Le club reste redevable du montant int\xE9gral envers l\u2019arbitre.");
        if (r.treasury_note) add("Message \u2022 " + r.id.slice(0, 8), r.treasury_note);
      }
      for (const r of m.due) add(date(r.day) + " \u2022 " + r.id.slice(0, 8), r.cat + " " + r.kind + " \u2022 " + euros(r.price));
      if (m.closed) notes.push("Saison clôturée. Confirmez uniquement la déduction sur la licence suivante.");else if (!locked) notes.push("V\xE9rifiez le solde dans l\u2019application avant paiement. Plusieurs lignes peuvent \xEAtre r\xE9gl\xE9es ensemble.");
    }
  }
  const warning = locked ? "Paiement suspendu \xE0 la demande de l\u2019arbitre. Aucun r\xE8glement \xE0 effectuer." : a === "approve" && m.held ? "Votre cagnotte reste bloqu\xE9e jusqu\u2019\xE0 votre demande de paiement." : "";
  const amount = a === "table" ? "" : finance ? sum18(m.due) : sum18(m.items);
  const year22=Number(d.day.slice(0,4))-(Number(d.day.slice(5,7))<7?1:0)
 const seasonText=year22+'–'+(year22+1)
 if(a==='pay'&&(x.paid_mode||x.payment?.mode)==='Licence')notes.push('Déduction enregistrée sur la licence '+(year22+1)+'–'+(year22+2)+'. Aucun virement associé.')
 const label=finance?((m.closed?'Réservé à la licence suivante':locked?'Solde conservé':'Reste à payer')+' • '+seasonText): a === "pay" ? "R\xE8glement enregistr\xE9" : a === "reject" ? "Montant d\xE9pos\xE9" : "Indemnit\xE9";
  const subject = ((locked ? "[PAIEMENT BLOQU\xC9] " : "") + title + " \u2022 " + (["table", "submit"].includes(a) ? fixture : [who || date(d.day), sum18(m.items)].join(" \u2022 "))).replace(/[\r\n]/g, " ");
  return { subject, title, intro, button, rows, notes, warning, label, amount };
}
function renderMail(v, url, test) {
  const e = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\r?\n/g, "<br>");
  const banner = (t) => '<div style="background:#fff0d6;color:#874000;padding:13px;font-weight:bold">' + e(t) + "</div>";
  return '<div style="background:#edf3f6;padding:12px 4px;font:15px/1.5 Arial,sans-serif;color:#10263f"><table role="presentation" width="100%" align="center" cellspacing="0" cellpadding="0" style="max-width:580px;background:white;margin:auto;border-collapse:collapse"><tr><td bgcolor="#10263f" style="padding:21px;color:white;border-top:5px solid #009780"><b style="color:#67e2cd;letter-spacing:2px">CHAR &nbsp; / &nbsp; ARBITRAGE</b><div style="font-size:23px;font-weight:bold;margin-top:8px">' + e(v.title) + '</div></td></tr><tr><td style="padding:18px;overflow-wrap:anywhere">' + (test ? banner("TEST ADMIN UNIQUEMENT \u2022 Ne pas traiter") : "") + (v.warning ? banner(v.warning) : "") + "<p>Bonjour,</p><p>" + e(v.intro) + '</p><table width="100%" cellpadding="9" cellspacing="0" style="font-size:14px;color:#10263f;table-layout:fixed">' + v.rows.map(([k, t], i) => '<tr bgcolor="' + (i % 2 ? "#ffffff" : "#f0f5f8") + '"><th width="41%" align="left">' + e(k) + "</th><td>" + e(t) + "</td></tr>").join("") + "</table>" + (v.amount ? '<div style="padding:14px;background:#e1f6f1;color:#005947">' + e(v.label) + '<br><b style="font-size:24px">' + e(v.amount) + "</b></div>" : "") + v.notes.map((s) => "<p>" + e(s) + "</p>").join("") + (/^https:\/\//i.test(url) ? '<table role="presentation" cellpadding="13" cellspacing="0"><tr><td bgcolor="#006b5b"><a style="color:white;text-decoration:none;font-weight:bold" href="' + e(url) + '">' + e(v.button) + " \u2192</a></td></tr></table>" : "") + "<p>Merci et bonne journ\xE9e !<br><b>L\u2019\xE9quipe arbitrage du CHAR Rouen</b></p></td></tr></table></div>";
}

async function draft(id,preview=false){
 let m=await rpc('draft',{id}),x=m.items[0],d=x.data;
 let files=[];
 if(m.action==='table'){
 for(let path of d.files){let {data,error}=await api.storage.from('arbitrage').download(path);if(error)throw error;
 files.push([rosterFile41(path.split('/').pop()).replace(/[^a-zA-Z0-9.-]/g,'_'),new Uint8Array(await data.arrayBuffer())])}
 }
 if(['submit','request','validated'].includes(m.action)){
 files.push(['Indemnite.pdf',new Uint8Array(pdf(m.items.map(x=>['validated','request'].includes(m.action)?{...x,data:{...x.data,note:''}}:x),true))]);
 }
 const view=mailModel(m,files.map(([name])=>name)),markup=renderMail(view,location.origin+location.pathname,simulation);
 const subject=(simulation?'[TEST] ':'')+view.subject,text=[view.title,view.warning,view.intro,...view.rows.map(r=>r.join(' • ')),view.amount,...view.notes].join('\n');
 if(simulation){m.dest=testAddress;m.cc=null;if(preview)return {subject,text,files,markup,view}}
 for(let a of [m.dest,m.cc].filter(Boolean))if(!/^[^\s,;@<>]+@[^\s,;@<>]+$/.test(a))throw Error('Adresse à corriger');
 let sep='arb'+crypto.randomUUID(),lines=['X-Unsent: 1','To: '+m.dest];
 if(m.cc&&m.cc.toLowerCase()!==m.dest.toLowerCase())lines.push('Cc: '+m.cc);
 lines.push('Subject: =?UTF-8?B?'+base64(new TextEncoder().encode(subject))+'?=','MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+sep+'"','');
 function part(type,bytes){lines.push('--'+sep,'Content-Type: '+type,'Content-Transfer-Encoding: base64','',base64(bytes).replace(/.{76}/g,'$&\r\n'))}
 part('text/html; charset=utf-8',new TextEncoder().encode(markup));
 for(let [name,bytes] of files)part('application/octet-stream\r\nContent-Disposition: attachment; filename="'+name+'"',bytes);
 lines.push('--'+sep+'--','');
 download(new Blob([lines.join('\r\n')],{type:'message/rfc822'}),'Arbitrage-'+id+'.eml')
}
function away28(state){
 const root=$('away28');root.replaceChildren();root.hidden=role!=='Arbitre'||simulation;
 if(root.hidden)return;
 const periods=state.away||[],now=today(),active=periods.find(p=>p.start<=now&&now<=p.end);
 const calls=(state.calls||[]).filter(g=>!g.excluded35&&g.day>=now).sort((a,b)=>(a.day+a.hour).localeCompare(b.day+b.hour));
 const box=html(root,'article','');
 const pending=(state.calls||[]).filter(g=>!g.excluded35&&g.gid&&!state.rows?.some(x=>x.data.gid===g.gid&&!['Refusé','Supprimé'].includes(x.state)));
 if(!draft30||page!=='newfee')drafts30(pending.filter(g=>!g.hidden30));
 if(pending.length){
 const area=html(root,'article','<h3>Feuilles d’indemnité préremplies</h3>');
 for(const g of pending){
 const item=html(area,'details','<summary>'+esc(game27(g))+(g.hidden30?' · Retirée':'')+'</summary>');
 if(!g.hidden30)button(item,'Compléter la feuille d’indemnité',()=>open30(g),'');
 button(item,g.hidden30?'Restaurer la feuille d’indemnité':'Supprimer la feuille d’indemnité préremplie',()=>{
 if(g.hidden30||confirm('Retirer ce brouillon ? Ta convocation et les feuilles d’indemnité envoyées sont conservées.'))change('hide30',{gid:g.gid,hide:!g.hidden30},'Liste mise à jour.')
 })
 }
 }
 if(active)html(box,'p','INDISPONIBLE jusqu’au '+date(active.end)+' inclus').className='red28';
 const label=html(box,'label','<input type=checkbox role=switch class=switch28> Indisponibilité');
 const control=label.firstChild;control.checked=!!active;
 const form=html(box,'form','<div class=row><label>Du<input type=date required name=start></label><label>Au inclus<input type=date required name=end></label></div><button>Enregistrer la période</button>');
 form.hidden=true;form.elements.start.value=now;form.elements.end.value=now;
 function remove(p){if(confirm('Supprimer cette période et redevenir disponible sur ces dates ?'))change('back28',p,'Disponibilité mise à jour.')}
 control.onchange=()=>{if(active){control.checked=true;remove(active)}else form.hidden=!control.checked};
 if(active)button(box,'Ajouter une période',()=>form.hidden=!form.hidden);
 form.onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(form));
 if(p.start>p.end||p.end<now)return notice('Vérifie les deux dates.',true);
 if(calls.some(g=>g.day>=p.start&&g.day<=p.end)&&!confirm('Tu es déjà convoqué sur cette période. Le responsable sera alerté par mail. La convocation reste en place jusqu’au remplacement. Continuer ?'))return;
 change('away28',p,'Période enregistrée.')};
 for(const p of periods)button(box,date(p.start)+' – '+date(p.end)+' · Retirer',()=>remove(p));
 if(calls.length)html(box,'h3','Mes convocations');
 for(const g of calls){
 const conflict=periods.some(p=>g.day>=p.start&&g.day<=p.end);
 button(box,game27(g),()=>{selected23=g.day;query23='';calendar23();show('calendar')});
 if(conflict)html(box,'p','Conflit de disponibilité · remplacement à confirmer par le responsable.').className='red28'
 }
}
function edit28(parent,u){
 const holder=html(parent,'div','');
 button(parent,'Modifier la fiche',()=>run(async()=>{
 if(holder.childElementCount){holder.replaceChildren();return}
 const before=await rpc('view28',{uid:u.uid28});
 const form=html(holder,'form','<p>Correction à la demande du titulaire. Les dossiers déjà déposés restent inchangés.</p>');
 for(const [k,title] of Object.entries({first:'Prénom',last:'Nom',dob:'Date de naissance',lic:'Licence',street:'Adresse',zip:'Code postal',city:'Ville'})){
 const field=html(form,'label',title+'<input>').lastChild;field.name=k;
 if(k==='dob'){field.type='date';field.max=today()}
 field.value=before[k]||'';field.required=['first','last'].includes(k)
 }
 html(form,'label','Motif pour le journal<input name=reason required maxlength=150>');
 html(form,'button','Enregistrer les corrections');
 form.onsubmit=e=>{e.preventDefault();const {reason,...data}=Object.fromEntries(new FormData(form));if(confirm('Confirmer les corrections de la fiche de '+u.email+' ?'))change('edit28',{uid:u.uid28,before,data,reason},'Fiche corrigée.')}
 holder.scrollIntoView({block:'nearest'})
}))
}

function drawLive38(box,g){
 box.replaceChildren();box.snapshot=JSON.stringify(g)
 const group=g.refs||[],absent=group.filter(x=>x.status==='absent').length,paid=group.filter(x=>x.paid).length,present=group.filter(x=>x.status!=='absent'&&(x.status==='present'||x.paid)).length
 const n=g.route==='direct'?paid:present,total=group.length-absent
 html(box,'p',present+' présence(s) · '+absent+' absence(s)'+(g.route==='direct'?' · '+paid+' paiement(s)':'')+'<br><progress style="width:100%" value="'+Math.min(n,total)+'" max="'+Math.max(1,total)+'"></progress><small>'+(g.route==='direct'?'Paiements':'Présences')+' · '+n+' / '+total+' hors absents</small>')
 const refs=g.refs||[];
 html(box,'b',refs.length+' arbitre(s) convoqué(s)');
 for(const x of refs){
 const label=x.status==='absent'?'Absence signalée':x.status==='present'?'Présent':'';
 const row=html(box,'article','<b>'+esc(x.name)+'</b><p>'+esc([label,x.paid?'Payé · '+stamp(x.paid)+' · '+x.via:g.route==='direct'?'Paiement à confirmer':'Règlement club',x.file?'Feuille d’indemnité · '+x.file:g.expired?'Feuille d’indemnité manquante':'Feuille d’indemnité non déposée',x.memo].filter(Boolean).join(' • '))+'</p>');
 if(x.status==='absent'||g.expired&&!x.file)row.className='warn';
 if(g.day<=paris32()&&g.route==='direct'&&!x.paid&&x.status!=='absent')button(row,'Confirmer le paiement',()=>{if(confirm('Confirmer le règlement intégral de '+money(g.rate)+' à '+x.name+' ?'))run(async()=>{await rpc('confirm34',{gid:g.gid,iid:x.iid});await load();await planning34(g.gid)})})
 }
 for(const x of g.notes||[]){
 const row=html(box,'article','<b>Arbitrage imprévu · '+esc(x.person)+'</b><p>'+esc([x.paid?'Payé':'Non payé',money(x.amount),stamp(x.created),x.memo].join(' · '))+'</p>');
 if(!x.done){row.className='warn';button(row,'Marquer comme traité',()=>{if(confirm('Après vérification de la feuille et du règlement, classer ce mémo sans créer de paiement ?'))run(async()=>{await rpc('resolve34',{id:x.id});await planning34(g.gid)})})}else html(row,'small','Traité le '+esc(stamp(x.done)))
 }
 totals34(box,g,refs);
}
let poll38
function watch38(root,views,status){
 clearInterval(poll38)
 let active=false
 poll38=setInterval(async()=>{
 if(!status.isConnected||page!=='planning34'){clearInterval(poll38);return}
 if(document.hidden||busy||active||simulation||!['Admin','Responsable'].includes(role))return
 active=true
 try{
 const fresh=await rpc('plans34')
 if(!status.isConnected||page!=='planning34')return
 let changed=views.size!==fresh.length
 for(const g of fresh){
 const el=views.get(g.gid)
 if(!el){changed=true;continue}
 if(el.snapshot!==JSON.stringify(g)){
 const old=JSON.parse(el.snapshot)
 if(g.notes?.some(x=>!old.notes?.some(y=>y.id===x.id))||g.refs?.some(x=>x.status==='absent'&&!old.refs?.some(y=>y.iid===x.iid&&y.status==='absent')))notice('Nouveau signalement · '+game27(g),true)
 drawLive38(el,g)
 }
 }
 status.textContent=(changed?'Planning modifié · actualiser la liste. ':'')+'Dernier suivi · '+new Date().toLocaleTimeString('fr-FR')+' · toutes les 15 s'
 }catch{status.textContent='Suivi interrompu · nouvelle tentative dans 15 s'}finally{active=false}
 },15000)
}
async function call38(op,p={}){
 if(simulation)throw Error('Indisponible en simulation')
 const {data,error}=await api.rpc('learn38',{op,p:{...p,role}})
 if(error)throw Error(error.message)
 return data
}
function tabs38(root){
 button(root,'Accès rapide arbitrage',memo44,'');
 const bar=html(root,'div','');bar.className='bar38'
 for(const [t,name] of [['docs','Documents'],['quiz','Quiz hebdo'],['','Parcours']])button(bar,name,()=>run(()=>t?learnOpen38(t):courses27())).dataset.train43=t
 paint43()
}
async function learnOpen38(tab,filters={}){
 const root=$('training27'),who=user,as=role,d=await call38('list')
 if(who!==user||as!==role)return
 root.replaceChildren();show('training27');tabs38(root)
 const boss=d.boss,people=d.people||[],docs=d.docs,quiz=tab==='quiz',bank=d.bank||[],runs=d.runs
 const el=(p,s,tag='p')=>html(p,tag,esc(s)),panel=(p,s)=>html(p,'details','<summary>'+esc(s)+'</summary>'),
 act=(p,s,f,c='alt')=>button(p,s,()=>run(f),c),
 save=async(op,p,confirmText='')=>{
 if(confirmText&&!confirm(confirmText))return
 const n=await call38(op,p);await learnOpen38(tab,filters)
 return typeof n==='number'?(op==='submit'?'Résultat • '+n+'/5':n+' notification(s) en file d’envoi.'):'Enregistré.'
 },
 field=(p,s,value='',choices=null,type='text')=>{
 const l=el(p,s,'label'),a=html(l,choices?'select':'input','')
 if(choices)for(const o of choices)a.add(new Option(o||'Tous',o))
 else a.type=type
 if(type==='checkbox')a.checked=!!value;else if(value!=null)a.value=value
 return a
 },check=(p,s,on=false)=>field(p,s,on,null,'checkbox'),
 media=(p,m)=>{
 controls45(p,m)
 },file=async m=>{
 const {data,error}=await api.storage.from('char-formation').download(m.path)
 if(error)throw Error(error.message)
 download(data,m.filename||m.path)
 },attach=(p,m)=>{
 const url=field(p,'Lien HTTPS',m.url),pick=field(p,'Fichier · 20 Mo maximum',null,null,'file')
 pick.accept='.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.ppt,.pptx'
 if(m.path)el(p,'Actuel • '+m.filename)
 const remove=m.path&&check(p,'Retirer le fichier actuel')
 return async()=>{
 let path=remove?.checked?'':m.path,filename=m.filename,f=pick.files[0]
 if(url.value&&!/^https:\/\/\S+$/.test(url.value))throw Error('Lien HTTPS attendu')
 if(f){
 if(f.size>20971520||!/[.](pdf|jpe?g|png|webp|docx?|pptx?)$/i.test(f.name))throw Error('Vérifie le format et la taille du fichier.')
 path=crypto.randomUUID()+'.'+f.name.split('.').pop().toLowerCase();filename=f.name
 const {error}=await api.storage.from('char-formation').upload(path,f)
 if(error)throw Error(error.message)
 }
 return {url:url.value.trim(),path,filename}
 }
 },filter=(p,key,s,opts)=>{
 const a=field(p,s,filters[key]||'',opts?['',...new Set(opts.filter(Boolean))]:null)
 a.oninput=()=>{filters[key]=a.value;draw()}
 },matches=(o,k)=>!filters[k]||o[k]===filters[k],
 search=o=>JSON.stringify(o).toLowerCase().includes((filters.text||'').toLowerCase())
 let draw
 el(root,quiz?'Quiz de la semaine':'Bibliothèque de formation','h2')
 if(!quiz){
 function docForm(p,b={}){
 const m=b.meta||{},f=panel(p,b.id?'Publier une nouvelle version':'Ajouter un document'),title=field(f,'Titre',m.title),folder=field(f,'Dossier',m.folder||d.folders[0],d.folders),desc=field(f,'Description',m.description),rank=field(f,'Niveau pour les notifications et le suivi',m.rank,['','Club','Régional']),cat=field(f,'Catégorie',m.cat),season=field(f,'Saison',m.season),pin=check(f,'Épingler',m.pin),req=check(f,'Lecture obligatoire',m.required),upload=attach(f,m),notify=check(f,'Prévenir les arbitres concernés par mail')
 act(f,'Publier',async()=>{
 if(!title.value.trim())throw Error('Titre obligatoire')
 if(notify.checked&&!confirm('Publier et notifier les arbitres concernés ?'))return
 return save('doc',{id:b.id,meta:{title:title.value.trim(),description:desc.value,rank:rank.value,cat:cat.value.trim(),season:season.value.trim(),folder:folder.value,pin:pin.checked,required:req.checked,...await upload()},notify:notify.checked})
 },'')
 }
 if(boss){
 const f=panel(root,'Créer un dossier'),path=field(f,'Chemin, par exemple Gestuelle / U13')
 act(f,'Créer',()=>save('folder',{path:path.value.trim()}));docForm(root)
 }
 const bar=html(root,'article','')
 filter(bar,'text','Rechercher');filter(bar,'folder','Dossier',d.folders)
 for(let [k,s] of [['rank','Niveau'],['season','Saison'],['cat','Catégorie']])filter(bar,k,s,docs.map(b=>b.meta[k]))
 filter(bar,'mode','Afficher',['Favoris','Récents','À confirmer',boss?'À actualiser':'',boss?'Archives':''])
 const list=html(root,'div','')
 draw=()=>{
 list.replaceChildren()
 const mode=filters.mode
 for(const b of docs.filter(b=>b.active===(mode!=='Archives')).sort((a,b)=>mode==='Récents'?0:Number(!!b.meta.pin)-Number(!!a.meta.pin))){
 const m=b.meta,id=b.id
 if(mode==='À actualiser'&&!old44(m)||!search(m)||!['rank','season','cat','folder'].every(k=>matches(m,k))||mode==='Favoris'&&!b.fav||mode==='À confirmer'&&(!m.required||b.ack)||mode==='Récents'&&Date.parse(d.today)-Date.parse(b.created)>30*86400000)continue
 const box=html(list,'article','');box.dataset.item43=id
 el(box,[m.pin?'★':'',!b.opened&&b.active?'Nouveau':'',m.folder,m.rank,m.cat,m.season,'v'+b.ver,date(b.created)].filter(Boolean).join(' · '),'small')
 el(box,m.title,'h3');if(old44(m))el(box,'Ancienne saison · validité à confirmer').className='warn';if(m.description)el(box,m.description)
 if(b.active){
 const opened=async()=>{await call38('open',{id});b.opened=new Date();draw()}
 controls45(box,m,opened)
 act(box,b.fav?'★ Retirer des favoris':'☆ Favori',()=>save('fav',{id}))
 if(b.ack)el(box,'✓ Lecture confirmée le '+stamp(b.ack))
 else if(m.required&&!boss)act(box,'Je confirme avoir lu cette version',()=>save('ack',{id}),'').disabled=!b.opened
 }else media(box,m)
 if(boss){
 const group=people.filter(u=>!m.rank||m.rank===u.rank),records=group.map(u=>[u,(d.reads||[]).find(x=>x.doc===id&&x.person===u.uid)])
 const t=panel(box,'Suivi · '+records.filter(([,r])=>r?.[m.required?'ack':'opened']).length+'/'+group.length+(m.required?' confirmations':' consultations'))
 for(const [u,r] of records)el(t,u.name+' · '+(r?.ack?'Confirmé '+stamp(r.ack):r?.opened?'Ouvert '+stamp(r.opened):'Non consulté'))
 if(b.active){
 if(m.required)act(t,'Relancer',()=>save('remindDoc',{id},'Envoyer un rappel aux arbitres sans confirmation ?'))
 docForm(box,b);act(box,'Archiver',()=>save('archive',{id},'Archiver cette version ?'),'bad')
 }
 }
 }
 if(!list.children.length)el(list,'Aucun document pour cette sélection.')
 }
 draw();return
 }
 function correction(p,q,a){
 if(a)el(p,'Ta réponse • '+a.map(i=>q.options[i]).join(' / '))
 el(p,'✓ '+q.correct.map(i=>q.options[i]).join(' / '),'strong')
 el(p,q.explain);el(p,q.ref,'small')
 if(/^https:\/\//.test(q.source)){let l=el(p,' · Consulter la source ↗','a');l.href=q.source;l.target='_blank';l.rel='noopener noreferrer'}
 }
 const done=runs.filter(r=>r.submitted),week=r=>Date.parse(d.today)-Date.parse(r.week)<604800000
 const stats=rs=>rs.length+' quiz · '+(rs.length?Math.round(rs.reduce((a,b)=>a+b.score,0)*20/rs.length)+' % de réussite':'aucun résultat')
 if(!boss){
 const top=html(root,'article','')
 el(top,stats(done),'strong')
 let streak=done.length?1:0
 while(streak<done.length&&Date.parse(done[streak-1].week)-Date.parse(done[streak].week)===604800000)streak++
 el(top,[done.length?'🏒 Premier quiz':'',done.some(r=>r.score===5)?'⭐ Sans faute':'',streak>=3?'🔥 '+streak+' semaines de suite':'',done.length>=10?'🏆 Assidu':''].filter(Boolean).join(' · '))
 if(!runs.some(week))el(top,'Aucun quiz proposé cette semaine.')
 for(const r of runs){
 const play=!r.submitted&&week(r),t=panel(root,'Semaine du '+date(r.week)+' · '+(play?'À faire avant lundi':r.submitted?r.score+'/5':'Terminé sans réponse'))
 t.open=week(r)
 const fields=r.deck.map((q,i)=>{
 const b=html(t,'article','');el(b,q.theme,'small');el(b,(i+1)+'. '+q.title,'h3');media(b,q)
 if(!play){if(r.submitted)el(b,q.ok?'Bonne réponse':'À revoir');correction(b,q,r.answers?.[i]);return}
 el(b,q.multi?'Plusieurs réponses attendues':'Une réponse attendue','small')
 return q.options.map(o=>{const a=field(b,o,false,null,q.multi?'checkbox':'radio');a.name='answer38'+i;return a})
 })
 if(play)act(t,'Valider mes cinq réponses',()=>{
 const answers=fields.map(row=>row.flatMap((f,i)=>f.checked?[i]:[]))
 if(answers.some(a=>!a.length))throw Error('Réponds aux cinq questions.')
 return save('submit',{id:r.id,answers},'Valider définitivement et afficher le corrigé ?')
 },'')
 }
 return
 }
 const current=runs.filter(week),live=bank.filter(x=>x.live),chosen=new Set(filters.selected||d.settings.chosen)
 el(root,live.length+' questions validées sur '+bank.length+' · '+current.filter(r=>r.submitted).length+'/'+current.length+' réponses cette semaine.')
 const w=d.weekly
 if(!w)throw Error('Exécute le script 39_validation.sql dans Supabase.')
 const approval=w.approval,preview=html(root,'article','')
 el(preview,'Lundi '+date(w.monday)+' · 8 h à Paris','h3')
 el(preview,approval?'✓ Validé par '+approval.label+' le '+stamp(approval.approved):'Diffusion bloquée · validation requise','strong').className=approval?'':'warn'
 if(!d.settings.enabled)el(preview,'Envoi automatique désactivé. Active-le dans Diffusion pour programmer le lundi.')
 const detail=panel(preview,'Relire la série commune · '+w.snapshot.length+' / 5')
 detail.open=!approval
 for(const [i,{q}] of w.snapshot.entries()){
 const item=html(detail,'article','');el(item,(i+1)+' · '+q.title,'h3')
 media(item,q);for(const opt of q.options)el(item,opt,'li');correction(item,q)
 }
 if(w.snapshot.length!==5)el(detail,'Valide au moins cinq questions dans la banque.')
 else if(w.can)act(detail,approval?'Retirer la validation':'Valider les cinq questions du '+date(w.monday),()=>{
 if(chosen.size!==d.settings.chosen.length||d.settings.chosen.some(id=>!chosen.has(id)))throw Error('Enregistre ou annule ta sélection avant de valider la série affichée.')
 return save(approval?'cancel39':'approve39',{monday:w.monday,snapshot:w.snapshot,approved:approval?.approved},approval?'Bloquer la diffusion de ce lundi ?':'Confirmer les cinq questions et leurs corrigés pour le '+date(w.monday)+' ?')
 },approval?'bad':'')
 else el(detail,'Seul le profil Responsable arbitrage peut valider ou retirer cet accord.')
 const config=panel(root,'Diffusion · '+(d.settings.enabled?'automatique':'automatisation désactivée'))
 const enabled=check(config,'Lundi à 8 h · rappel vendredi à 8 h · heure de Paris',d.settings.enabled)
 el(config,'Nécessite le script horaires. La série est commune. Pour la remplacer, coche cinq questions de la banque et enregistre. Cela annule la validation et impose une nouvelle relecture. Clôture dimanche à minuit.')
 const counter=el(config,'')
 function count(){counter.textContent=chosen.size?chosen.size+' / 5 sélectionnées':'Série affichée ci-dessus'}
 count()
 act(config,'Enregistrer la diffusion',async()=>{filters.selected=undefined;return save('config',{enabled:enabled.checked,chosen:[...chosen]},approval&&chosen.size?'Remplacer la série et annuler son accord ?':'')},'')
 for(const [op,title] of [['launch','Lancer le quiz de cette semaine'],['remind','Relancer les non-participants']])act(config,title,()=>{filters.selected=undefined;return save(op,{},title+' avec les réglages enregistrés et envoyer les mails ?')})
 const report=panel(root,'Participation et résultats · '+stats(done))
 for(const u of people){
 const rs=done.filter(r=>r.uid===u.uid),now=current.find(r=>r.uid===u.uid)
 const row=panel(report,u.name+' · '+(!now?'Non invité':now.submitted?now.score+'/5':'En attente'))
 el(row,stats(rs));for(const r of rs)el(row,date(r.week)+' · '+r.score+'/5 · '+r.deck.filter(q=>!q.ok).map(q=>q.title).join(' • '))
 }
 for(const key of ['theme','title']){
 const statsBox=panel(report,key==='theme'?'Par thème':'Par question'),map=new Map()
 for(const q of done.flatMap(r=>r.deck)){const a=map.get(q[key])||[0,0];a[0]+=Number(q.ok);a[1]++;map.set(q[key],a)}
 for(const [k,[a,b]] of map)el(statsBox,k+' · '+a+'/'+b+' bonnes réponses')
 }
 function editor(p,x={}){
 const q=x.q||{},f=panel(p,x.id?'Modifier et repasser en brouillon':'Créer une question')
 f.ontoggle=()=>{
 if(!f.open||f.children.length>1)return
 const fields={}
 for(const [key,label] of Object.entries({theme:'Thème',level:'Difficulté',title:'Question',explain:'Explication',ref:'Référence',source:'Source HTTPS facultative'}))fields[key]=field(f,label,q[key])
 el(f,'Renseigne de 2 à 6 choix et coche les bonnes réponses.')
 const opts=Array.from({length:6},(_,i)=>[field(f,'Choix '+(i+1),q.options?.[i]),check(f,'Correct',q.correct?.includes(i))]),upload=attach(f,q)
 act(f,'Enregistrer le brouillon',async()=>{
 const options=[],correct=[]
 for(const [a,b] of opts)if(a.value.trim()){if(b.checked)correct.push(options.length);options.push(a.value.trim())}
 if(!correct.length||options.length<2||new Set(options).size!==options.length||correct.length===options.length)throw Error('Vérifie les choix et les réponses correctes.')
 const meta=Object.fromEntries(Object.entries(fields).map(([k,a])=>[k,a.value.trim()]))
 if(meta.source&&!/^https:\/\//.test(meta.source))throw Error('Source HTTPS attendue')
 chosen.delete(x.id);filters.selected=[...chosen]
 return save('question',{id:x.id,meta:{...meta,options,correct,...await upload()}})
 })
 }
 }
 editor(root)
 el(root,'Banque de questions','h2')
 el(root,'Vérifie les propositions et le règlement en vigueur avant validation. Les corrections restent privées jusqu’à la réponse ou la clôture.')
 const bar=html(root,'article','')
 filter(bar,'text','Rechercher');filter(bar,'theme','Thème',bank.map(x=>x.q.theme));filter(bar,'level','Difficulté',bank.map(x=>x.q.level));filter(bar,'status','État',['Brouillon','Validée'])
 const list=html(root,'div','')
 draw=()=>{
 list.replaceChildren()
 for(const x of bank){
 const q=x.q,status=x.live?'Validée':'Brouillon'
 if(!search(q)||!matches(q,'theme')||!matches(q,'level')||!matches({status},'status'))continue
 const box=panel(list,status+' · '+q.title)
 el(box,q.theme+' · '+q.level,'small');media(box,q);for(const opt of q.options)el(box,opt,'li')
 correction(box,q)
 if(x.live){
 const a=check(box,'Imposer au prochain lancement',chosen.has(x.id))
 a.onchange=()=>{if(a.checked&&chosen.size>=5){a.checked=false;notice('Cinq questions maximum',true);return}
 if(a.checked)chosen.add(x.id);else chosen.delete(x.id);filters.selected=[...chosen];count()}
 }
 act(box,x.live?'Retirer du tirage':'Valider pour le tirage',()=>{chosen.delete(x.id);filters.selected=[...chosen];return save('review',{id:x.id,live:!x.live,modified:x.modified})},x.live?'alt':'')
 editor(box,x)
 }
 }
 draw()
}

let key40='',seq40=0, inbox40=[],shown40=new Set()
function partners40(force=false){
 const select=$('partner40'),day=v('day'),cat=v('cat'),key=[user?.id,role,day,cat,simulation].join('|')
 if(key===key40&&!force)return
 key40=key
 const seq=++seq40
 select.replaceChildren(new Option('Sans second arbitre',''))
 $('partnerBox40').hidden=simulation||role!=='Arbitre'
 $('help40').textContent=''
 select.disabled=true
 if(simulation||role!=='Arbitre'||!cat||!day)return
 $('help40').textContent='Recherche pour '+cat+'…'
 rpc('names40',{day,cat}).then(list=>{
 if(seq!==seq40||role!=='Arbitre'||v('day')!==day||v('cat')!==cat)return
 for(const x of list)select.add(new Option(x.label40,x.uid40))
 select.disabled=!list.length
 $('help40').textContent=list.length?'Arbitres éligibles en '+cat+' au '+date(day)+'. Le second devra confirmer sa participation.':'Aucun autre arbitre éligible avec une fiche complète à cette date.'
 }).catch(()=>{if(seq===seq40){key40='';$('help40').textContent='Liste indisponible. Actualise avant une déclaration à deux.'}})
}
function inboxUpdate40(items){
 if(simulation)return
 inbox40=items||[]
 let b=$('pairNav40')
 if(!b){b=button($('nav'),'Binômes',openPair40,'');b.id='pairNav40'}
 b.hidden=!inbox40.length;b.textContent='Binômes';badge43(b,inbox40.length)
 if(!busy&&!document.querySelector('dialog[open]')&&page!=='newfee'&&inbox40.some(x=>!shown40.has((role==='Arbitre'?'':'alert')+x.source+x.result)))openPair40()
}
function openPair40(){
 if(!inbox40.length||simulation)return
 const dlg=$('pairDlg40')
 dlg.replaceChildren()
 html(dlg,'h2','Arbitrage à deux')
 if(role!=='Arbitre'){
 for(const x of inbox40)shown40.add('alert'+x.source+x.result)
 html(dlg,'p','Tu as une notification de binôme dans ton profil Arbitre.')
 button(dlg,'Ouvrir le profil Arbitre',()=>{dlg.close();run(()=>load(true,'Arbitre'))},'')
 button(dlg,'Plus tard',()=>dlg.close());dlg.showModal();return
 }
 for(const x of inbox40){
 shown40.add(x.source+x.result)
 const box=html(dlg,'article','<strong>'+esc(x.name)+'</strong><p>'+esc(game27(x))+'</p>')
 function respond(op){
 run(async()=>{
 if(op==='yes40'&&!confirm('Confirmer ta participation et transmettre ta feuille d’indemnité de '+money(x.price)+' au responsable arbitrage ?'))return
 if(op==='no40'&&!confirm('Refuser cette déclaration et en informer le premier arbitre ?'))return
 try{
 await rpc(op,{source:x.source})
 dlg.close();await load()
 return op==='yes40'?'Ta feuille d’indemnité est en attente de validation.':op==='no40'?'Participation refusée. Aucune indemnité créée.':'Réponse enregistrée.'
 }catch(err){html(box,'p',esc(err.message)).className='warn';throw err}
 })
 }
 if(x.result==='pending'){
 html(box,'p','Cet arbitre indique que tu as officié avec lui. Est-ce bien toi ?')
 html(box,'p',esc([x.kind,x.score||(x.teamA42?x.teamA42+' – '+x.teamB42:'Résultat non renseigné'),x.photos+' pièce(s) commune(s)'].join(' · ')))
 html(box,'p','<strong>'+money(x.price)+'</strong> · '+(x.direct?'Règlement par la catégorie':'Indemnité club')+'<br>Ta fiche personnelle et les photos du match seront reprises sans nouvel envoi à la table de marque.')
 button(box,'Oui, envoyer mon indemnité',()=>respond('yes40'),'')
 button(box,'Non, ce n’était pas moi',()=>respond('no40'),'bad')
 }else{
 html(box,'p',x.result==='yes'?'Participation confirmée.':'Participation refusée. Aucune indemnité créée pour ce binôme.')
 button(box,'J’ai lu',()=>respond('seen40'))
 }
 }
 button(dlg,'Plus tard',()=>dlg.close())
 dlg.showModal()
}

function docLabel41(path){
 const [k,n]=path.split('/').pop().split('.')[0].split('-')
 if(k==='roster'&&+n>10000&&+n<30000)return 'Roster · équipe '+Math.floor(+n/10000)+' · page '+(+n%10000)
 return ({match:'Feuille de match',roster:'Roster',report:'Rapport'})[k]+' '+n
}
function rosterFile41(name){
 return name.replace(/^roster-([12])([0-9]{4})[.]/,(_,team,page)=>'roster-Equipe-'+team+'-page-'+Number(page)+'.')
}

async function refresh42(){
 const current=user,state=await rpc('read')
 if(user!==current||role!=='Arbitre'||state.role!==role||page!=='newfee'||draft30||busy)return
 const active=(state.calls||[]).filter(g=>g.gid&&!g.excluded35&&!g.hidden30&&!state.rows?.some(r=>r.data.gid===g.gid&&!['Refusé','Supprimé'].includes(r.state)))
 drafts30(active)
 await match34()
}

let alerts43=[],seq43=0,error43=false
const areas43={season44:'training27',docs:'training27',quiz:'training27',review:'training27',call:'calendar',change:'calendar',table:'calendar',fee:'home',check:'home',pay:'home',memo:'planning34',absence:'planning34',reply:'scout',replace:'scout',pair:'pairNav40',signup:'admin'}
const weight43=x=>x.kind==='signup'?parseInt(x.info,10)||1:1
function badge43(b,n){
 if(!b)return
 b.querySelectorAll('.dot43').forEach(el=>el.remove())
 if(n)html(b,'span',String(n)).className='dot43'
}
function paint43(){
 const b=$('bell43')
 if(b.hidden)return
 const count=alerts43.reduce((n,x)=>n+weight43(x),0)
 badge43(b,count)
 b.setAttribute('aria-label','Notifications · '+count)
 b.title=error43?'Actualisation impossible':'Notifications · '+count
 b.classList.toggle('failed43',error43)
 for(const t of new Set(Object.values(areas43))){
 if(t==='admin')continue
 badge43(t==='pairNav40'?$(t):document.querySelector('#nav [data-tab="'+t+'"]'),alerts43.filter(x=>areas43[x.kind]===t).length)
 }
 for(const s of ['docs','quiz'])badge43(document.querySelector('[data-train43="'+s+'"]'),alerts43.filter(x=>x.kind===s||s==='quiz'&&x.kind==='review'||s==='docs'&&x.kind==='season44').length)
 if($('panel43').open)render43()
}
async function refresh43(marks=[]){
 if(!role||!user||simulation||$('bell43').hidden)return
 const seq=++seq43,person=user.id,r=role
 try{
 const {data,error}=await api.rpc('bell43',{profile43:r,marks43:marks})
 if(error||!Array.isArray(data))throw Error()
 if(seq!==seq43||person!==user?.id||role!==r)return
 alerts43=data;error43=false
 if(role==='Admin')badge36(data.filter(x=>x.kind==='signup').reduce((n,x)=>n+weight43(x),0))
 }catch{if(seq!==seq43)return;error43=true}
 paint43()
}
function render43(){
 const p=$('items43');p.replaceChildren()
 const rows=alerts43
 $('role43').textContent=roleLabel(role)
 if(error43)html(p,'p','Actualisation impossible. Vérifie la connexion et la migration V43.').className='warn'
 if(!rows.length&&!error43)html(p,'p','Tout est à jour.')
 for(const [label,group] of [['À traiter',rows.filter(x=>!x.token)],['Nouveautés',rows.filter(x=>x.token)]]){
 if(!group.length)continue
 html(p,'h3',label)
 for(const x of group){
 const btn=button(p,'',()=>{if(busy)return;$('panel43').close();run(()=>go43(x))},'link43')
 btn.innerHTML='<strong>'+esc(x.title)+'</strong><small>'+esc([date(x.day43),x.info].filter(Boolean).join(' · '))+'</small>'
 }
 }
 const tokens=rows.map(x=>x.token).filter(Boolean)
 if(tokens.length)button(p,'Marquer les nouveautés comme lues',()=>refresh43(tokens))
}
function focus43(el){
 if(!el)return
 if(el.tagName==='DETAILS')el.open=true
 el.classList.add('focus43');el.scrollIntoView({block:'center'})
 setTimeout(()=>el.classList.remove('focus43'),3500)
}
async function go43(x){
 const k=x.kind,el=()=>document.querySelector('[data-item43="'+x.id+'"]')
 if(page==='newfee'&&!confirm('Quitter la saisie en cours pour ouvrir cette notification ?'))return
 if(k==='season44')return learnOpen38('docs',{mode:'À actualiser'})
 if(['quiz','review','docs'].includes(k)){
 await learnOpen38(k==='docs'?'docs':'quiz')
 if(k==='docs')focus43(el())
 }else if(k==='memo'||k==='absence'){
 await planning34(x.id);focus43(el())
 }else if(k==='replace'||k==='reply'){
 $('nav').querySelector('[data-tab=scout]').click();await track27()
 focus43(el()||$('track27'))
 }else if(k==='change'){
 await rpc('seen30',{ids:[x.id]});await load();selected23=x.day43;query23='';calendar23();show('calendar')
 html($('calendar'),'p',esc(x.title+' · '+x.info)).scrollIntoView({block:'center'})
 }else{
 await load()
 if(k==='signup')open36()
 else if(k==='pair'){
 if(inbox40.length){inbox40.sort((a,b)=>Number(b.source===x.id)-Number(a.source===x.id));openPair40()}
 }else if(k==='call'||k==='table'){
 selected23=x.day43;query23='';calendar23();show('calendar')
 const card=all('#calendar .game23').find(e=>e.dataset.gid43===x.id||e.dataset.ids43?.split(',').includes(x.id))
 if(k==='table'&&card?.querySelector('details'))card.querySelector('details').open=true
 focus43(card||$('calendar'))
 }else{
 show('home');$('season').value=$('search').value=$('filter').value='';historyList()
 const group=all('#groups details').find(e=>e.dataset.fees43?.split(',').includes(x.id))
 focus43(k==='pay'?group||el():el())
 }
 }
 if(x.token)await refresh43([x.token])
}
$('bell43').onclick=()=>{render43();$('panel43').showModal();refresh43()}
$('close43').onclick=()=>$('panel43').close()
$('refresh43').onclick=()=>refresh43()
setInterval(()=>{if(!document.hidden&&!busy)refresh43()},30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh43()})

function old44(m){return /^\d{4}/.test(m.season||'')&&Number(m.season.slice(0,4))<Number(statSeason(today()).slice(0,4))}
function memo44(){
 const dlg=$('memo44'),links={"report": "https://www.hockeyfrance.com/wp-content/uploads/2026/11/rapport-incident-2026_27.docx", "cirj": "https://www.hockeyfrance.com/wp-content/uploads/2026/05/05-Reglement-CIRJ-2026.27_VF.pdf#page=3", "sanction": "https://www.hockeyfrance.com/wp-content/uploads/2026/05/05-Reglement-CIRJ-2026.27_VF.pdf#page=17", "notice": "https://nord-est.ffhg.org/wp-content/uploads/DocZNE_CIRJ_2025_2026.pdf#page=11", "codes": "https://nord-est.ffhg.org/wp-content/uploads/DocZNE_CIRJ_2025_2026.pdf#page=15", "guide": "https://nord-est.ffhg.org/wp-content/uploads/DocZNE_CIRJ_2025_2026.pdf", "fr": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook_FR__09062026-vf_compressed.pdf", "en": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook__09062026-v1-1_compressed.pdf", "signals": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook_FR__09062026-vf_compressed.pdf#page=235", "minor": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook_FR__09062026-vf_compressed.pdf#page=264", "misconduct": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook_FR__09062026-vf_compressed.pdf#page=269", "shot": "https://www.hockeyfrance.com/wp-content/uploads/2026/07/2026-27_IIHF_Rulebook_FR__09062026-vf_compressed.pdf#page=68", "ras": "https://www.hockeyfrance.com/wp-content/uploads/2026/11/06-Reglement-AS-2026.27_VF1.pdf", "young": "https://www.hockeyfrance.com/wp-content/uploads/2026/09/FFHG-2026.2027_CAHIER-DES-CHARGES-U9_U11_U13-vFinale.pdf", "five": "https://www.hockeyfrance.com/wp-content/uploads/2026/09/FFHG-2026.2027_-CAHIER-DES-CHARGES-Rencontres-U15-U18-et-U20-Championnat-de-France-Hockey-5x5-vFinale.pdf", "three": "https://www.hockeyfrance.com/wp-content/uploads/2026/09/FFHG-2026.2027_-CAHIER-DES-CHARGES-Hockey-3x3-U15-U18-U20-et-Senior-feminin-vFinale.pdf#page=4", "fair": "https://www.hockeyfrance.com/wp-content/uploads/2026/09/FFHG-2026.2027_-CAHIER-DES-CHARGES-FairPlayZir-vFinale.pdf", "roster": "https://www.hockeyfrance.com/wp-content/uploads/2023/09/08b-Bordereau-de-composition-NB-11.09.2023.pdf", "chrono": "https://www.hockeyfrance.com/wp-content/uploads/2014/09/files_Conversion_Temps_Chrono.pdf", "hockeynet": "https://www.hockeyfrance.com/wp-content/uploads/2023/02/Guide-Hockeynet-FFHG-AURA-2023.02.22.pdf", "tools": "https://www.hockeyfrance.com/presentation/documentation/documents-utiles/", "rules": "https://www.hockeyfrance.com/la-federation/publications-officielles/statuts-et-reglements/", "zone": "https://nord-est.ffhg.org/cirj/cirj/"}
 dlg.replaceChildren()
 const head=html(dlg,'div','<b>Accès rapide arbitrage</b><small>Mémo bord de glace · 2026–2027</small>')
 head.className='head44'
 head.prepend(button(document.createDocumentFragment(),'Fermer',()=>dlg.close()))
 if(old44({season:'2026-2027'}))html(dlg,'p','Mémo d’une saison précédente. Vérifie les textes actualisés avant utilisation.').className='warn'
 const find=html(dlg,'label','Rechercher une fiche<input type=search placeholder="U13, rapport, crosse…">').lastChild
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const area=html(dlg,'div','')
 function card(title,parts,refs=[]){
 const box=html(area,'details','<summary>'+esc(title)+'</summary>')
 for(const part of parts)html(box,'p',esc(part))
 for(const [key,name] of refs){
 if(['guide','notice','advice','annex','codes'].includes(key)||/\.(pdf|docx)(#|$)/i.test(links[key]||'')){
 button(box,name,async()=>{
 let doc
 try{doc=(await call38('list')).docs.find(d=>d.active&&(d.meta.key45===key||(!['guide','notice','advice','annex','codes'].includes(key)&&d.meta.key44===key)))}catch{}
 if(!dlg.open)return
 if(doc)return view45(doc.meta,()=>call38('open',{id:doc.id}))
 if(['guide','notice','advice','annex','codes'].includes(key)){if(!box.querySelector('.missing45'))html(box,'p','Document indisponible. Demande au responsable arbitrage de vérifier le catalogue CIRJ.').className='missing45';return}
 view45({title:name,url:links[key],key44:key})
 });continue}
 const a=html(box,'a',esc(name)+' ↗');a.href=links[key];a.target='_blank';a.rel='noopener noreferrer'
 }
 return box
 }
 const warning='Consignes Zone Nord-Est, décembre 2026 · couverture 2026-2027, pieds de page 2025-2026. Vérifie le destinataire avant transmission.'
 const send=(title,lines,mail,subject,body,refs=[])=>{
 const box=card(title,lines,refs)
 html(box,'small',esc(mail))
 const a=html(box,'a','Préparer le mail');a.href='mailto:'+mail+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent('Bonjour,\n\n'+body+'\n\nCordialement,\n[Nom et prénom]')
 html(box,'small','Le brouillon s’ouvre dans ta messagerie. Complète-le, ajoute les pièces, puis vérifie avant envoi.')
 }
 const guide45=card('Mode d’emploi · rapport d’incident',[
 '1. Dès la fin du match, vérifie les numéros, la période et le temps de jeu avec la table. La règle et son alinéa doivent être cohérents sur la notification, la feuille de match et le rapport.',
 '2. Remets la notification au représentant du club et demande sa signature. Photographier les deux faces permet de garder une copie. En cas de refus, indique-le sur le document. Sans imprimé officiel, le guide prévoit deux exemplaires de l’annexe 2.',
 '3. Décris les faits dans l’ordre. Où te trouvais-tu ? Quelle était la trajectoire des joueurs ? Décris le geste, son intensité, le point de contact et les conséquences visibles. Reproduis les propos exacts. Évite les suppositions et les diagnostics.',
 '4. Précise la sanction, la sortie du joueur et la suite du jeu. Relis le dossier avec ton binôme.',
 '5. Vérifie le destinataire. Pour la CIRJ Nord-Est, prépare les pièces en PDF et envoie le dossier sous 48 h. Le dépôt des photos dans CHAR ne fait pas cet envoi.',
 'Guide de décembre 2026. La couverture indique 2026-2027 et les pieds de page 2025-2026. Confirme la validité des modèles avec le responsable arbitrage.'
 ],[['guide','Guide complet · 17 pages'],['advice','Conseils de rédaction'],['notice','Notification'],['annex','Rapport PDF'],['report','Modèle Word'],['codes','Tableau des infractions']])
 html(guide45,'h3','Avant l’envoi · liste temporaire')
 for(const label of ['Rapport complété en PDF','Feuille de match lisible en PDF','Notification recto verso en PDF avec signature ou mention du refus','Téléphone et e-mail de l’arbitre','Commission et délai vérifiés'])html(guide45,'label','<input type="checkbox" style="width:auto"> '+esc(label)).style.display='block'
 send('Rapport disciplinaire · CIRJ Nord-Est',[
 'Pour un match de catégorie B relevant de la Zone Nord-Est, envoie le dossier sous 48 h. Le guide cite les U11, U13, U15, U18 championnat de France et les loisirs Trophée fédéral et Challenge loisir. Le championnat de France U20 relève de la CIRJ nationale. Pour une autre compétition, vérifie la commission compétente à l’article 2 du règlement CIRJ.',
 'Joins en PDF le rapport, la feuille de match lisible et les deux faces de la notification signée ou annotée en cas de refus. Indique ton téléphone et ton adresse mail.',
 'La déclaration dans Arbitrage CHAR ne transmet pas ce dossier à la CIRJ. Laisse la liasse au club et photographie le premier exemplaire bleu lisible.'
 ],'cirj.zonene@ffhg.eu','Rapport d’incident – [catégorie] – [date] – [rencontre]','Je vous transmets le dossier de la rencontre [équipes, catégorie, lieu, date et heure].\nPièces à joindre en PDF : rapport, feuille de match, notification recto verso.\nTéléphone : [à compléter]\nCourriel : [à compléter]',[['report','Rapport vierge Word'],['cirj','CIRJ · article 2']])
 send('Équipe incomplète ou incident technique',['Pour une équipe incomplète ou un problème de glace, de surfaçage ou de patinoire, contacte la Zone Nord-Est. Si des faits disciplinaires se sont aussi produits, vérifie séparément le circuit CIRJ.',warning],'zone.nordest@ffhg.eu','Incident d’organisation – [date et rencontre]','Rencontre : [catégorie, équipes, lieu et heure]\nFaits constatés : [chronologie]\nMesures prises : [à compléter]\nMes coordonnées : [téléphone et courriel]',[['report','Modèle de rapport']])
 send('Commander des imprimés de notification',['Demande à ton club de solliciter Maud Silliard pour les formulaires des arbitres club.',warning],'m.silliard@ffhg.eu','CHAR Rouen – Imprimés de notification','Pourriez-vous nous indiquer comment obtenir les imprimés de notification en vigueur pour les arbitres club du CHAR de Rouen ?')
 card('Notification et rédaction du rapport',['Exemple de rapport obligatoire : contestation de la composition d’équipe (RAS, p. 10). Pour une pénalité, contrôle la règle, son alinéa et les adaptations de la compétition.',
 'En fin de rencontre, indique brièvement le motif sur l’imprimé en vigueur. Remets-le au représentant du club inscrit au bordereau et demande sa signature. En cas de refus, indique-le sur le formulaire et transmets la copie même sans signature.',
 'Consigne les faits dans l’ordre : période, heure de jeu, lieu, n° des joueurs, action observée, propos exacts, décision et suite. Vérifie la cohérence avec la feuille de match.',
 'Consulte les annexes de la lettre de décembre 2026 et vérifie leur validité avant usage.'],[['notice','Notification · annexe 2'],['report','Rapport 2026-2027'],['ras','Règlement des activités sportives']])
 card('Durées et formats de jeu',['U9 · tournoi sur espace réduit. Suis les rotations du planning. Les 72 à 90 min concernent le temps total par équipe sur le tournoi.',
 'U11 et U13 · match pleine glace, 2 × 27 min de jeu effectif. Pause de 3 min maximum. En tournoi sur espace réduit, vérifie le planning spécifique.',
 'U15, U18 et U20 · championnat de France 5 contre 5, 3 × 20 min.',
 '3 contre 3 · format du cahier U15, U18, U20 et seniors féminines, 15 min en principe à temps continu. Vérifie les exceptions de la page 4.'],[['young','Jeunes · pages 6 à 10'],['five','5 contre 5'],['three','3 contre 3'],['fair','FairPlay’Zir']])
 card('Infractions · codes et pénalités',['Repères de la table FFHG 2025 à contrôler avant usage avec les textes actuels.',
 'PRO · projection contre la bande (41)  /  INC · charge incorrecte (42)  /  DOS · charge dans le dos (43)',
 'COU · coup de coude (45)  /  CTC · contact tête ou cou (48)  /  DUR · dureté (51)',
 'RET · retenir (54)  /  ACC · accrocher (55)  /  OBS · obstruction (56)  /  TRE · faire trébucher (57)',
 'CRO · charge avec la crosse (59)  /  HAU · crosse haute (60)  /  CIN · cinglage (61)  /  SUR · surnombre (74)',
 'Le code seul ne détermine pas la sanction.'],[['codes','Tableau des codes · annexe 4'],['minor','IIHF · mineures'],['misconduct','IIHF · inconduite de partie']])
 card('Chronomètre et banc des pénalités',['Annonce à la table l’équipe, le numéro du joueur, la faute et la durée. Vérifie avec le chronométreur le début, le terme et les conditions de retour du joueur.',
 'Pleine glace · mineure U11 de 1 min reportée à la présence suivante, immédiate dans les 3 dernières minutes. U13 de 2 min immédiate. Pour les autres sanctions, consulte la page 10.'],[['young','Adaptations U11 et U13'],['chrono','Conversion des temps'],['fr','Règles IIHF']])
 card('Tir de pénalité · règle 24',['Annonce le motif et fais annoncer le tireur. Place le palet au centre. Donne le départ au sifflet. Contrôle le mouvement du palet vers la ligne de but. Pas de deuxième tir. Vérifie les cas particuliers de déviation à la règle 24.2.'],[['shot','Procédure et exceptions · p. 68']])
 card('Gestuelle illustrée',['Consulte les dessins et les explications de l’annexe I. Le surnombre est notamment signalé par six doigts devant la poitrine.'],[['signals','Planches illustrées IIHF · p. 235']])
 card('Avant et après la rencontre',['Avant · confirme la catégorie, le format, la durée, la présence du binôme et de la table. Vérifie les compositions et repère les accès des secours.',
 'Après · contrôle score, temps, pénalités et signatures. Pour le CHAR, hors plateau, photographie la feuille de match et les deux rosters. Un seul arbitre transmet les photos et le binôme confirme sa participation.',
 'En cas d’incident, traite la notification et le rapport séparément.'],[['roster','Bordereau vierge'],['tools','Outils de la table'],['ras','Règlement sportif']])
 card('Blessure grave · urgence',['En cas de blessure manifestement grave, arrête immédiatement le jeu. Sécurise la zone, fais intervenir les secours prévus sur place et applique le protocole de la patinoire.',
 'En France, appelle le 15 ou le 112 en urgence. Donne la patinoire, l’adresse, l’accès et la situation observée. Suis les instructions des secours.'],[['fr','IIHF · règle 8, p. 33']])
 find.oninput=()=>{for(const box of area.children){box.hidden=!fold(box.textContent).includes(fold(find.value.trim()));box.open=!!find.value&&!box.hidden}}
 dlg.showModal();dlg.scrollTop=0
}

function controls45(p,m,opened=async()=>{}){
 if(m.path||/\.((pdf|docx?|pptx?|jpe?g|png|webp))($|[?#])/i.test(m.url||'')){
 button(p,'Consulter',()=>view45(m,opened),'')
 button(p,'Télécharger',()=>view45(m,opened,true))
 }
 if(m.url?.startsWith('https://')){
 const a=html(p,'a',m.path||/\.(pdf|docx?)([?#]|$)/i.test(m.url)?'Source ↗':'Consulter le site ↗')
 a.href=m.url;a.rel='noopener noreferrer';a.target='_blank';a.onclick=()=>run(opened)
 }
}
async function text45(blob,p){
 const buf=await blob.arrayBuffer(),v=new DataView(buf),u=i=>v.getUint16(i,true),l=i=>v.getUint32(i,true)
 let end=buf.byteLength-22
 while(end>=0&&end>buf.byteLength-65558&&l(end)!==0x06054b50)end--
 if(end<0||l(end)!==0x06054b50)throw Error()
 let i=l(end+16),size=0,files=[]
 for(let k=0;k<u(end+10);k++){
 if(l(i)!==0x02014b50)throw Error()
 const n=new TextDecoder().decode(buf.slice(i+46,i+46+u(i+28)))
 if(/^(word\/document|ppt\/slides\/slide\d+)\.xml$/.test(n)){
 const h=l(i+42),j=h+30+u(h+26)+u(h+28)
 files.push([Number(n.match(/\d+/)?.[0]||0),blob.slice(j,j+l(i+20)),u(i+10)])
 }
 i+=46+u(i+28)+u(i+30)+u(i+32)
 }
 const out=document.createElement('article')
 for(const [num,file,method] of files.sort((a,b)=>a[0]-b[0])){
 let stream=file.stream()
 if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
 const reader=stream.getReader(),chunks=[]
 for(;;){const {done,value}=await reader.read();if(done)break
 if((size+=value.length)>12000000){reader.cancel();throw Error()}chunks.push(value)}
 const xml=await new Blob(chunks).text()
 if(/<!DOCTYPE/i.test(xml))throw Error()
 const d=new DOMParser().parseFromString(xml,'application/xml')
 if(num)html(out,'h3','Diapositive '+num)
 for(const line of d.getElementsByTagNameNS('*','p')){
 const s=Array.from(line.getElementsByTagNameNS('*','t'),e=>e.textContent).join('')
 if(s.trim())html(out,'p',esc(s))
 }
 }
 if(!out.textContent)throw Error()
 p.append(out)
}
let current45
async function view45(m,opened=async()=>{},save=false){
 const dlg=$('reader45'),state={},base=new URL('./lecteur/',location.href).href
 if(dlg.open)return
 current45=state
 dlg.replaceChildren()
 const head=html(dlg,'header',''),title=html(head,'b',esc(m.title||m.filename||'Document'))
 const close=button(head,'Fermer',()=>dlg.close())
 const actions=html(dlg,'div',''),status=html(dlg,'small','Ouverture en cours…'),area=html(dlg,'section','')
 status.setAttribute('role','status')
 let job,blob,url,render,observer,marked=false
 const live=()=>current45===state&&dlg.open
 const mark=()=>{if(!marked&&live()){marked=true;opened().catch(()=>{if(live())status.textContent='Lecture non enregistrée. Vérifie ta connexion.'})}}
 const clean=()=>{if(current45===state&&dlg.open)return;dlg.removeEventListener('close',clean);observer?.disconnect();render?.cancel();job?.destroy();if(url)URL.revokeObjectURL(url);if(current45===state){current45=null;dlg.replaceChildren()}}
 dlg.addEventListener('close',clean)
 dlg.showModal();close.focus()
 const ext=(m.path||m.url||'').split(/[?#]/)[0].split('.').pop().toLowerCase()
 const name=m.filename||(m.url?m.url.split(/[?#]/)[0].split('/').pop():m.path)
 try{
 if(m.path){
 const r=await api.storage.from('char-formation').download(m.path)
 if(r.error)throw r.error
 blob=r.data
 }else if(m.url?.startsWith('https://')){
 try{
 const res=await fetch(m.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
 if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error()
 blob=await res.blob()
 }catch(e){
 if(!live()||!m.key44)throw e
 const r=await api.functions.invoke('lecture-docs',{body:{key:m.key44,role}})
 if(r.error)throw r.error
 blob=r.data
 }
 }
 if(!live())return
 if(!(blob instanceof Blob)||!blob.size)throw Error()
 if(ext==='pdf'&&!(await blob.slice(0,1024).text()).includes('%PDF-')){blob=null;throw Error()}
 if(!live())return
 const get=()=>{download(blob,name);mark()}
 button(actions,'Télécharger',get,'')
 if(save){get();dlg.close();return}
 status.textContent=''
 if(['png','jpg','jpeg','webp'].includes(ext)){
 const img=new Image();url=URL.createObjectURL(blob);img.src=url;img.alt=title.textContent;await img.decode();area.append(img);mark();return
 }
 if(['docx','pptx'].includes(ext)){
 status.textContent='Aperçu du texte uniquement. Télécharge l’original pour les illustrations et la mise en page.'
 await text45(blob,area);mark();return
 }
 if(ext!=='pdf')throw Error()
 const lib=await import('./lecteur/pdf.min.mjs')
 lib.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs'
 const data=new Uint8Array(await blob.arrayBuffer())
 if(!live())return
 job=lib.getDocument({data,isEvalSupported:false,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/',cMapUrl:base+'cmaps/',cMapPacked:true})
 const pdf=await job.promise
 if(!live())return
 let n=Math.max(1,Math.min(pdf.numPages,Number(m.url?.match(/#page=(\d+)/)?.[1])||1)),zoom=1,seq=0
 const bar=html(dlg,'footer','')
 const prev=button(bar,'‹',()=>paint(n-1));prev.ariaLabel='Page précédente'
 const input=html(bar,'input','');input.type='number';input.min=1;input.max=pdf.numPages;input.ariaLabel='Page'
 input.onchange=()=>paint(Number(input.value));input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
 html(bar,'span','/ '+pdf.numPages)
 const next=button(bar,'›',()=>paint(n+1));next.ariaLabel='Page suivante'
 const minus=button(bar,'−',()=>paint(n,zoom-.5)),plus=button(bar,'+',()=>paint(n,zoom+.5))
 minus.ariaLabel='Réduire';plus.ariaLabel='Agrandir'
 async function paint(k,z=zoom){
 const id=++seq
 n=Math.min(pdf.numPages,Math.max(1,Math.round(k)||1));zoom=Math.min(4,Math.max(1,z))
 input.value=n;prev.disabled=n===1;next.disabled=n===pdf.numPages;minus.disabled=zoom===1;plus.disabled=zoom===4
 render?.cancel();status.textContent='Page '+n+' · '+Math.round(zoom*100)+' %'
 try{
 const page=await pdf.getPage(n)
 if(!live()||id!==seq)return
 const v=page.getViewport({scale:1}),width=Math.max(160,area.clientWidth-16)*zoom
 const scale=Math.min(width/v.width*Math.min(2,devicePixelRatio||1),4096/Math.max(v.width,v.height),Math.sqrt(6500000/(v.width*v.height)))
 const viewport=page.getViewport({scale}),canvas=document.createElement('canvas')
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=width+'px'
 render=page.render({canvasContext:canvas.getContext('2d'),viewport})
 await render.promise
 if(!live()||id!==seq)return
 area.replaceChildren(canvas);area.scrollTo(0,0);mark()
 }catch(e){if(live()&&id===seq){area.replaceChildren();status.textContent='Page illisible. Télécharge le document original.'}}
 }
 let w=area.clientWidth
 observer=new ResizeObserver(()=>{if(w!==area.clientWidth){w=area.clientWidth;paint(n)}});observer.observe(area)
 await paint(n)
 }catch(e){
 if(!live())return
 status.textContent=blob?'Aperçu indisponible pour ce fichier. Télécharge l’original.':'Document inaccessible. Vérifie ta connexion et tes droits.'
 if(m.url?.startsWith('https://')){
 const a=html(actions,'a','Ouvrir la source ↗');a.href=m.url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=mark
 if(!blob)status.textContent='La source externe ne répond pas ou bloque la lecture intégrée. Ouvre la source pour lire ou enregistrer le fichier.'
 }
 }
}
