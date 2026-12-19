(()=>{
const CLIENT='521704144712-ktjsms9ae6ha80jb1uibpfledcjrqnf8.apps.googleusercontent.com';
const scope='https://www.googleapis.com/auth/drive.file', base='https://www.googleapis.com/drive/v3/files';
let token='', expires=0, busy=false, timer, generation=0, client, folder, files=[];
const key='fuel-cloud-', get=k=>localStorage.getItem(key+k), set=(k,v)=>localStorage.setItem(key+k,v);
const status=s=>$('cloudStatus').textContent=s;
const valid=()=>token&&Date.now()<expires;
$('cloudAuto').checked=get('auto')==='1';
// Show unsaved changes only when the optional automatic backup is enabled.
function refreshNotice(){
 const notice=$('cloudNotice'), detail=$('cloudNoticeDetail');
 const pending=$('cloudAuto').checked&&get('pending')==='1';
 notice.hidden=!pending;
 if(!pending)return;
 const message=!navigator.onLine?'Hors ligne. Vos pleins restent sur cet appareil.'
   :!valid()?'Reconnectez Google Drive pour reprendre la sauvegarde.'
   :'Vos modifications ne sont pas encore sauvegardées dans Google Drive.';
 if(detail.textContent!==message)detail.textContent=message;
}
$('cloudNoticeOpen').onclick=()=>{
 go('settings');
 const heading=$('cloudHeading');
 heading.focus({preventScroll:true});
 requestAnimationFrame(()=>heading.scrollIntoView({behavior:'instant',block:'start'}));
};
refreshNotice();
function last(){ $('cloudLast').textContent=get('last')?'Dernière sauvegarde : '+new Date(get('last')).toLocaleString('fr-CH'):'Aucune sauvegarde confirmée sur cet appareil.'; }last();
function buttons(){for(const id of ['cloudSave','cloudRestore','cloudApply','cloudDisconnect','cloudConnect'])$(id).disabled=busy;}
async function api(url,opts={}){if(!valid())throw Error('Reconnectez Google Drive.');const r=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});if(r.status===401){token='';throw Error('Autorisation expirée. Reconnectez Google Drive.');}if(!r.ok)throw Error('Google Drive : erreur '+r.status);return r.status===204?null:r.json();}
async function list(q){let out=[],page;do{const p=new URLSearchParams({q:'trashed = false and '+q,fields:'nextPageToken,files(id,name,createdTime)',pageSize:'100',orderBy:'createdTime desc'});if(page)p.set('pageToken',page);const r=await api(base+'?'+p);out.push(...r.files);page=r.nextPageToken;}while(page);return out;}
async function findFolder(create){if(folder)return folder;const found=await list("mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='fuelBackupFolder' and value='1' }");if(found.length)return folder=found[0].id;if(!create)return null;const f=await api(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Mon Suivi Carburant',mimeType:'application/vnd.google-apps.folder',appProperties:{fuelBackupFolder:'1'}})});return folder=f.id;}
async function backups(){const f=await findFolder(false);return f?list("'"+f+"' in parents and appProperties has { key='fuelBackup' and value='1' }"):[];}
async function run(fn){if(busy)return;busy=true;buttons();try{await fn();}catch(e){status(e.message||'Erreur de sauvegarde.');}finally{busy=false;buttons();refreshNotice();}}
async function save(){if(!db||!navigator.onLine||!valid()){status('Sauvegarde en attente : connexion Google et Internet nécessaires.');return;}await run(async()=>{const g=generation;status('Sauvegarde en cours…');const rows=await allRows();const stamp=new Date().toISOString();const f=await findFolder(true);const metadata={name:'carburant-'+stamp.replace(/[:.]/g,'-')+'.json',parents:[f],appProperties:{fuelBackup:'1'}};const boundary='fuel_'+crypto.randomUUID();const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify({app:'Mon Suivi Carburant',version:1,exportedAt:stamp,fillups:rows})+'\r\n--'+boundary+'--';await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});set('last',stamp);last();if(g===generation)set('pending','0');refreshNotice();status('Sauvegarde confirmée.');try{const all=await backups();for(const old of all.slice(10))await api(base+'/'+encodeURIComponent(old.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"trashed":true}'});}catch(e){status('Sauvegarde confirmée ; nettoyage des anciennes copies impossible.');}});if(get('pending')==='1'&&valid()&&$('cloudAuto').checked&&!busy&&generation!==0){/* retry on next event */}}
function schedule(){refreshNotice();if(!$('cloudAuto').checked||get('pending')!=='1')return;clearTimeout(timer);timer=setTimeout(()=>{if(!busy)save();else schedule();},1200);}
window.cloudChanged=()=>{generation++;set('pending','1');schedule();};
$('cloudAuto').onchange=()=>{set('auto',$('cloudAuto').checked?'1':'0');if($('cloudAuto').checked){set('pending','1');schedule();}else refreshNotice();};
$('cloudConnect').onclick=()=>{if(!client){status('Google est en cours de chargement ou indisponible. Réessayez en ligne.');return;}client.requestAccessToken({prompt:'select_account'});};
function init(){client=google.accounts.oauth2.initTokenClient({client_id:CLIENT,scope,callback:r=>{if(r.error||!r.access_token){status('Connexion Google refusée ou interrompue.');return;}token=r.access_token;expires=Date.now()+Number(r.expires_in)*1000-30000;folder=null;files=[];$('cloudFiles').hidden=$('cloudApply').hidden=true;status('Google Drive connecté.');schedule();},error_callback:()=>status('Connexion interrompue. Réessayez depuis le navigateur si nécessaire.')});}
const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=init;script.onerror=()=>status('Google indisponible. Sauvegarde locale toujours possible.');document.head.append(script);
$('cloudSave').onclick=()=>{if(!valid()){status('Connectez Google Drive avant de sauvegarder.');return;}save();};
$('cloudRestore').onclick=()=>run(async()=>{files=await backups();if(!files.length){status('Aucune sauvegarde trouvée.');return;}const select=$('cloudFiles');select.replaceChildren(...files.map(f=>new Option(new Date(f.createdTime).toLocaleString('fr-CH'),f.id)));select.hidden=$('cloudApply').hidden=false;status('Choisissez une sauvegarde.');});
$('cloudApply').onclick=()=>run(async()=>{const id=$('cloudFiles').value;if(!files.some(f=>f.id===id))return;const data=await api(base+'/'+encodeURIComponent(id)+'?alt=media');if(data.app!=='Mon Suivi Carburant'||!Array.isArray(data.fillups)||!data.fillups.every(r=>r&&typeof r.id==='string'&&/^[\w-]+$/.test(r.id)&&typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(r.odometer)&&Number.isFinite(r.liters)&&r.liters>0&&Number.isFinite(r.amount)&&r.amount>0))throw Error('Sauvegarde invalide.');if(!confirm('Remplacer les données locales par '+data.fillups.length+' ravitaillements ? Exportez d’abord vos données locales si nécessaire.'))return;await replaceAll(data.fillups);await render();window.cloudChanged();status('Sauvegarde restaurée.');});
$('cloudDisconnect').onclick=()=>{if(token&&window.google)google.accounts.oauth2.revoke(token,()=>{});token='';folder=null;files=[];$('cloudFiles').hidden=$('cloudApply').hidden=true;status('Déconnecté. Données locales conservées.');refreshNotice();};
window.addEventListener('online',schedule);window.addEventListener('offline',refreshNotice);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(!valid()&&$('cloudAuto').checked)status('Reconnectez Google Drive pour reprendre les sauvegardes.');schedule();}});
})();
