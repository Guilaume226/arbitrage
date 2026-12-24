'use strict';
const $=id=>document.getElementById(id),v=id=>$(id).value.trim(),all=s=>[...document.querySelectorAll(s)],types=['Plateau','Amical','Championnat','Tournoi'],profile=['first','last','lic','street','zip','city','pay'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const date=s=>s?s.slice(0,10).split('-').reverse().join('/'):'',stamp=s=>new Date(s).toLocaleString('fr-FR'),today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}),money=n=>Number(n).toFixed(2).replace('.',',')+' €',sum=rows=>rows.reduce((a,x)=>a+Math.round(x.price*100),0)/100;
let personal={},api,user,role,cfg,rates,rows=[],busy=false,page='home',last,edit=false;
const nameOf=x=>x.data.first+' '+x.data.last,season=x=>{let [y,m]=x.data.day.split('-').map(Number);if(m<7)y--;return y+'–'+(y+1)};
function notice(s='',bad=false){$('notice').hidden=!s;$('notice').textContent=s;$('notice').className=bad?'warn':''}
function button(parent,label,fn,style='alt'){let b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.onclick=fn;parent.append(b);return b}
function html(parent,tag,content){let el=document.createElement(tag);el.innerHTML=content;parent.append(el);return el}
async function run(fn,msg=''){if(busy)return;busy=true;notice('Traitement en cours…');try{let result=await fn();notice(typeof result==='string'?result:msg)}catch(e){console.error(e);notice(e.code==='23505'?'Un dossier existe déjà à cette heure et à ce lieu.':e.message==='Invalid login credentials'?'E-mail ou mot de passe incorrect.':e.message,true)}finally{busy=false}}
async function rpc(op,p={}){let {data,error}=await api.rpc('arbitrage',{op,p:role?{_active:role,...p}:p});if(error?.message==='Validation impossible'&&['approve','reject'].includes(op)){
 await load();throw Error('Le dossier a déjà été traité. La liste a été actualisée. Consulte son statut dans l’historique.')}
 if(error)throw error;return data}
