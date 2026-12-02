(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const AST={confirmed:["Tasdiqlangan","ok"],cancelled:["Bekor qilingan","no"],completed:["Qabul bo‘lgan","gray"]};
const TST={open:["Ochiq","warn"],answered:["Javob berilgan","ok"],closed:["Yopilgan","gray"]};
const fmt=iso=>{try{return new Date(iso.replace(" ","T")+(/[zZ]|[+-]\d\d:?\d\d$/.test(iso)?"":"Z")).toLocaleString("uz-UZ",{timeZone:"Asia/Tashkent",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}catch(e){return iso||"";}};
let tab="tickets",sel=null,filter="",timer=null;

async function call(path,opts){
  opts=opts||{};
  let res;
  try{res=await fetch(path,{method:opts.method||"GET",credentials:"same-origin",headers:opts.body?{"Content-Type":"application/json"}:{},body:opts.body?JSON.stringify(opts.body):undefined});}
  catch(e){const x=new Error("Server bilan aloqa yo‘q.");x.status=0;throw x;}
  let data=null;try{data=await res.json();}catch(e){}
  if(!res.ok){const x=new Error(data&&data.error?data.error.message:"Xatolik ("+res.status+")");x.status=res.status;throw x;}
  return data;
}
function show(user){
  const on=!!user;
  $("#login").hidden=on;$("#panel").hidden=!on;$("#logout").hidden=!on;$("#who").textContent=on?user.name:"";
  if(timer){clearInterval(timer);timer=null;}
  if(on){loadStats();render();timer=setInterval(()=>{loadStats();if(tab==="tickets")refreshList(true);},20000);}
}
function authFail(e){if(e.status===401||e.status===403){show(null);$("#lerr").textContent=e.status===403?"Bu hisob administrator emas.":"Seans tugadi. Qayta kiring.";return true;}return false;}

async function loadStats(){
  try{
    const s=await call("/api/admin/stats");
    const c=(n,l)=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`;
    $("#stats").innerHTML=c(s.unreadTickets,"O‘qilmagan murojaat")+c(s.tickets.open,"Ochiq murojaat")+c(s.todayConfirmed,"Bugungi yozilish")+c(s.upcomingConfirmed,"Kutilayotgan yozilish")+c(s.users,"Foydalanuvchi");
    $("#tbadge").textContent=s.unreadTickets?`(${s.unreadTickets})`:"";
  }catch(e){authFail(e);}
}

document.addEventListener("click",e=>{
  const t=e.target.closest("[data-tab]");
  if(t){tab=t.dataset.tab;sel=null;document.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-selected",b===t?"true":"false"));render();}
});
function render(){({tickets:viewTickets,appts:viewAppts,users:viewUsers})[tab]();}

/* ---- murojaatlar ---- */
function viewTickets(){
  $("#pane").innerHTML=`<div class="bar-row"><label class="fld"><span>Holat</span><select id="tf"><option value="">Barchasi</option><option value="open">Ochiq</option><option value="answered">Javob berilgan</option><option value="closed">Yopilgan</option></select></label></div>
  <div class="inbox"><div class="tlist" id="tl"></div><div id="td" class="card"><p class="muted">Murojaatni tanlang.</p></div></div>`;
  $("#tf").value=filter;
  $("#tf").onchange=e=>{filter=e.target.value;refreshList();};
  refreshList();
}
async function refreshList(quiet){
  const box=$("#tl");if(!box)return;
  try{
    const {tickets}=await call("/api/admin/tickets"+(filter?"?status="+encodeURIComponent(filter):""));
    if(!$("#tl"))return;
    box.innerHTML=tickets.length?tickets.map(t=>`<button type="button" class="card ticket${sel===t.id?" sel":""}" data-tid="${t.id}">
      <b>${t.unread?'<span class="dot" title="Yangi"></span>':""}${esc(t.subject)}</b>
      <span class="small muted">${esc(t.user.name)} · ${esc(t.user.phone)}</span>
      <span class="tag ${TST[t.status][1]}">${TST[t.status][0]}</span>
      ${t.last?`<span class="muted small tprev">${esc(t.last.body)}</span>`:""}
      <span class="small muted">${fmt(t.updatedAt)}</span></button>`).join(""):`<div class="empty">Murojaatlar yo‘q.</div>`;
    box.querySelectorAll("[data-tid]").forEach(b=>b.onclick=()=>openTicket(+b.dataset.tid));
    if(sel&&!quiet)openTicket(sel,true);
  }catch(e){if(!authFail(e)&&!quiet)box.innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}
async function openTicket(id,keepDraft){
  sel=id;
  const pane=$("#td");if(!pane)return;
  document.querySelectorAll("[data-tid]").forEach(b=>b.classList.toggle("sel",+b.dataset.tid===id));
  const draft=keepDraft&&$("#rtxt")?$("#rtxt").value:"";
  try{
    const {ticket:t,messages}=await call("/api/admin/tickets/"+id);
    pane.innerHTML=`<div style="display:grid;gap:12px">
      <div><h2 style="font-size:1.15rem">${esc(t.subject)}</h2>
      <p class="small muted">${esc(t.user.name)} · ${esc(t.user.phone)} · <span class="tag ${TST[t.status][1]}">${TST[t.status][0]}</span></p></div>
      <div class="thread">${messages.map(m=>`<div class="msg ${m.role}"><div class="msg-h">${esc(m.author)} · ${fmt(m.createdAt)}</div><div class="msg-b">${esc(m.body)}</div></div>`).join("")}</div>
      <form id="rf" style="display:grid;gap:8px">
        <label class="fld"><span>Javobingiz</span><textarea id="rtxt" rows="4" maxlength="2000" required ${t.status==="closed"?"":""}></textarea></label>
        <div class="err" id="rerr" role="alert"></div>
        <div class="row-actions">
          <button class="btn" type="submit">Javob yuborish</button>
          <button class="btn alt" type="button" id="rclose">Javob berib yopish</button>
          <button class="btn alt" type="button" id="rtoggle">${t.status==="closed"?"Qayta ochish":"Yopish"}</button>
        </div>
      </form></div>`;
    $("#rtxt").value=draft;
    const th=pane.querySelector(".thread");th.scrollTop=th.scrollHeight;
    const send=async close=>{
      const body=$("#rtxt").value.trim();
      if(body.length<2){$("#rerr").textContent="Javob matnini kiriting.";return;}
      try{await call("/api/admin/tickets/"+id+"/reply",{method:"POST",body:{body,close:!!close}});sel=id;await openTicket(id);loadStats();refreshList(true);}
      catch(e){if(!authFail(e))$("#rerr").textContent=e.message;}
    };
    $("#rf").onsubmit=e=>{e.preventDefault();send(false);};
    $("#rclose").onclick=()=>send(true);
    $("#rtoggle").onclick=async()=>{
      try{await call("/api/admin/tickets/"+id+"/status",{method:"POST",body:{status:t.status==="closed"?"open":"closed"}});await openTicket(id);loadStats();refreshList(true);}
      catch(e){if(!authFail(e))$("#rerr").textContent=e.message;}
    };
    loadStats();
  }catch(e){if(!authFail(e))pane.innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}

/* ---- yozilishlar ---- */
let af={date:"",status:""};
function viewAppts(){
  $("#pane").innerHTML=`<div class="bar-row">
    <label class="fld"><span>Sana</span><input id="fdate" type="date" value="${esc(af.date)}"></label>
    <label class="fld"><span>Holat</span><select id="fstatus"><option value="">Barchasi</option><option value="confirmed">Tasdiqlangan</option><option value="completed">Qabul bo‘lgan</option><option value="cancelled">Bekor qilingan</option></select></label>
    <button class="btn alt" id="fclear" type="button">Tozalash</button></div>
    <div id="al"></div>`;
  $("#fstatus").value=af.status;
  $("#fdate").onchange=e=>{af.date=e.target.value;loadAppts();};
  $("#fstatus").onchange=e=>{af.status=e.target.value;loadAppts();};
  $("#fclear").onclick=()=>{af={date:"",status:""};viewAppts();};
  loadAppts();
}
async function loadAppts(){
  const box=$("#al");if(!box)return;
  const p=new URLSearchParams();if(af.date)p.set("date",af.date);if(af.status)p.set("status",af.status);
  try{
    const {appointments:a}=await call("/api/admin/appointments"+(p.toString()?"?"+p:""));
    box.innerHTML=a.length?`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sana</th><th>Shifokor</th><th>Bemor</th><th>Hisob</th><th>Holat</th><th></th></tr></thead><tbody>${a.map(r=>`<tr>
      <td>${esc(r.date)}<span class="small muted">${esc(r.time)}</span></td>
      <td>${esc(r.doctor.name)}<span class="small muted">${esc(r.doctor.spec)}</span></td>
      <td>${esc(r.name)}<span class="small muted">${esc(r.phone)}</span>${r.note?`<span class="small muted">${esc(r.note)}</span>`:""}</td>
      <td>${r.user?esc(r.user.name):'<span class="muted small">—</span>'}</td>
      <td><span class="tag ${AST[r.status][1]}">${AST[r.status][0]}</span><span class="small muted">${esc(r.code)}</span></td>
      <td><div class="row-actions">${r.status==="confirmed"?`<button class="btn sm" data-st="completed" data-code="${esc(r.code)}" type="button">Qabul bo‘ldi</button><button class="btn alt sm" data-st="cancelled" data-code="${esc(r.code)}" type="button">Bekor</button>`:""}</div></td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">Yozilishlar topilmadi.</div>`;
    box.querySelectorAll("[data-st]").forEach(b=>b.onclick=async()=>{
      try{await call("/api/admin/appointments/status",{method:"POST",body:{code:b.dataset.code,status:b.dataset.st}});loadAppts();loadStats();}
      catch(e){if(!authFail(e))alert(e.message);}
    });
  }catch(e){if(!authFail(e))box.innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}

/* ---- foydalanuvchilar ---- */
async function viewUsers(){
  const pane=$("#pane");pane.innerHTML=`<div class="muted">Yuklanmoqda…</div>`;
  try{
    const {users}=await call("/api/admin/users");
    pane.innerHTML=`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ism</th><th>Telefon</th><th>Rol</th><th>Yozilish</th><th>Murojaat</th><th>Ro‘yxatdan o‘tgan</th></tr></thead><tbody>${users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.phone)}</td><td><span class="tag ${u.role==="admin"?"warn":"gray"}">${u.role==="admin"?"Admin":"Foydalanuvchi"}</span></td><td>${u.appointments}</td><td>${u.tickets}</td><td>${fmt(u.createdAt)}</td></tr>`).join("")}</tbody></table></div>`;
  }catch(e){if(!authFail(e))pane.innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}

/* ---- kirish ---- */
$("#lf").addEventListener("submit",async e=>{
  e.preventDefault();$("#lerr").textContent="";
  try{
    const {user}=await call("/api/auth/login",{method:"POST",body:{phone:$("#lph").value,password:$("#lpw").value}});
    if(user.role!=="admin"){await call("/api/auth/logout",{method:"POST"});$("#lerr").textContent="Bu hisob administrator emas.";return;}
    $("#lpw").value="";show(user);
  }catch(err){$("#lerr").textContent=err.message;}
});
$("#logout").addEventListener("click",async()=>{try{await call("/api/auth/logout",{method:"POST"});}catch(e){}show(null);});
(async()=>{try{const {user}=await call("/api/auth/me");show(user&&user.role==="admin"?user:null);}catch(e){show(null);}})();
})();
