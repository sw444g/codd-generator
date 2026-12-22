"use strict";
const $=id=>document.getElementById(id);
const ranks=["Стажёр","Помощник инспектора","Младший инспектор","Инспектор","Старший инспектор","Ведущий инспектор","Главный инспектор"];
const locations=[
 {name:"КПП",word:"КПП",img:"kpp.webp"},
 {name:"ВПП",word:"ВПП",img:"vpp.webp"},
 {name:"Холл",word:"холл",img:"hall.webp"},
 {name:"Вход/выход",word:"вход/выход",img:"entry.webp"},
 {name:"Боксы",word:"боксы",img:"boxes.webp"}
];
const titles={post:"Генератор поста",patrol:"Генератор патруля",promotion:"Отчет на повышение"};
const departments={
 academy:{name:"Департамент Управления Персоналом",recipients:["1423685600275464282","1423685604432023683"]},
 dod:{name:"Департамент организации движения",recipients:["1423685598815719436","1423685603505082493"]},
 dtn:{name:"Департамент Технического Надзора",recipients:["1434600768706445484","1434593546664546435"]}
};
const academyRequirements=[
 [
 ["Прочитать вводную лекцию и сдать экзамен","Вводная лекция и экзамен"],
 ["Прочитать лекцию и сдать экзамен по Внутреннему уставу ГКУ ЦОДД","Экзамен по Внутреннему уставу ГКУ ЦОДД"],
 ["Сдать экзамен по Правилам дорожного движения","Экзамен по Правилам дорожного движения"],
 ["Отстоять пост 60 минут с отписками в рацию каждые 10 минут","Пост 60 минут"],
 ["Пройти главный экзамен ГКУ ЦОДД (ссылка на сообщение из канала «отчёт-лекции»)","Главный экзамен ГКУ ЦОДД"]
 ],
 [
 ["Сдать экзамен по ФЗ об организации дорожного движения № 99","Экзамен по ФЗ об организации дорожного движения №99"],
 ["Пройти лекцию и сдать экзамен по правилам поставок","Лекция и экзамен по правилам поставок"],
 ["Пройти лекцию и сдать экзамен по криминальным событиям","Лекция и экзамен по криминальным событиям"],
 ["Провести патруль 60 минут с отписками в рацию каждые 10 минут с сотрудником ЦОДД в должности не ниже Младшего инспектора [3]","Патруль 60 минут"]
 ]
];
const NEWS_URL="https://discord.com/channels/1423685511364481074/1423686006829224026";
const LECTURES_URL="https://discord.com/channels/1423685511364481074/1423686185305378836";
function discordMessageLink(value,channel){
 try{
  const u=new URL(value),channelPath=new URL(channel).pathname;
  return u.protocol==="https:"&&["discord.com","www.discord.com","discordapp.com"].includes(u.hostname)&&u.pathname.startsWith(channelPath+"/")&&/^\d+\/?$/.test(u.pathname.slice(channelPath.length+1))
 }catch{return false}
}
const newsMessageLink=value=>discordMessageLink(value,NEWS_URL);
const lectureMessageLink=value=>discordMessageLink(value,LECTURES_URL);
function channelHelp(text,url,name){
 const p=el("p","news-help",text+" ");const a=el("a","",name);a.href=url;a.target="_blank";a.rel="noopener noreferrer";p.append(a,document.createTextNode("."));return p
}
function newsHelp(text){return channelHelp(text,NEWS_URL,"Новости")}
function validateChannelInput(input,url,name){
 const valid=!input.value.trim()||discordMessageLink(input.value.trim(),url);
 input.setCustomValidity(valid?"":`Вставьте ссылку на конкретное сообщение из канала «${name}».`);
 return valid
}
function validateNewsInput(input){return validateChannelInput(input,NEWS_URL,"Новости")}

const starThresholds={2:1500,3:2500,4:5000,5:7000};
const totalPromotionStars=(base,additional=[])=>[base,...additional].reduce((sum,value)=>sum+(Number(value)||0),0);
const formatRank=rank=>rank==="Стажёр"?"Стажер":rank;
// Decline every rank explicitly; use the requested initial capital in rank names.
const rankGenitive=["Стажёра","Помощника инспектора","Младшего инспектора","Инспектора","Старшего инспектора","Ведущего инспектора","Главного инспектора"];

