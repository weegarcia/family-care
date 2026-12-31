import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const SUPABASE_URL = "https://ytwaaghayvitoaxurkmu.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_LfAreVfAPuaJEg-v8saB5Q_nJBhT3hk";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let user = null;
let householdId = null;
let householdName = "";
let isSignup = false;
let tasks = [];
let appointments = [];
let members = [];
let canManageHousehold = false;
let familyPinUnlocked = false;
let familyPinState = null;
let inviteToken = new URLSearchParams(location.hash.slice(1)).get("invite");

const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove("hidden");
const hide = (id) => $(id).classList.add("hidden");
const msg = (id, text, success=false) => { $(id).textContent = text || ""; $(id).classList.toggle("success", success); };
const localDate = (d=new Date()) => { const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,"0"); const day=String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${day}`; };
const dateTime = (v) => v ? new Date(v).toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"}) : "";
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const categoryNames = {meal:"อาหาร",medication:"ยา",hygiene:"เช็ดตัว / สุขอนามัย",bathroom:"ช่วยเข้าห้องน้ำ",shopping:"ซื้อของ",cooking:"ทำอาหาร",hospital_call:"ติดต่อโรงพยาบาล",other:"อื่น ๆ"};

function setAuthMode() {
  $("auth-heading").textContent = isSignup ? "สร้างบัญชีครอบครัว" : "เข้าสู่ระบบ";
  $("auth-submit").textContent = isSignup ? "สมัครสมาชิก" : "เข้าสู่ระบบ";
  $("toggle-auth").textContent = isSignup ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครสมาชิก";
  $("password").autocomplete = isSignup ? "new-password" : "current-password";
}
$("toggle-auth").addEventListener("click",()=>{isSignup=!isSignup;setAuthMode();msg("auth-message","");});
$("auth-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const email=$("email").value.trim(); const password=$("password").value;
  $("auth-submit").disabled=true; msg("auth-message","กำลังดำเนินการ…");
  try {
    const result = isSignup ? await supabase.auth.signUp({email,password,options:{emailRedirectTo:"https://weegarcia.github.io/family-care/"}}) : await supabase.auth.signInWithPassword({email,password});
    if(result.error) throw result.error;
    if(isSignup && !result.data.session){msg("auth-message","สมัครสมาชิกแล้ว กรุณาเปิดอีเมลเพื่อยืนยันบัญชี จากนั้นกลับมาเข้าสู่ระบบ",true);return;}
    user=result.data.user; await boot();
  } catch(err){msg("auth-message",err.message || "เกิดข้อผิดพลาด");}
  finally{$("auth-submit").disabled=false;}
});

$("signout").addEventListener("click",async()=>{familyPinUnlocked=false;await supabase.auth.signOut();});
supabase.auth.onAuthStateChange((_event,session)=>{if(!session) familyPinUnlocked=false;user=session?.user||null; if(user && !inviteToken) boot(); else if(!user && !inviteToken) renderSignedOut();});

function renderSignedOut(){hide("app-view");hide("setup-view");show("auth-view");hide("signout");}
async function boot(){
  if(!user) return;
  hide("auth-view"); $("signout").classList.toggle("hidden",!!user.is_anonymous); $("user-email").textContent=user.email||"";
  const {data,error}=await supabase.from("household_members").select("household_id,role,households(id,name)").eq("user_id",user.id).limit(1).maybeSingle();
  if(error){show("setup-view");msg("setup-message","โหลดข้อมูลครอบครัวไม่สำเร็จ: "+error.message);return;}
  if(!data){hide("app-view");show("setup-view");return;}
  householdId=data.household_id; householdName=data.households?.name||"ครอบครัว";
  if(user.is_anonymous && !familyPinUnlocked){
    const pinResult=await supabase.rpc("get_my_family_pin_state");
    if(pinResult.error || !pinResult.data?.has_profile){hide("app-view");show("invite-view");msg("invite-message-status","ยังไม่พบโปรไฟล์ที่ผูกกับบัญชีนี้ กรุณาเปิดลิงก์คำเชิญอีกครั้ง");return;}
    familyPinState=pinResult.data;
    hide("app-view");hide("auth-view");hide("invite-view");hide("setup-view");show("pin-view");hide("signout");
    $("pin-profile-name").textContent=familyPinState.display_name;
    const avatarMap={heart:"♡",flower:"🌷",sun:"☀️",star:"⭐",cat:"🐱",dog:"🐶",person:"☺"};
    $("pin-profile-avatar").textContent=avatarMap[familyPinState.avatar_key]||"☺";
    $("pin-heading").textContent=familyPinState.has_pin?"ใส่ PIN เพื่อเข้าใช้งาน":"ตั้ง PIN 6 หลัก";
    $("pin-confirm-wrap").classList.toggle("hidden",familyPinState.has_pin);
    $("pin-submit").textContent=familyPinState.has_pin?"เข้าใช้งาน":"ตั้ง PIN";
    return;
  }
  canManageHousehold=data.role==="owner";
  $("invite-panel").classList.toggle("hidden",!canManageHousehold);
  $("household-title").textContent=householdName;
  hide("setup-view");show("app-view");
  await refreshAll();
}
$("household-form").addEventListener("submit",async(e)=>{
  e.preventDefault();
  const name=$("household-name").value.trim();
  if(!name){msg("setup-message","ใส่ชื่อครอบครัวก่อนนะ");return;}
  if([...name].length>100){msg("setup-message","ชื่อครอบครัวยาวได้ไม่เกิน 100 ตัวอักษร");return;}

  const submit=e.submitter || $("household-form").querySelector('button[type="submit"]');
  if(submit) submit.disabled=true;
  msg("setup-message","กำลังตรวจสอบบัญชีและสร้างพื้นที่…");
  try {
    let {data:sessionData,error:sessionError}=await supabase.auth.getSession();
    if(sessionError) throw sessionError;
    let session=sessionData.session;
    if(!session){
      msg("setup-message","เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้งก่อนสร้างพื้นที่");
      return;
    }
    if(session.expires_at && session.expires_at*1000<Date.now()+60000){
      const refreshed=await supabase.auth.refreshSession();
      if(refreshed.error) throw refreshed.error;
      session=refreshed.data.session;
    }
    if(!session){
      msg("setup-message","เข้าสู่ระบบอีกครั้งก่อนนะ แล้วค่อยสร้างพื้นที่ครอบครัว");
      return;
    }
    const verified=await supabase.auth.getUser();
    if(verified.error) throw verified.error;
    if(!verified.data.user || verified.data.user.id!==session.user.id){
      msg("setup-message","ยืนยันบัญชีไม่สำเร็จ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่");
      return;
    }
    user=verified.data.user;
    const {data,error}=await supabase.rpc("create_household",{p_name:name});
    if(error) throw error;
    householdId=data;
    householdName=name;
    $("household-name").value="";
    await boot();
  } catch(err) {
    msg("setup-message","สร้างพื้นที่ไม่สำเร็จ: "+(err.message||"กรุณาลองเข้าสู่ระบบใหม่"));
  } finally {
    if(submit) submit.disabled=false;
  }
});

document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));
  document.querySelectorAll(".tab-panel").forEach(x=>x.classList.add("hidden"));
  show("tab-"+btn.dataset.tab);
}));

$("invite-form").addEventListener("submit",async(e)=>{
  e.preventDefault();
  if(!canManageHousehold){msg("invite-message","ไม่สามารถสร้างคำเชิญได้");return;}
  const name=$("invite-name").value.trim(), avatar=$("invite-avatar").value;
  if(!name){msg("invite-message","ใส่ชื่อก่อนนะ");return;}
  const button=e.submitter||$("invite-form").querySelector('button[type="submit"]');
  button.disabled=true; msg("invite-message","กำลังสร้างลิงก์เชิญ…");
  try{
    const {data,error}=await supabase.rpc("create_family_invite",{p_household_id:householdId,p_display_name:name,p_avatar_key:avatar});
    if(error) throw error;
    const url=new URL(location.href); url.hash="invite="+encodeURIComponent(data.token);
    $("invite-url").value=url.toString(); show("invite-result");
    $("invite-name").value="";
    msg("invite-message","สร้างลิงก์แล้ว · ใช้ได้ 7 วันและรับได้ครั้งเดียว",true);
    await loadMembers();
  }catch(err){msg("invite-message",err.message||"สร้างคำเชิญไม่สำเร็จ");}
  finally{button.disabled=false;}
});
$("copy-invite").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText($("invite-url").value);msg("invite-message","คัดลอกลิงก์แล้ว",true);}
  catch{msg("invite-message","คัดลอกไม่สำเร็จ กรุณาคัดลอกลิงก์ด้วยตัวเอง");}
});
async function acceptInvitation(){
  hide("auth-view"); hide("setup-view"); show("invite-view");
  msg("invite-message-status","กำลังเตรียมคำเชิญ…");
  try{
    let session=(await supabase.auth.getSession()).data.session;
    if(!session){
      const signed=await supabase.auth.signInAnonymously();
      if(signed.error) throw new Error("ยังไม่สามารถเข้าใช้โดยไม่ใช้อีเมลได้ กรุณาตรวจสอบการเปิด anonymous sign-in ในระบบ");
      session=signed.data.session;
    }
    user=session.user;
    const {error}=await supabase.rpc("claim_family_invite",{p_token:inviteToken});
    if(error) throw error;
    inviteToken=null;
    history.replaceState({},document.title,location.pathname+location.search);
    msg("invite-message-status","เข้าร่วมบ้านเรียบร้อยแล้ว",true);
    await boot();
  }catch(err){msg("invite-message-status",err.message||"รับคำเชิญไม่สำเร็จ");}
}

$("pin-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const pin=$("family-pin").value;
  if(!/^[0-9]{6}$/.test(pin)){msg("pin-message","ใส่ตัวเลข 6 หลักนะ");return;}
  $("pin-submit").disabled=true; msg("pin-message",familyPinState?.has_pin?"กำลังตรวจสอบ…":"กำลังตั้ง PIN…");
  try{
    if(familyPinState?.has_pin){const {data,error}=await supabase.rpc("verify_my_family_pin",{p_pin:pin});if(error)throw error;if(!data?.ok){msg("pin-message",data?.locked_until?"ลองใหม่ได้อีกครั้งใน 15 นาที":`PIN ไม่ถูกต้อง เหลือโอกาสประมาณ ${data?.remaining_attempts??0} ครั้ง`);return;}}
    else{if(pin!==$("family-pin-confirm").value){msg("pin-message","PIN ทั้งสองช่องยังไม่ตรงกัน");return;}const {error}=await supabase.rpc("set_my_family_pin",{p_pin:pin});if(error)throw error;familyPinState.has_pin=true;}
    familyPinUnlocked=true; $("pin-form").reset(); hide("pin-view"); await boot();
  }catch(err){msg("pin-message",err.message||"ทำรายการไม่สำเร็จ");}
  finally{$("pin-submit").disabled=false;}
});

async function refreshAll(){await Promise.all([loadTasks(),loadAppointments(),loadMedicines(),loadMembers()]); renderToday();}

async function loadMembers(){
  const {data,error}=await supabase.from("family_profiles").select("id,display_name,avatar_key,auth_user_id,created_at").eq("household_id",householdId).order("created_at",{ascending:true});
  if(error){$("home-members").innerHTML='<p class="empty">โหลดรายชื่อสมาชิกไม่สำเร็จ ลองใหม่อีกครั้งนะ</p>';return;}
  members=data||[];
  $("member-total").textContent=members.length;
  const avatars={heart:"♡",flower:"🌷",sun:"☀️",star:"⭐",cat:"🐱",dog:"🐶",person:"☺"};
  $("home-members").innerHTML=members.length?members.map(m=>'<div class="member-row"><span class="member-avatar" aria-hidden="true">'+(avatars[m.avatar_key]||"☺")+'</span><span><strong>'+esc(m.display_name)+'</strong></span></div>').join(""):'<p class="empty">ยังไม่มีสมาชิกในพื้นที่นี้</p>';
}
function renderHome(){
  $("home-date").textContent=new Date().toLocaleDateString("th-TH",{dateStyle:"long"});
  $("home-task-total").textContent=tasks.length;
  $("home-appointment-total").textContent=appointments.length;
  const pending=tasks.filter(t=>t.todayLog?.status!=="done").length;
  const parts=[];
  parts.push('<div class="list-item"><div><strong>งานดูแลวันนี้</strong><small>'+(pending?("ยังมีงานที่ต้องดูแล "+pending+" รายการ"):"ไม่มีงานค้างจากรายการที่บันทึกไว้")+'</small></div></div>');
  parts.push('<div class="list-item"><div><strong>นัดโรงพยาบาล</strong><small>'+(appointments.length?("มีนัดที่กำลังจะถึง "+appointments.length+" รายการ"):"ยังไม่มีนัดที่กำลังจะถึง")+'</small></div></div>');
  $("home-highlights").innerHTML=parts.join("");
}
document.querySelectorAll("[data-open-tab]").forEach(btn=>btn.addEventListener("click",()=>{
  const target=btn.dataset.openTab;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.tab===target));
  document.querySelectorAll(".tab-panel").forEach(x=>x.classList.add("hidden"));
  show("tab-"+target);
}));
async function loadTasks(){
  const {data,error}=await supabase.from("care_tasks").select("*").eq("household_id",householdId).eq("is_active",true).order("scheduled_time",{ascending:true,nullsFirst:false});
  if(error){msg("task-message",error.message);return;} tasks=data||[];
  const {data:logs}=await supabase.from("care_task_logs").select("*").eq("household_id",householdId).eq("task_date",localDate()).order("recorded_at",{ascending:false});
  const latest={}; for(const l of (logs||[])) if(!latest[l.task_id]) latest[l.task_id]=l;
  tasks=tasks.map(t=>({...t,todayLog:latest[t.id]}));
  $("task-list").innerHTML=tasks.length?tasks.map(taskHtml).join(""):'<p class="empty">ยังไม่มีงาน กดเพิ่มงานที่ครอบครัวต้องการใช้จริงได้เลย</p>';
  $("today-tasks").innerHTML=tasks.length?tasks.map(taskHtml).join(""):'<p class="empty">ยังไม่มีงานที่บันทึกไว้</p>';
  document.querySelectorAll("[data-done]").forEach(b=>b.addEventListener("click",()=>logTask(b.dataset.done,"done")));
  document.querySelectorAll("[data-pending]").forEach(b=>b.addEventListener("click",()=>logTask(b.dataset.pending,"pending")));
}
function taskHtml(t){
  const status=t.todayLog?.status==="done"?"ทำแล้ว":t.todayLog?.status==="postponed"?"เลื่อน":t.todayLog?.status==="uncertain"?"ไม่แน่ใจ":"ยังไม่บันทึก";
  const time=t.scheduled_time?String(t.scheduled_time).slice(0,5):"ไม่กำหนดเวลา";
  return `<div class="list-item"><div><strong>${esc(t.title)}</strong><small>${esc(categoryNames[t.category]||t.category)} · ${time} · ${status}${t.details?" · "+esc(t.details):""}</small></div><div>${t.todayLog?.status==="done"?'<button class="mini-button" disabled>เสร็จแล้ว</button>':`<button class="mini-button" data-done="${t.id}">บันทึกว่าทำแล้ว</button>`}</div></div>`;
}
async function logTask(id,status){
  const {error}=await supabase.from("care_task_logs").insert({household_id:householdId,task_id:id,task_date:localDate(),status,completed_by:status==="done"?user.id:null,recorded_by:user.id});
  if(error){alert("บันทึกไม่สำเร็จ: "+error.message);return;} await loadTasks(); renderToday();
}
$("task-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const payload={household_id:householdId,title:$("task-title").value.trim(),category:$("task-category").value,scheduled_time:$("task-time").value||null,details:$("task-details").value.trim()||null,created_by:user.id};
  const {error}=await supabase.from("care_tasks").insert(payload); if(error){msg("task-message",error.message);return;}
  e.target.reset();msg("task-message","เพิ่มงานแล้ว",true);await loadTasks();renderToday();
});

async function loadAppointments(){
  const {data,error}=await supabase.from("appointments").select("*").eq("household_id",householdId).eq("status","scheduled").order("appointment_at",{ascending:true});
  if(error){msg("appointment-message",error.message);return;} appointments=data||[];
  const html=appointments.length?appointments.map(a=>`<div class="list-item"><div><strong>${esc(a.hospital_name||"นัดโรงพยาบาล")}</strong><small>${dateTime(a.appointment_at)} · ${esc(a.department||"ไม่ระบุแผนก")}${a.details?" · "+esc(a.details):""}</small></div></div>`).join(""):'<p class="empty">ยังไม่มีนัด</p>';
  $("appointment-list").innerHTML=html;$("upcoming-appointments").innerHTML=html;
}
$("appointment-form").addEventListener("submit",async(e)=>{
  e.preventDefault();const payload={household_id:householdId,hospital_name:$("appt-hospital").value.trim()||null,department:$("appt-department").value.trim()||null,appointment_at:new Date($("appt-date").value).toISOString(),details:$("appt-details").value.trim()||null,created_by:user.id};
  const {error}=await supabase.from("appointments").insert(payload);if(error){msg("appointment-message",error.message);return;}
  e.target.reset();msg("appointment-message","บันทึกนัดแล้ว",true);await loadAppointments();renderToday();
});
async function loadMedicines(){
  const {data,error}=await supabase.from("medications").select("*").eq("household_id",householdId).order("created_at",{ascending:false});
  if(error){msg("medicine-message",error.message);return;}
  $("medicine-list").innerHTML=(data||[]).length?data.map(m=>`<div class="list-item"><div><strong>${esc(m.thai_name||m.english_name||"ยังไม่ระบุชื่อยา")}</strong><small>${esc(m.english_name||"")} ${m.generic_name?"· "+esc(m.generic_name):""}<br>${esc(m.strength_and_form||"")} · สถานะ: ${m.verification_status==="verified"?"ตรวจสอบแล้ว":m.verification_status==="needs_review"?"ต้องตรวจทาน":"รอตรวจสอบ"}<br>${esc(m.directions||"ยังไม่มีวิธีใช้ที่ยืนยัน")}</small></div></div>`).join(""):'<p class="empty">ยังไม่มีข้อมูลยา เพิ่มเฉพาะข้อมูลที่ตรวจสอบจากฉลากหรือผู้เชี่ยวชาญแล้ว</p>';
}
$("medicine-form").addEventListener("submit",async(e)=>{
  e.preventDefault();const payload={household_id:householdId,thai_name:$("med-thai").value.trim()||null,english_name:$("med-english").value.trim()||null,generic_name:$("med-generic").value.trim()||null,strength_and_form:$("med-strength").value.trim()||null,directions:$("med-directions").value.trim()||null,special_warnings:$("med-warnings").value.trim()||null,source_type:$("med-source").value,verification_status:$("med-verified").value,created_by:user.id};
  if(!payload.thai_name&&!payload.english_name&&!payload.generic_name){msg("medicine-message","กรุณาระบุชื่อยาอย่างน้อยหนึ่งช่อง");return;}
  const {error}=await supabase.from("medications").insert(payload);if(error){msg("medicine-message",error.message);return;}
  e.target.reset();msg("medicine-message","บันทึกข้อมูลยาแล้ว",true);await loadMedicines();
});
function renderToday(){
  $("today-date").textContent=new Date().toLocaleDateString("th-TH",{dateStyle:"long"});
  $("task-total").textContent=tasks.length;
  $("task-done").textContent=tasks.filter(t=>t.todayLog?.status==="done").length;
  $("appointment-total").textContent=appointments.length;
  renderHome();
}
supabase.auth.getSession().then(({data})=>{user=data.session?.user||null;if(inviteToken){acceptInvitation();return;}if(user)boot();else renderSignedOut();});
