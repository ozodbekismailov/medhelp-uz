(function(){
"use strict";
/* ---------- helpers ---------- */
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s).toLowerCase().replace(/[‘’ʻʼ`']/g,"'").replace(/\s+/g," ").trim();
const money=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g," ")+" so‘m";
function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const IC={
 chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
 user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 hosp:'<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 8v6M9 11h6"/>',
 pill:'<path d="M10.5 20.5a4.95 4.95 0 0 1-7-7l9-9a4.95 4.95 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/>',
 flask:'<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
 pulse:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 warn:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
 eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 eyeoff:'<path d="M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>',
 lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};
const ico=n=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+IC[n]+'</svg>';
/* parol maydoni: ichida ko‘z tugmasi */
const pwField=(id,label,ac,extra)=>`<div class="fld"><label for="${id}">${label}</label><div class="pwbox"><input id="${id}" type="password" autocomplete="${ac}" maxlength="128"${extra||""}><button type="button" class="eye" aria-label="Parolni ko‘rsatish" aria-pressed="false" title="Parolni ko‘rsatish">${ico("eye")}</button></div></div>`;
document.addEventListener("click",e=>{
  const b=e.target.closest(".eye");if(!b)return;
  const inp=b.parentNode.querySelector("input");if(!inp)return;
  const show=inp.type==="password";
  inp.type=show?"text":"password";
  b.innerHTML=ico(show?"eyeoff":"eye");
  b.setAttribute("aria-pressed",String(show));
  const t=show?"Parolni yashirish":"Parolni ko‘rsatish";b.setAttribute("aria-label",t);b.title=t;
  inp.focus();
});

/* ---------- API va katalog ---------- */
class ApiError extends Error{constructor(status,code,message,field){super(message);this.status=status;this.code=code;this.field=field;}}
async function api(path,opts){
  opts=opts||{};
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),15000);
  let res;
  try{
    res=await fetch(path,{method:opts.method||"GET",headers:opts.body!==undefined?{"Content-Type":"application/json"}:undefined,body:opts.body!==undefined?JSON.stringify(opts.body):undefined,signal:ctrl.signal});
  }catch(e){
    throw new ApiError(0,"network","Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.");
  }finally{clearTimeout(timer);}
  let data=null;try{data=await res.json();}catch(e){}
  if(!res.ok){
    if(res.status===401&&path.indexOf("/api/auth/")!==0&&ME){ME=null;renderHeader();}
    const er=data&&data.error;
    throw new ApiError(res.status,er?er.code:"http_"+res.status,er?er.message:"Serverda xatolik yuz berdi. Keyinroq qayta urinib ko‘ring.",er&&er.field);
  }
  return data;
}
let SPECS=[],CITIES=[],DOCS=[],MEDS=[],DISEASES=[],TESTS=[],ARTICLES=[],SYMS=[];
let ready=false;
async function loadCatalog(){
  const c=await api("/api/catalog");
  SPECS=c.specs;CITIES=c.cities;DOCS=c.doctors;MEDS=c.medicines;
  TESTS=c.tests;DISEASES=c.diseases;ARTICLES=c.articles;SYMS=c.symptoms;ready=true;
}

/* ---------- storage ---------- */
let memStore={};
const store={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?(k in memStore?memStore[k]:d):JSON.parse(v);}catch(e){return k in memStore?memStore[k]:d;}},
  set(k,v){memStore[k]=v;try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
};
/* Hisob: server sessiyasi (HttpOnly cookie) orqali. Brauzerda parol yoki token saqlanmaydi. */
let ME=null; // {id,name,phone,role,unread} yoki null
let pollTimer=null,viewTimer=null;

/* ---------- state ---------- */
const S={q:"",dq:"",ds:"",dc:"",dsort:"rating",pq:"",med:"m1",xq:"",tq:"",aq:"",child:false,sym:[],tk:null,tkNew:false};

/* ---------- routing ---------- */
const ROUTES=[["bosh","Bosh sahifa"],["shifokorlar","Shifokorlar"],["dorilar","Dorilar"],["tahlillar","Tahlillar"],["kasalliklar","Kasalliklar"],["maqolalar","Maqolalar"],["tekshiruv","Tekshiruv"]];
const app=$("#app");
let current="";
const views={};
function navigate(name){
  if(name===current)return;
  try{location.hash=name;}catch(e){}
  render(name);
}
function render(name){
  if(!ready)return;
  if(!views[name])name="bosh";
  clearInterval(viewTimer);
  current=name;
  app.innerHTML="";
  views[name](app);
  $$("#nav a").forEach(a=>{if(a.dataset.go===name)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  closeMenu();
  window.scrollTo(0,0);
}
function closeMenu(){$("#nav").classList.remove("open");$("#menuBtn").setAttribute("aria-expanded","false");$("#menuBtn").setAttribute("aria-label","Menyuni ochish");}

/* ---------- shell ---------- */
$("#logoMark").innerHTML='<svg class="i" viewBox="0 0 24 24" style="stroke-width:2.6"><path d="M12 5v14M5 12h14"/></svg>';
$("#nav").innerHTML=ROUTES.map(r=>`<a href="#${r[0]}" data-go="${r[0]}">${r[1]}</a>`).join("");
$("#footNav").innerHTML=ROUTES.slice(1).map(r=>`<a href="#${r[0]}" data-go="${r[0]}">${r[1]}</a>`).join("");
$("#menuBtn").innerHTML=ico("menu");
$("#themeBtn").innerHTML=ico("moon");
function renderHeader(){
  const un=ME&&ME.unread>0?`<span class="badge" aria-label="${ME.unread} ta yangi">${ME.unread}</span>`:"";
  $("#apptBtn").innerHTML=ico("cal")+'<span class="hide-sm">Yozilishlarim</span>';
  const ib=$("#inqBtn");
  if(ME&&ME.role==="admin"){
    ib.removeAttribute("data-go");ib.dataset.href="/admin";ib.setAttribute("aria-label","Admin panel");
    ib.innerHTML=ico("chat")+'<span class="hide-sm">Admin panel</span>'+un;
  }else{
    delete ib.dataset.href;ib.dataset.go="murojaatlar";ib.setAttribute("aria-label","Murojaatlar");
    ib.innerHTML=ico("chat")+'<span class="hide-sm">Murojaatlar</span>'+un;
  }
  const ab=$("#acctBtn");
  ab.innerHTML=ME?ico("user")+`<span class="hide-sm">${esc(String(ME.name).split(" ")[0])}</span>`:"<span>Kirish</span>";
  ab.setAttribute("aria-label",ME?"Mening hisobim":"Hisobga kirish");
  ab.classList.toggle("primary",!ME);
}
renderHeader();
$("#menuBtn").addEventListener("click",()=>{const n=$("#nav");const o=n.classList.toggle("open");$("#menuBtn").setAttribute("aria-expanded",String(o));$("#menuBtn").setAttribute("aria-label",o?"Menyuni yopish":"Menyuni ochish");});
document.addEventListener("click",e=>{if($("#nav").classList.contains("open")&&!e.target.closest("#nav,#menuBtn"))closeMenu();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#nav").classList.contains("open")){closeMenu();$("#menuBtn").focus();}});
window.addEventListener("resize",()=>{if(window.innerWidth>1340)closeMenu();});
$("#themeBtn").addEventListener("click",()=>{
  const r=document.documentElement;
  const dark=r.getAttribute("data-theme")==="dark"||(!r.getAttribute("data-theme")&&matchMedia("(prefers-color-scheme: dark)").matches);
  const n=dark?"light":"dark";r.setAttribute("data-theme",n);
  try{localStorage.setItem("mh_theme",n);}catch(e){}
});
try{const t=localStorage.getItem("mh_theme");if(t)document.documentElement.setAttribute("data-theme",t);}catch(e){}

document.addEventListener("click",e=>{
  const h=e.target.closest("[data-href]");
  if(h){location.href=h.dataset.href;return;}
  const au=e.target.closest("[data-auth]");
  if(au){openAuth(au.dataset.auth,null);return;}
  const g=e.target.closest("[data-go]");
  if(g){
    e.preventDefault();
    const n=g.dataset.go;
    if(n==="murojaatlar"){S.tk=null;S.tkNew=false;}
    if(n===current)render(n);else navigate(n);
    return;
  }
  const b=e.target.closest("[data-book]");
  if(b){openBooking(b.dataset.book);return;}
  const f=e.target.closest("[data-docs]");
  if(f){S.ds=f.dataset.docs||"";S.dq="";navigate("shifokorlar");render("shifokorlar");return;}
});
window.addEventListener("hashchange",()=>{const n=location.hash.slice(1);if(n&&n!==current)render(n);});

/* ---------- modal ---------- */
let lastFocus=null;
function openModal(html){
  lastFocus=document.activeElement;
  $("#mBox").innerHTML=`<button class="icon-btn x" id="mClose" aria-label="Yopish">${ico("x")}</button>`+html;
  $("#modal").hidden=false;
  document.body.style.overflow="hidden";
  $("#mClose").addEventListener("click",closeModal);
  const f=$("#mBox input,#mBox select,#mBox button:not(#mClose)");(f||$("#mClose")).focus();
}
function closeModal(){$("#modal").hidden=true;document.body.style.overflow="";$("#mBox").innerHTML="";if(lastFocus&&lastFocus.focus)lastFocus.focus();}
$("#modal").addEventListener("mousedown",e=>{if(e.target.id==="modal")closeModal();});
document.addEventListener("keydown",e=>{
  if($("#modal").hidden)return;
  if(e.key==="Escape"){closeModal();return;}
  if(e.key==="Tab"){
    const f=$$("#mBox button,#mBox input,#mBox select,#mBox textarea,#mBox a[href]").filter(x=>!x.disabled&&x.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});

/* ---------- illustrations (SVG) ---------- */
const SK=["#F3CFAE","#E3AE82","#C88E63","#A66F4B"], HC=["#2B1E16","#3D2B1F","#1B1B20","#5C3C27"];
const GL={
 heart:'<path d="M24 41C10 30 5 22 5 15C5 9.5 9.5 6 14 6C18 6 22 8.5 24 12C26 8.5 30 6 34 6C38.5 6 43 9.5 43 15C43 22 38 30 24 41Z"/>',
 drop:'<path d="M24 4C24 4 10 20 10 30A14 14 0 0 0 38 30C38 20 24 4 24 4Z"/>',
 lungs:'<path d="M21 8V22C21 30 17 38 10 38C6 38 5 34 6 28C7 20 11 12 16 10Z"/><path d="M27 8V22C27 30 31 38 38 38C42 38 43 34 42 28C41 20 37 12 32 10Z"/>',
 bolt:'<path d="M27 4L11 27H22L20 44L37 20H26Z"/>',
 tooth:'<path d="M14 6C9 6 6 10 6 15C6 22 10 24 11 32C12 40 14 43 17 43C20 43 21 36 24 36C27 36 28 43 31 43C34 43 36 40 37 32C38 24 42 22 42 15C42 10 39 6 34 6C30 6 27 8 24 8C21 8 18 6 14 6Z"/>',
 shield:'<path d="M24 4L40 10V23C40 33 33 40 24 44C15 40 8 33 8 23V10Z"/><path d="M24 16v16M16 24h16" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>',
 pill:'<g transform="rotate(-40 24 24)"><rect x="5" y="15" width="38" height="18" rx="9"/><path d="M24 15v18" stroke="#fff" stroke-width="2.4"/></g>',
 moon:'<path d="M34 31A16 16 0 1 1 19 8A12 12 0 0 0 34 31Z"/>',
 eye:'<path d="M3 24C10 12 38 12 45 24C38 36 10 36 3 24Z"/><circle cx="24" cy="24" r="8" fill="#fff"/><circle cx="24" cy="24" r="4"/>',
 face:'<circle cx="24" cy="24" r="19"/><circle cx="17.5" cy="21" r="2.4" fill="#fff"/><circle cx="30.5" cy="21" r="2.4" fill="#fff"/><path d="M16 29Q24 37 32 29" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
 bone:'<path d="M13 35L35 13" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><circle cx="12" cy="30" r="5"/><circle cx="18" cy="36" r="5"/><circle cx="30" cy="12" r="5"/><circle cx="36" cy="18" r="5"/>',
 flask:'<path d="M18 5h12v14L39 38a3 3 0 0 1-2.7 4.5H11.7A3 3 0 0 1 9 38L18 19Z"/><path d="M14 32h20" stroke="#fff" stroke-width="3"/>'
};
const GLK={Terapevt:"lungs",Kardiolog:"heart",Pediatr:"face",Nevrolog:"bolt",Stomatolog:"tooth",Oftalmolog:"eye",Endokrinolog:"drop",Gastroenterolog:"pill",Ginekolog:"shield",Urolog:"drop",Dermatolog:"shield",LOR:"lungs",Ortoped:"bone"};
const TAGK={"Yurak":"heart","Bolalar":"face","Endokrinologiya":"drop","Turmush tarzi":"moon","Profilaktika":"shield"};
const glyphSvg=(k,s)=>`<svg viewBox="0 0 48 48" width="${s}" height="${s}" fill="currentColor" aria-hidden="true">${GL[k]||GL.shield}</svg>`;
function glyphScene(k){
  k=GL[k]?k:(GLK[k]||"shield");
  return `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="30" cy="30" r="40" fill="currentColor" opacity=".13"/><circle cx="176" cy="78" r="46" fill="currentColor" opacity=".12"/><circle cx="150" cy="18" r="5" fill="currentColor" opacity=".3"/><circle cx="46" cy="72" r="4" fill="currentColor" opacity=".3"/><g transform="translate(66 12) scale(1.4)" fill="currentColor">${GL[k]}</g></svg>`;
}
function personG(o){
  const sk=o.skin,hr=o.hair,fem=o.fem;
  return (fem?`<path d="M46 60C46 33 56 28 70 28S94 33 94 60L97 100H43Z" fill="${hr}"/>`:"")+
  `<rect x="62" y="76" width="16" height="24" rx="6" fill="${sk}"/>`+
  `<path d="M24 140C24 108 44 95 70 95S116 108 116 140Z" fill="#fff"/>`+
  `<path d="M70 96V140" stroke="#C9D8D6" stroke-width="2"/>`+
  `<path d="M56 96L70 121L84 96Z" fill="#0A766F"/>`+
  `<path d="M54 97C51 115 60 125 71 122" fill="none" stroke="#33454A" stroke-width="3" stroke-linecap="round"/><circle cx="72" cy="122" r="4.5" fill="#E9A23B"/>`+
  `<ellipse cx="70" cy="58" rx="20" ry="23" fill="${sk}"/>`+
  (fem?`<path d="M49 58C49 38 58 33 70 33S91 38 91 58C85 47 77 42 70 42C62 42 55 47 49 58Z" fill="${hr}"/>`
      :`<path d="M49 56C48 36 58 31 70 31S92 36 91 56C86 47 79 44 70 44C61 44 54 47 49 56Z" fill="${hr}"/>`)+
  (o.beard?`<path d="M51 62C53 84 87 84 89 62C85 73 77 76 70 76C63 76 55 73 51 62Z" fill="${hr}" opacity=".9"/>`:"")+
  `<circle cx="62" cy="59" r="2" fill="#2A1B14"/><circle cx="78" cy="59" r="2" fill="#2A1B14"/>`+
  `<circle cx="57" cy="66" r="3.5" fill="#E58C7A" opacity=".35"/><circle cx="83" cy="66" r="3.5" fill="#E58C7A" opacity=".35"/>`+
  `<path d="M63 68Q70 74 77 68" fill="none" stroke="${o.beard?"#fff":"#7A3F2E"}" stroke-width="2" stroke-linecap="round"/>`+
  (o.gl?`<g fill="none" stroke="#2A2A33" stroke-width="2"><rect x="53" y="53" width="14" height="11" rx="4"/><rect x="73" y="53" width="14" height="11" rx="4"/><path d="M67 58h6"/></g>`:"");
}
function portrait(d,vb){
  const h=hash(d.id),fem=/a$/i.test(d.name.split(" ")[0]);
  const g=personG({skin:SK[h%4],hair:HC[(h>>3)%4],fem,gl:(h>>6)%3===0,beard:!fem&&(h>>8)%3===0});
  return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(d.name)} rasmi"><circle cx="34" cy="52" r="32" fill="currentColor" opacity=".16"/><circle cx="178" cy="112" r="48" fill="currentColor" opacity=".13"/><path d="M168 30v18M159 39h18" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".35"/><g transform="translate(30 0)">${g}</g></svg>`;
}
function heroScene(){
  const f=personG({skin:SK[1],hair:HC[0],fem:true,gl:false}), m=personG({skin:SK[0],hair:HC[1],fem:false,gl:true,beard:false});
  return `<svg viewBox="0 0 420 250" role="img" aria-label="Shifokorlar illyustratsiyasi"><circle cx="210" cy="170" r="130" fill="#fff" opacity=".08"/><circle cx="210" cy="170" r="88" fill="#fff" opacity=".08"/>
  <g transform="translate(36 62) scale(1.3)">${f}</g><g transform="translate(208 76) scale(1.22)">${m}</g>
  <g transform="translate(14 16)"><rect width="128" height="48" rx="13" fill="#fff"/><rect x="10" y="11" width="26" height="26" rx="8" fill="#E1F1EF"/><path d="M17 24l5 5 9-10" stroke="#0A766F" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="46" y="22" font-size="12" font-weight="700" fill="#0C2A2C">Qabul 10:30</text><text x="46" y="38" font-size="10.5" fill="#4F6768">Kardiolog</text></g>
  <g transform="translate(290 20)"><rect width="116" height="60" rx="13" fill="#fff"/><path d="M12 26H30L36 12L45 40L51 22L57 26H104" stroke="#B8332A" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="12" y="53" font-size="10.5" fill="#4F6768">72 urish/daq</text></g>
  <g transform="translate(290 196)"><rect width="112" height="38" rx="19" fill="#E9A23B"/><circle cx="21" cy="19" r="9" fill="#fff"/><path d="M16 19h10" stroke="#E9A23B" stroke-width="2.4"/><text x="38" y="24" font-size="12" font-weight="700" fill="#2A1B00">Murojaat</text></g></svg>`;
}
function medArt(m){
  let p="";
  if(m.form==="Tabletka")p=`<circle cx="150" cy="78" r="13" fill="#fff"/><path d="M141 78h18" stroke="currentColor" stroke-width="2.4"/><circle cx="170" cy="92" r="9" fill="#E9A23B"/>`;
  else if(m.form==="Kapsula")p=`<g transform="rotate(-35 152 80)"><rect x="132" y="72" width="40" height="17" rx="8.5" fill="#fff"/><rect x="152" y="72" width="20" height="17" rx="8.5" fill="#E9A23B"/></g>`;
  else p=`<rect x="136" y="62" width="32" height="42" rx="3" fill="#fff"/><path d="M136 70h32" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><circle cx="152" cy="88" r="6" fill="#E9A23B"/>`;
  return `<svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="40" cy="30" r="42" fill="currentColor" opacity=".12"/><circle cx="184" cy="22" r="26" fill="currentColor" opacity=".12"/><ellipse cx="100" cy="98" rx="46" ry="7" fill="currentColor" opacity=".2"/><rect x="68" y="22" width="64" height="74" rx="9" fill="currentColor"/><rect x="68" y="46" width="64" height="26" fill="#fff" opacity=".92"/><path d="M100 50v18M91 59h18" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>${p}</svg>`;
}
function testGlyph(t){
  const k=/EKG/i.test(t.name)?"heart":/qon|glyuk|HbA1c|lipid|ferritin|vitamin|TSH|siydik/i.test(t.name)?"drop":"flask";
  return glyphSvg(k,26);
}

/* ---------- small renderers ---------- */
const opts=(list,sel,ph)=>`<option value="">${ph}</option>`+list.map(x=>`<option${x===sel?" selected":""}>${esc(x)}</option>`).join("");
function docCard(d){
  return `<article class="card doc media"><div class="art-box ph" style="--h:${hash(d.id)%360}">${portrait(d,"0 18 200 122")}<span class="float"><span class="star">★</span> ${d.rating.toFixed(1)}</span></div>
  <div class="bd"><div style="display:grid;gap:6px"><div><h3>${esc(d.name)}</h3><div class="muted small">${esc(d.spec)} · ${d.exp} yil tajriba</div></div>
  <div class="meta"><span>${ico("pin")}${esc(d.city)}</span></div></div>
  <div class="foot-row"><span class="price">${money(d.price)}</span><button class="btn sm" data-book="${esc(d.id)}">Yozilish</button></div></div></article>`;
}
function artCard(a){
  return `<button class="card art media" data-art="${esc(a.id)}"><div class="art-box ph3" style="--h:${hash(a.tag)%360}">${glyphScene(TAGK[a.tag]||"shield")}</div><div class="bd"><span class="chip" style="width:max-content">${esc(a.tag)}</span><h3>${esc(a.title)}</h3><span class="muted small">${a.min} daqiqalik o‘qish</span></div></button>`;
}
function bindArticles(root){$$("[data-art]",root).forEach(b=>b.addEventListener("click",()=>openArticle(b.dataset.art)));}
function openArticle(id){
  const a=ARTICLES.find(x=>x.id===id);
  openModal(`<div><span class="chip">${esc(a.tag)}</span></div><h2 id="mTitle">${esc(a.title)}</h2><div class="prose">${a.body.map(p=>`<p>${esc(p)}</p>`).join("")}</div><p class="note small">Maqola umumiy ma’lumot uchun. Aniq tashxis va davolash uchun shifokorga murojaat qiling.</p>`);
}
function openDisease(id){
  const k=DISEASES.find(x=>x.id===id);
  openModal(`<div class="chips"><span class="chip">${esc(k.spec)}</span></div><h2 id="mTitle">${esc(k.name)}</h2><p>${esc(k.about)}</p>
  <div><h3>Asosiy belgilari</h3><ul class="dots">${k.sym.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>
  <div><h3>Profilaktika</h3><ul class="dots">${k.prev.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>
  <div class="alert"><span style="color:var(--danger)">${ico("warn")}</span><div><b>Qachon shifokorga borish kerak</b><p class="small" style="margin-top:4px">${esc(k.when)}</p></div></div>
  <button class="btn" data-docs="${esc(k.spec)}" id="mDocs">${esc(k.spec)} shifokorlarini ko‘rish</button>`);
  $("#mDocs").addEventListener("click",()=>closeModal());
}

/* ---------- search ---------- */
function searchAll(q){
  const n=norm(q);if(!n)return null;
  const has=(...f)=>f.some(x=>norm(x).includes(n));
  return {
    docs:DOCS.filter(d=>has(d.name,d.spec,d.city)),
    meds:MEDS.filter(m=>has(m.name,m.group)),
    diseases:DISEASES.filter(k=>has(k.name,k.spec,k.sym.join(" "))),
    tests:TESTS.filter(t=>has(t.name)),
    arts:ARTICLES.filter(a=>has(a.title,a.tag,a.body.join(" ")))
  };
}
views.qidiruv=el=>{
  const r=searchAll(S.q)||{docs:[],meds:[],diseases:[],tests:[],arts:[]};
  const total=Object.values(r).reduce((s,a)=>s+a.length,0);
  el.innerHTML=`<section class="page-h"><h1>Qidiruv natijalari</h1><p class="muted">“${esc(S.q)}” bo‘yicha ${total} ta natija topildi.</p></section>
  <form class="searchbox card" id="sf" style="max-width:none;padding:6px;margin-bottom:10px"><input id="sq" type="search" value="${esc(S.q)}" aria-label="Qidirish"><button class="btn" type="submit">${ico("search")}Qidirish</button></form>`;
  const sec=(t,html)=>html?`<section class="section"><h2>${t}</h2>${html}</section>`:"";
  let h="";
  h+=sec("Shifokorlar",r.docs.length?`<div class="grid">${r.docs.map(docCard).join("")}</div>`:"");
  h+=sec("Dorilar",r.meds.length?`<div class="chips">${r.meds.map(m=>`<button class="chip" data-med="${esc(m.id)}">${esc(m.name)}</button>`).join("")}</div>`:"");
  h+=sec("Kasalliklar",r.diseases.length?`<div class="chips">${r.diseases.map(k=>`<button class="chip" data-dis="${esc(k.id)}">${esc(k.name)}</button>`).join("")}</div>`:"");
  h+=sec("Tahlillar",r.tests.length?`<div class="chips">${r.tests.map(t=>`<span class="chip">${esc(t.name)} · ${money(t.price)}</span>`).join("")}</div>`:"");
  h+=sec("Maqolalar",r.arts.length?`<div class="grid">${r.arts.map(artCard).join("")}</div>`:"");
  if(!total)h=`<div class="empty">Hech narsa topilmadi. Boshqa so‘z bilan urinib ko‘ring, masalan: “kardiolog”, “paratsetamol”, “diabet”.</div>`;
  el.insertAdjacentHTML("beforeend",h);
  $("#sf").addEventListener("submit",e=>{e.preventDefault();S.q=$("#sq").value;render("qidiruv");});
  $$("[data-med]",el).forEach(b=>b.addEventListener("click",()=>{S.med=b.dataset.med;S.pq="";navigate("dorilar");render("dorilar");}));
  $$("[data-dis]",el).forEach(b=>b.addEventListener("click",()=>openDisease(b.dataset.dis)));
  bindArticles(el);
};

/* ---------- home ---------- */
views.bosh=el=>{
  const top=DOCS.slice().sort((a,b)=>b.rating-a.rating||b.exp-a.exp).slice(0,3);
  const tiles=[
   ["shifokorlar","user","Shifokorlar",DOCS.length,"Mutaxassis tanlang va onlayn yoziling"],
   ["dorilar","pill","Dorilar",MEDS.length,"Vazifasi, ogohlantirishlar va analoglari"],
   ["tahlillar","flask","Tahlillar",TESTS.length,"Tayyorgarlik va taxminiy narxlar"],
   ["kasalliklar","book","Kasalliklar",DISEASES.length,"Belgilar va qachon shifokorga borish"],
   ["tekshiruv","pulse","Simptom tekshiruvi","2","Qaysi shifokorga borishni aniqlang, BMI hisoblang"],
   ["murojaatlar","chat","Murojaat","Yozing","Administratorga savol bering, javobni shu yerda oling"]
  ];
  el.innerHTML=`
  <section class="hero">
    <div>
      <h1>Salomatlik uchun kerakli hamma narsa bir joyda</h1>
      <p class="lead">Shifokorni toping, qabulga onlayn yoziling, dorilar va kasalliklar haqida ma’lumot oling hamda administratorga savol bering.</p>
      <form class="searchbox" id="hs" role="search"><input id="hq" type="search" placeholder="Shifokor, dori yoki kasallik" aria-label="Umumiy qidiruv"><button class="btn accent" type="submit">${ico("search")}Qidirish</button></form>
      <div class="chips" aria-label="Tez qidiruv">${["Kardiolog","Pediatr","Paratsetamol","Qandli diabet","Umumiy qon tahlili"].map(t=>`<button class="chip" type="button" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    </div>
    <div class="hero-art">
      <div class="scene">${heroScene()}</div>
      <aside class="sos compact" aria-label="Shoshilinch yordam">
        <div class="num">103</div>
        <p class="small"><b>Tez tibbiy yordam.</b> Ko‘krak og‘rig‘i, nafas qisilishi, hushdan ketish yoki nutq buzilishi bo‘lsa kutmang.</p>
      </aside>
    </div>
  </section>

  <section class="section"><div class="section-h"><h2>Xizmatlar</h2></div>
    <div class="grid">${tiles.map(t=>`<a class="card tile" href="#${t[0]}" data-go="${t[0]}"><span class="ic">${ico(t[1])}</span><span class="n">${t[3]}</span><h3>${t[2]}</h3><span class="muted small">${t[4]}</span></a>`).join("")}</div>
  </section>

  <section class="section"><div class="section-h"><h2>Mutaxassislik bo‘yicha qidiring</h2></div>
    <div class="grid xs">${["Terapevt","Kardiolog","Pediatr","Nevrolog","Stomatolog","Oftalmolog","Endokrinolog","Gastroenterolog"].map(s=>`<button class="card spec" type="button" data-docs="${s}"><span class="icon-sq" style="--h:${hash(s)%360}">${glyphSvg(GLK[s],28)}</span><b>${s}</b><span class="muted small">${DOCS.filter(d=>d.spec===s).length} shifokor</span></button>`).join("")}</div>
  </section>

  <section class="section"><h2>Qabulga yozilish uch qadamda</h2>
    <div class="steps">
      <div class="card"><h3>Shifokorni tanlang</h3><p class="muted small">Mutaxassislik, shahar va narx bo‘yicha saralang.</p></div>
      <div class="card"><h3>Hisobga kiring va vaqtni belgilang</h3><p class="muted small">Keyingi 7 ish kuni ichidan bo‘sh vaqtni tanlang.</p></div>
      <div class="card"><h3>Yozilishni kuzating</h3><p class="muted small">Yozilishlar “Yozilishlarim” bo‘limida turadi, kerak bo‘lsa bekor qilasiz.</p></div>
    </div>
  </section>

  <section class="section"><div class="section-h"><h2>Yuqori baholangan shifokorlar</h2><button class="btn alt sm" data-go="shifokorlar">Hammasi</button></div>
    <div class="grid">${top.map(docCard).join("")}</div>
  </section>

  <section class="section"><div class="card two" style="align-items:center;background:var(--soft);border-color:transparent">
    <div style="display:grid;gap:8px"><h2>Qaysi shifokorga borishni bilmayapsizmi?</h2><p class="muted">Belgilarni belgilang, tizim mos mutaxassislikni taklif qiladi. Shoshilinch holat belgilari bo‘lsa ogohlantiradi.</p></div>
    <div><button class="btn" data-go="tekshiruv">Simptomlarni tekshirish</button></div>
  </div></section>

  <section class="section"><div class="section-h"><h2>Foydali maqolalar</h2><button class="btn alt sm" data-go="maqolalar">Barcha maqolalar</button></div>
    <div class="grid">${ARTICLES.slice(0,3).map(artCard).join("")}</div>
  </section>`;
  $("#hs").addEventListener("submit",e=>{e.preventDefault();const v=$("#hq").value.trim();if(!v){$("#hq").focus();return;}S.q=v;navigate("qidiruv");render("qidiruv");});
  $$("[data-q]",el).forEach(b=>b.addEventListener("click",()=>{S.q=b.dataset.q;navigate("qidiruv");render("qidiruv");}));
  bindArticles(el);
};

/* ---------- doctors ---------- */
views.shifokorlar=el=>{
  el.innerHTML=`<section class="page-h"><h1>Shifokorlar</h1><p class="muted">Mutaxassis tanlang va qabulga onlayn yoziling.</p></section>
  <div class="filters">
    <label class="fld grow"><span>Qidirish</span><input id="dq" type="search" placeholder="Ism, mutaxassislik yoki shahar" value="${esc(S.dq)}"></label>
    <label class="fld"><span>Mutaxassislik</span><select id="ds">${opts(SPECS,S.ds,"Barchasi")}</select></label>
    <label class="fld"><span>Shahar</span><select id="dc">${opts(CITIES,S.dc,"Barchasi")}</select></label>
    <label class="fld"><span>Saralash</span><select id="dsort"><option value="rating">Reyting bo‘yicha</option><option value="price">Arzonroq avval</option><option value="exp">Tajriba bo‘yicha</option></select></label>
  </div><p class="muted small" id="dcount" aria-live="polite"></p><div class="grid" id="dlist"></div>`;
  $("#dsort").value=S.dsort;
  const upd=()=>{
    S.dq=$("#dq").value;S.ds=$("#ds").value;S.dc=$("#dc").value;S.dsort=$("#dsort").value;
    const n=norm(S.dq);
    let l=DOCS.filter(d=>(!S.ds||d.spec===S.ds)&&(!S.dc||d.city===S.dc)&&(!n||norm(d.name+" "+d.spec+" "+d.city).includes(n)));
    l.sort((a,b)=>S.dsort==="price"?a.price-b.price:S.dsort==="exp"?b.exp-a.exp:b.rating-a.rating);
    $("#dcount").textContent=l.length+" ta shifokor topildi";
    $("#dlist").innerHTML=l.length?l.map(docCard).join(""):`<div class="empty" style="grid-column:1/-1">Bu filtrlar bo‘yicha shifokor topilmadi. Filtrlarni o‘zgartirib ko‘ring.</div>`;
  };
  ["dq","ds","dc","dsort"].forEach(i=>$("#"+i).addEventListener("input",upd));
  upd();
};

/* ---------- medicines (ma'lumotnoma) ---------- */
views.dorilar=el=>{
  if(!MEDS.some(m=>m.id===S.med))S.med=MEDS[0].id;
  el.innerHTML=`<section class="page-h"><h1>Dorilar ma’lumotnomasi</h1><p class="muted">Dorining vazifasi, qo‘llashdagi asosiy ogohlantirishlar va analoglari. Narx va dorixona ma’lumoti bu yerda yo‘q.</p></section>
  <div class="filters"><label class="fld grow"><span>Dori qidirish</span><input id="pq" type="search" placeholder="Masalan, paratsetamol yoki antibiotik" value="${esc(S.pq)}"></label></div>
  <div class="chips" id="mchips" style="margin-bottom:14px"></div>
  <div id="mdetail"></div>`;
  const detail=m=>`<div class="card" style="display:grid;gap:12px;max-width:760px">
    <div class="art-box ph3" style="--h:${hash(m.id)%360};border-radius:14px">${medArt(m)}</div>
    <div class="foot-row"><h2>${esc(m.name)}</h2>${m.rx?'<span class="tag no">Retsept bilan</span>':'<span class="tag ok">Retseptsiz</span>'}</div>
    <div class="chips"><span class="chip">${esc(m.form)}</span><span class="chip">${esc(m.group)}</span></div>
    <p>${esc(m.info)}</p>
    ${m.an.length?`<div><div class="small muted" style="margin-bottom:6px">Analoglar</div><div class="chips">${m.an.map(a=>{const x=MEDS.find(y=>y.id===a);return x?`<button class="chip" type="button" data-m2="${esc(x.id)}">${esc(x.name)}</button>`:"";}).join("")}</div></div>`:""}
    <p class="note small">Dozani o‘zingiz belgilamang: yo‘riqnomaga yoki shifokor ko‘rsatmasiga amal qiling. Savolingiz bo‘lsa, “Murojaat” bo‘limida yozing yoki shifokorga yoziling.</p></div>`;
  const upd=()=>{
    S.pq=$("#pq").value;const n=norm(S.pq);
    const ml=MEDS.filter(m=>!n||norm(m.name+" "+m.group+" "+m.form).includes(n));
    if(ml.length&&!ml.some(m=>m.id===S.med))S.med=ml[0].id;
    $("#mchips").innerHTML=ml.length?ml.map(m=>`<button class="chip" type="button" data-m="${esc(m.id)}" aria-pressed="${m.id===S.med}">${esc(m.name)}</button>`).join(""):`<span class="muted">Bunday dori topilmadi.</span>`;
    $$("[data-m]",el).forEach(b=>b.addEventListener("click",()=>{S.med=b.dataset.m;upd();}));
    if(!ml.length){$("#mdetail").innerHTML="";return;}
    $("#mdetail").innerHTML=detail(MEDS.find(x=>x.id===S.med));
    $$("[data-m2]",el).forEach(b=>b.addEventListener("click",()=>{S.med=b.dataset.m2;S.pq="";$("#pq").value="";upd();}));
  };
  $("#pq").addEventListener("input",upd);upd();
};

/* ---------- tests ---------- */
views.tahlillar=el=>{
  el.innerHTML=`<section class="page-h"><h1>Tahlillar va diagnostika</h1><p class="muted">Tayyorgarlik qoidalari va taxminiy narxlar. Narxlar taxminiy.</p></section>
  <div class="filters"><label class="fld grow"><span>Qidirish</span><input id="xq" type="search" placeholder="Masalan, qon, UZI, EKG" value="${esc(S.xq)}"></label></div>
  <div class="grid" id="xlist"></div>
  <p class="note small" style="margin-top:14px">Tahlil natijalarini o‘zingiz sharhlamang. Natija bilan shifokorga murojaat qiling.</p>`;
  const upd=()=>{S.xq=$("#xq").value;const n=norm(S.xq);const l=TESTS.filter(t=>!n||norm(t.name).includes(n));
    $("#xlist").innerHTML=l.length?l.map(t=>`<article class="card" style="display:grid;gap:8px"><span class="icon-sq" style="--h:${hash(t.id)%360}">${testGlyph(t)}</span><h3>${esc(t.name)}</h3><p class="small"><b>Tayyorgarlik:</b> ${esc(t.prep)}</p><div class="foot-row"><span class="muted small">Natija: ${esc(t.time)}</span><span class="price">${money(t.price)}</span></div></article>`).join(""):`<div class="empty" style="grid-column:1/-1">Tahlil topilmadi.</div>`;};
  $("#xq").addEventListener("input",upd);upd();
};

/* ---------- diseases ---------- */
views.kasalliklar=el=>{
  el.innerHTML=`<section class="page-h"><h1>Kasalliklar ma’lumotnomasi</h1><p class="muted">Belgilari, profilaktikasi va qachon shifokorga borish kerakligi.</p></section>
  <div class="filters"><label class="fld grow"><span>Qidirish</span><input id="tq" type="search" placeholder="Kasallik yoki belgi (masalan, chanqash)" value="${esc(S.tq)}"></label></div>
  <div class="grid sm" id="tlist"></div>`;
  const upd=()=>{S.tq=$("#tq").value;const n=norm(S.tq);const l=DISEASES.filter(k=>!n||norm(k.name+" "+k.spec+" "+k.sym.join(" ")).includes(n));
    $("#tlist").innerHTML=l.length?l.map(k=>`<button class="card art media" data-dis="${esc(k.id)}"><div class="art-box ph3" style="--h:${hash(k.id)%360}">${glyphScene(k.spec)}</div><div class="bd"><span class="chip" style="width:max-content">${esc(k.spec)}</span><h3>${esc(k.name)}</h3><span class="muted small">${esc(k.about)}</span></div></button>`).join(""):`<div class="empty" style="grid-column:1/-1">Kasallik topilmadi.</div>`;
    $$("[data-dis]",el).forEach(b=>b.addEventListener("click",()=>openDisease(b.dataset.dis)));};
  $("#tq").addEventListener("input",upd);upd();
};

/* ---------- articles ---------- */
views.maqolalar=el=>{
  el.innerHTML=`<section class="page-h"><h1>Maqolalar</h1><p class="muted">Sog‘liq haqida sodda va foydali ma’lumotlar.</p></section>
  <div class="filters"><label class="fld grow"><span>Qidirish</span><input id="aq" type="search" placeholder="Mavzu bo‘yicha qidiring" value="${esc(S.aq)}"></label></div>
  <div class="grid" id="alist"></div>`;
  const upd=()=>{S.aq=$("#aq").value;const n=norm(S.aq);const l=ARTICLES.filter(a=>!n||norm(a.title+" "+a.tag+" "+a.body.join(" ")).includes(n));
    $("#alist").innerHTML=l.length?l.map(artCard).join(""):`<div class="empty" style="grid-column:1/-1">Maqola topilmadi.</div>`;bindArticles(el);};
  $("#aq").addEventListener("input",upd);upd();
};

/* ---------- check: symptoms + BMI ---------- */
views.tekshiruv=el=>{
  el.innerHTML=`<section class="page-h"><h1>Sog‘liqni tekshirish</h1><p class="muted">Bu vositalar tashxis qo‘ymaydi, faqat qaysi shifokorga borishni tanlashga yordam beradi.</p></section>
  <div class="two">
  <section class="card" style="display:grid;gap:14px"><h2>Simptom tekshiruvi</h2>
    <label class="check"><input type="checkbox" id="child" ${S.child?"checked":""}><span>Bemor 14 yoshgacha bola</span></label>
    <div class="symgrid" id="syms">${SYMS.map(s=>`<button type="button" class="chip" data-s="${s.id}" aria-pressed="${S.sym.includes(s.id)}">${esc(s.t)}</button>`).join("")}</div>
    <div id="symres" aria-live="polite"></div></section>
  <section class="card" style="display:grid;gap:12px"><h2>Tana vazn indeksi (BMI)</h2>
    <div class="form-grid"><label class="fld"><span>Bo‘y, sm</span><input id="bh" type="number" inputmode="decimal" min="100" max="230" placeholder="170"></label>
    <label class="fld"><span>Vazn, kg</span><input id="bw" type="number" inputmode="decimal" min="20" max="300" placeholder="68"></label></div>
    <div id="bres" class="muted small">Bo‘y va vaznni kiriting. Hisob 18 yoshdan oshgan kattalar uchun.</div></section></div>`;
  const redo=()=>{
    const sel=SYMS.filter(s=>S.sym.includes(s.id));const box=$("#symres");
    if(!sel.length){box.innerHTML='<p class="muted small">Sizni bezovta qilayotgan belgilarni belgilang.</p>';return;}
    const sc={};sel.forEach(s=>Object.entries(s.w).forEach(([k,v])=>{const key=(S.child&&k==="Terapevt")?"Pediatr":k;sc[key]=(sc[key]||0)+v;}));
    if(S.child&&!sc.Pediatr)sc.Pediatr=1;
    const arr=Object.entries(sc).sort((a,b)=>b[1]-a[1]).slice(0,3);const mx=arr[0][1];
    const red=sel.some(s=>s.red);
    box.innerHTML=(red?`<div class="alert" style="margin-bottom:12px"><span style="color:var(--danger)">${ico("warn")}</span><div><b>Ehtiyot bo‘ling</b><p class="small" style="margin-top:4px">Ko‘krak og‘rig‘i yoki nafas qisilishi birdan boshlansa yoki kuchli bo‘lsa, kutmasdan 103 ga qo‘ng‘iroq qiling.</p></div></div>`:"")+
      `<h3 style="margin-bottom:8px">Mos mutaxassislar</h3><div style="display:grid;gap:10px">${arr.map(([k,v])=>`<div><div class="foot-row"><b>${esc(k)}</b><button class="btn alt sm" data-docs="${esc(k)}">Shifokorlar</button></div><div class="bar" style="margin-top:6px"><i style="width:${Math.round(v/mx*100)}%"></i></div></div>`).join("")}</div>
      <p class="note small" style="margin-top:12px">Bu faqat yo‘naltirish. Belgilar kuchaysa yoki 2–3 kundan ortiq davom etsa shifokorga murojaat qiling.</p>`;
  };
  $$("[data-s]",el).forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.s;const i=S.sym.indexOf(id);if(i>=0)S.sym.splice(i,1);else S.sym.push(id);b.setAttribute("aria-pressed",String(i<0));redo();}));
  $("#child").addEventListener("change",e=>{S.child=e.target.checked;redo();});
  const bmi=()=>{
    const h=parseFloat($("#bh").value),w=parseFloat($("#bw").value),b=$("#bres");
    if(!(h>=100&&h<=230&&w>=20&&w<=300)){b.className="muted small";b.textContent="Bo‘y (100–230 sm) va vazn (20–300 kg) ni kiriting. Hisob 18 yoshdan oshgan kattalar uchun.";return;}
    const m=h/100,v=w/(m*m);
    const cat=v<18.5?["Vazn yetishmasligi","warn"]:v<25?["Me’yor","ok"]:v<30?["Ortiqcha vazn","warn"]:["Semizlik","no"];
    b.className="";b.innerHTML=`<div class="price" style="font-size:2rem">${v.toFixed(1)}</div><span class="tag ${cat[1]}">${cat[0]}</span><p class="small muted" style="margin-top:8px">Sizning bo‘yingiz uchun me’yordagi vazn taxminan ${(18.5*m*m).toFixed(0)}–${(24.9*m*m).toFixed(0)} kg. BMI mushak massasini hisobga olmaydi, shuning uchun natijani shifokor bilan muhokama qiling.</p>`;
  };
  $("#bh").addEventListener("input",bmi);$("#bw").addEventListener("input",bmi);
  redo();
};

/* ---------- umumiy yordamchilar (sana, telefon, xato bloki) ---------- */
const DAYN=["Yak","Dush","Sesh","Chor","Pay","Jum","Shan"];
const MONN=["yan","fev","mar","apr","may","iyn","iyl","avg","sen","okt","noy","dek"];
const dayLabel=iso=>{const [y,m,d]=iso.split("-").map(Number);return DAYN[new Date(Date.UTC(y,m-1,d)).getUTCDay()]+", "+d+" "+MONN[m-1];};
const fmtPhone=p=>/^\+998\d{9}$/.test(p)?p.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/,"$1 $2 $3 $4 $5"):p;
const TZ_FMT=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Tashkent",day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function fmtDT(iso){const o={};TZ_FMT.formatToParts(new Date(iso)).forEach(x=>{o[x.type]=x.value;});return o.day+" "+MONN[Number(o.month)-1]+", "+o.hour+":"+o.minute;}
const STAT={confirmed:["Tasdiqlangan","ok"],cancelled:["Bekor qilingan","no"],completed:["Qabul bo‘lgan","gray"]};
const TSTAT={open:["Javob kutilmoqda","warn"],answered:["Javob berilgan","ok"],closed:["Yopilgan","gray"]};
const errBox=(msg,id)=>`<div class="empty" role="alert">${esc(msg)}<br><br><button class="btn alt sm" type="button" id="${id}">Qayta urinish</button></div>`;
const loadingBox='<div class="empty" role="status">Yuklanmoqda...</div>';

/* ---------- hisob: kirish, ro'yxatdan o'tish ---------- */
async function refreshMe(){
  try{const r=await api("/api/auth/me");ME=r.user;}catch(e){/* tarmoq xatosida oldingi holat qoladi */}
  renderHeader();
}
function startPolling(){
  clearInterval(pollTimer);
  pollTimer=setInterval(()=>{if(ME&&document.visibilityState==="visible")refreshMe();},60000);
}
function authWall(el,title,text){
  el.innerHTML=`<section class="page-h"><h1>${esc(title)}</h1></section><div class="empty" style="padding:40px 16px"><p style="margin-bottom:14px">${esc(text)}</p><div class="chips" style="justify-content:center"><button class="btn" type="button" data-auth="login">Kirish</button><button class="btn alt" type="button" data-auth="register">Ro‘yxatdan o‘tish</button></div></div>`;
}
function openAuth(mode,after,notice){
  mode=mode==="register"?"register":"login";
  openModal("");
  let busy=false;
  const draw=()=>{
    const reg=mode==="register";
    $("#mBox").innerHTML=`<button class="icon-btn x" id="mClose" aria-label="Yopish">${ico("x")}</button>
    <div class="auth-h"><span class="auth-ic">${ico("lock")}</span><h2 id="mTitle">${reg?"Ro‘yxatdan o‘tish":"Hisobga kirish"}</h2>
    <p class="muted small">${reg?"Hisob yarating va shifokorga onlayn yoziling.":"Telefon raqamingiz va parolingizni kiriting."}</p></div>
    ${notice?`<p class="note small">${esc(notice)}</p>`:""}
    <div class="seg" role="group" aria-label="Kirish yoki ro‘yxatdan o‘tish"><button type="button" class="tab" data-m="login" aria-pressed="${!reg}">Kirish</button><button type="button" class="tab" data-m="register" aria-pressed="${reg}">Ro‘yxatdan o‘tish</button></div>
    <form id="af" novalidate class="auth-f">
      ${reg?`<label class="fld"><span>Ism-familiya</span><input id="an" autocomplete="name" maxlength="80" placeholder="Ism Familiya"></label>`:""}
      <label class="fld"><span>Telefon raqami</span><input id="ap" type="tel" autocomplete="${reg?"tel":"username"}" inputmode="tel" maxlength="20" placeholder="+998 90 000 00 00"></label>
      ${pwField("aw","Parol",reg?"new-password":"current-password")}
      ${reg?`<div class="hint">Kamida 8 belgi, harf va raqam bo‘lsin.</div>
      ${pwField("aw2","Parolni takrorlang","new-password")}
      <label class="check"><input type="checkbox" id="ac"><span>Ism va telefon raqamim yozilish va murojaatlarni yuritish uchun saqlanishiga roziman.</span></label>`:""}
      <div class="err" id="aerr" role="alert"></div>
      <button class="btn lg" type="submit" id="asub">${reg?"Ro‘yxatdan o‘tish":"Kirish"}</button>
    </form>`;
    $("#mClose").addEventListener("click",closeModal);
    $$(".seg .tab",$("#mBox")).forEach(t=>t.addEventListener("click",()=>{if(busy)return;mode=t.dataset.m;draw();}));
    $("#af").addEventListener("submit",submit);
    (reg?$("#an"):$("#ap")).focus();
  };
  async function submit(e){
    e.preventDefault();if(busy)return;
    const reg=mode==="register",err=$("#aerr");
    const name=reg?$("#an").value.trim():"",phone=$("#ap").value.trim(),pw=$("#aw").value;
    const fail=(m,id)=>{err.textContent=m;if(id)$("#"+id).focus();};
    if(reg&&name.length<3)return fail("Ism-familiyangizni kiriting.","an");
    if(phone.replace(/\D/g,"").length<9)return fail("Telefon raqamini to‘liq kiriting, masalan: +998 90 000 00 00.","ap");
    if(!pw)return fail("Parolni kiriting.","aw");
    if(reg){
      if(pw.length<8||!/\d/.test(pw)||!/[A-Za-zЀ-ӿА-яʻʼ]/.test(pw))return fail("Parol kamida 8 belgi bo‘lishi, harf va raqam qatnashishi kerak.","aw");
      if(pw!==$("#aw2").value)return fail("Parollar bir xil emas.","aw2");
      if(!$("#ac").checked)return fail("Davom etish uchun rozilik belgisini qo‘ying.","ac");
    }
    busy=true;const sub=$("#asub");sub.disabled=true;sub.textContent="Yuborilmoqda...";err.textContent="";
    try{
      const r=await api(reg?"/api/auth/register":"/api/auth/login",{method:"POST",body:reg?{name,phone,password:pw}:{phone,password:pw}});
      ME=r.user;renderHeader();startPolling();closeModal();
      if(after)after();else if(current==="yozilishlarim"||current==="murojaatlar")render(current);
    }catch(ex){
      busy=false;if(!$("#asub"))return;
      $("#asub").disabled=false;$("#asub").textContent=reg?"Ro‘yxatdan o‘tish":"Kirish";
      $("#aerr").textContent=ex.message;
      const f=ex.field==="phone"?"ap":ex.field==="name"?"an":ex.field==="password"?"aw":"";
      if(f&&$("#"+f))$("#"+f).focus();
    }
  }
  draw();
}
function openAccount(){
  openModal(`<h2 id="mTitle">Mening hisobim</h2>
  <div class="ok-box" style="background:var(--soft)"><b>${esc(ME.name)}</b><span>${esc(fmtPhone(ME.phone))}</span>${ME.role==="admin"?'<span class="tag ok" style="width:max-content">Administrator</span>':""}</div>
  ${ME.role==="admin"?'<a class="btn alt" href="/admin">Admin panelni ochish</a>':""}
  <details class="pw"><summary>Parolni o‘zgartirish</summary>
    <form id="pf" novalidate style="display:grid;gap:10px;margin-top:10px">
      ${pwField("pwc","Joriy parol","current-password")}
      ${pwField("pwn","Yangi parol","new-password")}
      ${pwField("pwn2","Yangi parolni takrorlang","new-password")}
      <div class="err" id="pwerr" role="alert"></div><div id="pwok" class="ok-text" role="status"></div>
      <button class="btn alt" type="submit" id="pwsub">Parolni saqlash</button>
    </form></details>
  <button class="btn danger" type="button" id="lo">Chiqish</button>`);
  $("#pf").addEventListener("submit",async e=>{
    e.preventDefault();
    const er=$("#pwerr"),ok=$("#pwok"),cur=$("#pwc").value,nx=$("#pwn").value;er.textContent="";ok.textContent="";
    if(!cur)return void(er.textContent="Joriy parolni kiriting.");
    if(nx.length<8||!/\d/.test(nx))return void(er.textContent="Yangi parol kamida 8 belgi bo‘lishi, harf va raqam qatnashishi kerak.");
    if(nx!==$("#pwn2").value)return void(er.textContent="Yangi parollar bir xil emas.");
    const b=$("#pwsub");b.disabled=true;
    try{await api("/api/auth/password",{method:"PUT",body:{current:cur,next:nx}});ok.textContent="Parol o‘zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi.";$("#pf").reset();}
    catch(ex){er.textContent=ex.message;}
    b.disabled=false;
  });
  $("#lo").addEventListener("click",async()=>{
    $("#lo").disabled=true;
    try{await api("/api/auth/logout",{method:"POST"});}catch(e){}
    ME=null;S.tk=null;S.tkNew=false;renderHeader();closeModal();
    if(current==="bosh")render("bosh");else navigate("bosh");
  });
}
$("#acctBtn").addEventListener("click",()=>{if(ME)openAccount();else openAuth("login",null);});

/* ---------- yozilish ---------- */
let bookSeq=0;
async function openBooking(id){
  const d=DOCS.find(x=>x.id===id);if(!d)return;
  if(!ME){openAuth("login",()=>openBooking(id),"Qabulga yozilish uchun hisobingizga kiring yoki ro‘yxatdan o‘ting.");return;}
  const mine=++bookSeq;
  openModal(`<div class="row" style="display:flex;gap:12px;align-items:center"><div class="art-box" style="--h:${hash(d.id)%360};width:68px;height:68px;border-radius:50%;flex:none">${portrait(d,"40 28 100 100")}</div><div><h2 id="mTitle" style="padding-right:0">${esc(d.name)}</h2><div class="muted small">${esc(d.spec)} · ${esc(d.city)}</div></div></div>
  <div id="bbody">${loadingBox}</div>`);
  const body=()=>(mine===bookSeq&&!$("#modal").hidden)?$("#bbody"):null;
  let av;
  try{av=await api("/api/doctors/"+encodeURIComponent(id)+"/availability?days=7");}
  catch(e){
    const b=body();if(!b)return;
    b.innerHTML=`<div class="alert" role="alert"><span style="color:var(--danger)">${ico("warn")}</span><div>${esc(e.message)}</div></div><button class="btn alt" type="button" id="bRetry">Qayta urinish</button>`;
    $("#bRetry").addEventListener("click",()=>{closeModal();openBooking(id);});
    return;
  }
  const b0=body();if(!b0)return;
  if(!av.days.length){b0.innerHTML='<div class="empty">Hozircha bo‘sh vaqt yo‘q. Keyinroq qayta urinib ko‘ring.</div>';return;}
  let date=(av.days.find(x=>x.slots.some(s=>s.free))||av.days[0]).date,time=null,busy=false;
  b0.innerHTML=`<form id="bf" novalidate style="display:grid;gap:14px">
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Kunni tanlang</div><div class="slots" id="bdays"></div></div>
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Vaqtni tanlang</div><div class="slots" id="btimes"></div></div>
    <div class="form-grid"><label class="fld"><span>Bemor ism-familiyasi</span><input id="bn" autocomplete="name" maxlength="80" value="${esc(ME.name)}"></label>
    <label class="fld"><span>Aloqa telefoni</span><input id="bp" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" value="${esc(fmtPhone(ME.phone))}"></label></div>
    <label class="fld"><span>Shikoyat (ixtiyoriy)</span><textarea id="bnote" maxlength="500" placeholder="Qisqacha yozing"></textarea></label>
    <div class="err" id="berr" role="alert"></div>
    <div class="foot-row"><span class="price">${money(d.price)}</span><button class="btn" type="submit" id="bsub">Yozilishni tasdiqlash</button></div>
  </form>`;
  const drawDays=()=>{
    $("#bdays").innerHTML=av.days.map(x=>`<button type="button" class="slot" data-d="${x.date}" aria-pressed="${x.date===date}">${dayLabel(x.date)}</button>`).join("");
    $$("[data-d]",$("#bdays")).forEach(bt=>bt.addEventListener("click",()=>{date=bt.dataset.d;time=null;drawDays();drawTimes();}));
  };
  const drawTimes=()=>{
    const day=av.days.find(x=>x.date===date);const free=day?day.slots.filter(s=>s.free):[];
    $("#btimes").innerHTML=free.length?free.map(s=>`<button type="button" class="slot" data-t="${s.time}" aria-pressed="${s.time===time}">${s.time}</button>`).join(""):'<span class="muted small">Bu kunda bo‘sh vaqt yo‘q. Boshqa kunni tanlang.</span>';
    $$("[data-t]",$("#btimes")).forEach(bt=>bt.addEventListener("click",()=>{time=bt.dataset.t;$("#berr").textContent="";drawTimes();}));
  };
  const refresh=async()=>{
    try{av=await api("/api/doctors/"+encodeURIComponent(id)+"/availability?days=7");}catch(e){return;}
    if(!body())return;
    if(!av.days.some(x=>x.date===date))date=(av.days[0]||{}).date;
    time=null;drawDays();drawTimes();
  };
  drawDays();drawTimes();
  $("#bf").addEventListener("submit",async e=>{
    e.preventDefault();if(busy)return;
    const err=$("#berr");
    const name=$("#bn").value.trim(),phone=$("#bp").value.trim();
    if(!time){err.textContent="Vaqtni tanlang.";return;}
    if(name.length<3){err.textContent="Bemor ism-familiyasini kiriting.";$("#bn").focus();return;}
    if(phone.replace(/\D/g,"").length<9){err.textContent="Telefon raqamini to‘liq kiriting, masalan: +998 90 000 00 00.";$("#bp").focus();return;}
    busy=true;const sub=$("#bsub");sub.disabled=true;sub.textContent="Yuborilmoqda...";err.textContent="";
    try{
      const r=await api("/api/appointments",{method:"POST",body:{doctorId:id,date,time,name,phone,note:$("#bnote").value.trim()}});
      const a=r.appointment;
      if(!body())return;
      $("#mBox").innerHTML=`<button class="icon-btn x" id="mClose" aria-label="Yopish">${ico("x")}</button><h2 id="mTitle">Yozilish tasdiqlandi</h2>
      <div class="ok-box"><span class="muted small">Yozilish kodi</span><span class="code">${esc(a.code)}</span><span><b>${esc(a.doctor.name)}</b>, ${esc(a.doctor.spec)}</span><span>${dayLabel(a.date)}, soat ${esc(a.time)}</span><span class="muted small">${esc(a.doctor.city)}</span></div>
      <p class="note small">Yozilishni “Yozilishlarim” bo‘limida ko‘rishingiz va bekor qilishingiz mumkin. Bu demo versiya: yozilish serverda saqlanadi, lekin haqiqiy shifokorga yuborilmaydi.</p>
      <div class="foot-row"><button class="btn alt" id="mOk">Yopish</button><button class="btn" id="mMy">Yozilishlarim</button></div>`;
      $("#mClose").addEventListener("click",closeModal);$("#mOk").addEventListener("click",closeModal);
      $("#mMy").addEventListener("click",()=>{closeModal();if(current==="yozilishlarim")render("yozilishlarim");else navigate("yozilishlarim");});
      $("#mMy").focus();
    }catch(ex){
      if(!body())return;
      if(ex.status===401){closeModal();openAuth("login",()=>openBooking(id),"Sessiya tugagan. Qayta kiring.");return;}
      busy=false;sub.disabled=false;sub.textContent="Yozilishni tasdiqlash";
      err.textContent=ex.message;
      if(ex.code==="slot_taken"||ex.code==="slot_past")refresh();
      else if(ex.field==="name")$("#bn").focus();
      else if(ex.field==="phone")$("#bp").focus();
    }
  });
}

views.yozilishlarim=async el=>{
  if(!ME){authWall(el,"Mening yozilishlarim","Yozilishlaringizni ko‘rish uchun hisobingizga kiring.");return;}
  el.innerHTML=`<section class="page-h"><h1>Mening yozilishlarim</h1></section><div id="mylist">${loadingBox}</div>`;
  let r;
  try{r=await api("/api/appointments/mine");}
  catch(e){
    if(!el.isConnected||current!=="yozilishlarim")return;
    if(e.status===401){render("yozilishlarim");return;}
    $("#mylist").innerHTML=errBox(e.message,"retryMy");$("#retryMy").addEventListener("click",()=>render("yozilishlarim"));return;
  }
  if(!el.isConnected||current!=="yozilishlarim")return;
  const list=r.appointments.slice().sort((a,b)=>(b.status==="confirmed")-(a.status==="confirmed")||(a.date+a.time).localeCompare(b.date+b.time));
  const box=$("#mylist");
  box.innerHTML=list.length?`<div class="grid">${list.map(a=>{const st=STAT[a.status]||STAT.confirmed;
    return `<article class="card" style="display:grid;gap:8px"><div class="foot-row"><span class="chip">${esc(a.code)}</span><span class="tag ${st[1]}">${st[0]}</span></div><h3>${esc(a.doctor.name)}</h3><div class="muted small">${esc(a.doctor.spec)} · ${esc(a.doctor.city)}</div>
    <div class="meta"><span>${ico("cal")}${dayLabel(a.date)}</span><span>${ico("clock")}${esc(a.time)}</span></div>
    <div class="small">${esc(a.name)} · ${esc(fmtPhone(a.phone))}</div><div class="err" data-err="${esc(a.code)}" role="alert"></div>
    <div class="foot-row"><span class="price">${money(a.doctor.price)}</span>${a.status==="confirmed"?`<button class="btn alt sm" data-cancel="${esc(a.code)}">Bekor qilish</button>`:""}</div></article>`;}).join("")}</div>`
  :`<div class="empty">Hozircha yozilish yo‘q.<br><br><button class="btn" data-go="shifokorlar">Shifokor tanlash</button></div>`;
  $$("[data-cancel]",box).forEach(b=>b.addEventListener("click",async()=>{
    const code=b.dataset.cancel;
    if(!b.dataset.sure){
      b.dataset.sure="1";b.textContent="Ha, bekor qilaman";b.classList.remove("alt");b.classList.add("danger");
      setTimeout(()=>{if(b.isConnected&&b.dataset.sure&&!b.disabled){delete b.dataset.sure;b.textContent="Bekor qilish";b.classList.add("alt");b.classList.remove("danger");}},4000);
      return;
    }
    b.disabled=true;b.textContent="Bekor qilinmoqda...";
    try{await api("/api/appointments/cancel",{method:"POST",body:{code}});render("yozilishlarim");}
    catch(ex){b.disabled=false;delete b.dataset.sure;b.textContent="Bekor qilish";b.classList.add("alt");b.classList.remove("danger");const er=$(`[data-err="${code}"]`,box);if(er)er.textContent=ex.message;}
  }));
};

/* ---------- murojaatlar ---------- */
const msgHtml=m=>`<div class="msg ${m.role}"><div class="msg-h">${m.role==="admin"?"MedHelp administratori":"Siz"} · ${fmtDT(m.createdAt)}</div><div class="msg-b">${esc(m.body)}</div></div>`;
const live=el=>el.isConnected&&current==="murojaatlar";

views.murojaatlar=el=>{
  if(!ME){authWall(el,"Murojaatlar","Murojaat yozish va administrator javobini ko‘rish uchun hisobingizga kiring.");return;}
  if(ME.role==="admin"){
    el.innerHTML=`<section class="page-h"><h1>Murojaatlar</h1></section><div class="empty">Siz administratorsiz. Murojaatlarga javob berish uchun admin panelni oching.<br><br><a class="btn" href="/admin">Admin panel</a></div>`;
    return;
  }
  if(S.tkNew)return ticketForm(el);
  if(S.tk)return ticketThread(el,S.tk);
  return ticketList(el);
};

async function ticketList(el){
  el.innerHTML=`<section class="page-h"><div class="foot-row"><h1>Murojaatlar</h1><button class="btn" type="button" id="tnew">Yangi murojaat</button></div><p class="muted">Savol yoki taklifingizni yozing. Administrator javobini shu yerda ko‘rasiz.</p></section><div id="tlist">${loadingBox}</div>`;
  $("#tnew").addEventListener("click",()=>{S.tkNew=true;render("murojaatlar");});
  let r;
  try{r=await api("/api/tickets");}
  catch(e){if(!live(el))return;$("#tlist").innerHTML=errBox(e.message,"tretry");$("#tretry").addEventListener("click",()=>render("murojaatlar"));return;}
  if(!live(el))return;
  const box=$("#tlist");
  box.innerHTML=r.tickets.length?`<div class="tlist">${r.tickets.map(t=>{const st=TSTAT[t.status];
    return `<button type="button" class="card ticket" data-t="${t.id}"><div class="foot-row"><b>${t.unread?'<span class="dot" title="Yangi javob"></span> ':""}${esc(t.subject)}</b><span class="tag ${st[1]}">${st[0]}</span></div>
    ${t.last?`<div class="muted small tprev">${t.last.role==="admin"?"Administrator: ":"Siz: "}${esc(t.last.body)}</div>`:""}<div class="muted small">${fmtDT(t.updatedAt)} · ${t.messageCount} ta xabar</div></button>`;}).join("")}</div>`
  :`<div class="empty">Hali murojaat yozmagansiz.<br><br><button class="btn" type="button" id="tnew2">Birinchi murojaatni yozish</button></div>`;
  $$("[data-t]",box).forEach(b=>b.addEventListener("click",()=>{S.tk=Number(b.dataset.t);render("murojaatlar");}));
  const n2=$("#tnew2");if(n2)n2.addEventListener("click",()=>{S.tkNew=true;render("murojaatlar");});
}

function ticketForm(el){
  el.innerHTML=`<section class="page-h"><button class="btn alt sm" type="button" id="tback" style="width:max-content">← Murojaatlar</button><h1>Yangi murojaat</h1><p class="muted">Administrator imkon qadar tez javob beradi. Shoshilinch holatda 103 ga qo‘ng‘iroq qiling.</p></section>
  <form id="tf" class="card" novalidate style="display:grid;gap:12px;max-width:720px">
    <label class="fld"><span>Mavzu</span><input id="ts" maxlength="120" placeholder="Masalan: yozilishni ko‘chirish bo‘yicha savol"></label>
    <label class="fld"><span>Xabar</span><textarea id="tb" maxlength="2000" style="min-height:140px" placeholder="Savolingizni batafsil yozing"></textarea></label>
    <div class="muted small" id="tcnt">0 / 2000</div>
    <div class="err" id="terr" role="alert"></div>
    <div class="foot-row"><span></span><button class="btn" type="submit" id="tsub">Yuborish</button></div>
  </form>`;
  $("#tback").addEventListener("click",()=>{S.tkNew=false;render("murojaatlar");});
  $("#tb").addEventListener("input",()=>{$("#tcnt").textContent=$("#tb").value.length+" / 2000";});
  $("#tf").addEventListener("submit",async e=>{
    e.preventDefault();
    const er=$("#terr"),subject=$("#ts").value.trim(),text=$("#tb").value.trim();er.textContent="";
    if(subject.length<3){er.textContent="Mavzuni kiriting (kamida 3 belgi).";$("#ts").focus();return;}
    if(text.length<5){er.textContent="Xabar kamida 5 belgi bo‘lishi kerak.";$("#tb").focus();return;}
    const b=$("#tsub");b.disabled=true;b.textContent="Yuborilmoqda...";
    try{
      const r=await api("/api/tickets",{method:"POST",body:{subject,body:text}});
      S.tkNew=false;S.tk=r.ticket.id;render("murojaatlar");
    }catch(ex){
      if(ex.status===401){render("murojaatlar");return;}
      b.disabled=false;b.textContent="Yuborish";er.textContent=ex.message;
    }
  });
}

async function ticketThread(el,id){
  el.innerHTML=loadingBox;
  let r;
  try{r=await api("/api/tickets/"+id);}
  catch(e){
    if(!live(el))return;
    if(e.status===404){S.tk=null;render("murojaatlar");return;}
    el.innerHTML=errBox(e.message,"tretry");$("#tretry").addEventListener("click",()=>render("murojaatlar"));return;
  }
  if(!live(el))return;
  refreshMe();
  const t=r.ticket;let count=r.messages.length,status=t.status;
  const tag=s=>`<span class="tag ${TSTAT[s][1]}" id="tstat">${TSTAT[s][0]}</span>`;
  el.innerHTML=`<section class="page-h"><button class="btn alt sm" type="button" id="tback" style="width:max-content">← Barcha murojaatlar</button><div class="foot-row"><h1>${esc(t.subject)}</h1>${tag(t.status)}</div></section>
  <div class="thread" id="msgs" aria-live="polite">${r.messages.map(msgHtml).join("")}</div>
  <form id="rf" class="card" novalidate style="display:grid;gap:10px;margin-top:14px;max-width:720px">
    ${t.status==="closed"?'<div class="note small">Murojaat yopilgan. Javob yozsangiz, u qayta ochilmaydi. Yangi savol uchun yangi murojaat yozing.</div>':""}
    <label class="fld"><span>Javobingiz</span><textarea id="rb" maxlength="2000" placeholder="Xabar yozing"></textarea></label>
    <div class="err" id="rerr" role="alert"></div>
    <div class="foot-row"><button class="btn alt sm" type="button" id="tnew3">Yangi murojaat</button><button class="btn" type="submit" id="rsub">Yuborish</button></div>
  </form>`;
  $("#tback").addEventListener("click",()=>{S.tk=null;render("murojaatlar");});
  $("#tnew3").addEventListener("click",()=>{S.tk=null;S.tkNew=true;render("murojaatlar");});
  $("#rf").addEventListener("submit",async e=>{
    e.preventDefault();
    const er=$("#rerr"),text=$("#rb").value.trim();er.textContent="";
    if(text.length<2){er.textContent="Xabar yozing.";$("#rb").focus();return;}
    const b=$("#rsub");b.disabled=true;b.textContent="Yuborilmoqda...";
    try{await api("/api/tickets/"+id+"/messages",{method:"POST",body:{body:text}});ticketThread(el,id);}
    catch(ex){
      if(ex.status===401){render("murojaatlar");return;}
      b.disabled=false;b.textContent="Yuborish";er.textContent=ex.message;
    }
  });
  // Yangi javob kelganini xabar yozayotgan matnga tegmasdan yangilab turamiz.
  viewTimer=setInterval(async()=>{
    if(document.visibilityState!=="visible"||!live(el)||!$("#msgs"))return;
    try{
      const x=await api("/api/tickets/"+id);
      if(!live(el)||!$("#msgs"))return;
      if(x.messages.length!==count||x.ticket.status!==status){
        count=x.messages.length;status=x.ticket.status;
        $("#msgs").innerHTML=x.messages.map(msgHtml).join("");
        $("#tstat").outerHTML=tag(status);
        refreshMe();
      }
    }catch(e){/* keyingi urinishda */}
  },15000);
}

/* ---------- start ---------- */
async function boot(){
  app.innerHTML=loadingBox;
  const me=refreshMe();
  try{await loadCatalog();}
  catch(e){
    app.innerHTML=`<div class="empty" role="alert">${esc(e.message)}<br><br><button class="btn" type="button" id="retryBoot">Qayta urinish</button></div>`;
    $("#retryBoot").addEventListener("click",boot);
    return;
  }
  await me;startPolling();
  render(location.hash.slice(1)||"bosh");
}
boot();
})();