function change(op,p,msg){return run(async()=>{await rpc(op,p);await load()},msg)}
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
 const incomingAuth=hash.has('access_token')||hash.has('refresh_token')||hash.has('error')||hash.has('error_code')||query.has('error')||query.has('error_code');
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
async function load(initial=false,next=role){
 let state=await rpc('read',next?{_active:next}:{});
 if(state.version!==10)throw Error('Exécute le script 10_tresorerie.sql dans Supabase.');
 $('active').replaceChildren(...state.roles.map(r=>new Option(r,r,false,r===state.role)));
 $('switcher').hidden=state.roles.length<2;
 if(initial){$('search').value=$('filter').value=$('season').value='';$('sheet').reset();for(let k of ['entries','balance','groups','accounts','grid','log'])$(k).replaceChildren()}
({role,cfg,rows}=state);rates=cfg.rates;
 $('login').hidden=true;$('signup').hidden=true;$('forgotForm').hidden=true;$('recoveryForm').hidden=true;$('accountSecurity').hidden=simulation;$('changePasswordForm').reset();$('nav').hidden=false;$('out').hidden=simulation;$('who').textContent=role+' · '+user.email;
 $('nav').replaceChildren();let root=role==='Admin'?'admin':'home';
 button($('nav'),role==='Admin'?'Administration':'Suivi',()=>show(root),'').dataset.tab=root;
 if(role==='Arbitre')button($('nav'),'+ Saisir',()=>show('newfee'),'').dataset.tab='newfee';
 personal=state.identity;fillPersonal();
 button($('nav'),'Ma fiche',()=>show('personal'),'').dataset.tab='personal';
 button($('nav'),'Actualiser',()=>run(()=>load()),'');
 if(role==='Admin')admin(state);else{
 if(role==='Arbitre'&&initial)resetForm();
 let selected=v('season');$('season').replaceChildren(new Option('Toutes saisons',''));for(let s of [...new Set(rows.map(season))].sort().reverse())$('season').add(new Option(s,s,false,s===selected));
 dashboard();historyList()}
 show(root)
}
function dashboard(){
 let due=rows.filter(x=>x.state==='Validé'),wait=rows.filter(x=>x.state==='En attente'),paid=rows.filter(x=>x.state==='Payé');
 $('balance').innerHTML='<div class=hero><div>'+(role==='Arbitre'?'Ma cagnotte':'Total à régler')+' · toutes saisons</div><strong>'+money(sum(due))+'</strong><small>'+due.length+' indemnité(s) validée(s) · '+money(sum(paid))+' versés</small>'+(role==='Trésorier'?'':'<small>'+wait.length+' dossier(s) à vérifier · '+money(sum(wait))+' en attente</small>')+'</div>';
 if(role==='Arbitre'&&due.length){
 let b=button($('balance').firstChild,due.some(x=>!x.requested)?'Demander le paiement':'Paiement demandé',()=>{if(confirm('Demander le règlement de toutes les indemnités validées ?'))change('request',{},'Demande enregistrée.')});b.disabled=due.every(x=>x.requested)}
 $('groups').replaceChildren();
 for(let uid of new Set(due.map(x=>x.owner_id))){
 let lot=due.filter(x=>x.owner_id===uid),age=Math.floor((Date.now()-Math.min(...lot.map(x=>Date.parse(x.reviewed))))/86400000);
 let group=html($('groups'),'details','<summary><span>'+money(sum(lot))+'</span>'+esc(nameOf(lot[0]))+'</summary><small>'+lot.length+' à régler · depuis '+age+' j</small>');
 if(lot.some(x=>x.requested))html(group.querySelector('summary'),'small','Paiement demandé · '+money(sum(lot.filter(x=>x.requested))));
 if(age>=cfg.delai||sum(lot)>=cfg.seuil)html(group.querySelector('summary'),'small','Seuil ou délai atteint');
 if(role!=='Trésorier'){for(let x of lot)html(group,'p',date(x.data.day)+' · '+esc(x.data.cat)+' · '+money(x.price));continue}
 let form=html(group,'form','<small>Les lignes cochées seront réglées en une seule fois. Décoche une ligne pour la laisser en attente.</small>');
 for(let x of lot)html(form,'label','<input type=checkbox checked>'+esc(date(x.data.day)+' · '+x.data.teams+' · '+x.data.pay+' · '+money(x.price))+(x.requested?' · demandé':'')+(x.charge_category?'<small>À déduire du budget '+esc(x.data.cat)+' · '+money(x.price)+'</small>':'')+(x.treasury_note?'<small>Responsable · '+esc(x.treasury_note)+'</small>':''));
 const boxes=[...form.querySelectorAll('input')],chosen=()=>lot.filter((x,i)=>boxes[i].checked);
 button(form,'Tout cocher / décocher',()=>{let on=chosen().length!==lot.length;boxes.forEach(b=>b.checked=on);update()});
 html(form,'div','<label>Mode de règlement<select name=mode><option>Virement</option><option>Chèque</option><option>Espèces</option></select></label><label>Date<input type=date required name=date max="'+today()+'" value="'+today()+'"></label><label>Référence facultative<input name=ref maxlength=80></label>');
 button(form,'PDF de la sélection',()=>{if(chosen().length)pdf(chosen())});
 let b=html(form,'button','');function update(){b.textContent=(simulation?'Simuler le paiement · ':'Marquer comme payé · ')+money(sum(chosen()));b.disabled=!chosen().length}form.onchange=update;update();
 form.onsubmit=e=>{e.preventDefault();let list=chosen(),p={...Object.fromEntries(new FormData(form)),ids:list.map(x=>x.id),total:sum(list)};
 if(confirm((simulation?'Simuler le règlement de ':'Confirmer le règlement déjà effectué de ')+money(p.total)+' à '+nameOf(lot[0])+' ? Cette action est définitive et ne déclenche aucun virement.'))change('pay',p,'Paiement enregistré. Le justificatif est dans l’historique.')}
 }
}
function filtered(){return rows.filter(x=>(!v('filter')||x.state===v('filter'))&&(!v('season')||season(x)===v('season'))&&[nameOf(x),x.data.cat,x.data.place,x.data.teams,x.data.kind,x.data.day,x.data.lic].join(' ').toLowerCase().includes(v('search').toLowerCase()))}
function historyList(){
 $('entries').replaceChildren();let list=filtered();if(!list.length)html($('entries'),'p','Aucun dossier pour cette sélection.');
 for(let x of list){
 let d=x.data,p=x.payment,cls={'Validé':'','Payé':'paid','En attente':'wait','Refusé':'bad'}[x.state]||'';
 let el=html($('entries'),'details','<summary><span>'+money(x.price)+'</span>'+esc(d.cat+' · '+d.kind)+'<small>'+esc(date(d.day)+' · '+nameOf(x))+'</small><small>'+esc(d.teams)+'</small><div class="tag '+cls+'">'+esc(x.state)+'</div></summary>');
 for(let line of ['Dossier '+x.id.slice(0,8)+' · déposé le '+stamp(x.created),d.hour+' · '+d.place+(d.score?' · '+d.score:''),'Licence '+d.lic+' · '+d.pay,d.note,d.incident?'Rapport d’incident joint':'',x.reason,x.reviewed?'Décision le '+stamp(x.reviewed):'',x.requested?'Paiement demandé le '+stamp(x.requested):'',p?'Réglé le '+date(p.date)+' · '+p.mode+' '+p.ref+' · lot '+p.id.slice(0,8):''])if(line)html(el,'p',esc(line));
 if(x.charge_category&&role!=='Arbitre')html(el,'p',esc('Budget '+d.cat+' · '+money(x.price)+' à déduire. Paiement intégral par le club.'));
 if(x.payer)html(el,'output',x.payer==='Catégorie'?'Catégorie · aucun règlement du club':'Pris en charge par le club');
 if(x.treasury_note&&role!=='Arbitre')html(el,'p','<b>Message à la trésorerie</b><br>'+esc(x.treasury_note));
 button(el,'Feuille de frais PDF',()=>pdf([x]));
 if(p)button(el,'Récapitulatif du paiement',()=>pdf(rows.filter(y=>y.payment?.id===p.id)));
 for(let path of d.files||[])button(el,({match:'Feuille',roster:'Roster',report:'Rapport'})[path.split('/')[2].split('-')[0]]+' · '+path.split('-').at(-1),()=>run(async()=>{let {data,error}=await api.storage.from('arbitrage').download(path);if(error)throw error;download(data,path.split('/').pop())}));
 if(role==='Responsable'&&x.state==='En attente'&&x.owner_id===user.id){
 html(el,'p','Tu as déposé cette fiche avec ce compte. Un autre responsable doit la valider ou la refuser. Changer de profil ne change pas le compte.').className='warn';
 }else if(role==='Responsable'&&x.state==='En attente'){
 const charge=html(el,'label','<input type=checkbox>À déduire du budget '+esc(d.cat)).firstElementChild;
 html(el,'small','Le club verse la totalité à l’arbitre, même si la case est cochée.');
 const note=html(el,'label','Message au trésorier (facultatif)<textarea rows=2 maxlength=600 placeholder="Ex. Imputer au budget du tournoi"></textarea>').firstElementChild;
 html(el,'small','Visible du responsable et du trésorier, ainsi que de l’admin en copie du mail.');
 button(el,'Valider',()=>{if(confirm('Valider '+money(x.price)+' pour '+nameOf(x)+' à payer par le club ?'+(charge.checked?' À déduire du budget '+d.cat+'.':'')))change('approve',{id:x.id,charge_category:charge.checked,treasury_note:note.value.trim()},'Dossier validé.')},'');
 button(el,'Refuser avec un motif',()=>{let reason=prompt('Motif du refus');if(reason?.trim())change('reject',{id:x.id,reason},'Refus enregistré.')},'bad')}
 if(role==='Arbitre'&&x.state==='Refusé')button(el,'Corriger et redéposer',()=>{resetForm(d);show('newfee');notice('Joins de nouveau les justificatifs. Le dossier refusé reste archivé.')});
 }}