function optionList(el,items,selected){el.replaceChildren();items.forEach(item=>{const option=document.createElement("option");option.value=String(item.value);option.textContent=item.label;el.append(option)});if(selected!==undefined)el.value=String(selected)}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
let toastTimeout;
function toast(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$("toast").classList.remove("show"),2400)}
async function copyText(value){if(!value)return;try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(value)}else{const t=el("textarea");t.value=value;t.style.position="fixed";t.style.left="-9999px";document.body.append(t);t.select();const ok=document.execCommand("copy");t.remove();if(!ok)throw new Error("copy")}toast("Скопировано")}catch{toast("Не удалось скопировать. Выделите текст вручную.")}}
function setTheme(theme){document.documentElement.dataset.theme=theme;$("theme").textContent=theme==="dark"?"☀ Светлая тема":"☾ Тёмная тема";try{localStorage.setItem("codd-theme",theme)}catch{}}
try{setTheme(localStorage.getItem("codd-theme")==="light"?"light":"dark")}catch{setTheme("dark")}
$("theme").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));

function emptySession(mode){return {name:"",rank:mode==="post"?"0":"1",location:"0",crew:"1",duration:"60",custom:"",run:null}}
const sessions={post:emptySession("post"),patrol:emptySession("patrol")};
let active="post";
let lastRenderedKey="";
function isDutyRunning(mode=active,now=Date.now()){
 const run=sessions[mode]?.run;
 return !!run&&!run.preview&&run.stopped===null&&!timing(run,now).complete;
}
function applyDutyLock(){
 if(active==="promotion")return;
 const locked=isDutyRunning();
 $("duty-lock-note").hidden=!locked;
 for(const id of ["duty-rank","duty-name","location","crew","duration","custom-duration","reset-duty","uniform-zoom"]){
  $(id).disabled=locked;
 }
 document.querySelectorAll(".post-select,.post-card .zoom").forEach(button=>button.disabled=locked);
 for(const id of ["uniform-confirm","camera-confirm"])$(id).disabled=locked;
 $("start-button").disabled=locked||!equipmentConfirmed();
 $("preview-duty").disabled=locked||!equipmentConfirmed();
 $("duty-form").classList.toggle("duty-locked",locked);
 $("post-grid").classList.toggle("duty-locked",locked);
}

// Unlock Web Audio from a user click; never play a tone just for starting a timer.
let audioContext=null,soundEnabled=true;
try{soundEnabled=localStorage.getItem("codd-report-sound")!=="off"}catch{}
function updateSoundControls(){
 $("sound-toggle").checked=soundEnabled;
 $("sound-test").disabled=!soundEnabled;
}
function unlockAudio(){
 if(!soundEnabled)return null;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  if(!audioContext||audioContext.state==="closed")audioContext=new Audio();
  if(audioContext.state!=="running")audioContext.resume().catch(()=>{});
  return audioContext;
 }catch{return null}
}
function playReportAlert(){
 if(!soundEnabled)return;
 const ctx=unlockAudio();if(!ctx)return;
 const play=()=>{
  if(!soundEnabled||ctx.state!=="running")return;
  try{
   const now=ctx.currentTime+.015;
   [660,880].forEach((frequency,i)=>{
    const start=now+i*.18,osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type="sine";osc.frequency.value=frequency;
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(.075,start+.025);
    gain.gain.exponentialRampToValueAtTime(.001,start+.15);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.start(start);osc.stop(start+.16);
   });
  }catch{}
 };
 if(ctx.state==="running")play();else ctx.resume().then(play).catch(()=>{});
}
function checkReportAlerts(now=Date.now()){
 let due=false;
 for(const session of Object.values(sessions)){
  const run=session.run;
  if(!run||run.preview||run.stopped!==null)continue;
  const {ready}=timing(run,now);
  if(ready>(run.notifiedReady??1)){run.notifiedReady=ready;due=true;}
 }
 if(due)playReportAlert();
}
$("sound-toggle").addEventListener("change",()=>{
 soundEnabled=$("sound-toggle").checked;
 try{localStorage.setItem("codd-report-sound",soundEnabled?"on":"off")}catch{}
 updateSoundControls();if(soundEnabled)unlockAudio();
});
$("sound-test").addEventListener("click",()=>{
 if(!unlockAudio()){toast("Звук недоступен в этом браузере.");return;}
 playReportAlert();
});
updateSoundControls();

