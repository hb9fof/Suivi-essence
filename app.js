const DB_NAME="mon-suivi-carburant", DB_VERSION=1, STORE="fillups";
let db, toastTimer;
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat("fr-CH",{style:"currency",currency:"CHF"}).format(n);
const num=n=>new Intl.NumberFormat("fr-CH",{maximumFractionDigits:2}).format(n);
const dateFmt=s=>s?new Intl.DateTimeFormat("fr-CH",{day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(s+"T12:00:00")):"—";
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function allRows(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function putRow(row){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(row);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function deleteRow(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function replaceAll(rows){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),s=tx.objectStore(STORE);s.clear();rows.forEach(x=>s.put(x));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function sorted(rows){return [...rows].sort((a,b)=>a.odometer-b.odometer||a.date.localeCompare(b.date))}
function calculate(rows){
 const ordered=sorted(rows), intervals=[]; let previousFull=null, segment=[];
 for(const r of ordered){segment.push(r);if(r.fullTank){if(previousFull){const km=r.odometer-previousFull.odometer;const liters=segment.slice(0,-1).reduce((s,x)=>s+x.liters,0)+r.liters;if(km>0)intervals.push({date:r.date,km,liters,consumption:liters/km*100,id:r.id})}previousFull=r;segment=[]}}
 const totalKm=intervals.reduce((s,x)=>s+x.km,0),totalIntervalLiters=intervals.reduce((s,x)=>s+x.liters,0);
 return {intervals,average:totalKm>0?totalIntervalLiters/totalKm*100:null,totalKm};
}
function showToast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600)}
function go(name){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${name}`));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("selected",b.dataset.go===name));if(name==="add"&&!$("editId").value)resetForm();window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
function fillupHTML(r,cons){
 const consumption=cons?.get(r.id);
 return `<div class="fillup-row"><div class="fuel-icon">⛽</div><div class="fillup-main"><div class="fillup-title">${escapeHTML(r.station||r.fuelType||"Plein carburant")} · ${r.fullTank?"Complet":"Partiel"}</div><div class="fillup-sub">${dateFmt(r.date)} · ${num(r.odometer)} km · ${num(r.liters)} L</div></div><div class="fillup-right"><div class="fillup-amount">${money(r.amount)}</div><div class="fillup-price">${num(r.amount/r.liters)} CHF/L${consumption?` · ${num(consumption.consumption)} L/100`:""}</div></div><div class="row-actions"><button class="mini-btn" data-edit="${r.id}" aria-label="Modifier">✎</button><button class="mini-btn" data-delete="${r.id}" aria-label="Supprimer">×</button></div></div>`;
}
function escapeHTML(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function render(){
 const rows=await allRows(), ordered=sorted(rows), calc=calculate(rows), cons=new Map(calc.intervals.map(x=>[x.id,x]));
 const totalSpend=rows.reduce((s,x)=>s+x.amount,0),totalLiters=rows.reduce((s,x)=>s+x.liters,0),month=today().slice(0,7);
 const monthSpend=rows.filter(x=>x.date.startsWith(month)).reduce((s,x)=>s+x.amount,0);
 $("todayLabel").textContent=new Intl.DateTimeFormat("fr-CH",{month:"short",year:"numeric"}).format(new Date());
 $("avgConsumption").textContent=calc.average===null?"—":num(calc.average);
 $("distanceSummary").textContent=calc.totalKm?`${num(calc.totalKm)} km calculés entre pleins complets`:"En attente de deux pleins complets";
 $("monthSpend").textContent=money(monthSpend);$("avgPrice").textContent=totalLiters?`${num(totalSpend/totalLiters)} CHF/L`:"—";
 $("totalDistance").textContent=calc.totalKm?`${num(calc.totalKm)} km`:"—";$("totalLiters").textContent=`${num(totalLiters)} L`;
 $("recentList").innerHTML=ordered.length?ordered.slice(-3).reverse().map(r=>fillupHTML(r,cons)).join(""):`<div class="empty-state">Aucun plein enregistré pour le moment.</div>`;
 $("historyList").innerHTML=ordered.length?[...ordered].reverse().map(r=>fillupHTML(r,cons)).join(""):`<div class="empty-state">Aucun plein enregistré.</div>`;
 $("statsConsumption").textContent=calc.average===null?"—":`${num(calc.average)} L/100 km`;
 $("statsSpend").textContent=money(totalSpend);$("statsLiters").textContent=`${num(totalLiters)} L`;$("statsCount").textContent=String(rows.length);
 drawBars("spendChart",monthly(rows,x=>x.amount),"CHF");drawBars("priceChart",ordered.slice(-8).map(x=>({label:dateFmt(x.date).slice(0,5),value:x.amount/x.liters})),"CHF/L");
 drawBars("consumptionChart",calc.intervals.slice(-8).map(x=>({label:dateFmt(x.date).slice(0,5),value:x.consumption})),"L/100 km");
 drawStationRanking(rows);
}
function drawStationRanking(rows){
 const groups=new Map();
 for(const r of rows){
  const display=String(r.station||"").trim().replace(/\s+/g," ");
  if(!display||!(Number(r.liters)>0)||!(Number(r.amount)>=0))continue;
  const key=display.toLocaleLowerCase("fr-CH");
  if(!groups.has(key))groups.set(key,{name:display,amount:0,liters:0,count:0});
  const item=groups.get(key);item.amount+=Number(r.amount);item.liters+=Number(r.liters);item.count++;
 }
 const ranking=[...groups.values()].filter(x=>x.liters>0).map(x=>({...x,price:x.amount/x.liters})).sort((a,b)=>a.price-b.price||a.name.localeCompare(b.name,"fr-CH"));
 const el=$("stationRanking");
 if(!ranking.length){el.innerHTML='<div class="empty-state">Ajoutez le nom d’une station lors de vos ravitaillements pour établir le classement.</div>';return}
 el.innerHTML=ranking.map((x,i)=>`<div class="station-rank-row"><div class="station-rank-number">${i+1}</div><div class="station-rank-main"><strong>${escapeHTML(x.name)}</strong><span>${x.count} ravitaillement${x.count>1?"s":""} · ${num(x.liters)} L</span></div><div class="station-rank-price">${num(x.price)} <small>CHF/L</small></div></div>`).join("");
}
function monthly(rows,fn){const m={};rows.forEach(r=>{const k=r.date.slice(0,7);m[k]=(m[k]||0)+fn(r)});return Object.entries(m).sort().slice(-6).map(([k,v])=>({label:k.slice(5),value:v}))}
function drawBars(id,data,unit){const el=$(id);if(!data.length){el.innerHTML='<div class="empty-state">Les données apparaîtront après vos premiers enregistrements.</div>';return}const max=Math.max(...data.map(x=>x.value),.01);el.innerHTML=`<div class="bar-list">${data.map(x=>`<div class="bar-col"><div class="bar" style="height:${Math.max(3,x.value/max*85)}%"></div><div class="bar-label">${escapeHTML(x.label)}</div></div>`).join("")}</div><div class="chart-note">Valeurs en ${unit} · ${data.map(x=>num(x.value)).join(" · ")}</div>`}
function resetForm(){ $("fillupForm").reset();$("editId").value="";$("date").value=today();$("fullTank").checked=true;$("formTitle").textContent="Ajouter un plein";$("saveBtn").textContent="Enregistrer le plein";$("cancelEdit").style.visibility="hidden";updatePrice()}
function updatePrice(){const l=Number($("liters").value),a=Number($("amount").value);$("livePrice").textContent=l>0&&a>0?`${(a/l).toFixed(2)} CHF/L`:"— CHF/L"}
$("liters").addEventListener("input",updatePrice);$("amount").addEventListener("input",updatePrice);
$("cancelEdit").addEventListener("click",()=>{resetForm();go("history")});
$("fillupForm").addEventListener("submit",async e=>{e.preventDefault();const liters=Number($("liters").value),amount=Number($("amount").value),odometer=Number($("odometer").value);if(!(liters>0&&amount>0&&odometer>=0)){showToast("Vérifiez les valeurs saisies.");return}
 const rows=await allRows(),id=$("editId").value||crypto.randomUUID(),old=rows.find(x=>x.id===id);
 if(!old&&rows.length&&odometer<Math.max(...rows.map(x=>x.odometer))){if(!confirm("Ce kilométrage est inférieur à un enregistrement existant. Enregistrer quand même ?"))return}
 const row={id,date:$("date").value,odometer,liters,amount,station:$("station").value.trim(),fuelType:$("fuelType").value,fullTank:$("fullTank").checked,comment:$("comment").value.trim(),createdAt:old?.createdAt||new Date().toISOString()};
 await putRow(row);window.cloudChanged?.();resetForm();await render();go("history");showToast("Plein enregistré.");});
document.addEventListener("click",async e=>{const edit=e.target.closest("[data-edit]");if(edit){const r=(await allRows()).find(x=>x.id===edit.dataset.edit);if(!r)return;$("editId").value=r.id;$("date").value=r.date;$("odometer").value=r.odometer;$("liters").value=r.liters;$("amount").value=r.amount;$("station").value=r.station;$("fuelType").value=r.fuelType;$("fullTank").checked=r.fullTank;$("comment").value=r.comment;$("formTitle").textContent="Modifier le plein";$("saveBtn").textContent="Enregistrer les modifications";$("cancelEdit").style.visibility="visible";updatePrice();go("add")}
 const del=e.target.closest("[data-delete]");if(del){if(confirm("Supprimer définitivement cet enregistrement ?")){await deleteRow(del.dataset.delete);window.cloudChanged?.();await render();showToast("Enregistrement supprimé.")}}});
function exportData(){return allRows().then(rows=>{const blob=new Blob([JSON.stringify({app:"Mon Suivi Carburant",version:1,exportedAt:new Date().toISOString(),fillups:rows},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`mon-suivi-carburant-${today()}.json`;a.click();URL.revokeObjectURL(url);showToast("Sauvegarde exportée.")})}
$("exportBtn").addEventListener("click",exportData);$("backupBtn").addEventListener("click",()=>go("settings"));
$("importBtn").addEventListener("click",()=>$("importFile").click());
$("importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!Array.isArray(data.fillups)||!data.fillups.every(r=>r.id&&r.date&&Number.isFinite(Number(r.odometer))&&Number(r.liters)>0&&Number(r.amount)>0))throw Error("Fichier invalide");if(confirm(`Importer ${data.fillups.length} enregistrements ? Les données présentes seront remplacées.`)){await replaceAll(data.fillups);window.cloudChanged?.();await render();showToast("Sauvegarde restaurée.")}}catch(err){alert("Impossible d'importer ce fichier. Vérifiez qu'il s'agit d'une sauvegarde Mon Suivi Carburant.")}e.target.value=""});
(async()=>{try{db=await openDB();$("date").value=today();$("cancelEdit").style.visibility="hidden";await render();}catch(e){console.error(e);alert("Le stockage local n'est pas disponible dans ce navigateur.")}})();

// Gestion des mises à jour, indépendante du stockage IndexedDB.
(async function setupUpdates(){
 const status=$("updateStatus"), banner=$("updateBanner"), check=$("checkUpdate"), install=$("installUpdate");
 if(!("serviceWorker" in navigator)){status.textContent="Mises à jour non prises en charge.";check.disabled=true;return;}
 let reg, checking=false, requested=false;
 const ready=()=>{if(reg?.waiting){banner.hidden=false;status.textContent="Nouvelle version prête à installer.";return true;}return false;};
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(requested)location.reload();});
 try{reg=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});}catch(e){status.textContent="Impossible d’activer les mises à jour. Réessayez en ligne.";check.addEventListener("click",()=>location.reload());return;}
 function watch(worker){if(!worker)return;worker.addEventListener("statechange",()=>{if(worker.state==="installed")ready();if(worker.state==="redundant"&&!ready())status.textContent="Téléchargement interrompu. Réessayez.";});}
 reg.addEventListener("updatefound",()=>watch(reg.installing));watch(reg.installing);
 async function verify(manual=false){if(checking||ready())return;checking=true;check.disabled=true;if(manual)status.textContent="Vérification en cours…";try{await reg.update();if(!ready())status.textContent=reg.installing?"Téléchargement en cours…":"Aucune nouvelle version détectée.";}catch(e){status.textContent="Vérification impossible. Vérifiez la connexion.";}finally{checking=false;check.disabled=false;}}
 check.addEventListener("click",()=>verify(true));
 install.addEventListener("click",()=>{if(!reg.waiting)return;if($("view-add").classList.contains("active")&&!confirm("La saisie non enregistrée sera perdue. Continuer ?"))return;requested=true;install.disabled=true;reg.waiting.postMessage({type:"SKIP_WAITING"});});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")verify();});window.addEventListener("online",()=>verify());ready();verify();
})();
