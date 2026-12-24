'use strict';
(()=>{
 let prompt=null;
 const buttons=[document.getElementById('installLogin'),document.getElementById('installPersonal')];
 const card=document.getElementById('installPersonalCard'),help=document.getElementById('installHelp');
 const installed=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 function refresh(){for(const b of buttons)b.hidden=installed();card.hidden=installed()}
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;refresh()});
 window.addEventListener('appinstalled',()=>{prompt=null;for(const b of buttons)b.hidden=true;card.hidden=true});
 window.matchMedia('(display-mode: standalone)').addEventListener?.('change',refresh);
 async function install(){
  if(prompt){
   const event=prompt;prompt=null;
   try{await event.prompt();await event.userChoice;refresh();return}catch{}
  }
  const isiOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  document.getElementById('installInstructions').textContent=isiOS?
   'Ouvre le site dans Safari. Appuie sur Partager, puis Sur l’écran d’accueil et Ajouter. Active Ouvrir comme app web si proposé.':
   'Sur Android, ouvre le site dans Chrome, et non dans la fenêtre intégrée d’un autre logiciel. Appuie sur ⋮, puis Installer et créer un raccourci > Installer. Si Installer n’est pas encore proposé, vérifie que le site est à jour ou crée un raccourci en attendant.';
  if(typeof help.showModal==='function')help.showModal();else alert(document.getElementById('installInstructions').textContent);
 }
 for(const b of buttons)b.onclick=install;
 document.getElementById('installClose').onclick=()=>help.close();refresh();
 if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{/* Le site reste accessible dans le navigateur. */});
})();