function equipmentRule(mode,rank,location){
 if(mode==="post")return Number(location)===2?1:Number(rank)>=4?3:2;
 if(mode==="patrol")return Number(rank)>=4?3:2;
 return null;
}
const uniformInfo={
 1:{title:"Первая форма (офисная)",context:"Для поста «Холл»"},
 2:{title:"Вторая форма",context:"Пост вне холла / обычный патруль"},
 3:{title:"Третья форма (с фуражкой)",context:"Старший инспектор и выше"}
};
let equipmentContext="";
function equipmentConfirmed(){
 const rule=equipmentRule(active,$("duty-rank").value,$("location").value);
 return rule===null||($("uniform-confirm").checked&&$("camera-confirm").checked);
}
function updateEquipmentCheck(reset=false){
 const rank=$("duty-rank").value,loc=$("location").value;
 const rule=equipmentRule(active,rank,loc),required=rule!==null;
 const context=[active,rank,active==="post"?loc:"",rule].join(":");
 if(reset||context!==equipmentContext){$("uniform-confirm").checked=isDutyRunning();$("camera-confirm").checked=isDutyRunning();}
 equipmentContext=context;
 $("equipment-check").hidden=!required;
 for(const id of ["uniform-confirm","camera-confirm"]){$(id).disabled=!required;$(id).required=required}
 if(required){
  const info=uniformInfo[rule],photo="assets/uniform-"+rule+".webp";
  if($("uniform-image").getAttribute("src")!==photo)$("uniform-image").src=photo;
  $("uniform-image").alt=info.title;$("uniform-title").textContent=info.title;
  $("uniform-context").textContent=(active==="post"?"Пост: "+locations[Number(loc)].name:"Патруль")+(rule===3?" · Старший инспектор и выше":"");
 }
 const confirmed=equipmentConfirmed();
 $("equipment-status").textContent=confirmed?"Проверка пройдена. Можно продолжить.":"Подтвердите оба пункта, чтобы продолжить.";
 $("equipment-check").classList.toggle("confirmed",required&&confirmed);
 applyDutyLock();
}
$("uniform-confirm").addEventListener("change",()=>updateEquipmentCheck());
$("camera-confirm").addEventListener("change",()=>updateEquipmentCheck());
$("uniform-zoom").addEventListener("click",()=>{
 if(isDutyRunning())return;
 $("image-caption").textContent=$("uniform-title").textContent;
 $("image-full").src=$("uniform-image").src;$("image-full").alt=$("uniform-image").alt;
 $("image-dialog").showModal();
});
function saveDutyForm(){if(active==="promotion"||isDutyRunning())return;const s=sessions[active];s.name=$("duty-name").value;s.rank=$("duty-rank").value;s.location=$("location").value;s.crew=$("crew").value;s.duration=$("duration").value;s.custom=$("custom-duration").value}
function updateCustom(){const custom=$("duration").value==="custom";$("custom-label").hidden=!custom;$("custom-duration").required=custom}
function locationCards(){
 const container=$("post-grid");container.replaceChildren();
 locations.forEach((location,i)=>{
  const card=el("article","post-card");card.dataset.post=String(i);
  const control=el("button","post-select");control.type="button";control.setAttribute("aria-label",`Выбрать пост ${location.name}`);
  const img=el("img");img.src="assets/"+location.img;img.alt=location.name;img.loading="eager";
  const label=el("div","post-text");label.append(el("span","post-number",String(i+1).padStart(2,"0")),el("span","",location.name));control.append(img,label);
  control.addEventListener("click",()=>{if(isDutyRunning())return;$("location").value=String(i);saveDutyForm();updateLocationCards();updateEquipmentCheck()});
  const zoom=el("button","zoom","⤢");zoom.type="button";zoom.setAttribute("aria-label",`Увеличить фото: ${location.name}`);
  zoom.addEventListener("click",()=>{if(isDutyRunning())return;$("image-caption").textContent=location.name;$("image-full").src=img.src;$("image-full").alt=location.name;$("image-dialog").showModal()});
  card.append(control,zoom);container.append(card);
 });
}
function updateLocationCards(){const i=Number($("location").value);document.querySelectorAll(".post-card").forEach(card=>{const current=Number(card.dataset.post)===i;card.classList.toggle("selected",current);card.querySelector(".post-select").setAttribute("aria-pressed",String(current))});$("selected-post").textContent=locations[i]?.name??"КПП"}
$("close-image").addEventListener("click",()=>$("image-dialog").close());
$("image-dialog").addEventListener("click",e=>{if(e.target===$("image-dialog"))$("image-dialog").close()});
optionList($("location"),locations.map((l,i)=>({value:i,label:l.name})),0);locationCards();
function loadDutyForm(mode){const s=sessions[mode],isPost=mode==="post";optionList($("duty-rank"),ranks.map((r,i)=>({label:r,value:i})).filter(x=>isPost||x.value>0),s.rank);optionList($("crew"),Array.from({length:isPost?2:4},(_,i)=>({label:String(i+1),value:i+1})),s.crew);$("duty-name").value=s.name;$("location").value=s.location;$("duration").value=s.duration;$("custom-duration").value=s.custom;updateCustom();$("post-selection-head").hidden=!isPost;$("post-grid").hidden=!isPost;$("location-label").hidden=!isPost;$("duty-settings-title").textContent=isPost?"Настройка поста":"Настройка патруля";$("duty-report-title").textContent=isPost?"Доклады поста":"Доклады патруля";$("start-button").textContent=isPost?"Заступить на пост":"Заступить в патруль";updateLocationCards();updateEquipmentCheck(true);lastRenderedKey="";refreshDuty()}
function selectTab(tab){if(!titles[tab])tab="post";saveDutyForm();active=tab;document.querySelectorAll(".nav").forEach(b=>{b.classList.toggle("active",b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});$("page-title").textContent=titles[tab];$("duty-page").hidden=tab==="promotion";$("promotion-page").hidden=tab!=="promotion";if(tab!=="promotion")loadDutyForm(tab);if(location.hash!=="#"+tab)history.replaceState(null,"","#"+tab)}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>selectTab(b.dataset.tab)));
window.addEventListener("hashchange",()=>selectTab(location.hash.slice(1)));
$("location").addEventListener("change",()=>{saveDutyForm();updateLocationCards();updateEquipmentCheck()});
$("duration").addEventListener("change",()=>{saveDutyForm();updateCustom()});
$("duty-rank").addEventListener("change",()=>{saveDutyForm();updateEquipmentCheck()});
$("duty-name").addEventListener("input",()=>{if($("uniform-confirm").checked||$("camera-confirm").checked)updateEquipmentCheck(true)});
function reportSequence(mode,rank,name,place,crew,duration){
 const minutes=[0];for(let n=10;n<duration;n+=10)minutes.push(n);minutes.push(duration);
 return minutes.map((minute,i)=>{
  const first=i===0,last=i===minutes.length-1;
  let action=mode==="post"?(first?"Заступил на пост "+place:last?"Покинул пост "+place:"На посту "+place):(first?"Заступил в патруль":last?"Закончил патруль":"В патруле");
  return {minute,label:first?"Начало":last?"Завершение":"Промежуточный",text:`${formatRank(rank)} ${name} | ${action} | Состав: ${crew} | Состояние стабильное. ${minute} минут`};
 });
}
function startDuty(preview=false){if(active==="promotion"||isDutyRunning()){toast("Сначала завершите текущую службу.");return}if(!equipmentConfirmed()){toast("Подтвердите, что надеты нужная форма и боди-камера.");return}if(!$("duty-form").reportValidity())return;saveDutyForm();const s=sessions[active];const duration=Number(s.duration==="custom"?s.custom:s.duration);if(!Number.isInteger(duration)||duration<1||duration>1440){toast("Введите длительность от 1 до 1440 минут.");return}const name=s.name.trim();if(!name){$("duty-name").focus();toast("Укажите фамилию сотрудника.");return}const entries=reportSequence(active,ranks[Number(s.rank)],name,locations[Number(s.location)].word,s.crew,duration);if(!preview)unlockAudio();s.run={entries,duration,start:Date.now(),preview,stopped:null,endedEarly:false,id:Date.now(),notifiedReady:1};lastRenderedKey="";refreshDuty();toast(preview?"Шаблоны сформированы":"Таймер запущен")}
$("duty-form").addEventListener("submit",e=>{e.preventDefault();startDuty(false)});
$("preview-duty").addEventListener("click",()=>startDuty(true));
$("reset-duty").addEventListener("click",()=>{if(isDutyRunning())return;if(sessions[active].run&&!confirm("Очистить данные, таймер и доклады?"))return;sessions[active]=emptySession(active);loadDutyForm(active)});
function hhmmss(seconds){return [Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,"0")).join(":")}
function timing(run,now=Date.now()){
 const elapsed=run.preview?run.duration*60:Math.min(run.duration*60,Math.max(0,Math.floor(((run.stopped??now)-run.start)/1000)));
 return {elapsed,ready:run.entries.filter(item=>item.minute*60<=elapsed).length,complete:!!run.endedEarly||elapsed===run.duration*60};
}
function finishRunEarly(run,now=Date.now()){
 if(!run||run.preview||run.stopped!==null||timing(run,now).complete)return false;
 const {elapsed}=timing(run,now),minute=Math.floor(elapsed/60);
 const last=run.entries[run.entries.length-1];
 const end={...last,minute,text:last.text.replace(/ \d+ минут$/, ` ${minute} минут`)};
 // Keep every already available report, including the initial report at zero minutes.
 run.entries=run.entries.filter(entry=>entry.label!=="Завершение"&&entry.minute*60<=elapsed).concat(end);
 run.stopped=now;
 run.endedEarly=true;
 return true;
}
function refreshDuty(){if(active==="promotion")return;applyDutyLock();const run=sessions[active].run;const output=$("duty-output");
 if(!run){$("timer-state").textContent="Ожидание";$("timer-readout").textContent="00:00:00";$("timer-next").textContent="Заступите, чтобы запустить таймер";$("progress").style.width="0%";$("report-count").textContent="0 / 0";$("copy-available").disabled=true;$("copy-available").textContent="Копировать готовые";$("stop-timer").hidden=true;if(lastRenderedKey!=="empty"){const empty=el("div","empty");empty.append(el("span","empty-icon","▤"),el("strong","","Докладов пока нет"),el("p","","Заполните данные и начните несение службы."));output.replaceChildren(empty);lastRenderedKey="empty"}return}
 const {elapsed,ready,complete}=timing(run);$("timer-readout").textContent=hhmmss(run.preview?0:elapsed);$("timer-state").textContent=run.preview?"Режим шаблонов":run.endedEarly?"Завершено досрочно":complete?"Завершено":"На службе";$("timer-next").textContent=run.preview?`Все шаблоны на ${run.duration} мин`:run.endedEarly?"Финальный доклад готов":complete?"Все доклады доступны":`Следующий доклад через ${hhmmss(run.entries[ready].minute*60-elapsed)}`;$("progress").style.width=(elapsed/(run.duration*60)*100)+"%";$("report-count").textContent=ready+" / "+run.entries.length;$("copy-available").disabled=ready===0;$("copy-available").textContent=run.preview?"Копировать все":"Копировать готовые";$("stop-timer").hidden=run.preview||complete||!!run.stopped;
 const key=[run.id,ready,active,run.stopped].join(":");if(key===lastRenderedKey)return;lastRenderedKey=key;output.replaceChildren();const fragment=document.createDocumentFragment();run.entries.forEach((entry,i)=>{const isReady=i<ready,row=el("div","report-row "+(isReady?"ready":"pending")),body=el("div","report-text"),meta=el("small","",`${entry.minute} мин · ${entry.label}${isReady?"":" · Ожидается"}`),p=el("p","",entry.text),button=el("button","copy-row","Копировать");button.type="button";button.disabled=!isReady;button.addEventListener("click",()=>copyText(entry.text));body.append(meta,p);row.append(body,button);fragment.append(row)});output.append(fragment)
}
$("copy-available").addEventListener("click",()=>{const r=sessions[active]?.run;if(r)copyText(r.entries.slice(0,timing(r).ready).map(x=>x.text).join("\n"))});
$("stop-timer").addEventListener("click",()=>{
 const r=sessions[active]?.run;
 if(finishRunEarly(r)){lastRenderedKey="";refreshDuty();toast(active==="post"?"Пост завершён. Финальный доклад готов.":"Патруль завершён. Финальный доклад готов.");}
});
setInterval(()=>{checkReportAlerts();refreshDuty()},500);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){checkReportAlerts();refreshDuty()}});
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
$("date").value=localDate();
function refreshRanks(){const dept=$("department").value;optionList($("current-rank"),ranks.map((r,i)=>({value:i,label:r})).filter(x=>dept==="academy"?x.value<2:x.value>=2&&x.value<6));refreshRequirements()}
function labelInput(label,id,attrs={}){const l=el("label","",label),input=el("input");input.id=id;Object.entries(attrs).forEach(([k,v])=>{if(v===true)input.setAttribute(k,"");else input.setAttribute(k,String(v))});l.append(input);return l}
function refreshRequirements(){const dept=$("department").value,current=Number($("current-rank").value);$("target-rank").textContent=ranks[current+1];const req=$("requirements"),evidence=$("evidence");req.replaceChildren();evidence.replaceChildren();
 if(dept==="academy"){
  req.append(el("b","","Требования для повышения"));const ol=el("ol");
  academyRequirements[current].forEach(([requirement,label],i)=>{
   const replaceable=label==="Пост 60 минут"||label==="Патруль 60 минут";
   ol.append(el("li","",requirement+(replaceable?" или принять участие в мероприятии из раздела «Новости».":"")));
   if(label==="Главный экзамен ГКУ ЦОДД"){
    const group=el("div","event-option");
    const linkLabel=labelInput(`${i+1}. ${label} — ссылка на сообщение`,"evidence-"+i,{type:"url",placeholder:LECTURES_URL+"/…",required:true});
    const input=linkLabel.querySelector("input");
    input.addEventListener("input",()=>validateChannelInput(input,LECTURES_URL,"отчёт-лекции"));
    group.append(linkLabel,channelHelp("Скопируйте ссылку на сообщение о сдаче главного экзамена из канала",LECTURES_URL,"отчёт-лекции"));
    evidence.append(group);return
   }
   if(!replaceable){evidence.append(labelInput(`${i+1}. ${label}`,"evidence-"+i,{type:"url",placeholder:"https://...",required:true}));return}
   const group=el("div","event-option"),choiceLabel=el("label","",`${i+1}. ${label} или мероприятие`),choice=el("select");choice.id="evidence-mode-"+i;
   optionList(choice,[{value:"duty",label},{value:"event",label:"Участие в мероприятии"}]);choiceLabel.append(choice);
   const linkLabel=labelInput("Ссылка на фиксацию","evidence-"+i,{type:"url",placeholder:"https://...",required:true});
   const help=newsHelp("Скопируйте ссылку на сообщение с мероприятием из раздела");help.hidden=true;
   const input=linkLabel.querySelector("input");
   function sync(){
    const isEvent=choice.value==="event";
    linkLabel.firstChild.textContent=isEvent?"Ссылка на мероприятие":"Ссылка на фиксацию";
    input.placeholder=isEvent?NEWS_URL+"/…":"https://...";
    help.hidden=!isEvent;
    if(isEvent)validateNewsInput(input);else input.setCustomValidity("");
   }
   choice.addEventListener("change",()=>{input.value="";sync()});input.addEventListener("input",sync);
   group.append(choiceLabel,linkLabel,help);evidence.append(group);sync()
  });req.append(ol)
 }else{
  const need=starThresholds[current];req.append(el("b","",`Необходимо: ${need.toLocaleString("ru-RU")} ⭐`),el("p","","Телефон → фракция → список участников → скрин количества звёзд."));
  evidence.append(labelInput("Количество звёзд за основную работу","stars",{type:"number",min:0,step:1,placeholder:String(need),required:true}),labelInput("Ссылка на фиксацию","star-link",{type:"url",placeholder:"https://...",required:true}));
  const warn=el("div","warning");warn.id="star-warning";warn.hidden=true;warn.setAttribute("aria-live","polite");
  const area=el("div","additionals"),checkLabel=el("label","check"),check=el("input");
  check.type="checkbox";check.id="include-extra";checkLabel.append(check,document.createTextNode("Есть дополнительная работа"));
  const another=el("div");another.id="promo-extra";another.hidden=true;
  const list=el("div","extra-work-list");list.id="extra-work-list";
  const add=el("button","secondary add-extra-work","+ Добавить дополнительную работу");add.type="button";add.id="add-extra-work";
  const totalHelp=el("p","news-help","Дополнительные звёзды автоматически прибавляются к звёздам за основную работу.");
  const total=el("p","extra-work-total");total.id="extra-work-total";total.setAttribute("aria-live","polite");
  const grandTotal=el("p","extra-work-total");grandTotal.id="promotion-star-total";grandTotal.setAttribute("aria-live","polite");
  another.append(list,add,total,totalHelp);area.append(checkLabel,another);evidence.append(area,grandTotal,warn);
  const rows=[];let serial=0;
  function refreshNumbers(){
   rows.forEach((item,index)=>{item.heading.textContent="Дополнительная работа "+(index+1);item.remove.setAttribute("aria-label","Удалить дополнительную работу "+(index+1));});
   const base=$("stars").value,additional=check.checked?rows.map(item=>item.stars.value):[];
   const sum=totalPromotionStars(0,additional),combined=totalPromotionStars(base,additional);
   total.textContent="Звёзды за дополнительную работу: "+sum.toLocaleString("ru-RU")+" ⭐";
   grandTotal.textContent="Всего звёзд: "+combined.toLocaleString("ru-RU")+" ⭐";
   warn.hidden=(base===""&&additional.every(value=>value===""))||combined>=need;
   warn.textContent=`Для повышения требуется не менее ${need.toLocaleString("ru-RU")} звёзд. Не хватает ${Math.max(0,need-combined).toLocaleString("ru-RU")}.`;
  }
  $("stars").addEventListener("input",refreshNumbers);
  function sync(){
   const on=check.checked;
   another.hidden=!on;add.disabled=!on;
   rows.forEach(item=>item.sync());
   refreshNumbers();
  }
  function addExtraWork(){
   const id=++serial,row=el("div","extra-work"),head=el("div","extra-work-head"),heading=el("strong"),remove=el("button","secondary small","Удалить");
   remove.type="button";head.append(heading,remove);
   const typeLabel=el("label","","Вид дополнительной работы"),type=el("select");type.id="extra-type-"+id;type.dataset.extraField="type";
   optionList(type,[{value:"event",label:"Участие в мероприятии из «Новостей»"},{value:"other",label:"Другая дополнительная работа"}]);typeLabel.append(type);
   const extraStars=labelInput("Звёзды за дополнительную работу","extra-stars-"+id,{type:"number",min:0,step:1,placeholder:"Например, 300"});
   const extraLink=labelInput("Ссылка на мероприятие","extra-link-"+id,{type:"url",placeholder:NEWS_URL+"/…"});
   const extraKind=labelInput("Описание дополнительной работы","extra-kind-"+id,{placeholder:"Укажите вид работы"});
   const stars=extraStars.querySelector("input"),link=extraLink.querySelector("input"),kind=extraKind.querySelector("input");
   stars.dataset.extraField="stars";link.dataset.extraField="link";kind.dataset.extraField="kind";
   const help=newsHelp("За участие в мероприятиях начисляются дополнительные звёзды. Скопируйте ссылку на сообщение из раздела");
   function syncRow(){
    const on=check.checked,isEvent=type.value==="event";
    type.disabled=!on;type.required=on;remove.disabled=!on;
    for(const input of [stars,link]){input.required=on;input.disabled=!on;}
    kind.required=on&&!isEvent;kind.disabled=!on||isEvent;extraKind.hidden=isEvent;
    extraLink.firstChild.textContent=isEvent?"Ссылка на мероприятие":"Ссылка на дополнительную работу";
    link.placeholder=isEvent?NEWS_URL+"/…":"https://...";
    help.hidden=!isEvent;
    if(on&&isEvent)validateNewsInput(link);else link.setCustomValidity("");
   }
   const item={row,heading,remove,stars,sync:syncRow};
   type.addEventListener("change",()=>{link.value="";syncRow()});link.addEventListener("input",syncRow);stars.addEventListener("input",refreshNumbers);
   remove.addEventListener("click",()=>{
    if(!check.checked)return;
    const index=rows.indexOf(item);if(index<0)return;
    rows.splice(index,1);row.remove();
    if(!rows.length)check.checked=false;
    sync();
   });
   row.append(head,typeLabel,extraStars,extraLink,extraKind,help);
   rows.push(item);list.append(row);sync();
  }
  check.addEventListener("change",()=>{if(check.checked&&!rows.length)addExtraWork();else sync()});
  add.addEventListener("click",()=>{if(check.checked)addExtraWork()});sync();

 }
 $("promotion-output").value="";$("copy-promotion").disabled=true;
}
$("department").addEventListener("change",refreshRanks);$("current-rank").addEventListener("change",refreshRequirements);
const line="-----------------------------------------------  Рапорт   -----------------------------------------------------";
// Discord messages have no alignment markup. Figure spaces preserve a visual indent.
const centeredTitle=" ".repeat(18)+"На рассмотрение заявки на повышение в должности";
const extraLines=extras=>extras?.length?["","За дополнительную работу:",...extras.flatMap(extra=>[
 ...(extra.type==="event"?[]:[`(Вид дополнительной работы: ${extra.kind})`]),
 `— ${extra.stars} ⭐, ${extra.link}`
])]:[];
function recipients(dept){return departments[dept].recipients.map(id=>"<@&"+id+">").join("\n")}
function promotionText(data){
 const {dept,current,name,passport,date,signature,links,events=[],stars,starLink,extras=[]}=data;
 const from=ranks[current],fromGen=rankGenitive[current],toGen=rankGenitive[current+1],fromNom=from;
 const who=recipients(dept);
 if(dept==="academy")return [line,centeredTitle,"","Кому:",who,"","От:",`Должность: ${from}`,`ФИ: ${name}`,`Паспорт: ${passport}`,"",`Я, ${name}, занимающий должность ${fromGen} в Департаменте управления персоналом ГКУ «ЦОДД», прошу рассмотреть мой рапорт о повышении с должности ${fromGen} на должность ${toGen}. Считаю, что мой профессиональный опыт, достигнутые результаты и готовность к решению более сложных задач позволяют мне эффективно выполнять обязанности на новой должности. Обязуюсь и в дальнейшем добросовестно исполнять должностные обязанности и решать поставленные задачи в установленном порядке.`,"",`К рапорту прилагаю ссылки, подтверждающие выполнение требований:`,...academyRequirements[current].map((r,i)=>`${events.includes(i)?"Участие в мероприятии (вместо "+(r[1]==="Пост 60 минут"?"поста":"патруля")+")":r[1]} - ${links[i]}`),"",`С уважением, ${name}`,`Дата: ${date}`,`Подпись: ${signature}`].join("\n");
 if(dept==="dod")return [line,centeredTitle,"","Кому:",who,"","От:",`Должность: ${from}`,`ФИ: ${name}`,`Паспорт: ${passport}`,"",`Я, ${name}, паспорт № ${passport}, сотрудник Департамента организации движения ГКУ «ЦОДД», прошу рассмотреть мой рапорт о повышении с должности ${fromGen} на должность ${toGen}.`,"","Считаю, что мой профессиональный опыт, достигнутые результаты и готовность к решению более сложных задач позволяют мне эффективно исполнять обязанности на новой должности. Обязуюсь и в дальнейшем добросовестно выполнять должностные обязанности и поставленные задачи в штатном режиме.","","Приложение:",`Фиксация выполненной работы — ${stars} ⭐, ${starLink}`,...extraLines(extras),"",`С уважением, ${name}, ${fromNom}`,`Дата: ${date}`,`Подпись: ${signature}`].join("\n");
 return [line,centeredTitle,"","Кому:",who,"","От:",`Должность: ${from}`,`ФИ: ${name}`,"",`Я, ${name}, паспорт № ${passport}, сотрудник Департамента технического надзора ГКУ «ЦОДД», прошу рассмотреть мой рапорт о повышении с должности ${fromGen} на должность ${toGen}. Считаю, что мой профессиональный опыт, достигнутые результаты и готовность к решению более сложных задач позволяют мне эффективно выполнять обязанности на новой должности. Обязуюсь и в дальнейшем добросовестно исполнять должностные обязанности и решать поставленные задачи в установленном порядке.`,"",`К рапорту прилагаю подтверждение выполненной работы: ${stars} ⭐ — ${starLink}`,...extraLines(extras),"",`С уважением, ${name}, ${fromNom}`,`Дата: ${date}`,`Подпись: ${signature}`].join("\n");
}
$("promotion-form").addEventListener("submit",e=>{e.preventDefault();const dept=$("department").value,current=Number($("current-rank").value),name=$("full-name").value.trim(),passport=$("passport").value.trim(),signature=$("signature").value.trim(),date=$("date").value.split("-").reverse().join(".");if(!name||!passport||!signature){toast("Заполните ФИ, паспорт и подпись.");return}let links=[],events=[],stars,starLink,extras=[];if(dept==="academy"){
 links=academyRequirements[current].map((_,i)=>$("evidence-"+i).value.trim());
 events=academyRequirements[current].map((_,i)=>i).filter(i=>$("evidence-mode-"+i)?.value==="event");
 if(events.some(i=>!newsMessageLink(links[i]))){toast("Укажите ссылку на сообщение из раздела «Новости».");return}
 const examIndex=academyRequirements[current].findIndex(([,label])=>label==="Главный экзамен ГКУ ЦОДД");
 if(examIndex!==-1&&!lectureMessageLink(links[examIndex])){toast("Укажите ссылку на сообщение из канала «отчёт-лекции».");return}
 }else{
 stars=$("stars").value;starLink=$("star-link").value.trim();
 if($("include-extra").checked){
  for(const row of $("extra-work-list").querySelectorAll(".extra-work")){
   const field=name=>row.querySelector('[data-extra-field="'+name+'"]');
   const isEvent=field("type").value==="event";
   const extra={type:isEvent?"event":"other",stars:field("stars").value,link:field("link").value.trim(),kind:isEvent?"":field("kind").value.trim()};
   if(isEvent&&!newsMessageLink(extra.link)){toast("Укажите ссылку на сообщение из раздела «Новости».");return}
   if(!isEvent&&!extra.kind){toast("Укажите описание дополнительной работы.");return}
   extras.push(extra);
  }
 }
 }$("promotion-output").value=promotionText({dept,current,name,passport,signature,date,links,events,stars,starLink,extras});$("copy-promotion").disabled=false;toast("Рапорт сформирован")});
$("copy-promotion").addEventListener("click",()=>copyText($("promotion-output").value));
$("promotion-output").addEventListener("input",()=>{$("copy-promotion").disabled=!$("promotion-output").value.trim()});
$("reset-promotion").addEventListener("click",()=>{$("promotion-form").reset();$("date").value=localDate();refreshRanks();toast("Форма очищена")});
refreshRanks();
// Первая загрузка. Сначала загружаем настройки, чтобы не записать пустые поля.
loadDutyForm("post");selectTab(location.hash.slice(1)||"post");