for(let k of ['filter','season','search'])$(k).oninput=historyList;
function download(blob,name){let link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)}
$('csv').onclick=()=>{
 let lines=[['Dossier','Arbitre','Licence','Date','Type','Catégorie','Lieu','Affiche','Résultat','Montant EUR','Statut','Lot','Règlement','Mode','Référence'],...filtered().map(x=>[x.id,nameOf(x),x.data.lic,date(x.data.day),x.data.kind,x.data.cat,x.data.place,x.data.teams,x.data.score,x.price.toFixed(2).replace('.',','),x.state,x.payment?.id,x.payment?.date,x.payment?.mode,x.payment?.ref])];
 if(role!=='Arbitre'){lines[0].push('Budget à imputer','À déduire EUR','Message trésorerie');filtered().forEach((x,i)=>lines[i+1].push(x.charge_category?x.data.cat:'',x.charge_category?money(x.price).replace(' €',''):'',x.treasury_note||''))}
 download(new Blob(['\ufeff'+lines.map(l=>l.map(a=>'"'+String(a??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n')],{type:'text/csv'}),'Arbitrage.csv')};
function category(){let s=$('kind'),old=s.value;s.replaceChildren();types.forEach((t,i)=>{if(i===3||rates[v('cat')][i]!=null)s.add(new Option(t,t,false,t===old))});sync()}
function required(k,on){$(k).disabled=!on;$(k).required=on}
const tour=()=>v('kind')==='Tournoi',amount=()=>tour()?+v('fee'):rates[v('cat')][types.indexOf(v('kind'))];
function sync(){
let p=v('kind')==='Plateau';$('photos').hidden=p;$('hint').hidden=!p;for(let k of ['match','roster'])required(k,!p);
$('custom').hidden=!tour();required('fee',tour());$('total').textContent=tour()?'Le montant validé sera payé par le club.':'Indemnité • '+money(amount());
$('reportbox').hidden=!$('incident').checked;required('report',$('incident').checked);$('keepLabel').hidden=$('bank').hidden=v('pay')!=='Virement';required('iban',!$('bank').hidden)}
$('cat').onchange=category;for(let k of ['kind','pay','incident'])$(k).onchange=sync;
const fields=['day','hour','place','teams','rouen','visiteur','note',...profile];
function resetForm(d){
 $('sheet').reset();$('cat').replaceChildren();for(let c of Object.keys(rates))$('cat').add(new Option(c,c));
 $('day').value=today();fillSheet();
 if(d){for(let k of fields)$(k).value=d[k]??'';$('cat').value=d.cat;$('incident').checked=d.incident;$('iban').value=d.iban||''}
 category();if(d){$('kind').value=d.kind;sync()}
 $('identity').open=!personal.lic||!!d||(v('pay')==='Virement'&&!v('iban'))
}
$('sheet').addEventListener('invalid',e=>{if($('identity').contains(e.target))$('identity').open=true},true);
$('sheet').onsubmit=e=>{e.preventDefault();run(async()=>{
 let id=crypto.randomUUID(),data=Object.fromEntries([...fields,'cat','kind'].map(k=>[k,v(k)])),price=amount();
 if(!!data.rouen!==!!data.visiteur){$(data.rouen?'visiteur':'rouen').focus();throw Error('Renseigne les deux scores ou laisse les deux cases vides.')}
 data.iban=$('iban').disabled?'':v('iban');data.incident=$('incident').checked;data.files=[];
 let uploads=[];
 for(let k of ['match','roster','report'])if(!$(k).disabled){
 let i=0;for(let file of $(k).files){
 let ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif','application/pdf':'pdf'}[file.type];
 if(!ext||(ext==='pdf'&&k!=='report')||!file.size||file.size>12582912)throw Error('Fichier invalide. Photo JPEG, PNG, WebP, HEIC ou HEIF, rapport PDF accepté. Maximum 12 Mo.');
 let path=user.id+'/'+id+'/'+k+'-'+(++i)+'.'+ext;uploads.push({file,path});data.files.push(path)}}
 for(let {file,path} of uploads){notice('Dépôt des documents…');let {error}=await api.storage.from('arbitrage').upload(path,file);if(error)throw error}
 await rpc('submit',{id,data,price,remember:$('keep').checked});await load();resetForm()
 },'Dossier enregistré et transmis au responsable dans son espace.')};
function pdf(list,raw=false){
 let doc=new jspdf.jsPDF(),p=list[0].payment,y;
 function line(t,size=11,b=false){doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(size);doc.setTextColor(b?0:25,b?101:49,b?87:74);
 for(let s of doc.splitTextToSize(String(t),174)){if(y>275){doc.addPage();y=20}doc.text(s,18,y);y+=size*.43+2}}
 function header(t){y=22;if(simulation)line("TEST - DOCUMENT FICTIF",15,true);line("INDEMNITÉ FORFAITAIRE D’ARBITRAGE",16,true);line(t);y+=5}
 let recipient=list[0].data;
 header(nameOf(list[0])+'   /   Licence '+recipient.lic);line(recipient.street+' • '+recipient.zip+' '+recipient.city);
 if(p)line('Paiement du '+date(p.date)+' • '+p.mode+' • '+p.ref+' • Lot '+p.id);
 line(((list[0].payer==='Catégorie')?'Paiement direct par la catégorie • ':'Total • ')+money(sum(list)),14,true);
 if((list[0].payer==='Catégorie'))line('À régler par le trésorier : 0 €');
 for(let x of list){
 let d=x.data;if(y>205){doc.addPage();header(nameOf(x)+' • Suite')}
 y+=4;line(date(d.day)+' à '+d.hour+'   /   '+d.cat+' '+d.kind+'   /   '+money(x.price),12,true);line(d.place+' • '+d.teams);
 line('Dossier '+x.id.slice(0,8)+' • '+x.state+' • dépôt '+stamp(x.created)+(x.reviewed?' • décision '+stamp(x.reviewed):''),9);
 line('Mode demandé : '+d.pay+(d.iban?' • IBAN '+d.iban:''),10)}
 y+=10;line('Signature arbitre                                    Visa responsable après paiement');y+=18;line('Réservé au club     /     Reçu le :                           Payé le :                         Mode :');y+=10;line('Coupon arbitre    /    Pris en compte le :                        Tampon et signature');
 if(raw)return doc.output('arraybuffer');doc.save((simulation?'TEST-':'')+'Arbitrage-'+(p?.id||list[0].id).slice(0,8)+'.pdf')
}
function addRate(c,values){
 let row=$('grid').insertRow();row.dataset.cat=c;row.insertCell().textContent=c;
 for(let a of values){let input=document.createElement('input');input.type='number';input.min=0;input.max=9999;input.step='.01';input.value=a??'';row.insertCell().append(input)}}
$('add').onclick=()=>{let c=prompt('Nom de la catégorie')?.trim();if(c&&/^[\p{L}\d .-]{1,14}$/u.test(c)&&!all('#grid tr').some(x=>x.dataset.cat===c))addRate(c,[null,null,null])};
function admin(state){
 for(let k of ['r','t','tablemail','cc','seuil','delai'])$(k).value=cfg[k]??'';
 $('mails').replaceChildren();for(let x of state.mailhistory||[]){let line=html($('mails'),'p',esc(stamp(x.created)+' · '+({submit:'Arbitrage',table:'Table de marque',validated:'Trésorerie',request:'Demande',pay:'Paiement',approve:'Validation',reject:'Refus'}[x.action]||x.action)+' · '+x.dest+' · '+x.statut));if(state.roles.includes('Responsable')&&!['Accepté par Resend','Accepté par Outlook'].includes(x.statut)&&!x.statut?.startsWith('En cours'))button(line,'Préparer le mail Outlook (.eml)',()=>run(()=>draft(x.id),'Ouvre le fichier .eml et vérifie les pièces avant envoi.'))}
 $('grid').replaceChildren();for(let [c,a] of Object.entries(rates))addRate(c,a);
 $('accounts').replaceChildren();
 let users=state.users||[],waiting=u=>u.profil==='Non activé';
 $('pending').textContent='Demandes en attente · '+users.filter(waiting).length;
 $('pending').onclick=()=>{$('findUser').value='';$('whichUser').value=v('whichUser')?'':'Non activé';filterUsers()};
 for(let u of users.sort((a,b)=>Number(waiting(b))-Number(waiting(a)))){
 let own=u.email===user.email,l=html($('accounts'),'article','<b>'+esc([u.first,u.last,u.lic].filter(Boolean).join(' ')||'Identité à compléter')+'</b><br><b>'+esc(u.email)+'</b><small>'+esc(u.roles.length?u.roles.join(' · '):u.profil)+'</small>');
 l.dataset.roles=u.roles.length?u.roles.join('|'):u.profil;
 l.dataset.query=[u.first,u.last,u.email,u.lic].join(' ').toLowerCase();
 if(waiting(u)){
 html(l,'p',u.confirmed?'Vérifie l’identité du demandeur auprès du club avant de valider.':'Ancienne demande non confirmée. Utiliser le lien reçu ou contacter le club. Validation bloquée.');
 button(l,'Refuser la demande',()=>{if(confirm('Refuser la demande de '+u.email+' ?'))change('role',{email:u.email,roles:[],pending:true},'Accès refusé. Compte suspendu.')},'bad');
 if(!u.confirmed)continue}
 for(let r of ['Admin','Responsable','Arbitre','Trésorier']){
 let label=html(l,'label','<input type=checkbox value="'+r+'">'+r),box=label.firstChild;box.checked=u.roles.includes(r);box.disabled=own&&r==='Admin'}
 button(l,waiting(u)?'Valider et attribuer les profils':'Enregistrer les profils',()=>{
 let roles=[...l.querySelectorAll('input:checked')].map(b=>b.value);
 if(waiting(u)&&!roles.length){alert('Coche au moins un profil.');return}
 if(confirm(u.email+' — '+(roles.join(', ')||'Suspendre le compte')+' ?'))change('role',{email:u.email,roles,pending:waiting(u)},'Profils enregistrés.')})}
 filterUsers();$('log').replaceChildren();for(let e of state.events||[])html($('log'),'p',esc(stamp(e.at)+' • '+e.email+' • '+({identity:'Fiche personnelle',submit:'Dépôt',pay:'Paiement',settings:'Paramètres',request:'Demande de règlement',approve:'Validation',reject:'Refus'}[e.action]||e.action)+' '+(e.refs||[]).map(id=>id.slice(0,8)).join(', ')))
}
$('settings').onsubmit=e=>{e.preventDefault();
 for(let k of ['r','t','tablemail']){
 let items=[...new Set(v(k).toLowerCase().split(/[\s,;]+/).filter(Boolean))],test=document.createElement('input');test.type='email';
 for(let item of items){test.value=item;if(!test.validity.valid||!item.split('@').pop().includes('.')){notice('Adresse invalide : '+item,true);$(k).focus();return}}
 $(k).value=items.join('\n')}
 let next=Object.fromEntries(all('#grid tr').map(row=>[row.dataset.cat,[...row.querySelectorAll('input')].map(i=>i.value===''?null:+i.value)]));change('settings',{r:v('r'),t:v('t'),cc:v('cc'),tablemail:v('tablemail'),delai:+v('delai'),seuil:+v('seuil'),rates:next},'Destinataires et barèmes enregistrés. Les anciens dossiers conservent leurs montants.')};
function filterUsers(){
 let n=0,allUsers=all('#accounts article');
 for(let a of allUsers){a.hidden=!a.dataset.query.includes(v('findUser').toLowerCase())||!!v('whichUser')&&!a.dataset.roles.split('|').includes(v('whichUser'));if(!a.hidden)n++}
 $('countUsers').textContent='Utilisateurs · '+n+' / '+allUsers.length;
}
$('findUser').oninput=$('whichUser').onchange=filterUsers;
function bank(){let on=v('m_pay')==='Virement';$('m_bank').hidden=$('m_keepLabel').hidden=!on}
$('m_pay').onchange=bank;
function fillPersonal(){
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
 await rpc('identity',{data,remember});await load();if(role==='Arbitre')fillSheet();
},'Fiche enregistrée sur ton compte.')};
function registration(on){loginPanel(on?'signup':'login');if(!on)$('signup').reset();notice()}
$('join').onclick=()=>registration(true);
$('cancelJoin').onclick=()=>registration(false);
$('signup').onsubmit=e=>{e.preventDefault();run(async()=>{
 if(!v('given')||!v('family'))throw Error('Indique ton nom et ton prénom.');
 if($('pwNew').value!==$('pwAgain').value)throw Error('Les mots de passe ne correspondent pas.');
 let email=v('mailNew');
 const {data,error}=await api.auth.signUp({email,password:$('pwNew').value,options:{emailRedirectTo:location.origin+location.pathname,data:{first:v('given'),last:v('family'),lic:v('licence')}}});
 if(error)throw Error(({user_already_exists:'Compte déjà enregistré. Utilise la connexion.',signup_disabled:'Inscriptions désactivées. Contacte le club.',over_email_send_rate_limit:'Limite de courriels atteinte. Réessaie plus tard.',email_address_not_authorized:'Le club doit configurer le serveur SMTP pour les confirmations.'})[error.code]||error.message);
 if(data.session)await api.auth.signOut({scope:'local'});
 registration(false);$('email').value=email
 return data.session?'Demande enregistrée. Le club doit valider ton inscription. Aucun e-mail de confirmation à attendre. Reconnecte-toi après validation.':'Si cette adresse est nouvelle, vérifie tes e-mails puis attends la validation du club.';
 })};

const testAddress='g.roussel@char76.fr';
let testClient,letters=[];
const recipients={submit:'Responsable arbitrage',table:'Table de marque',validated:'Trésorier',request:'Trésorier',approve:'Arbitre',reject:'Arbitre',pay:'Arbitre'};
function queueTest(action,items,list){
 const due=list.filter(x=>x.state==='Validé').map(x=>({id:x.id,day:x.data.day,kind:x.data.kind,cat:x.data.cat,price:x.price}));
 let entry=structuredClone({action,items,due,dest:testAddress,cc:null,id:letters.length+1});
 letters.push(entry);
 $('testCount').textContent='Mails · '+letters.length;
 const el=document.createElement('details');$('letters').prepend(el);
 html(el,'summary',esc(recipients[action])+'<small>'+esc(({submit:'Dépôt',table:'Documents du match',validated:'Validation et solde',request:'Demande de paiement',approve:'Accord',reject:'Refus',pay:'Paiement'})[action])+' · '+entry.id+'</small>');
 let preview=html(el,'div','');
 el.ontoggle=async()=>{if(!el.open||preview.childElementCount)return;
 try{
 const msg=await draft(entry.id,true);
 html(preview,'p',esc(msg.text)).style.whiteSpace='pre-line';
 for(const [name,bytes] of msg.files)button(preview,'Voir · '+name,()=>download(new Blob([bytes]),'TEST-'+name));
 button(preview,'Brouillon Outlook (.eml)',()=>run(()=>draft(entry.id)));
 button(preview,'Envoyer un test via Outlook',()=>run(async()=>{
 if(!confirm('Envoi réel à '+testAddress+' uniquement, sans copie. Continuer ?'))return;
 if(msg.files.reduce((s,f)=>s+f[1].length,0)>2500000)throw Error('Pièces trop lourdes pour le test direct. Utilise le brouillon.');
 let result=await testClient.functions.invoke('arb-test',{body:{subject:msg.subject,text:msg.text,files:msg.files.map(([name,bytes])=>({name,content:base64(bytes)}))}});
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
 let identity={first:'Camille',last:'TEST',lic:'TEST-01',street:'1 rue Exemple',zip:'76000',city:'Rouen',pay:'Espèces'},list=[];
 const config={rates:structuredClone(cfg.rates),delai:cfg.delai,seuil:cfg.seuil};
 const sample=(state,h)=>({id:crypto.randomUUID(),owner_id:'test-Arbitre',state,created:now(),reviewed:state==='Validé'?now():null,price:config.rates.U11?.[0]??25,data:{...identity,day:today(),hour:h,cat:'U11',kind:'Plateau',place:'Rouen',teams:'TEST · Plateau U11',score:'',note:'Simulation locale',files:[]}});
 list=[sample('En attente','12:15'),sample('Validé','09:00')];
 queueTest('submit',[list[0]],list);
 const fake=sample('En attente','16:00');fake.data.kind='Championnat';fake.data.teams='Rouen – Visiteur (démo)';fake.data.score='Rouen 5 – 5 Visiteur';fake.data.incident=true;
 for(let [key,label] of [['match','Feuille de match'],['roster','Roster'],['report','Rapport incident']]){
 const file='test/'+fake.id+'/'+key+'-1.png',c=document.createElement('canvas');c.width=650;c.height=230;let ctx=c.getContext('2d');ctx.fillStyle='#10263f';ctx.fillRect(0,0,650,230);ctx.fillStyle='#ffcd62';ctx.font='bold 24px sans-serif';ctx.fillText('TEST • DOCUMENT FICTIF',24,52);ctx.fillStyle='white';ctx.fillText(label,24,110);ctx.fillText(fake.data.teams,24,167);
 blobs.set(file,new Blob([Uint8Array.from(atob(c.toDataURL().split(',')[1]),ch=>ch.charCodeAt(0))],{type:'image/png'}));fake.data.files.push(file)}
 queueTest('table',[fake],list);
 function act(op,p){
  if(op==='draft')return letters[p.id-1];
  if(op==='read'){
   let active=p._active||'Responsable';
   if(!roles.includes(active))throw Error('Profil de test invalide');
   user={id:'test-'+active,email:'simulation locale'};
   return {role:active,roles,version:10,cfg:config,identity:{...identity},rows:list.filter(x=>active!=='Trésorier'||['Payé','Validé','Hors cagnotte'].includes(x.state)).map(x=>{let y=structuredClone(x);if(active==='Arbitre')delete y.treasury_note;if(active==='Trésorier'){delete y.data.files;delete y.data.note;delete y.data.incident}return y})}
  }
  if(op==='identity'){identity={...p.data};return true}
  if(op==='submit'&&role==='Arbitre'){
   const d=p.data;
   if(list.some(x=>x.state!=='Refusé'&&x.data.day===d.day&&x.data.hour===d.hour&&x.data.place.toLowerCase()===d.place.toLowerCase()))throw Error('Une fiche existe déjà pour ce lieu à cette heure.');
   d.score=d.rouen!==''?'Rouen '+d.rouen+' – '+d.visiteur+' Visiteur':'';
   identity=Object.fromEntries(profile.map(k=>[k,d[k]]));if(p.remember)identity.iban=d.iban;
   list.unshift({id:p.id,owner_id:user.id,state:'En attente',created:now(),data:d,price:p.price});queueTest('submit',[list[0]],list);if(d.files.length)queueTest('table',[list[0]],list);return true
  }
  if(['approve','reject'].includes(op)&&role==='Responsable'){
   const x=list.find(x=>x.id===p.id&&x.state==='En attente');if(!x)throw Error('Dossier déjà traité');
   Object.assign(x,{state:op==='reject'?'Refusé':'Validé',payer:op==='approve'?'Club':null,charge_category:p.charge_category,treasury_note:p.treasury_note,reason:p.reason,reviewed:now()});queueTest(op,[x],list);if(op==='approve')queueTest('validated',[x],list);return true
  }
  if(op==='request'&&role==='Arbitre'){let group=list.filter(x=>x.state==='Validé'&&!x.requested);for(const x of group)x.requested=now();if(group.length)queueTest('request',group,list);return true}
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
start().catch(()=>{clearRemembered();loginPanel();notice('Connexion indisponible. Recharge la page.',true)});

function base64(bytes){
 let s='';for(let i=0;i<bytes.length;i+=16000)s+=String.fromCharCode(...bytes.subarray(i,i+16000));return btoa(s)
}
async function draft(id,preview=false){
 let m=await rpc('draft',{id}),x=m.items[0],d=x.data;
 let subject=({submit:'Fiche à valider',table:'Table de marque',validated:'Indemnité validée',request:'Demande de paiement',pay:'Règlement enregistré',approve:'Validation',reject:'Refus'})[m.action]+' • '+x.id.slice(0,8);
 if(simulation)subject='[TEST] '+subject;
 let text=subject,files=[];
 if(d.first)text+='\n'+nameOf(x)+' • '+date(d.day)+' • '+d.cat+' • '+d.teams;
 for(const row of m.items)if(row.data.score)text+='\nRésultat'+(m.items.length>1?' du '+date(row.data.day):'')+' : '+row.data.score;;
 if(m.action==='table'){
 text+='\n'+d.place+' • '+d.hour+' • Rapport : '+(d.incident?'oui':'non');
 for(let path of d.files){let {data,error}=await api.storage.from('arbitrage').download(path);if(error)throw error;
 files.push([path.split('/').pop().replace(/[^a-zA-Z0-9.-]/g,'_'),new Uint8Array(await data.arrayBuffer())])}
 }
 if(['request','validated'].includes(m.action)){
 for(const item of m.items){
 text+='\n\nDossier '+item.id.slice(0,8)+' • '+(item.payer==='Catégorie'?'Catégorie — aucun règlement par le club':'Club');
 if(item.charge_category)text+='\nÀ déduire du budget '+item.data.cat+' : '+Number(item.price).toFixed(2).replace('.',',')+' €. Le club doit verser la totalité à l’arbitre.';
 if(item.treasury_note)text+='\nMessage du responsable : '+item.treasury_note;
 }}
 if(['submit','request','validated'].includes(m.action)){
 files.push(['Indemnite.pdf',new Uint8Array(pdf(m.items,true))]);
 if(m.action==='submit')text+='\n'+(d.note||'');
 else{text+='\nAutres impayés : '+money(sum(m.due.filter(y=>!m.items.some(z=>z.id===y.id))))+'\nSolde à payer toutes saisons : '+money(sum(m.due));
 for(let y of m.due)text+='\n'+date(y.day)+' • '+y.cat+' '+y.kind+' • '+money(y.price)+' • '+y.id.slice(0,8);
 text+='\nPlusieurs lignes peuvent être réglées ensemble. Vérifie le solde avant paiement.'}
 }
 if(m.action==='reject')text+='\n'+x.reason;
 if(m.action==='pay')text+='\nRèglement de '+money(sum(m.items));
 text+='\n\n'+location.origin+location.pathname;
 if(simulation){m.dest=testAddress;m.cc=null;text='SIMULATION — '+recipients[m.action]+' — ne pas traiter.\n'+text;if(preview)return {subject,text,files}}
 for(let a of [m.dest,m.cc].filter(Boolean))if(!/^[^\s,;@<>]+@[^\s,;@<>]+$/.test(a))throw Error('Adresse à corriger');
 let sep='arb'+crypto.randomUUID(),lines=['X-Unsent: 1','To: '+m.dest];
 if(m.cc&&m.cc.toLowerCase()!==m.dest.toLowerCase())lines.push('Cc: '+m.cc);
 lines.push('Subject: =?UTF-8?B?'+base64(new TextEncoder().encode(subject))+'?=','MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+sep+'"','');
 function part(type,bytes){lines.push('--'+sep,'Content-Type: '+type,'Content-Transfer-Encoding: base64','',base64(bytes).replace(/.{76}/g,'$&\r\n'))}
 part('text/plain; charset=utf-8',new TextEncoder().encode(text));
 for(let [name,bytes] of files)part('application/octet-stream\r\nContent-Disposition: attachment; filename="'+name+'"',bytes);
 lines.push('--'+sep+'--','');
 download(new Blob([lines.join('\r\n')],{type:'message/rfc822'}),'Arbitrage-'+id+'.eml')
}
