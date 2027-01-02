import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const SUPABASE_URL = "https://ytwaaghayvitoaxurkmu.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_LfAreVfAPuaJEg-v8saB5Q_nJBhT3hk";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
// Set this to the public VAPID key paired with VAPID_PRIVATE_KEY in Supabase Edge Function secrets.
const PUSH_VAPID_PUBLIC_KEY = "BCQhVr6sZPfN8lO91LE88GxIqnvFmX21AOyWsncfN6dPLzi6kR7tf6ZIxE4qO1LBX7H5ca7aSAfoOjmv9aLWx5g";
let user = null;
let householdId = null;
let householdName = "";
let isSignup = false;
let tasks = [];
let calendarTasks = [];
let calendarMonth = new Date(new Date().getFullYear(),new Date().getMonth(),1);
const localDate = (d=new Date()) => { const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,"0"); const day=String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${day}`; };
let lastTaskDate = localDate();
let selectedTaskDate = localDate();
let appointments = [];
let medications = [];
let editingMedicationId = null;
let medicationLogs = [];
let householdChores = [];
let familyMessages = [];
let calendarMessages = [];
let selectedPostDate = localDate();
let showAllFamilyMessages = false;
let activeFamilyMessage = null;
let members = [];
let profileDetails = [];
let profileBirthdays = [];
let householdUsers = [];
let profilePermissions = [];
const taskFilters = {today:"all",list:"all"};
const readStoredInvite = () => { try { return localStorage.getItem("family-care-invite-token"); } catch { return null; } };
const storeInvite = (token) => { try { if(token) localStorage.setItem("family-care-invite-token",token); } catch {} };
const clearStoredInvite = () => { try { localStorage.removeItem("family-care-invite-token"); } catch {} };
let inviteToken = new URLSearchParams(location.hash.slice(1)).get("invite") || readStoredInvite();
let invitationProcessing = false;
let passwordRecovery = new URLSearchParams(location.hash.slice(1)).get("type")==="recovery";
if(inviteToken) storeInvite(inviteToken);

const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove("hidden");
const hide = (id) => $(id).classList.add("hidden");
const closeCreateForm = (id) => {hide(id);document.querySelectorAll("[data-toggle-form]").forEach(b=>{if(b.dataset.toggleForm===id)b.setAttribute("aria-expanded","false");});};
const msg = (id, text, success=false) => { $(id).textContent = text || ""; $(id).classList.toggle("success", success); };
const dateTime = (v) => v ? new Date(v).toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"}) : "";
const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const categoryNames = {meal:"อาหาร",medication:"ยา",hygiene:"เช็ดตัว / สุขอนามัย",bathroom:"ช่วยเข้าห้องน้ำ",shopping:"ซื้อของ",cooking:"ทำอาหาร",hospital_call:"ติดต่อโรงพยาบาล",other:"อื่น ๆ"};
const canManageProfileRecord = (profileId) => !!members.find(p=>p.id===profileId)?.canManage;
const canManageHouseholdRecords = () => householdUsers.some(u=>u.user_id===user?.id&&u.role==="owner") || profilePermissions.some(p=>p.member_user_id===user?.id&&p.can_manage);
const canEditRecord = (createdBy,profileId=null) => createdBy===user?.id || canManageHouseholdRecords() || (profileId?canManageProfileRecord(profileId):false);

$("profile-open").addEventListener("click",()=>{$("profile-dialog").showModal();});
$("profile-close").addEventListener("click",()=>$("profile-dialog").close());

$("profile-dialog").addEventListener("click",event=>{if(event.target===$("profile-dialog"))$("profile-dialog").close();});
function setAuthMode() {
  $("auth-heading").textContent = isSignup ? "สร้างบัญชีครอบครัว" : "เข้าสู่ระบบ";
  $("auth-submit").textContent = isSignup ? "สมัครสมาชิก" : "เข้าสู่ระบบ";
  $("toggle-auth").textContent = isSignup ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครสมาชิก";
  $("forgot-password").classList.toggle("hidden",isSignup);
  $("password").autocomplete = isSignup ? "new-password" : "current-password";
}
$("toggle-auth").addEventListener("click",()=>{isSignup=!isSignup;setAuthMode();msg("auth-message","");});
$("forgot-password").addEventListener("click",async()=>{
  const email=$("email").value.trim();
  if(!email){msg("auth-message","ใส่อีเมลก่อนนะ แล้วค่อยกดลืมรหัสผ่าน");return;}
  $("forgot-password").disabled=true;
  try{
    const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    if(error)throw error;
    msg("auth-message","ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว ลองเปิดจากอุปกรณ์เดิมนะ",true);
  }catch(err){msg("auth-message",err.message||"ส่งลิงก์ไม่สำเร็จ");}
  finally{$("forgot-password").disabled=false;}
});
$("password-reset-form").addEventListener("submit",async(e)=>{
  e.preventDefault();const password=$("new-password").value;
  if(password.length<8){msg("password-reset-message","รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");return;}
  const button=e.submitter||$("password-reset-form").querySelector("button[type=submit]");button.disabled=true;
  try{
    const {error}=await supabase.auth.updateUser({password});
    if(error)throw error;
    passwordRecovery=false;history.replaceState({},document.title,location.pathname+location.search);
    e.target.reset();hide("password-reset-view");msg("auth-message","เปลี่ยนรหัสผ่านแล้ว",true);
    if(inviteToken)await acceptInvitation();else await boot();
  }catch(err){msg("password-reset-message",err.message||"เปลี่ยนรหัสผ่านไม่สำเร็จ");}
  finally{button.disabled=false;}
});
$("auth-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const email=$("email").value.trim(); const password=$("password").value;
  $("auth-submit").disabled=true; msg("auth-message","กำลังดำเนินการ…");
  try {
    const redirectUrl = new URL(location.href);
    redirectUrl.hash = "";
    const result = isSignup ? await supabase.auth.signUp({email,password,options:{emailRedirectTo:redirectUrl.toString()}}) : await supabase.auth.signInWithPassword({email,password});
    if(result.error) throw result.error;
    if(isSignup && !result.data.session){msg("auth-message","สมัครสมาชิกแล้ว กรุณาเปิดอีเมลเพื่อยืนยันบัญชี จากนั้นกลับมาเข้าสู่ระบบ",true);return;}
    user=result.data.user;
    if(inviteToken) await acceptInvitation();
    else await boot();
  } catch(err){msg("auth-message",err.message || "เกิดข้อผิดพลาด");}
  finally{$("auth-submit").disabled=false;}
});

$("signout").addEventListener("click",async()=>{
 try{
  const registration=familyServiceWorkerRegistration||await registerFamilyServiceWorker();
  const subscription=registration?await registration.pushManager.getSubscription():null;
  if(subscription&&user){
   await supabase.from("family_push_subscriptions").delete().eq("user_id",user.id).eq("endpoint",subscription.endpoint);
   await subscription.unsubscribe();
  }
 }catch(err){console.warn("Could not clear this device push subscription",err);}
 await supabase.auth.signOut();
});
supabase.auth.onAuthStateChange((event,session)=>{
  user=session?.user||null;
  if(event==="PASSWORD_RECOVERY"){passwordRecovery=true;hide("auth-view");hide("app-view");hide("setup-view");show("password-reset-view");return;}
  if(passwordRecovery)return;
  // Supabase auth callbacks run while the auth lock is held. Defer follow-up
  // Supabase work until after the callback returns to avoid a lock deadlock.
  if(user && inviteToken) setTimeout(()=>{void acceptInvitation();},0);
  else if(user) setTimeout(()=>{void boot();},0);
  else renderSignedOut();
});

function clearUserTheme(){document.documentElement.removeAttribute("data-user-theme");["--user-theme","--user-theme-page","--user-theme-highlight","--user-theme-panel","--user-theme-border","--user-theme-accent","--user-theme-accent-hover"].forEach(name=>document.documentElement.style.removeProperty(name));}
function applyUserTheme(profile){
  const palettes={
    "#F6DCE5":{page:"#fbf1f4",highlight:"#fff8fa",panel:"#fffafb",border:"#ead2dc",accent:"#8C5266",hover:"#744052"},
    "#F8E1C8":{page:"#fbf3e9",highlight:"#fffaf3",panel:"#fffaf5",border:"#ead8c2",accent:"#8D5A36",hover:"#754627"},
    "#F7E9A8":{page:"#faf6e7",highlight:"#fffdf3",panel:"#fffdf6",border:"#e9dfb8",accent:"#76601F",hover:"#5f4b17"},
    "#DDECCF":{page:"#f2f7ed",highlight:"#fbfff7",panel:"#fbfdf8",border:"#d5e3c9",accent:"#486B3F",hover:"#365431"},
    "#CDEBE2":{page:"#eef7f4",highlight:"#f8fffc",panel:"#f9fdfb",border:"#cde2da",accent:"#356D62",hover:"#28574f"},
    "#D8EAF7":{page:"#eff6fb",highlight:"#f8fcff",panel:"#fbfdff",border:"#d0e0ed",accent:"#3F6481",hover:"#304f68"},
    "#D8DDF6":{page:"#f1f2fb",highlight:"#fafaff",panel:"#fcfcff",border:"#d6d9ed",accent:"#565F91",hover:"#414a77"},
    "#E8D8F2":{page:"#f6f0fa",highlight:"#fdf9ff",panel:"#fdfbff",border:"#e2d3ec",accent:"#705083",hover:"#593d6b"},
    "#F4D8D9":{page:"#faf0f0",highlight:"#fff8f8",panel:"#fffafa",border:"#ead2d3",accent:"#8A4E52",hover:"#713c40"},
    "#E6E0D5":{page:"#f5f2ec",highlight:"#fffdf8",panel:"#fffdf9",border:"#e1d9cc",accent:"#6B5B43",hover:"#554733"}
  };
  const color=profile?.theme_color;
  const palette=palettes[color]||palettes["#E6E0D5"];
  const root=document.documentElement;
  root.dataset.userTheme=color||"default";
  root.style.setProperty("--user-theme",color||"#E6E0D5");
  root.style.setProperty("--user-theme-page",palette.page);
  root.style.setProperty("--user-theme-highlight",palette.highlight);
  root.style.setProperty("--user-theme-panel",palette.panel);
  root.style.setProperty("--user-theme-border",palette.border);
  root.style.setProperty("--user-theme-accent",palette.accent);
  root.style.setProperty("--user-theme-accent-hover",palette.hover);
}
function renderSignedOut(){clearUserTheme();hide("app-view");hide("setup-view");hide("password-reset-view");show("auth-view");hide("signout");hide("profile-open");hide("push-toggle");if($("profile-dialog").open)$("profile-dialog").close();}
let bootPromise=null;
function boot(){
  if(bootPromise)return bootPromise;
  bootPromise=(async()=>{
    if(!user)return;
    if(user.is_anonymous){
      await supabase.auth.signOut();
      msg("auth-message","บัญชีชั่วคราวไม่รองรับแล้ว กรุณาเข้าสู่ระบบด้วยบัญชีอีเมลของตัวเอง");
      return;
    }
    hide("auth-view"); show("signout"); $("user-email").textContent=user.email||"สมาชิก";
    const {data,error}=await supabase.from("household_members").select("household_id,role,households(id,name)").eq("user_id",user.id).limit(1).maybeSingle();
    if(error){show("setup-view");msg("setup-message","โหลดข้อมูลครอบครัวไม่สำเร็จ: "+error.message);return;}
    if(!data){hide("app-view");show("setup-view");return;}
    householdId=data.household_id; householdName=data.households?.name||"ครอบครัว";
    $("household-title").textContent=householdName;
    hide("setup-view");show("app-view");show("profile-open");
    // Notification setup is optional and must never block signing in or opening Family Care.
    void (async()=>{
      try{
        await registerFamilyServiceWorker();
        await syncFamilyPushButton();
      }catch(err){console.warn("Notification setup deferred",err);}
    })();
    await refreshAll();
  })().finally(()=>{bootPromise=null;});
  return bootPromise;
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
document.querySelector('[data-tab="household-inventory"]').addEventListener("click",()=>{void loadInventory();});

async function acceptInvitation(){
  if(invitationProcessing || !inviteToken) return;
  invitationProcessing=true;
  try{
    const {data,error:sessionError}=await supabase.auth.getSession();
    if(sessionError) throw sessionError;
    if(!data.session){
      show("auth-view"); hide("setup-view"); hide("app-view");
      msg("auth-message","มีคำเชิญจากครอบครัวแล้ว สมัครบัญชีหรือเข้าสู่ระบบด้วยอีเมลของตัวเองเพื่อเข้าร่วมบ้าน");
      invitationProcessing=false;
      return;
    }
    if(data.session.user.is_anonymous){
      await supabase.auth.signOut();
      msg("auth-message","กรุณาใช้บัญชีอีเมลของตัวเองเพื่อรับคำเชิญ ไม่รองรับบัญชีชั่วคราว");
      invitationProcessing=false;
      return;
    }
    // A stale invite may remain in the URL or local storage after this account
    // has already joined a household. Existing membership takes precedence:
    // do not try to claim the invite again or block normal sign-in.
    const {data:existingProfile,error:profileError}=await supabase
      .from("family_profiles")
      .select("id")
      .eq("auth_user_id",data.session.user.id)
      .limit(1)
      .maybeSingle();
    if(profileError) throw profileError;
    if(existingProfile){
      inviteToken=null;
      clearStoredInvite();
      history.replaceState({},document.title,location.pathname+location.search);
      invitationProcessing=false;
      await boot();
      return;
    }
    const {error}=await supabase.rpc("claim_family_invite",{p_token:inviteToken});
    if(error) throw error;
    inviteToken=null;
    clearStoredInvite();
    history.replaceState({},document.title,location.pathname+location.search);
    msg("auth-message","เข้าร่วมบ้านเรียบร้อยแล้ว",true);
    user=data.session.user;
    invitationProcessing=false;
    await boot();
  }catch(err){
    invitationProcessing=false;
    show("auth-view");msg("auth-message",err.message||"รับคำเชิญไม่สำเร็จ");
  }
}

async function refreshAll(){await loadMembers(); await Promise.all([loadTasks(),loadAppointments(),loadMedicines(),loadHouseholdChores(),loadFamilyMessages(),loadInventory()]); renderToday();}

async function loadMembers(){
  const [profilesResult,usersResult,permissionsResult,detailsResult]=await Promise.all([
    supabase.from("family_profiles").select("id,display_name,avatar_key,theme_color,auth_user_id,created_by,created_at").eq("household_id",householdId).order("created_at",{ascending:true}),
    supabase.from("household_members").select("user_id,role").eq("household_id",householdId).order("joined_at",{ascending:true}),
    supabase.from("family_profile_permissions").select("profile_id,member_user_id,can_view,can_manage").eq("household_id",householdId),
    supabase.from("family_profile_details").select("profile_id,phone,birth_date,blood_type,drug_allergies,food_allergies,allergy_reactions,emergency_notes,created_by,updated_at").eq("household_id",householdId)
  ]);
  if(profilesResult.error||usersResult.error||permissionsResult.error||detailsResult.error){
    msg("profile-message","โหลดข้อมูลสมาชิกหรือสิทธิ์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    $("member-preview").innerHTML='<span class="muted">โหลดรายชื่อไม่สำเร็จ</span>';return;
  }
  members=profilesResult.data||[];
  profileDetails=detailsResult.data||[];
  householdUsers=(usersResult.data||[]).map(u=>({user_id:u.user_id,role:u.role,display_name:members.find(p=>p.auth_user_id===u.user_id)?.display_name||"สมาชิก"}));
  profilePermissions=permissionsResult.data||[];
  members=members.map(p=>({...p,details:profileDetails.find(d=>d.profile_id===p.id)||null,canView:profilePermissions.some(x=>x.profile_id===p.id&&x.member_user_id===user.id&&x.can_view),canManage:profilePermissions.some(x=>x.profile_id===p.id&&x.member_user_id===user.id&&x.can_manage)}));
  profileBirthdays=members.filter(p=>p.details?.birth_date);
  applyUserTheme(members.find(p=>p.auth_user_id===user.id)||null);
  $("member-preview").innerHTML=members.length?members.map(p=>{const account=householdUsers.find(u=>u.user_id===p.auth_user_id);return account&&account.user_id!==user.id?'<button type="button" class="member-chip member-quick-call" data-quick-call-user="'+esc(account.user_id)+'" aria-label="สะกิดด่วน '+esc(p.display_name)+'">'+esc(p.display_name)+'</button>':'<span class="member-chip">'+esc(p.display_name)+'</span>';}).join(""):'<span class="muted">ยังไม่มีสมาชิก</span>';
  $("profile-list").innerHTML=members.length?members.map(profilePermissionHtml).join(""):'<p class="empty">ยังไม่มีประวัติสมาชิกในบ้าน</p>';
  populateProfileSelects();
  renderTaskFilters();
  renderMessageRecipientChoices();
  document.querySelectorAll("[data-all-manage]").forEach(el=>el.addEventListener("change",()=>{
    const box=el.closest("[data-profile-permissions]");
    box.querySelectorAll("[data-view-user],[data-manage-user]").forEach(input=>{input.checked=el.checked;});
  }));
  document.querySelectorAll("[data-manage-user]").forEach(el=>el.addEventListener("change",()=>{
    if(el.checked){const box=el.closest("[data-profile-permissions]");const view=box.querySelector('[data-view-user="'+el.dataset.manageUser+'"]');if(view)view.checked=true;}
  }));
  document.querySelectorAll("[data-view-user]").forEach(el=>el.addEventListener("change",()=>{
    if(!el.checked){const box=el.closest("[data-profile-permissions]");const manager=box.querySelector('[data-manage-user="'+el.dataset.viewUser+'"]');if(manager)manager.checked=false;}
  }));
  document.querySelectorAll("[data-save-permissions]").forEach(el=>el.addEventListener("click",()=>saveProfilePermissions(el.dataset.savePermissions,el)));
  document.querySelectorAll("[data-rename-profile]").forEach(form=>form.addEventListener("submit",async(e)=>{
    e.preventDefault();const profileId=form.dataset.renameProfile;const name=form.querySelector("[data-rename-value]").value.trim();
    if(!name){msg("profile-message","ใส่ชื่อก่อนนะ");return;}
    const {error}=await supabase.from("family_profiles").update({display_name:name}).eq("id",profileId);
    if(error){msg("profile-message",error.message);return;}
    msg("profile-message","เปลี่ยนชื่อแล้ว",true);await loadMembers();
  }));
  document.querySelectorAll("[data-profile-style]").forEach(form=>form.addEventListener("submit",async e=>{
    e.preventDefault();const profileId=form.dataset.profileStyle;
    const avatar_key=form.elements.avatar_key.value,theme_color=form.elements.theme_color.value;
    if(!Object.hasOwn(profileAvatars,avatar_key)||!profileThemes.some(t=>t.value===theme_color)){msg("profile-message","เลือกไอคอนหรือสีที่กำหนดไว้เท่านั้น");return;}
    const button=form.querySelector('button[type="submit"]');button.disabled=true;
    try{const {error}=await supabase.from("family_profiles").update({avatar_key,theme_color}).eq("id",profileId);if(error)throw error;msg("profile-message","บันทึกไอคอนและสีแล้ว",true);await loadMembers();}
    catch(err){msg("profile-message",err.message||"บันทึกไม่สำเร็จ");}
    finally{button.disabled=false;}
  }));
  document.querySelectorAll("[data-profile-details]").forEach(form=>form.addEventListener("submit",saveProfileDetails));
  document.querySelectorAll("[data-create-invite]").forEach(button=>button.addEventListener("click",()=>createProfileInvite(button.dataset.createInvite,button)));
  document.querySelectorAll("[data-copy-profile-invite]").forEach(button=>button.addEventListener("click",async()=>{
    const input=$("profile-invite-url-"+button.dataset.copyProfileInvite);
    try{await navigator.clipboard.writeText(input.value);msg("profile-message","คัดลอกลิงก์แล้ว",true);}
    catch{input.focus();input.select();msg("profile-message","เลือกคัดลอกลิงก์ได้เลย");}
  }));
}
const profileThemes=[
  {value:"#F6DCE5",name:"ชมพูพาสเทล"},
  {value:"#F8E1C8",name:"พีชอ่อน"},
  {value:"#F7E9A8",name:"เหลืองวานิลลา"},
  {value:"#DDECCF",name:"เขียวมิ้นต์"},
  {value:"#CDEBE2",name:"เขียวทะเล"},
  {value:"#D8EAF7",name:"ฟ้าอ่อน"},
  {value:"#D8DDF6",name:"ลาเวนเดอร์"},
  {value:"#E8D8F2",name:"ม่วงไลแลค"},
  {value:"#F4D8D9",name:"โรส"},
  {value:"#E6E0D5",name:"ครีมทราย"}
];
const profileAvatars={heart:"♡",flower:"🌷",sun:"☀️",star:"⭐",cat:"🐱",dog:"🐶",person:"☺️",moon:"🌙",leaf:"🍃",home:"🏡",paw:"🐾",cloud:"☁️"};
function profileThemeOptions(selected){
 return profileThemes.map(t=>'<option value="'+t.value+'" '+((selected||"#F6DCE5")===t.value?"selected":"")+'>'+t.name+'</option>').join("");
}
function profileAvatarOptions(selected){
 return Object.entries(profileAvatars).map(([key,glyph])=>'<option value="'+key+'" '+((selected||"heart")===key?"selected":"")+'>'+glyph+' '+({heart:"หัวใจ",flower:"ดอกไม้",sun:"พระอาทิตย์",star:"ดาว",cat:"แมว",dog:"สุนัข",person:"คน",moon:"พระจันทร์",leaf:"ใบไม้",home:"บ้าน",paw:"รอยเท้า",cloud:"เมฆ"}[key])+'</option>').join("");
}
function profileDetailsFormHtml(profile){
  const d=profile.details||{};
  const editable=profile.canManage||profile.auth_user_id===user?.id||profile.created_by===user?.id;
  if(!editable){
    const rows=[
      d.phone?'<p><strong>เบอร์ติดต่อ:</strong> <a href="tel:'+esc(d.phone)+'">'+esc(d.phone)+'</a></p>':'',
      d.birth_date?'<p><strong>วันเกิด:</strong> '+new Date(d.birth_date+'T12:00:00').toLocaleDateString('th-TH',{dateStyle:'long'})+'</p>':'',
      d.blood_type?'<p><strong>กรุ๊ปเลือด:</strong> '+(d.blood_type==='unknown'?'ไม่ทราบ':esc(d.blood_type))+'</p>':'',
      d.drug_allergies?'<p><strong>แพ้ยา:</strong> '+esc(d.drug_allergies)+'</p>':'',
      d.food_allergies?'<p><strong>แพ้อาหาร:</strong> '+esc(d.food_allergies)+'</p>':'',
      d.allergy_reactions?'<p><strong>อาการแพ้:</strong> '+esc(d.allergy_reactions)+'</p>':'',
      d.emergency_notes?'<p><strong>ข้อมูลฉุกเฉิน:</strong> '+esc(d.emergency_notes)+'</p>':''
    ].filter(Boolean).join('');
    return '<div class="profile-detail-readonly">'+(rows||'<p class="muted">ยังไม่มีข้อมูลเพิ่มเติม หรือคุณไม่มีสิทธิ์ดูข้อมูลส่วนนี้</p>')+'</div>';
  }
  const blood=['A+','A-','B+','B-','AB+','AB-','O+','O-','unknown'];
  return '<form class="profile-details-form" data-profile-details="'+profile.id+'">'+
    '<div class="profile-detail-grid">'+
    '<label>เบอร์ติดต่อ<input name="phone" type="tel" maxlength="40" autocomplete="tel" value="'+esc(d.phone||'')+'" placeholder="เบอร์โทรฉุกเฉิน"></label>'+
    '<label>วันเดือนปีเกิด<input name="birth_date" type="date" value="'+esc(d.birth_date||'')+'"></label>'+
    '<label>กรุ๊ปเลือด<select name="blood_type"><option value="">ยังไม่ระบุ</option>'+blood.map(v=>'<option value="'+v+'" '+(d.blood_type===v?'selected':'')+'>'+(v==='unknown'?'ไม่ทราบ':v)+'</option>').join('')+'</select></label>'+
    '</div>'+
    '<label>ประวัติแพ้ยา<textarea name="drug_allergies" rows="2" maxlength="4000" placeholder="ชื่อยาหรือกลุ่มยาที่แพ้">'+esc(d.drug_allergies||'')+'</textarea></label>'+
    '<label>ประวัติแพ้อาหาร<textarea name="food_allergies" rows="2" maxlength="4000" placeholder="อาหารหรือส่วนประกอบที่แพ้">'+esc(d.food_allergies||'')+'</textarea></label>'+
    '<label>อาการเมื่อแพ้ / ความรุนแรง<textarea name="allergy_reactions" rows="2" maxlength="4000" placeholder="เช่น ผื่น บวม หายใจลำบาก · ระบุเท่าที่ทราบ">'+esc(d.allergy_reactions||'')+'</textarea></label>'+
    '<label>ข้อมูลสำคัญกรณีฉุกเฉิน<textarea name="emergency_notes" rows="2" maxlength="4000" placeholder="ข้อมูลที่ควรรู้เมื่อต้องช่วยเหลือฉุกเฉิน">'+esc(d.emergency_notes||'')+'</textarea></label>'+
    '<button type="submit" class="mini-button">บันทึกข้อมูลสมาชิก</button></form>';
}
function profileMedicationSummaryHtml(profile){
  const meds=medications.filter(m=>m.subject_profile_id===profile.id);
  const logs=medicationLogs.filter(l=>l.subject_profile_id===profile.id).slice(0,3);
  const statusNames={taken:'กินแล้ว',not_taken:'ไม่ได้กิน',deferred:'เลื่อน',postponed:'เลื่อน',uncertain:'ไม่แน่ใจ'};
  const medRows=meds.length?meds.map(m=>'<li><strong>'+esc(m.thai_name||m.english_name||m.generic_name||'ไม่ระบุชื่อยา')+'</strong> · '+(m.status==='stopped'?'หยุดติดตาม':'อยู่ในทะเบียน')+'</li>').join(''):'<li class="muted">ยังไม่มีรายการยาในทะเบียน</li>';
  const logRows=logs.length?logs.map(l=>'<li>'+dateTime(l.event_at)+' · '+esc(statusNames[l.status]||l.status)+'</li>').join(''):'<li class="muted">ยังไม่มีประวัติการกินยา</li>';
  return '<section class="profile-detail-section profile-medication-section"><h4>ทะเบียนยาและประวัติการกินยา</h4><p class="profile-medication-label">ยาที่บันทึกไว้</p><ul>'+medRows+'</ul><p class="profile-medication-label">ประวัติล่าสุด</p><ul>'+logRows+'</ul><button type="button" class="mini-button" data-open-tab="medicines">เปิดทะเบียนยา</button></section>';
}
function profilePermissionHtml(profile){
  const perms=profilePermissions.filter(p=>p.profile_id===profile.id);
  const allManage=householdUsers.length>0&&householdUsers.every(u=>perms.some(x=>x.member_user_id===u.user_id&&x.can_manage));
  const controls=profile.canManage?'<details class="permission-settings"><summary>ตั้งค่าสิทธิ์</summary><label class="permission-all"><input type="checkbox" data-all-manage '+(allManage?'checked':'')+'> ทุกคนในบ้านจัดการข้อมูลได้</label><div class="permission-list">'+householdUsers.map(u=>{
    const p=perms.find(x=>x.member_user_id===u.user_id);
    return '<div class="permission-row"><strong>'+esc(u.display_name)+'</strong><label><input type="checkbox" data-view-user="'+u.user_id+'" '+(p?.can_view?'checked':'')+'> ดูข้อมูล</label><label><input type="checkbox" data-manage-user="'+u.user_id+'" '+(p?.can_manage?'checked':'')+'> จัดการ</label></div>';
  }).join('')+'</div><button type="button" class="mini-button" data-save-permissions="'+profile.id+'">บันทึกสิทธิ์</button></details>':'<small class="muted">สิทธิ์เข้าถึงตามที่ได้รับ</small>';
  const rename=profile.canManage?'<form class="profile-rename" data-rename-profile="'+profile.id+'"><input data-rename-value maxlength="80" value="'+esc(profile.display_name)+'" aria-label="ชื่อสมาชิก"><button type="submit" class="mini-button">เปลี่ยนชื่อ</button></form>':'';
  const canEditStyle=profile.canManage||profile.auth_user_id===user?.id;
  const styleEditor=canEditStyle?'<form class="profile-style-form" data-profile-style="'+profile.id+'" data-profile-style-self="'+(profile.auth_user_id===user?.id?'true':'false')+'"><label>ไอคอนประจำตัว<select name="avatar_key">'+profileAvatarOptions(profile.avatar_key)+'</select></label><label>สีประจำตัว<select name="theme_color">'+profileThemeOptions(profile.theme_color)+'</select></label><button type="submit" class="mini-button">บันทึกไอคอนและสี</button></form>':'';
  const invite=profile.canManage&&!profile.auth_user_id?'<div class="profile-invite"><button type="button" class="mini-button" data-create-invite="'+profile.id+'">สร้างลิงก์ให้สมาชิกเข้าใช้</button><div id="profile-invite-'+profile.id+'" class="hidden"><input id="profile-invite-url-'+profile.id+'" readonly aria-label="ลิงก์เชื่อมบัญชี"><button type="button" class="mini-button" data-copy-profile-invite="'+profile.id+'">คัดลอกลิงก์</button></div></div>':'';
  const avatar=profileAvatars[profile.avatar_key]||'☺';
  const theme=profileThemes.some(t=>t.value===profile.theme_color)?profile.theme_color:'#F6DCE5';
  const summary='<summary class="profile-card-summary"><span class="member-avatar">'+avatar+'</span><span class="profile-card-title"><strong>'+esc(profile.display_name)+'</strong><small>'+(profile.auth_user_id?'มีบัญชีเข้าใช้':'ประวัติสมาชิก')+'</small></span><span class="profile-card-toggle">แตะเพื่อดูข้อมูล</span></summary>';
  return '<details class="profile-card" data-profile-permissions="'+profile.id+'" style="--profile-theme:'+theme+'">'+summary+
    '<div class="profile-card-content">'+rename+styleEditor+invite+
    '<section class="profile-detail-section"><h4>ข้อมูลสมาชิกและข้อมูลฉุกเฉิน</h4>'+profileDetailsFormHtml(profile)+'</section>'+profileMedicationSummaryHtml(profile)+controls+
    '</div></details>';
}
function populateProfileSelects(){
  const editable=members.filter(p=>p.canManage);
  const choreSelect=$("chore-assignee");
  if(choreSelect){
    const previous=choreSelect.value;
    choreSelect.innerHTML='<option value="">ยังไม่ระบุคน</option>'+members.map(p=>'<option value="'+p.id+'">'+esc(p.display_name)+'</option>').join("");
    if(members.some(p=>p.id===previous))choreSelect.value=previous;
  }
  ["task-profile","med-profile","appt-profile"].forEach(id=>{
    const select=$(id);if(!select)return;
    const previous=select.value;
    select.innerHTML='<option value="">เลือกประวัติสมาชิก</option>'+editable.map(p=>'<option value="'+p.id+'">'+esc(p.display_name)+'</option>').join("");
    if(editable.some(p=>p.id===previous))select.value=previous;
  });
}
async function saveProfileDetails(event){
  event.preventDefault();
  const form=event.currentTarget,profileId=form.dataset.profileDetails;
  const button=form.querySelector('button[type="submit"]');
  const values=Object.fromEntries(new FormData(form).entries());
  const clean=value=>String(value||'').trim()||null;
  const payload={
    household_id:householdId,profile_id:profileId,phone:clean(values.phone),birth_date:clean(values.birth_date),
    blood_type:clean(values.blood_type),drug_allergies:clean(values.drug_allergies),food_allergies:clean(values.food_allergies),
    allergy_reactions:clean(values.allergy_reactions),emergency_notes:clean(values.emergency_notes),updated_by:user.id,updated_at:new Date().toISOString()
  };
  button.disabled=true;
  try{
    const {data:existing,error:readError}=await supabase.from('family_profile_details').select('id').eq('profile_id',profileId).maybeSingle();
    if(readError)throw readError;
    const result=existing
      ?await supabase.from('family_profile_details').update(payload).eq('profile_id',profileId)
      :await supabase.from('family_profile_details').insert({...payload,created_by:user.id});
    if(result.error)throw result.error;
    msg('profile-message','บันทึกข้อมูลสมาชิกแล้ว',true);
    await loadMembers();
  }catch(err){msg('profile-message',err.message||'บันทึกข้อมูลสมาชิกไม่สำเร็จ');}
  finally{button.disabled=false;}
}
async function createProfileInvite(profileId,button){
  button.disabled=true;
  try{
    const {data,error}=await supabase.rpc("create_family_profile_invite",{p_profile_id:profileId});
    if(error)throw error;
    const url=new URL(location.href);url.hash="invite="+encodeURIComponent(data.token);
    const wrap=$("profile-invite-"+profileId);$("profile-invite-url-"+profileId).value=url.toString();show(wrap.id);
    msg("profile-message","สร้างลิงก์เชื่อมบัญชีแล้ว · ใช้ได้ 7 วันและรับได้ครั้งเดียว",true);
  }catch(err){msg("profile-message",err.message||"สร้างลิงก์ไม่สำเร็จ");}
  finally{button.disabled=false;}
}
async function saveProfilePermissions(profileId,button){
  const box=button.closest("[data-profile-permissions]");button.disabled=true;
  try{
    const choices=householdUsers.map(member=>({
      user_id:member.user_id,
      view:box.querySelector('[data-view-user="'+member.user_id+'"]')?.checked||false,
      manage:box.querySelector('[data-manage-user="'+member.user_id+'"]')?.checked||false
    }));
    for(const choice of choices.filter(x=>x.view||x.manage)){
      const {error}=await supabase.rpc("set_family_profile_permission",{p_profile_id:profileId,p_member_user_id:choice.user_id,p_can_view:choice.view||choice.manage,p_can_manage:choice.manage});
      if(error)throw error;
    }
    for(const choice of choices.filter(x=>!x.view&&!x.manage)){
      const {error}=await supabase.rpc("set_family_profile_permission",{p_profile_id:profileId,p_member_user_id:choice.user_id,p_can_view:false,p_can_manage:false});
      if(error)throw error;
    }
    msg("profile-message","บันทึกสิทธิ์เรียบร้อยแล้ว",true);await loadMembers();
  }catch(err){msg("profile-message",err.message||"บันทึกสิทธิ์ไม่สำเร็จ");await loadMembers();}
  finally{button.disabled=false;}
}
$("profile-form").addEventListener("submit",async(e)=>{
  e.preventDefault();const name=$("profile-name").value.trim();
  if(!name){msg("profile-message","ใส่ชื่อก่อนนะ");return;}
  const button=e.submitter||$("profile-form").querySelector("button[type=submit]");button.disabled=true;
  try{
    const {data:profileId,error}=await supabase.rpc("create_family_profile",{p_household_id:householdId,p_display_name:name,p_avatar_key:$("profile-avatar").value});
    if(error)throw error;
    const {error:styleError}=await supabase.from("family_profiles").update({theme_color:$("profile-theme-color").value}).eq("id",profileId);
    if(styleError)throw styleError;
    e.target.reset();msg("profile-message","สร้างประวัติสมาชิกแล้ว",true);await loadMembers();
  }catch(err){msg("profile-message",err.message||"สร้างประวัติไม่สำเร็จ");}
  finally{button.disabled=false;}
});
function familyMessageDisplayDate(message){
  return message.first_reminder_at?localDate(new Date(message.first_reminder_at)):localDate(new Date(message.created_at));
}
function homeEventsForDate(dateValue){
  const birthdayMembers=profileBirthdays.filter(p=>p.details?.birth_date?.slice(5,10)===dateValue.slice(5,10));
  return {
    care:calendarTasks.filter(t=>taskOccursOn(t,dateValue)).length,
    appointments:appointments.filter(a=>a.status==="scheduled"&&localDate(new Date(a.appointment_at))===dateValue).length,
    chores:householdChores.filter(c=>c.due_at&&localDate(new Date(c.due_at))===dateValue).length,
    notes:calendarMessages.filter(m=>familyMessageDisplayDate(m)===dateValue).length,
    birthdays:birthdayMembers.length
  };
}
function renderHomeCalendar(selectedDate){
  const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();
  $("home-calendar-month").textContent=calendarMonth.toLocaleDateString("th-TH",{month:"long",year:"numeric"});
  const offset=(new Date(year,month,1).getDay()+6)%7;
  const daysInMonth=new Date(year,month+1,0).getDate();
  const cellCount=Math.ceil((offset+daysInMonth)/7)*7;
  const cells=Array.from({length:cellCount},(_,i)=>{
    const date=new Date(year,month,1-offset+i),value=localDate(date),events=homeEventsForDate(value);
    const dots=[["care",events.care],["appointment",events.appointments],["chore",events.chores],["note",events.notes],["birthday",events.birthdays]].filter(x=>x[1]>0).map(([type])=>'<i class="calendar-dot '+type+'" aria-hidden="true"></i>').join("");
    const classes=["calendar-day",date.getMonth()!==month?"outside-month":"",value===selectedDate?"selected":"",value===localDate()?"today":""].filter(Boolean).join(" ");
    return '<button type="button" class="'+classes+'" data-calendar-date="'+value+'" aria-label="'+date.toLocaleDateString("th-TH",{dateStyle:"full"})+' มี '+Object.values(events).reduce((a,b)=>a+b,0)+' รายการ"><span>'+date.getDate()+'</span><span class="calendar-dots">'+dots+'</span></button>';
  }).join("");
  $("home-calendar-days").innerHTML=cells;
  const events=homeEventsForDate(selectedDate);
  const types=[["care","กิจวัตรและการดูแล","today"],["appointment","นัดหมายและธุระ","appointments"],["chore","งานที่ฝากช่วย","household-chores"],["note","โพสต์อิท","family-messages"]];
  const active=types.filter(([key])=>events[key]>0);
  const birthdayNames=profileBirthdays.filter(p=>p.details?.birth_date?.slice(5,10)===selectedDate.slice(5,10)).map(p=>p.display_name);
  $("home-calendar-detail").innerHTML='<div class="calendar-detail-date">'+new Date(selectedDate+"T12:00:00").toLocaleDateString("th-TH",{weekday:"long",day:"numeric",month:"long"})+'</div>'+
    (active.length?active.map(([key,label,tab])=>'<button type="button" class="calendar-detail-link" data-open-tab="'+tab+'" data-calendar-date="'+selectedDate+'"><span class="calendar-detail-dot '+key+'"></span><span>'+label+'</span><strong>'+events[key]+' รายการ</strong><span class="calendar-arrow" aria-hidden="true">›</span></button>').join(""):"")+
    (birthdayNames.length?'<div class="calendar-birthday-list">🎂 วันเกิด: '+birthdayNames.map(esc).join(" · ")+'</div>':"")+
    (!active.length&&!birthdayNames.length?'<p class="empty calendar-empty">วันนี้ยังไม่มีรายการที่กำหนดไว้ ♡</p>':"");
}
function renderHome(){
  const dateValue=selectedTaskDate||localDate();
  $("home-date").value=dateValue;
  $("home-date-label").textContent=new Date(dateValue+"T12:00:00").toLocaleDateString("th-TH",{dateStyle:"long"});
  updateTaskProgress();
  renderHomeCalendar(dateValue);
  const upcomingTasks=tasks.filter(t=>t.todayLog?.status!=="done").slice(0,4);
  const upcomingAppointments=appointments.filter(a=>localDate(new Date(a.appointment_at))===dateValue&&a.status==="scheduled").slice(0,3);
  const choresForDate=householdChores.filter(c=>(c.status==="pending"||c.status==="in_progress")&&c.due_at&&localDate(new Date(c.due_at))===dateValue).slice(0,4);
  const taskRows=upcomingTasks.map(t=>{
    const owner=members.find(p=>p.id===t.subject_profile_id)?.display_name||"ไม่ระบุประวัติ";
    const time=t.scheduled_time?String(t.scheduled_time).slice(0,5):"ไม่กำหนดเวลา";
    return '<div class="list-item"><div><strong>'+esc(t.title)+'</strong><small>'+esc(owner)+' · '+time+'</small></div><button type="button" class="mini-button" data-open-tab="today" data-calendar-date="'+dateValue+'">ดูงาน</button></div>';
  }).join("");
  const appointmentRows=upcomingAppointments.map(a=>{
    const owner=members.find(p=>p.id===a.subject_profile_id)?.display_name||"ไม่ระบุประวัติ";
    return '<div class="list-item"><div><strong>'+esc(a.hospital_name||"นัดหมาย")+'</strong><small>'+esc(owner)+' · '+dateTime(a.appointment_at)+'</small></div><button type="button" class="mini-button" data-open-tab="appointments" data-calendar-date="'+dateValue+'">ดูนัด</button></div>';
  }).join("");
  $("home-highlights").innerHTML=
    '<div class="home-highlight-group"><h4 class="home-care-pending-heading">รายการดูแลที่ยังต้องทำ</h4>'+(taskRows||'<p class="empty">วันนี้ไม่มีงานค้างแล้ว ♡</p>')+'</div>'+
    '<div class="home-highlight-group"><h4>นัดที่กำลังจะถึง</h4>'+(appointmentRows||'<p class="empty">ยังไม่มีนัดที่กำลังจะถึง</p>')+'</div>'+
    '<div class="home-highlight-group"><h4>รายการที่ยังรอคนช่วย</h4>'+
      (choresForDate.map(c=>'<div class="list-item"><div><strong>'+esc(c.title)+'</strong><small>'+esc(members.find(p=>p.id===c.assigned_profile_id)?.display_name||"ยังไม่มอบหมาย")+' · '+dateTime(c.due_at)+'</small></div><span class="chore-status '+c.status+'">'+(c.status==="in_progress"?"กำลังทำ":"รอทำ")+'</span><button type="button" class="mini-button" data-open-tab="household-chores" data-calendar-date="'+dateValue+'">ดูงาน</button></div>').join("")||'<p class="empty">ไม่มีรายการที่กำหนดไว้ในวันนี้</p>')+'</div>';
}
async function changeHomeCalendarMonth(delta){calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+delta,1);selectedTaskDate=localDate(calendarMonth);$("home-date").value=selectedTaskDate;await loadTasks(selectedTaskDate);await loadAppointments();renderToday();}
$("home-calendar-prev").addEventListener("click",()=>changeHomeCalendarMonth(-1));
$("home-calendar-next").addEventListener("click",()=>changeHomeCalendarMonth(1));
document.addEventListener("click",async event=>{
  const calendarDay=event.target.closest("[data-calendar-date]");
  if(calendarDay&&!calendarDay.dataset.openTab){
    selectedTaskDate=calendarDay.dataset.calendarDate;
    calendarMonth=new Date(selectedTaskDate+"T12:00:00");calendarMonth.setDate(1);
    $("home-date").value=selectedTaskDate;
    await loadTasks(selectedTaskDate);await loadAppointments();renderToday();return;
  }
  const btn=event.target.closest("[data-open-tab]");if(!btn)return;
  const target=btn.dataset.openTab;
  if(btn.dataset.calendarDate){
    selectedTaskDate=btn.dataset.calendarDate;
    calendarMonth=new Date(selectedTaskDate+"T12:00:00");calendarMonth.setDate(1);
    $("home-date").value=selectedTaskDate;
    await loadTasks(selectedTaskDate);await loadAppointments();
    if(target==="family-messages"){selectedPostDate=selectedTaskDate;$("family-message-date").value=selectedPostDate;await loadFamilyMessages();}
  }
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.tab===target));
  document.querySelectorAll(".tab-panel").forEach(x=>x.classList.add("hidden"));
  show("tab-"+target);
  if(target==="family-messages")await markFamilyMessagesRead();
  const formId=btn.dataset.showForm;
  if(formId){show(formId);if(formId==="task-form")$("task-date").value=selectedTaskDate;document.querySelectorAll("[data-toggle-form]").forEach(b=>{if(b.dataset.toggleForm===formId)b.setAttribute("aria-expanded","true");});$(formId).scrollIntoView({behavior:"smooth",block:"start"});}
  if(btn.closest(".quick-create"))btn.closest(".quick-create").open=false;
});

document.addEventListener("click",event=>{
  const btn=event.target.closest("[data-toggle-form]");if(!btn)return;
  const form=$(btn.dataset.toggleForm);if(!form)return;
  const opening=form.classList.contains("hidden");
  form.classList.toggle("hidden",!opening);
  btn.setAttribute("aria-expanded",String(opening));
  if(opening){if(btn.dataset.toggleForm==="task-form")$("task-date").value=selectedTaskDate;form.scrollIntoView({behavior:"smooth",block:"start"});}
});
function renderTaskFilters(){
  const profiles=members.filter(p=>p.canView||p.canManage);
  const target=$("today-task-filters");if(!target)return;
  const options=[{id:"all",name:"ทั้งหมด"},...profiles.map(p=>({id:p.id,name:p.display_name}))];
  target.innerHTML=options.map(option=>`<button type="button" class="task-filter ${taskFilters.today===option.id?"active":""}" data-task-filter="today" data-profile-filter="${esc(option.id)}" aria-pressed="${taskFilters.today===option.id}">${esc(option.name)}</button>`).join("");
}
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-task-filter]");if(!button)return;
  const group=button.dataset.taskFilter,profile=button.dataset.profileFilter;
  if(!(group in taskFilters))return;
  taskFilters[group]=profile;renderTaskFilters();renderTaskLists();
});
function renderTaskLists(){
  const visible=tasks.filter(task=>taskFilters.today==="all"||task.subject_profile_id===taskFilters.today);
  const pending=visible.filter(task=>task.todayLog?.status!=="done");
  const done=visible.filter(task=>task.todayLog?.status==="done");
  $("task-list").innerHTML=pending.length?pending.map(taskHtml).join(""):'<p class="empty">วันนี้ไม่มีรายการที่ต้องทำแล้ว ♡</p>';
  $("today-task-done").innerHTML=done.length?done.map(taskHtml).join(""):'<p class="empty">วันนี้ยังไม่มีรายการที่เสร็จแล้ว</p>';
  document.querySelectorAll("[data-done]").forEach(b=>b.addEventListener("click",()=>logTask(b.dataset.done,"done")));
  document.querySelectorAll("[data-pending]").forEach(b=>b.addEventListener("click",()=>logTask(b.dataset.pending,"pending")));
}
async function loadTasks(dateValue=selectedTaskDate){
  selectedTaskDate=dateValue||localDate();
  const {data,error}=await supabase.from("care_tasks").select("*").eq("household_id",householdId).eq("is_active",true).order("scheduled_time",{ascending:true,nullsFirst:false});
  if(error){msg("task-message",error.message);return;}
  lastTaskDate=localDate();
  calendarTasks=data||[];
  tasks=calendarTasks.filter(t=>taskOccursOn(t,selectedTaskDate));
  const {data:logs}=await supabase.from("care_task_logs").select("*").eq("household_id",householdId).eq("task_date",selectedTaskDate).order("recorded_at",{ascending:false});
  const latest={}; for(const l of (logs||[])) if(!latest[l.task_id]) latest[l.task_id]=l;
  tasks=tasks.map(t=>({...t,todayLog:latest[t.id]}));
  renderTaskLists();
}
function taskOccursOn(task,dateValue){
  const date=new Date(dateValue+"T12:00:00"),start=new Date((task.scheduled_date||localDate(new Date(task.created_at)))+"T12:00:00");
  if(date<start)return false;
  if(!task.recurrence_rule)return dateValue===(task.scheduled_date||localDate(new Date(task.created_at)));
  if(task.recurrence_until&&dateValue>task.recurrence_until)return false;
  const f=task.recurrence_rule.frequency;
  if(f==="daily")return true;
  if(f==="weekly")return (task.recurrence_rule.weekdays||[]).includes((date.getDay()+6)%7);
  if(f==="monthly")return date.getDate()===start.getDate();
  return true;
}
$("task-date").value=localDate();
$("task-repeat").addEventListener("change",()=>{$("task-repeat-days").classList.toggle("hidden",$("task-repeat").value!=="weekly");});
$("home-date").value=localDate();
$("home-date").addEventListener("change",async()=>{selectedTaskDate=$("home-date").value||localDate();calendarMonth=new Date(selectedTaskDate+"T12:00:00");calendarMonth.setDate(1);await loadTasks(selectedTaskDate);await loadAppointments();renderToday();});
function refreshTaskMedicationSelect(){
  const profileId=$("task-profile").value,select=$("task-medication-select");
  if(!select)return;
  const previous=select.value;
  const available=medications.filter(m=>m.subject_profile_id===profileId&&m.status!=="stopped");
  select.innerHTML='<option value="">เลือกยาที่บันทึกไว้</option>'+available.map(m=>'<option value="'+m.id+'">'+esc(m.thai_name||m.english_name||m.generic_name||"ยาไม่ระบุชื่อ")+' · '+esc(m.strength_and_form||"ไม่ระบุความแรง")+'</option>').join("")+'<option value="__new__">＋ เพิ่มยาใหม่เข้าคลังยา</option>';
  if(available.some(m=>m.id===previous)||previous==="__new__")select.value=previous;
  $("task-medication-fields").classList.toggle("hidden",$("task-category").value!=="medication");
  $("task-new-medication-fields").classList.toggle("hidden",select.value!=="__new__");
}
$("task-category").addEventListener("change",refreshTaskMedicationSelect);
$("task-profile").addEventListener("change",refreshTaskMedicationSelect);
["task-new-med-thai","task-new-med-english","task-new-med-generic"].forEach(id=>$(id).addEventListener("input",()=>{if($("task-medication-select").value==="__new__")$("task-title").value=$("task-new-med-thai").value.trim()||$("task-new-med-english").value.trim()||$("task-new-med-generic").value.trim();}));
$("task-medication-select").addEventListener("change",()=>{
  const select=$("task-medication-select"),isNew=select.value==="__new__";
  $("task-new-medication-fields").classList.toggle("hidden",!isNew);
  if(!isNew){const med=medications.find(m=>m.id===select.value);if(med)$("task-title").value=med.thai_name||med.english_name||med.generic_name||"ยา";}
  else $("task-title").value="";
});
function taskHtml(t){
 const status=t.todayLog?.status==="done"?"ทำแล้ว":t.todayLog?.status==="postponed"?"เลื่อน":t.todayLog?.status==="uncertain"?"ไม่แน่ใจ":"ยังไม่บันทึก";
 const time=t.scheduled_time?String(t.scheduled_time).slice(0,5):"ไม่กำหนดเวลา";
 const subjectName=members.find(p=>p.id===t.subject_profile_id)?.display_name||(t.subject_profile_id?"ไม่ทราบชื่อ":"ประวัติเดิม");
 const controls=canEditRecord(t.created_by,t.subject_profile_id)?'<button type="button" class="mini-button" data-edit-task="'+t.id+'">แก้ไข</button><button type="button" class="mini-button" data-archive-task="'+t.id+'">เก็บเข้าคลัง</button>':"";
 return '<div class="list-item task-list-item"><div class="task-main"><div class="task-title-line"><strong>'+esc(t.title)+'</strong><span class="task-owner">ของ '+esc(subjectName)+'</span></div><small>'+esc(categoryNames[t.category]||t.category)+' · '+time+' · '+status+(t.details?" · "+esc(t.details):"")+'</small></div><div class="chore-actions">'+(t.todayLog?.status==="done"?'<button class="mini-button" disabled>เสร็จแล้ว</button>':'<button class="mini-button" data-done="'+t.id+'">บันทึกว่าทำแล้ว</button>')+controls+'</div></div>';
}
document.addEventListener("click",async event=>{
 const editTask=event.target.closest("[data-edit-task]");
 if(editTask){const task=tasks.find(t=>t.id===editTask.dataset.editTask);if(!task||!canEditRecord(task.created_by,task.subject_profile_id))return;if(task.todayLog?.status==="done"){alert("รายการนี้ทำเสร็จแล้ว แก้ไขไม่ได้เพื่อรักษาประวัติ");return;}const title=prompt("แก้ไขชื่อกิจวัตร",task.title);if(title===null)return;if(!title.trim())return alert("กรุณาระบุชื่อรายการ");const date=prompt("เริ่มทำวันที่ (YYYY-MM-DD)",task.scheduled_date||selectedTaskDate);if(date===null)return;const time=prompt("เวลา (HH:mm) เว้นว่างได้",task.scheduled_time||"");if(time===null)return;const details=prompt("รายละเอียดเพิ่มเติม",task.details||"");if(details===null)return;const {error}=await supabase.from("care_tasks").update({title:title.trim(),scheduled_date:date,scheduled_time:time.trim()||null,details:details.trim()||null,updated_by:user.id}).eq("id",task.id).eq("household_id",householdId).eq("is_active",true);if(error){alert("แก้ไขกิจวัตรไม่สำเร็จ: "+error.message);return;}await loadTasks(selectedTaskDate);renderToday();return;}
 const archiveTask=event.target.closest("[data-archive-task]");
 if(archiveTask){const task=tasks.find(t=>t.id===archiveTask.dataset.archiveTask);if(!task||!canEditRecord(task.created_by,task.subject_profile_id)||!confirm("ยืนยันเก็บรายการนี้เข้าคลัง? ประวัติที่บันทึกไว้จะยังคงอยู่"))return;const {error}=await supabase.from("care_tasks").update({is_active:false,updated_by:user.id}).eq("id",task.id).eq("household_id",householdId);if(error){alert("เก็บรายการไม่สำเร็จ: "+error.message);return;}await loadTasks(selectedTaskDate);renderToday();}
});
async function logTask(id,status){
  const {error}=await supabase.from("care_task_logs").insert({household_id:householdId,task_id:id,task_date:selectedTaskDate,status,completed_by:status==="done"?user.id:null,recorded_by:user.id});
  if(error){alert("บันทึกไม่สำเร็จ: "+error.message);return;} await loadTasks(); renderToday();
}
$("task-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const subject=$("task-profile").value;
  if(!subject){msg("task-message","เลือกประวัติสมาชิกก่อนนะ");return;}
  const repeat=$("task-repeat").value;
  const weekdays=[...$("task-repeat-days").querySelectorAll("input:checked")].map(x=>Number(x.value));
  if(repeat==="weekly"&&!weekdays.length){msg("task-message","เลือกวันที่ต้องการทำซ้ำก่อนนะ");return;}
  let medicationId=null,createdMedication=false;
  const isMedication=$("task-category").value==="medication";
  if(isMedication){
    const choice=$("task-medication-select").value;
    if(!choice){msg("task-message","เลือกยาจากคลังยา หรือเลือกเพิ่มยาใหม่ก่อนนะ");return;}
    if(choice==="__new__"){
      const thai=$("task-new-med-thai").value.trim(),english=$("task-new-med-english").value.trim(),generic=$("task-new-med-generic").value.trim();
      if(!thai&&!english&&!generic){msg("task-message","กรุณาระบุชื่อยาอย่างน้อยหนึ่งช่อง");return;}
      const {data:newMed,error:medError}=await supabase.from("medications").insert({household_id:householdId,subject_profile_id:subject,thai_name:thai||null,english_name:english||null,generic_name:generic||null,strength_and_form:$("task-new-med-strength").value.trim()||null,directions:$("task-new-med-directions").value.trim()||null,special_warnings:$("task-new-med-warnings").value.trim()||null,schedule:[],source_type:"unknown",verification_status:"pending",created_by:user.id,status:"active"}).select("id").single();
      if(medError){msg("task-message","เพิ่มยาเข้าคลังไม่สำเร็จ: "+medError.message);return;}
      medicationId=newMed.id;createdMedication=true;
    }else medicationId=choice;
  }
  const selectedMed=medications.find(m=>m.id===medicationId);
  const taskTitle=$("task-title").value.trim()||(selectedMed?.thai_name||selectedMed?.english_name||selectedMed?.generic_name||"");
  if(!taskTitle){msg("task-message","กรุณาระบุชื่องาน");return;}
  const payload={household_id:householdId,subject_profile_id:subject,title:taskTitle,category:$("task-category").value,medication_id:medicationId,scheduled_date:$("task-date").value||localDate(),scheduled_time:$("task-time").value||null,details:$("task-details").value.trim()||null,recurrence_rule:repeat==="none"?null:{frequency:repeat,weekdays},recurrence_until:$("task-repeat-until").value||null,created_by:user.id};
  const {error}=await supabase.from("care_tasks").insert(payload); if(error){if(createdMedication)await supabase.from("medications").delete().eq("id",medicationId).eq("household_id",householdId);msg("task-message",error.message);return;}
  e.target.reset();$("task-date").value=selectedTaskDate||localDate();refreshTaskMedicationSelect();closeCreateForm("task-form");msg("task-message","เพิ่มกิจวัตรแล้ว",true);msg("app-notice","เพิ่มกิจวัตรแล้ว",true);await loadTasks(selectedTaskDate);renderToday();
});


async function loadHouseholdChores(){
  const {data,error}=await supabase.from("household_chores")
    .select("id,title,details,assigned_profile_id,due_at,status,created_at,created_by,updated_by,completed_at")
    .eq("household_id",householdId)
    .order("due_at",{ascending:true,nullsFirst:false})
    .order("created_at",{ascending:false});
  if(error){msg("chore-message","โหลดงานบ้านไม่สำเร็จ: "+error.message);return;}
  householdChores=data||[];
  renderHouseholdChores();
  if(typeof renderHome==="function" && householdId) renderHome();
}
function householdChoreHtml(chore){
 const assignee=members.find(p=>p.id===chore.assigned_profile_id)?.display_name||"ยังไม่มอบหมาย";
 const status=({pending:"รอทำ",in_progress:"กำลังทำ",done:"ทำเสร็จแล้ว",not_done:"ไม่ทำ"})[chore.status]||"รอทำ";
 const actions=chore.status==="pending"?'<button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="in_progress">เริ่มทำ</button><button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="done">ทำเสร็จแล้ว</button><button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="not_done">ไม่ทำ</button>':chore.status==="in_progress"?'<button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="pending">กลับไปรอทำ</button><button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="done">ทำเสร็จแล้ว</button><button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="not_done">ไม่ทำ</button>':'<button type="button" class="mini-button" data-chore-status="'+chore.id+'" data-next-status="pending">เปิดงานอีกครั้ง</button>';
 const controls=canEditRecord(chore.created_by,chore.assigned_profile_id)?'<button type="button" class="mini-button" data-edit-chore="'+chore.id+'">แก้ไข</button>'+'<button type="button" class="mini-button" data-delete-chore="'+chore.id+'">ลบ</button>':"";
 return '<div class="list-item chore-item"><div class="task-main"><div class="task-title-line"><strong>'+esc(chore.title)+'</strong><span class="chore-status '+chore.status+'">'+status+'</span></div><small>มอบหมายให้ '+esc(assignee)+' · '+(chore.due_at?dateTime(chore.due_at):"ไม่กำหนดเวลา")+(chore.details?"<br>"+esc(chore.details):"")+'</small></div><div class="chore-actions">'+actions+controls+'</div></div>';
}
function renderHouseholdChores(){
  const open=householdChores.filter(c=>c.status==="pending"||c.status==="in_progress");
  const selectedDate=$("chore-history-date")?.value||localDate();
  const closed=householdChores.filter(c=>(c.status==="done"||c.status==="not_done")&&localDate(new Date(c.completed_at||c.updated_at||c.created_at))===selectedDate);
  $("chore-open-total").textContent=open.length+" รายการ";
  $("household-chore-list").innerHTML=open.length?open.map(householdChoreHtml).join(""):'<p class="empty">ไม่มีรายการที่รอทำหรือกำลังทำ</p>';
  $("chore-done-total").textContent=closed.length+" รายการ";
  $("household-chore-done").innerHTML=closed.length?closed.map(householdChoreHtml).join(""):'<p class="empty">ยังไม่มีรายการที่ปิดในวันที่เลือก</p>';
}
$("chore-history-date").value=localDate();
$("chore-history-date").addEventListener("change",renderHouseholdChores);
$("household-chore-form").addEventListener("submit",async(e)=>{
  e.preventDefault();
  const title=$("chore-title").value.trim();
  if(!title){msg("chore-message","ใส่งานที่ต้องทำก่อนนะ");return;}
  const dueValue=$("chore-due").value;
  const payload={
    household_id:householdId,
    title,
    details:$("chore-details").value.trim()||null,
    assigned_profile_id:$("chore-assignee").value||null,
    due_at:dueValue?new Date(dueValue).toISOString():null,
    created_by:user.id
  };
  const button=e.submitter||e.target.querySelector('button[type="submit"]');
  button.disabled=true;
  try{
    const {error}=await supabase.from("household_chores").insert(payload);
    if(error)throw error;
    e.target.reset();closeCreateForm("household-chore-form");
    msg("chore-message","เพิ่มรายการแล้ว",true);msg("app-notice","เพิ่มรายการที่ขอวานแล้ว",true);
    await loadHouseholdChores();
  }catch(err){msg("chore-message",err.message||"เพิ่มงานไม่สำเร็จ");}
  finally{button.disabled=false;}
});
document.addEventListener("click",async(event)=>{
  const edit=event.target.closest("[data-edit-chore]");
  if(edit){const chore=householdChores.find(c=>c.id===edit.dataset.editChore);if(!chore||!canEditRecord(chore.created_by,chore.assigned_profile_id))return;
    const title=prompt("แก้ไขรายการ",chore.title);if(title===null)return;if(!title.trim()){alert("กรุณาระบุชื่องาน");return;}
    const details=prompt("รายละเอียด",chore.details||"");if(details===null)return;
    const choices=members.map((p,i)=>(i+1)+". "+p.display_name).join("\n");
    const currentAssignee=members.findIndex(p=>p.id===chore.assigned_profile_id);
    const assigneeChoice=prompt("มอบหมายให้ใคร? พิมพ์เลข 0 หากไม่ระบุ\n0. ไม่ระบุ\n"+choices,String(currentAssignee<0?0:currentAssignee+1));if(assigneeChoice===null)return;
    const assigneeIndex=Number(assigneeChoice),assignedProfileId=assigneeIndex===0?null:members[assigneeIndex-1]?.id;
    if(!Number.isInteger(assigneeIndex)||assigneeIndex<0||assigneeIndex>members.length){alert("เลือกผู้รับมอบหมายไม่ถูกต้อง");return;}
    const due=prompt("กำหนดวันเวลา (YYYY-MM-DDTHH:mm) เว้นว่างได้",chore.due_at?localDateTimeValue(new Date(chore.due_at)):"");if(due===null)return;
    const {error}=await supabase.from("household_chores").update({title:title.trim(),details:details.trim()||null,assigned_profile_id:assignedProfileId,due_at:due.trim()?new Date(due).toISOString():null,updated_by:user.id}).eq("id",chore.id).eq("household_id",householdId);
    if(error){alert("แก้ไขรายการไม่สำเร็จ: "+error.message);return;}await loadHouseholdChores();return;
  }
  const del=event.target.closest("[data-delete-chore]");
  if(del){const chore=householdChores.find(c=>c.id===del.dataset.deleteChore);if(!chore||!canEditRecord(chore.created_by,chore.assigned_profile_id))return;
    if(!confirm("ยืนยันลบรายการนี้ถาวรหรือไม่?"))return;
    const {error}=await supabase.from("household_chores").delete().eq("id",chore.id).eq("household_id",householdId);
    if(error){alert("ลบรายการไม่สำเร็จ: "+error.message);return;}await loadHouseholdChores();return;
  }
  const button=event.target.closest("[data-chore-status]");
  if(!button)return;
  const id=button.dataset.choreStatus,next=button.dataset.nextStatus;
  button.disabled=true;
  try{
    const {data,error}=await supabase.from("household_chores")
      .update({status:next,updated_by:user.id,completed_at:(next==="done"||next==="not_done")?new Date().toISOString():null})
      .eq("id",id).eq("household_id",householdId)
      .select("id").maybeSingle();
    if(error)throw error;
    if(!data)throw new Error("ไม่มีสิทธิ์เปลี่ยนสถานะงานนี้ หรือรายการถูกเปลี่ยนไปแล้ว");
    await loadHouseholdChores();
  }catch(err){msg("chore-message",err.message||"เปลี่ยนสถานะไม่สำเร็จ");}
  finally{button.disabled=false;}
});


async function markFamilyMessagesRead(){ return; }
let familyServiceWorkerRegistration=null;
async function registerFamilyServiceWorker(){
 if(!("serviceWorker" in navigator))return null;
 try{familyServiceWorkerRegistration=await navigator.serviceWorker.register("./service-worker.js");return familyServiceWorkerRegistration;}
 catch(err){console.warn("Service worker unavailable",err);return null;}
}
function decodeVapidKey(value){
 const padded=value+"=".repeat((4-value.length%4)%4);
 const raw=atob(padded.replace(/-/g,"+").replace(/_/g,"/"));
 return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}
async function syncFamilyPushButton(){
 const button=$("push-toggle");if(!button)return;
 button.classList.remove("hidden");
 const appleMobile=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const installed=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 if(appleMobile&&!installed){
  button.disabled=true;button.textContent="เพิ่มหน้าจอโฮมก่อน";button.title="บน iPhone/iPad ให้กดแชร์ > เพิ่มไปยังหน้าจอโฮม แล้วเปิด Family Care จากไอคอน";return;
 }
 if(!PUSH_VAPID_PUBLIC_KEY||!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
  button.disabled=true;button.textContent="แจ้งเตือนไม่รองรับ";button.title="เบราว์เซอร์นี้ยังไม่รองรับ Web Push";return;
 }
 try{
  const registration=familyServiceWorkerRegistration||await registerFamilyServiceWorker();
  const subscription=registration?await registration.pushManager.getSubscription():null;
  button.disabled=!registration;button.textContent=subscription?"ปิดแจ้งเตือน":"เปิดแจ้งเตือน";
 }catch(err){button.disabled=true;button.textContent="แจ้งเตือนยังไม่พร้อม";console.warn("Push status unavailable",err);}
}
async function toggleFamilyPush(){
 const button=$("push-toggle");if(!button||!user||!householdId)return;
 button.disabled=true;
 try{
  const registration=familyServiceWorkerRegistration||await registerFamilyServiceWorker();
  if(!registration)throw new Error("ลงทะเบียนการแจ้งเตือนไม่สำเร็จ");
  let subscription=await registration.pushManager.getSubscription();
  if(subscription){
   const endpoint=subscription.endpoint;
   const {error}=await supabase.from("family_push_subscriptions").delete().eq("user_id",user.id).eq("endpoint",endpoint);
   if(error)throw error;
   await subscription.unsubscribe();
   button.textContent="เปิดแจ้งเตือน";
   msg("app-notice","ปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว",true);
   return;
  }
  if(Notification.permission==="denied")throw new Error("การแจ้งเตือนถูกปิดในตั้งค่าเบราว์เซอร์ กรุณาอนุญาตจากการตั้งค่าอุปกรณ์ก่อน");
  const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
  if(permission!=="granted")throw new Error("ยังไม่ได้อนุญาตให้ส่งการแจ้งเตือน");
  subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapidKey(PUSH_VAPID_PUBLIC_KEY)});
  const keys=subscription.toJSON().keys||{};
  if(!keys.p256dh||!keys.auth)throw new Error("อ่านข้อมูลการสมัครรับแจ้งเตือนไม่สำเร็จ");
  const {error}=await supabase.from("family_push_subscriptions").upsert({
   user_id:user.id,household_id:householdId,endpoint:subscription.endpoint,p256dh:keys.p256dh,auth:keys.auth,user_agent:navigator.userAgent
  },{onConflict:"endpoint"});
  if(error){await subscription.unsubscribe();throw error;}
  button.textContent="ปิดแจ้งเตือน";
  msg("app-notice","เปิดรับการแจ้งเตือนบนอุปกรณ์นี้แล้ว",true);
 }catch(err){
  msg("app-notice",err.message||"เปิดการแจ้งเตือนไม่สำเร็จ");
 }finally{button.disabled=false;}
}
$("push-toggle").addEventListener("click",toggleFamilyPush);
function renderMessageRecipientChoices(){const choices=householdUsers.filter(m=>m.user_id!==user.id).map(m=>'<label class="message-recipient"><input type="checkbox" value="'+m.user_id+'"><span>'+esc(m.display_name)+'</span></label>').join("")||'<p class="empty">ยังไม่มีคนอื่นในบ้านที่ใช้แอป</p>';const target=$("family-message-recipients"),callTarget=$("family-call-recipients");if(target)target.innerHTML=choices;if(callTarget)callTarget.innerHTML=choices;}
function messageSenderName(id){return householdUsers.find(m=>m.user_id===id)?.display_name||"คนในบ้าน";}
function familyMessagePostitHtml(message,recipients,replies,readRow){
 const colors=["postit-yellow","postit-pink","postit-green","postit-blue","postit-lilac"],color=colors[Math.abs([...message.id].reduce((n,c)=>n+c.charCodeAt(0),0))%colors.length],names=recipients.map(r=>messageSenderName(r.recipient_user_id)).join(", "),lastRead=readRow?.last_read_at||null;
 const quickCall=message.kind==="call"&&message.title==="สะกิดด่วน"&&!message.body;const unread=replies.filter(r=>r.author_user_id!==user.id&&(!lastRead||new Date(r.created_at)>new Date(lastRead))).length,preview=replies.length?replies[replies.length-1].body:(quickCall?"แตะเพื่อสะกิดตอบหรือพูดคุย":message.body);
 const controls=canEditRecord(message.sender_user_id)?'<div class="postit-manage"><button type="button" class="mini-button" data-edit-post="'+message.id+'">แก้ไข</button><button type="button" class="mini-button" data-delete-post="'+message.id+'">ลบ</button></div>':"";
 return '<article id="postit-'+message.id+'" class="postit '+color+'"><button type="button" class="postit-open" data-open-post="'+message.id+'"><span class="postit-top"><span>'+(message.kind==="call"?(message.title==="สะกิดด่วน"?"👋 สะกิดด่วน":"📣 เรียกสมาชิก"):message.kind==="question"?"❓ ฝากถาม":message.kind==="note"?"📝 โน้ตเตือนความจำ":"💌 ฝากข้อความ")+'</span><small>'+new Date(message.created_at).toLocaleTimeString("th-TH",{hour:"2-digit",minute:"2-digit"})+'</small></span><h3>'+esc(message.title)+'</h3><p class="postit-body">'+esc(preview)+'</p><span class="postit-byline">จาก '+esc(messageSenderName(message.sender_user_id))+' · '+(names?"ถึง "+esc(names):"ทุกคนในบ้าน")+'</span><span class="postit-card-foot">💬 '+replies.length+' ข้อความ'+(unread?'<b class="postit-unread">คำตอบใหม่ '+unread+'</b>':"")+'</span></button>'+controls+'</article>';
}
async function loadFamilyMessages(){
 const target=$("family-message-board");if(!target||!householdId)return;
 const {data:messages,error}=await supabase.from("family_messages").select("*").eq("household_id",householdId).order("created_at",{ascending:false}).limit(500);
 if(error){target.innerHTML='<p class="empty">โหลดโพสต์อิทไม่สำเร็จ: '+esc(error.message)+'</p>';return;}
 calendarMessages=messages||[];familyMessages=showAllFamilyMessages?calendarMessages:calendarMessages.filter(m=>familyMessageDisplayDate(m)===selectedPostDate);$("family-message-date").value=selectedPostDate;
 const viewButton=$("family-message-view-all");if(viewButton){viewButton.textContent=showAllFamilyMessages?"ดูตามวันที่":"ดูทั้งหมด";viewButton.setAttribute("aria-pressed",String(showAllFamilyMessages));}
 if(!familyMessages.length){target.innerHTML='<div class="postit-board-empty">🌷<strong>วันนี้ยังไม่มีกระดาษโน้ต</strong><span>แปะข้อความแรกไว้ให้คนในบ้านได้เลย</span></div>';return;}
 const ids=familyMessages.map(m=>m.id);
 const [rr,pr,readr]=await Promise.all([supabase.from("family_message_recipients").select("*").in("message_id",ids),supabase.from("family_message_replies").select("*").in("message_id",ids).order("created_at",{ascending:true}),supabase.from("family_message_reads").select("message_id,last_read_at").eq("household_id",householdId).eq("user_id",user.id).in("message_id",ids)]);
 if(rr.error||pr.error||readr.error){target.innerHTML='<p class="empty">โหลดรายละเอียดโพสต์อิทไม่สำเร็จ</p>';return;}
 const recipients=rr.data||[],replies=pr.data||[],reads=readr.data||[];
 const unread=familyMessages.reduce((n,m)=>{const read=reads.find(x=>x.message_id===m.id)?.last_read_at;return n+replies.filter(r=>r.message_id===m.id&&r.author_user_id!==user.id&&(!read||new Date(r.created_at)>new Date(read))).length;},0);
 const badge=$("postit-unread-badge");if(badge){badge.textContent=String(unread);badge.classList.toggle("hidden",unread===0);}
 target.innerHTML='<div class="postit-board-wall">'+familyMessages.map(m=>familyMessagePostitHtml(m,recipients.filter(r=>r.message_id===m.id),replies.filter(r=>r.message_id===m.id),reads.find(x=>x.message_id===m.id))).join("")+'</div>';
}
async function openFamilyMessage(messageId){
 const message=familyMessages.find(m=>m.id===messageId);if(!message)return;activeFamilyMessage=message;
 const [rr,pr]=await Promise.all([supabase.from("family_message_recipients").select("*").eq("message_id",messageId),supabase.from("family_message_replies").select("*").eq("message_id",messageId).order("created_at",{ascending:true})]);
 if(rr.error||pr.error){alert("เปิดบทสนทนาไม่สำเร็จ");return;}
 const recipients=rr.data||[],replies=pr.data||[],mine=recipients.find(r=>r.recipient_user_id===user.id),isNote=message.kind==="note",isQuickCall=message.kind==="call"&&message.title==="สะกิดด่วน"&&!message.body,canAcceptCall=message.kind==="call"&&!!mine&&!mine.accepted_at,canReply=!isNote&&(message.sender_user_id===user.id||(!!mine&&(message.kind!=="call"||!!mine.accepted_at))),now=new Date().toISOString();
 const {error:readError}=await supabase.from("family_message_reads").upsert({message_id:messageId,household_id:householdId,user_id:user.id,last_read_at:now},{onConflict:"message_id,user_id"});
 if(readError){alert("บันทึกสถานะอ่านไม่สำเร็จ: "+readError.message);return;}
 if(mine){const {error}=await supabase.from("family_message_recipients").update({read_at:now}).eq("message_id",messageId).eq("recipient_user_id",user.id);if(error){alert("บันทึกสถานะอ่านไม่สำเร็จ");return;}}
 const postControls=canEditRecord(message.sender_user_id)?'<div class="chat-manage"><button type="button" class="mini-button" data-edit-post="'+message.id+'">แก้ไขโพสต์</button><button type="button" class="mini-button" data-delete-post="'+message.id+'">ลบโพสต์</button></div>':"";
 $("family-chat-messages").innerHTML='<div class="chat-day-divider"><span>'+new Date(message.created_at).toLocaleDateString("th-TH",{dateStyle:"long"})+'</span></div><div class="chat-message-row '+(message.sender_user_id===user.id?"mine":"")+'"><div class="chat-message"><small>'+esc(messageSenderName(message.sender_user_id))+' · โพสต์อิท</small><p>'+esc(message.body)+'</p><time>'+dateTime(message.created_at)+'</time>'+postControls+'</div></div>'+replies.map(r=>'<div class="chat-message-row '+(r.author_user_id===user.id?"mine":"")+'"><div class="chat-message"><small>'+esc(messageSenderName(r.author_user_id))+'</small><p>'+esc(r.body)+'</p><time>'+dateTime(r.created_at)+'</time>'+(canEditRecord(r.author_user_id)?'<div class="chat-manage"><button type="button" class="mini-button" data-edit-reply="'+r.id+'">แก้ไข</button><button type="button" class="mini-button" data-delete-reply="'+r.id+'">ลบ</button></div>':"")+'</div></div>').join("");
 $("family-chat-title").textContent=message.title;$("family-chat-subtitle").textContent="เริ่มโดย "+messageSenderName(message.sender_user_id);
 $("family-chat-reply-form").classList.toggle("hidden",!canReply);$("family-chat-accept-call").classList.toggle("hidden",!canAcceptCall);$("family-chat-accept-call").textContent=isQuickCall?"สะกิดตอบ 👋":"รับสายและเริ่มคุย 💬";$("family-chat-accept-call").dataset.messageId=message.id;$("family-chat-accept-call").dataset.responseMode=isQuickCall?"poke":"chat";$("family-chat-talk-call").classList.toggle("hidden",!(canAcceptCall&&isQuickCall));$("family-chat-talk-call").dataset.messageId=message.id;$("family-chat-readonly").classList.toggle("hidden",canReply||canAcceptCall);$("family-chat-readonly").textContent=isNote?"โหมดเตือนความจำนี้ไม่มีการตอบกลับ ♡":message.kind==="call"?"รอผู้รับตอบรับการเรียกก่อนเริ่มสนทนา ♡":"โพสต์นี้เปิดให้อ่านได้ แต่ผู้โพสต์ยังไม่ได้เลือกให้คุณตอบกลับ ♡";const quick=$("family-chat-quick-replies");const options=Array.isArray(message.reply_options)?message.reply_options:[];quick.innerHTML=canReply&&options.length?options.map(o=>'<button type="button" class="mini-button" data-quick-reply="'+esc(o)+'">'+esc(o)+'</button>').join(""):"";$("family-chat-input").value="";$("family-chat-dialog").showModal();$("family-chat-messages").scrollTop=$("family-chat-messages").scrollHeight;await loadFamilyMessages();
}
document.addEventListener("click",async event=>{
 const b=event.target.closest("[data-open-post]");if(b)openFamilyMessage(b.dataset.openPost);
 const quick=event.target.closest("[data-quick-reply]");if(quick){$("family-chat-input").value=quick.dataset.quickReply;$("family-chat-input").focus();}
 const editPost=event.target.closest("[data-edit-post]");
 if(editPost){const m=familyMessages.find(x=>x.id===editPost.dataset.editPost);if(!m||!canEditRecord(m.sender_user_id))return;const title=prompt("แก้ไขหัวข้อ",m.title);if(title===null)return;if(!title.trim())return alert("กรุณาระบุหัวข้อ");const body=prompt("แก้ไขข้อความ",m.body);if(body===null)return;if(!body.trim())return alert("กรุณาระบุข้อความ");const {error}=await supabase.from("family_messages").update({title:title.trim(),body:body.trim()}).eq("id",m.id).eq("household_id",householdId);if(error)return alert("แก้ไขโพสต์ไม่สำเร็จ: "+error.message);await loadFamilyMessages();if($("family-chat-dialog").open)await openFamilyMessage(m.id);}
 const delPost=event.target.closest("[data-delete-post]");
 if(delPost){const m=familyMessages.find(x=>x.id===delPost.dataset.deletePost);if(!m||!canEditRecord(m.sender_user_id)||!confirm("ลบโพสต์นี้และบทสนทนาทั้งหมดในโพสต์นี้หรือไม่?"))return;const {error}=await supabase.from("family_messages").delete().eq("id",m.id).eq("household_id",householdId);if(error)return alert("ลบโพสต์ไม่สำเร็จ: "+error.message);if(activeFamilyMessage?.id===m.id){$("family-chat-dialog").close();activeFamilyMessage=null;}await loadFamilyMessages();}
 const editReply=event.target.closest("[data-edit-reply]");
 if(editReply){const {data:r,error:readError}=await supabase.from("family_message_replies").select("*").eq("id",editReply.dataset.editReply).single();if(readError||!r||!canEditRecord(r.author_user_id))return;const body=prompt("แก้ไขคำตอบ",r.body);if(body===null)return;if(!body.trim())return alert("กรุณาระบุข้อความ");const {error}=await supabase.from("family_message_replies").update({body:body.trim()}).eq("id",r.id);if(error)return alert("แก้ไขคำตอบไม่สำเร็จ: "+error.message);await openFamilyMessage(r.message_id);}
 const delReply=event.target.closest("[data-delete-reply]");
 if(delReply){const {data:r,error:readError}=await supabase.from("family_message_replies").select("*").eq("id",delReply.dataset.deleteReply).single();if(readError||!r||!canEditRecord(r.author_user_id)||!confirm("ยืนยันลบคำตอบนี้หรือไม่?"))return;const {error}=await supabase.from("family_message_replies").delete().eq("id",r.id);if(error)return alert("ลบคำตอบไม่สำเร็จ: "+error.message);await openFamilyMessage(r.message_id);}
});
async function respondToFamilyCall(messageId,mode,button){if(!messageId)return;button.disabled=true;try{const {data:recipient,error}=await supabase.from("family_message_recipients").select("accepted_at").eq("message_id",messageId).eq("recipient_user_id",user.id).single();if(error)throw error;if(!recipient.accepted_at){const {error:updateError}=await supabase.from("family_message_recipients").update({accepted_at:new Date().toISOString(),reminder_enabled:false}).eq("message_id",messageId).eq("recipient_user_id",user.id);if(updateError)throw updateError;}const {error:notifyError}=await supabase.functions.invoke("family-push",{body:{mode:"call_accepted",message_id:messageId,response_mode:mode}});if(notifyError)console.warn("Call response notification unavailable",notifyError);if(mode==="poke"){$("family-chat-dialog").close();msg("app-notice","สะกิดตอบกลับแล้ว 👋",true);await loadFamilyMessages();return;}const {data:message,error:messageError}=await supabase.from("family_messages").select("*").eq("id",messageId).single();if(messageError)throw messageError;familyMessages=[...familyMessages.filter(m=>m.id!==messageId),message];await openFamilyMessage(messageId);}catch(err){msg("family-chat-status",err.message||"ตอบรับการเรียกไม่สำเร็จ");}finally{button.disabled=false;}}$("family-chat-accept-call").addEventListener("click",()=>respondToFamilyCall($("family-chat-accept-call").dataset.messageId,$("family-chat-accept-call").dataset.responseMode||"chat",$("family-chat-accept-call")));$("family-chat-talk-call").addEventListener("click",()=>respondToFamilyCall($("family-chat-talk-call").dataset.messageId,"chat",$("family-chat-talk-call")));
$("family-chat-close").addEventListener("click",()=>$("family-chat-dialog").close());
$("family-chat-dialog").addEventListener("click",event=>{if(event.target===$("family-chat-dialog"))$("family-chat-dialog").close();});
$("family-message-date").addEventListener("change",async()=>{showAllFamilyMessages=false;selectedPostDate=$("family-message-date").value||localDate();await loadFamilyMessages();});
$("family-message-view-all").addEventListener("click",async()=>{showAllFamilyMessages=!showAllFamilyMessages;await loadFamilyMessages();});
$("family-message-today").addEventListener("click",async()=>{showAllFamilyMessages=false;selectedPostDate=localDate();$("family-message-date").value=selectedPostDate;await loadFamilyMessages();});
$("family-chat-reply-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!activeFamilyMessage)return;const input=$("family-chat-input"),body=input.value.trim();if(!body)return;const button=e.submitter||e.target.querySelector("button");button.disabled=true;
 try{const {error}=await supabase.from("family_message_replies").insert({message_id:activeFamilyMessage.id,household_id:householdId,author_user_id:user.id,body});if(error)throw error;input.value="";await openFamilyMessage(activeFamilyMessage.id);}
 catch(err){msg("family-chat-status",err.message||"ส่งข้อความไม่สำเร็จ");}finally{button.disabled=false;}
});
async function sendQuickCall(recipientId,button){if(!recipientId||recipientId===user.id)return;button.disabled=true;try{const {data:message,error}=await supabase.from("family_messages").insert({household_id:householdId,kind:"call",title:"สะกิดด่วน",body:"",reply_options:[],sender_user_id:user.id}).select("*").single();if(error)throw error;const {error:recipientError}=await supabase.from("family_message_recipients").insert({message_id:message.id,household_id:householdId,recipient_user_id:recipientId,reminder_enabled:false});if(recipientError)throw recipientError;const {error:pushError}=await supabase.functions.invoke("family-push",{body:{mode:"message",message_id:message.id}});if(pushError)console.warn("Quick call notification unavailable",pushError);msg("app-notice","ส่งสะกิดด่วนถึง "+messageSenderName(recipientId)+" แล้ว 👋",true);await loadFamilyMessages();}catch(err){msg("app-notice",err.message||"ส่งสะกิดด่วนไม่สำเร็จ");}finally{button.disabled=false;}}document.addEventListener("click",event=>{const button=event.target.closest("[data-quick-call-user]");if(button)sendQuickCall(button.dataset.quickCallUser,button);});
$("family-call-form").addEventListener("submit",async e=>{
 e.preventDefault();const selected=[...$("family-call-recipients").querySelectorAll("input:checked")].map(x=>x.value);if(!selected.length){msg("family-call-status","เลือกสมาชิกที่ต้องการเรียกก่อนนะ");return;}
 const button=e.submitter||e.target.querySelector('button[type="submit"]');button.disabled=true;
 try{
  const names=selected.map(messageSenderName);const body=$("family-call-body").value.trim()||"ขอคุยด้วยหน่อยนะ";
  const {data:message,error}=await supabase.from("family_messages").insert({household_id:householdId,kind:"call",title:"เรียก "+names.join(", "),body,reply_options:[],sender_user_id:user.id}).select("*").single();if(error)throw error;
  const {error:recipientError}=await supabase.from("family_message_recipients").insert(selected.map(recipient_user_id=>({message_id:message.id,household_id:householdId,recipient_user_id,reminder_enabled:false})));if(recipientError)throw recipientError;
  const {error:pushError}=await supabase.functions.invoke("family-push",{body:{mode:"message",message_id:message.id}});if(pushError)console.warn("Call notification unavailable",pushError);
  e.target.reset();closeCreateForm("family-call-form");msg("app-notice","ส่งเสียงเรียกสมาชิกแล้ว 📣",true);selectedPostDate=localDate();$("family-message-date").value=selectedPostDate;await loadFamilyMessages();
 }catch(err){msg("family-call-status",err.message||"เรียกสมาชิกไม่สำเร็จ");}finally{button.disabled=false;}
});
$("family-message-form").addEventListener("submit",async e=>{
 e.preventDefault();const title=$("family-message-title").value.trim(),body=$("family-message-body").value.trim(),selected=[...$("family-message-recipients").querySelectorAll("input:checked")].map(x=>x.value);
 const kind=$("family-message-kind").value;if(!title||!body){msg("family-message-status","ใส่หัวข้อและข้อความก่อนนะ");return;}if(kind!=="note"&&!selected.length){msg("family-message-status","เลือกคนที่ตอบกลับได้อย่างน้อย 1 คนก่อนนะ");return;}if(kind==="note"&&!selected.length&&($("family-message-reminder-date").value||$("family-message-reminder-time").value)){msg("family-message-status","เลือกผู้รับการเตือนความจำก่อนนะ");return;}
 const button=e.submitter||e.target.querySelector('button[type="submit"]');button.disabled=true;
 try{
  const options=$("family-message-options").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,8);const reminderDate=$("family-message-reminder-date").value,reminderTime=$("family-message-reminder-time").value;if(!reminderDate&&reminderTime)throw new Error("เลือกวันที่ก่อนกำหนดเวลาเตือนนะ");let firstReminderAt=null;if(reminderDate){const scheduled=new Date(`${reminderDate}T${reminderTime||"07:00"}:00+07:00`);if(Number.isNaN(scheduled.getTime())||scheduled.getTime()<=Date.now())throw new Error("วันที่และเวลาเริ่มแสดงต้องเป็นเวลาในอนาคต");firstReminderAt=scheduled.toISOString();}const {data:message,error}=await supabase.from("family_messages").insert({household_id:householdId,kind:$("family-message-kind").value,title,body,reply_options:options,first_reminder_at:firstReminderAt,sender_user_id:user.id}).select("*").single();if(error)throw error;
  if(selected.length){const {error:recipientError}=await supabase.from("family_message_recipients").insert(selected.map(recipient_user_id=>({message_id:message.id,household_id:householdId,recipient_user_id,reminder_enabled:true})));if(recipientError)throw recipientError;}
  const {error:pushError}=await supabase.functions.invoke("family-push",{body:{mode:"message",message_id:message.id}});if(pushError)console.warn("Family push delivery unavailable",pushError);
  e.target.reset();closeCreateForm("family-message-form");msg("family-message-status","แปะโพสต์อิทบนกระดานแล้ว 💛",true);showAllFamilyMessages=false;selectedPostDate=reminderDate||localDate();$("family-message-date").value=selectedPostDate;await loadFamilyMessages();
 }catch(err){msg("family-message-status",err.message||"สร้างโพสต์อิทไม่สำเร็จ");}finally{button.disabled=false;}
});
async function loadAppointments(){
 const {data,error}=await supabase.from("appointments").select("*").eq("household_id",householdId).order("appointment_at",{ascending:true});
 if(error){msg("appointment-message",error.message);return;}appointments=data||[];
 const html=appointments.length?appointments.map(a=>{
  const controls=canEditRecord(a.created_by,a.subject_profile_id)?(a.status==="scheduled"?'<button type="button" class="mini-button" data-edit-appointment="'+a.id+'">แก้ไข</button><button type="button" class="mini-button" data-cancel-appointment="'+a.id+'">ยกเลิก</button><button type="button" class="mini-button" data-delete-appointment="'+a.id+'">ลบ</button>':'<span class="muted">เก็บประวัติไว้</span>'):"";
  return '<div class="list-item"><div><strong>'+esc(a.hospital_name||"ระบุธุระ")+'</strong><small>'+esc(members.find(p=>p.id===a.subject_profile_id)?.display_name||"ประวัติเดิม")+' · '+esc(a.department||"ไม่ระบุสถานที่")+' · '+dateTime(a.appointment_at)+' · '+(a.status==="cancelled"?"ยกเลิกแล้ว":"นัดหมาย")+(a.details?" · "+esc(a.details):"")+'</small></div><div class="chore-actions">'+controls+'</div></div>';
 }).join(""):'<p class="empty">ยังไม่มีนัด</p>';
 $("appointment-list").innerHTML=html;
 const todays=appointments.filter(a=>a.status==="scheduled"&&localDate(new Date(a.appointment_at))===selectedTaskDate);
 $("upcoming-appointments").innerHTML=todays.length?htmlFromAppointments(todays):'<p class="empty">ไม่มีนัดในวันที่เลือก</p>';
}
function htmlFromAppointments(rows){return rows.map(a=>'<div class="list-item"><div><strong>'+esc(a.hospital_name||"ระบุธุระ")+'</strong><small>'+esc(members.find(p=>p.id===a.subject_profile_id)?.display_name||"ประวัติเดิม")+' · '+dateTime(a.appointment_at)+'</small></div><button type="button" class="mini-button" data-open-tab="appointments">ดูนัด</button></div>').join("");}
$("appointment-form").addEventListener("submit",async(e)=>{
  e.preventDefault();const subject=$("appt-profile").value;if(!subject){msg("appointment-message","เลือกประวัติสมาชิกก่อนนะ");return;}const payload={household_id:householdId,subject_profile_id:subject,hospital_name:$("appt-hospital").value.trim()||null,department:$("appt-department").value.trim()||null,appointment_at:new Date($("appt-date").value).toISOString(),details:$("appt-details").value.trim()||null,created_by:user.id};
  const {error}=await supabase.from("appointments").insert(payload);if(error){msg("appointment-message",error.message);return;}
  e.target.reset();closeCreateForm("appointment-form");msg("appointment-message","บันทึกนัดแล้ว",true);msg("app-notice","บันทึกนัดหมายแล้ว",true);await loadAppointments();renderToday();
});
document.addEventListener("click",async event=>{
 const editAppt=event.target.closest("[data-edit-appointment]");
 if(editAppt){const a=appointments.find(x=>x.id===editAppt.dataset.editAppointment);if(!a||!canEditRecord(a.created_by,a.subject_profile_id))return;
  const hospital=prompt("แก้ไขเรื่อง/ธุระ",a.hospital_name||"");if(hospital===null)return;
  const department=prompt("แก้ไขสถานที่",a.department||"");if(department===null)return;
  const dateValue=prompt("วันและเวลา (YYYY-MM-DDTHH:mm)",localDateTimeValue(new Date(a.appointment_at)));if(dateValue===null)return;
  const details=prompt("รายละเอียด",a.details||"");if(details===null)return;
  const {error}=await supabase.from("appointments").update({hospital_name:hospital.trim()||null,department:department.trim()||null,appointment_at:new Date(dateValue).toISOString(),details:details.trim()||null}).eq("id",a.id).eq("household_id",householdId).eq("status","scheduled");
  if(error){alert("แก้ไขนัดไม่สำเร็จ: "+error.message);return;}await loadAppointments();renderHome();return;
 }
 const deleteAppt=event.target.closest("[data-delete-appointment]");
  if(deleteAppt){const a=appointments.find(x=>x.id===deleteAppt.dataset.deleteAppointment);if(!a||!canEditRecord(a.created_by,a.subject_profile_id)||!confirm("ยืนยันลบนัดหมายนี้ถาวรหรือไม่?"))return;const {error}=await supabase.from("appointments").delete().eq("id",a.id).eq("household_id",householdId);if(error){alert("ลบนัดไม่สำเร็จ: "+error.message);return;}await loadAppointments();renderHome();return;}
  const cancelAppt=event.target.closest("[data-cancel-appointment]");
 if(cancelAppt){const a=appointments.find(x=>x.id===cancelAppt.dataset.cancelAppointment);if(!a||!canEditRecord(a.created_by,a.subject_profile_id)||!confirm("ยืนยันยกเลิกนัดนี้? ประวัติจะยังคงอยู่"))return;
  const {error}=await supabase.from("appointments").update({status:"cancelled"}).eq("id",a.id).eq("household_id",householdId);
  if(error){alert("ยกเลิกนัดไม่สำเร็จ: "+error.message);return;}await loadAppointments();renderHome();
 }
});
function collectMedicationSchedule(){
  const rows=[...$("med-schedule-rows").querySelectorAll(".med-schedule-row")];
  const schedule=[];
  for(const row of rows){
    const mode=row.querySelector(".med-days").value;
    const days=mode==="daily"?[0,1,2,3,4,5,6]:mode==="weekdays"?[0,1,2,3,4]:mode==="weekends"?[5,6]:[...row.querySelectorAll(".med-custom-days input:checked")].map(x=>Number(x.value));
    const time=row.querySelector(".med-time").value;
    const amount=Number(row.querySelector(".med-amount").value);
    const unit=row.querySelector(".med-unit").value.trim();
    if(!time||!Number.isFinite(amount)||amount<=0||!unit)return {error:"กรุณาระบุเวลา จำนวน และหน่วยให้ครบทุกช่วง"};
    if(!days.length)return {error:"กรุณาเลือกวันที่กินยาในแต่ละช่วงเวลา"};
    schedule.push({days,time,amount,unit});
  }
  return {schedule};
}
function addMedicationScheduleRow(){
  const row=document.createElement("div");
  row.className="med-schedule-row";
  row.innerHTML='<label>วันที่<select class="med-days"><option value="daily">ทุกวัน</option><option value="weekdays">จันทร์–ศุกร์</option><option value="weekends">เสาร์–อาทิตย์</option><option value="custom">เลือกวันเอง</option></select></label><div class="med-custom-days hidden"><label><input type="checkbox" value="0"> จ.</label><label><input type="checkbox" value="1"> อ.</label><label><input type="checkbox" value="2"> พ.</label><label><input type="checkbox" value="3"> พฤ.</label><label><input type="checkbox" value="4"> ศ.</label><label><input type="checkbox" value="5"> ส.</label><label><input type="checkbox" value="6"> อา.</label></div><label>เวลา<input class="med-time" type="time" value=""></label><div class="med-dose-fields"><label>จำนวน<input class="med-amount" type="number" min="0.001" step="0.001" value=""></label><label>หน่วย<input class="med-unit" maxlength="30" placeholder="เช่น เม็ด" value=""></label></div><button type="button" class="mini-button med-remove-row">ลบช่วงเวลานี้</button>';
  $("med-schedule-rows").append(row);syncMedicationScheduleRows();
}
function syncMedicationScheduleRows(){
  const container=$("med-schedule-rows"),rows=[...container.querySelectorAll(".med-schedule-row")];
  const empty=container.querySelector(".empty");if(empty)empty.classList.toggle("hidden",rows.length>0);
  rows.forEach(row=>{row.querySelector(".med-remove-row").disabled=false;});
}
$("med-add-schedule-row").addEventListener("click",addMedicationScheduleRow);
$("med-schedule-rows").addEventListener("change",event=>{
  if(event.target.matches(".med-days"))event.target.closest(".med-schedule-row").querySelector(".med-custom-days").classList.toggle("hidden",event.target.value!=="custom");
});
$("med-schedule-rows").addEventListener("click",event=>{
  const button=event.target.closest(".med-remove-row");if(!button)return;
  button.closest(".med-schedule-row").remove();syncMedicationScheduleRows();
});
function localDateTimeValue(date=new Date()){
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function medicationCardHtml(m){
  const owner=members.find(p=>p.id===m.subject_profile_id)?.display_name||"ไม่ทราบเจ้าของยา";
  const canEdit=canEditRecord(m.created_by,m.subject_profile_id);
  const schedule=Array.isArray(m.schedule)?m.schedule:[];
  const dayNames=["จ.","อ.","พ.","พฤ.","ศ.","ส.","อา."];
  const scheduleHtml=schedule.length?schedule.map(s=>'<span class="med-schedule-chip">'+(s.days?.length===7?"ทุกวัน":(s.days||[]).map(d=>dayNames[d]).join(","))+' · '+esc(s.time)+' · '+esc(s.amount)+' '+esc(s.unit)+'</span>').join(""):'<span class="muted">ยังไม่ได้กำหนดตารางเวลา</span>';
  const consistentUnits=schedule.length>0&&schedule.every(s=>s.unit===m.stock_unit);
  const dailyAmount=consistentUnits?schedule.reduce((n,s)=>n+Number(s.amount||0)*(s.days?.length||0)/7,0):0;
  const daysLeft=m.stock_quantity!==null&&m.stock_quantity!==undefined&&consistentUnits&&dailyAmount>0?Math.floor(Number(m.stock_quantity)/dailyAmount):null;
  const runOutDate=daysLeft===null?null:new Date(Date.now()+daysLeft*86400000).toLocaleDateString("th-TH");
  const stockText=m.stock_quantity===null||m.stock_quantity===undefined?"ยังไม่ได้บันทึกจำนวนคงเหลือ":Number(m.stock_quantity)+" "+esc(m.stock_unit||"หน่วย");
  const low=m.stock_quantity!==null&&((m.low_stock_threshold!==null&&Number(m.stock_quantity)<=Number(m.low_stock_threshold))||Number(m.stock_quantity)===0);
  const logs=medicationLogs.filter(l=>l.medication_id===m.id).slice(0,5);
  const statusNames={taken:"กินแล้ว",not_taken:"ไม่ได้กิน",postponed:"เลื่อน",uncertain:"ไม่แน่ใจ"};
  const logHtml=logs.length?logs.map(l=>{const actor=householdUsers.find(u=>u.user_id===l.recorded_by)?.display_name||"สมาชิก";return '<div class="med-log-row"><span>'+dateTime(l.event_at)+'</span><strong>'+esc(statusNames[l.status]||l.status)+'</strong><small>'+(l.status==="taken"&&l.dose_amount?esc(l.dose_amount)+' '+esc(l.dose_unit||""):"")+(l.note?" · "+esc(l.note):"")+' · บันทึกโดย '+esc(actor)+'</small></div>';}).join(""):'<p class="empty">ยังไม่มีประวัติการกินยา</p>';
  return '<article class="medicine-card">'+(m.packageImageUrl?'<img class="medicine-package-image" src="'+esc(m.packageImageUrl)+'" alt="ภาพบรรจุภัณฑ์ยา">':"")+'<div class="medicine-card-head"><div><span class="med-owner">ของ '+esc(owner)+'</span><h3>'+esc(m.thai_name||m.english_name||m.generic_name||"ยังไม่ระบุชื่อยา")+'</h3><p>'+esc(m.english_name||"")+(m.generic_name?" · "+esc(m.generic_name):"")+'</p><small>'+esc(m.strength_and_form||"")+' · '+(m.verification_status==="verified"?"ตรวจสอบแล้ว":m.verification_status==="needs_review"?"ต้องตรวจทาน":"รอตรวจสอบ")+'</small></div><span class="med-stock-status '+(low?"low":"")+'">'+(m.stock_quantity===null||m.stock_quantity===undefined?"ยังไม่นับ":Number(m.stock_quantity)===0?"หมดแล้ว":low?"ใกล้หมด":"คงเหลือ")+'</span></div>'+
  '<div class="med-schedule">'+scheduleHtml+'</div><div class="med-stock"><div><small>จำนวนคงเหลือ</small><strong>'+stockText+'</strong></div><div><small>คาดว่าใช้ได้</small><strong>'+(daysLeft===null?"ยังคำนวณไม่ได้":daysLeft+" วัน · ถึงประมาณ "+runOutDate)+'</strong></div></div>'+
  (m.expiry_date?'<small class="med-expiry">หมดอายุ '+new Date(m.expiry_date+"T12:00:00").toLocaleDateString("th-TH")+'</small>':"")+
  '<p class="med-directions">'+esc(m.directions||"ยังไม่มีวิธีใช้ที่ยืนยัน")+'</p><small class="med-expiry">แหล่งที่มา: '+esc(({prescription:"ใบสั่งแพทย์",pharmacist:"เภสัชกร",other:"อื่น ๆ",unknown:"ยังไม่ทราบ"})[m.source_type]||"ไม่ระบุ")+(m.source_note?" · "+esc(m.source_note):"")+'</small>'+(m.special_warnings?'<p class="med-warning">คำเตือน: '+esc(m.special_warnings)+'</p>':"")+  '<div class="med-record-actions">'+(canEdit?'<button type="button" class="mini-button" data-edit-medication="'+m.id+'">แก้ไขข้อมูล</button>':"")+(m.status==="stopped"?'<span class="med-expiry">หยุดติดตามแล้ว</span>':(canEdit?'<button type="button" class="mini-button" data-stop-medication="'+m.id+'">หยุดใช้ / ไม่กินยานี้แล้ว</button>':""))+(canEdit?'<button type="button" class="mini-button" data-delete-medication="'+m.id+'">ลบทะเบียนยา</button>':"")+'</div>'+
  '<details class="med-actions"><summary class="fold-summary">บันทึกการกินยา / ปรับจำนวนคงเหลือ</summary><form class="med-log-form" data-med-log="'+m.id+'"><h4>บันทึกการกินจริง</h4><label>วันที่และเวลาที่เกิดขึ้น<input type="datetime-local" name="event_at" value="'+localDateTimeValue()+'" required></label><label>สถานะ<select name="status"><option value="taken">กินแล้ว</option><option value="not_taken">ไม่ได้กิน</option><option value="postponed">เลื่อนเวลา</option><option value="uncertain">ไม่แน่ใจว่ากินหรือยัง</option></select></label><div class="med-log-dose"><label>จำนวนที่กิน<input name="dose_amount" type="number" min="0.001" step="0.001" value="" placeholder="ระบุที่กินจริง"></label><label>หน่วย<input name="dose_unit" value="'+esc(m.stock_unit||schedule[0]?.unit||"")+'"></label></div><label>บันทึกเพิ่มเติม<input name="note" maxlength="500" placeholder="เช่น กินหลังอาหาร"></label><button type="submit" class="mini-button">บันทึกประวัติ</button></form><form class="med-stock-form'+(canEdit?"":" hidden")+'" data-stock-adjust="'+m.id+'"><h4>ปรับจำนวนยาที่ตรวจนับได้</h4><label>จำนวนคงเหลือ<input name="stock_quantity" type="number" min="0" step="0.001" value="'+(m.stock_quantity??"")+'" required></label><label>หน่วยนับ<input name="stock_unit" value="'+esc(m.stock_unit||schedule[0]?.unit||"")+'" '+(m.stock_unit?'readonly':'')+' required></label><button type="submit" class="mini-button">บันทึกจำนวน</button></form></details>'+
  '<details class="med-history"><summary class="fold-summary">ประวัติการกินยา · '+logs.length+' รายการล่าสุด</summary>'+logHtml+'</details></article>';
}
async function loadMedicines(){
  const [medResult,logResult]=await Promise.all([
    supabase.from("medications").select("*").eq("household_id",householdId).order("created_at",{ascending:false}),
    supabase.from("medication_logs").select("*").eq("household_id",householdId).order("event_at",{ascending:false}).limit(200)
  ]);
  if(medResult.error||logResult.error){msg("medicine-message","โหลดทะเบียนยาไม่สำเร็จ: "+(medResult.error||logResult.error).message);return;}
  medications=medResult.data||[];medicationLogs=logResult.data||[];
  medications=await Promise.all(medications.map(async m=>{
    if(!m.package_image_path)return m;
    const {data}=await supabase.storage.from("medication-packages").createSignedUrl(m.package_image_path,3600);
    return {...m,packageImageUrl:data?.signedUrl||null};
  }));
  $("medicine-list").innerHTML=medications.length?medications.map(medicationCardHtml).join(""):'<p class="empty">ยังไม่มีทะเบียนยา เพิ่มยาของแต่ละคนแยกตามประวัติสุขภาพได้เลย</p>';
  refreshTaskMedicationSelect();
  await loadMembers();
}
$("medicine-form").addEventListener("submit",async(e)=>{
 e.preventDefault();
 const subject=$("med-profile").value;if(!subject){msg("medicine-message","เลือกประวัติสมาชิกก่อนนะ");return;}
 const parsed=collectMedicationSchedule();if(parsed.error){msg("medicine-message",parsed.error);return;}
 const stockRaw=$("med-stock").value,stockUnit=$("med-stock-unit").value.trim();
 if(!editingMedicationId&&stockRaw!==""&&!stockUnit){msg("medicine-message","ระบุหน่วยนับของสต็อกด้วยนะ เช่น เม็ด หรือ ml");return;}
 if(!editingMedicationId&&stockRaw!==""&&parsed.schedule.some(s=>s.unit!==stockUnit)){msg("medicine-message","หน่วยในตารางกินยาต้องตรงกับหน่วยสต็อก เพื่อคำนวณจำนวนคงเหลือได้ถูกต้อง");return;}
 const editing=editingMedicationId?medications.find(m=>m.id===editingMedicationId):null;
 let packageImagePath=editing?.package_image_path||null;
 const imageFile=$("med-package-image").files[0];
 if(imageFile){
  if(imageFile.size>5*1024*1024||!["image/jpeg","image/png","image/webp","image/heic"].includes(imageFile.type)){msg("medicine-message","ภาพต้องเป็น JPG, PNG, WEBP หรือ HEIC และไม่เกิน 5 MB");return;}
  const ext=imageFile.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
  packageImagePath=householdId+"/"+subject+"/"+crypto.randomUUID()+"."+ext;
  const {error:uploadError}=await supabase.storage.from("medication-packages").upload(packageImagePath,imageFile,{contentType:imageFile.type,upsert:false});
  if(uploadError){msg("medicine-message","อัปโหลดภาพไม่สำเร็จ: "+uploadError.message);return;}
 }
 const payload={household_id:householdId,subject_profile_id:subject,thai_name:$("med-thai").value.trim()||null,english_name:$("med-english").value.trim()||null,generic_name:$("med-generic").value.trim()||null,strength_and_form:$("med-strength").value.trim()||null,directions:$("med-directions").value.trim()||null,special_warnings:$("med-warnings").value.trim()||null,package_image_path:packageImagePath,schedule:parsed.schedule,low_stock_threshold:$("med-low-stock").value===""?null:Number($("med-low-stock").value),expiry_date:$("med-expiry").value||null,source_type:$("med-source").value,source_note:$("med-source-note").value.trim()||null,verification_status:$("med-verified").value,verified_by:$("med-verified").value==="verified"?user.id:null,verified_at:$("med-verified").value==="verified"?new Date().toISOString():null};
 if(!editing){payload.stock_quantity=stockRaw===""?null:Number(stockRaw);payload.stock_unit=stockRaw===""?null:stockUnit;payload.created_by=user.id;}
 if(!payload.thai_name&&!payload.english_name&&!payload.generic_name){if(imageFile&&packageImagePath)await supabase.storage.from("medication-packages").remove([packageImagePath]);msg("medicine-message","กรุณาระบุชื่อยาอย่างน้อยหนึ่งช่อง");return;}
 if(payload.verification_status==="verified"&&!payload.directions){if(imageFile&&packageImagePath)await supabase.storage.from("medication-packages").remove([packageImagePath]);msg("medicine-message","ถ้าจะยืนยันว่าตรวจสอบแล้ว กรุณาบันทึกวิธีใช้ที่ตรวจจากฉลากหรือผู้เชี่ยวชาญก่อน");return;}
 const button=e.submitter||e.target.querySelector('button[type="submit"]');button.disabled=true;
 try{
  let result;
  if(editing){result=await supabase.from("medications").update({...payload,updated_by:user.id}).eq("id",editing.id).eq("household_id",householdId);}
  else{result=await supabase.from("medications").insert(payload);}
  if(result.error)throw result.error;
  if(editing&&imageFile&&editing.package_image_path)await supabase.storage.from("medication-packages").remove([editing.package_image_path]);
  editingMedicationId=null;e.target.reset();$("med-edit-cancel")?.remove();$("medicine-form").querySelector("h3").textContent="เพิ่มข้อมูลยา";button.textContent="บันทึกทะเบียนยา";$("med-stock").disabled=false;$("med-stock-unit").disabled=false;closeCreateForm("medicine-form");
  msg("medicine-message",editing?"แก้ไขทะเบียนยาแล้ว":"บันทึกทะเบียนยาแล้ว",true);msg("app-notice",editing?"แก้ไขทะเบียนยาแล้ว":"บันทึกทะเบียนยาแล้ว",true);await loadMedicines();
 }catch(err){if(imageFile&&packageImagePath&&packageImagePath!==editing?.package_image_path)await supabase.storage.from("medication-packages").remove([packageImagePath]);msg("medicine-message",err.message||"บันทึกทะเบียนยาไม่สำเร็จ");}
 finally{button.disabled=false;}
});
document.addEventListener("click",async event=>{
    const editMedButton=event.target.closest("[data-edit-medication]");
  if(editMedButton){
   const med=medications.find(m=>m.id===editMedButton.dataset.editMedication);if(!med||!canEditRecord(med.created_by,med.subject_profile_id))return;
   editingMedicationId=med.id;const form=$("medicine-form");
   $("med-profile").value=med.subject_profile_id;$("med-thai").value=med.thai_name||"";$("med-english").value=med.english_name||"";$("med-generic").value=med.generic_name||"";$("med-strength").value=med.strength_and_form||"";$("med-directions").value=med.directions||"";$("med-warnings").value=med.special_warnings||"";$("med-stock").value=med.stock_quantity??"";$("med-stock-unit").value=med.stock_unit||"";$("med-stock").disabled=true;$("med-stock-unit").disabled=true;$("med-low-stock").value=med.low_stock_threshold??"";$("med-expiry").value=med.expiry_date||"";$("med-source-note").value=med.source_note||"";$("med-source").value=med.source_type||"unknown";$("med-verified").value=med.verification_status||"pending";$("med-package-image").value="";
   const rows=$("med-schedule-rows");rows.innerHTML="";
   (Array.isArray(med.schedule)?med.schedule:[]).forEach(item=>{addMedicationScheduleRow();const row=rows.lastElementChild;const days=item.days||[];const mode=days.length===7?"daily":days.join(",")==="0,1,2,3,4"?"weekdays":days.join(",")==="5,6"?"weekends":"custom";row.querySelector(".med-days").value=mode;row.querySelector(".med-custom-days").classList.toggle("hidden",mode!=="custom");row.querySelectorAll(".med-custom-days input").forEach(input=>input.checked=days.includes(Number(input.value)));row.querySelector(".med-time").value=item.time||"";row.querySelector(".med-amount").value=item.amount??"";row.querySelector(".med-unit").value=item.unit||"";});
   syncMedicationScheduleRows();form.querySelector("h3").textContent="แก้ไขทะเบียนยา";form.querySelector('button[type="submit"]').textContent="บันทึกการแก้ไข";
   if(!$("med-edit-cancel")){const cancel=document.createElement("button");cancel.id="med-edit-cancel";cancel.type="button";cancel.className="mini-button full";cancel.textContent="ยกเลิกการแก้ไข";cancel.addEventListener("click",()=>{editingMedicationId=null;form.reset();$("med-stock").disabled=false;$("med-stock-unit").disabled=false;form.querySelector("h3").textContent="เพิ่มข้อมูลยา";form.querySelector('button[type="submit"]').textContent="บันทึกทะเบียนยา";cancel.remove();closeCreateForm("medicine-form");});form.querySelector('button[type="submit"]').before(cancel);}
   show("medicine-form");form.scrollIntoView({behavior:"smooth",block:"start"});return;
  }
  const stopButton=event.target.closest("[data-stop-medication]");
  if(stopButton){
    const med=medications.find(m=>m.id===stopButton.dataset.stopMedication);if(!med||!canEditRecord(med.created_by,med.subject_profile_id))return;
    const reason=prompt("ยืนยันหยุดติดตามทะเบียนยานี้แล้วหรือไม่? ระบุเหตุผล เช่น เปลี่ยนยา/เปลี่ยนยี่ห้อ/แพทย์สั่งหยุด (การบันทึกนี้ไม่ใช่คำแนะนำให้หยุดยา)");
    if(reason===null)return;if(!reason.trim()){alert("กรุณาระบุเหตุผลก่อนหยุดติดตาม");return;}
    const {error}=await supabase.from("medications").update({status:"stopped",stopped_at:new Date().toISOString(),stop_reason:reason.trim()}).eq("id",med.id).eq("household_id",householdId);
    if(error){alert("หยุดติดตามไม่สำเร็จ: "+error.message);return;}const taskResult=await supabase.from("care_tasks").update({is_active:false,updated_by:user.id}).eq("household_id",householdId).eq("medication_id",med.id).eq("is_active",true);if(taskResult.error){alert("หยุดติดตามยาแล้ว แต่ปิดรายการที่ต้องทำที่เชื่อมกันไม่สำเร็จ กรุณาตรวจรายการที่ต้องทำอีกครั้ง: "+taskResult.error.message);}await loadMedicines();await loadTasks();renderToday();return;
  }
  const deleteButton=event.target.closest("[data-delete-medication]");
  if(deleteButton){
    const med=medications.find(m=>m.id===deleteButton.dataset.deleteMedication);if(!med||!canEditRecord(med.created_by,med.subject_profile_id))return;
    const [logsResult,tasksResult]=await Promise.all([supabase.from("medication_logs").select("id",{count:"exact",head:true}).eq("medication_id",med.id).eq("household_id",householdId),supabase.from("care_tasks").select("id",{count:"exact",head:true}).eq("medication_id",med.id).eq("household_id",householdId)]);
    if(logsResult.error||tasksResult.error){alert("ตรวจสอบประวัติยาไม่สำเร็จ: "+(logsResult.error||tasksResult.error).message);return;}
    if((logsResult.count||0)>0||(tasksResult.count||0)>0){alert("ยานี้มีประวัติการกินยาหรือรายการที่ต้องทำเชื่อมอยู่ จึงลบไม่ได้เพื่อรักษาประวัติไว้ กรุณาใช้ปุ่มหยุดติดตามแทน");return;}
    if(!confirm("ยืนยันลบทะเบียนยานี้หรือไม่? ข้อมูลยาจะถูกลบถาวร และไม่สามารถกู้คืนได้"))return;
    const {error}=await supabase.from("medications").delete().eq("id",med.id).eq("household_id",householdId);
    if(error){alert("ลบทะเบียนยาไม่สำเร็จ: "+error.message);return;}
    if(med.package_image_path)await supabase.storage.from("medication-packages").remove([med.package_image_path]);
    await loadMedicines();
  }
});
document.addEventListener("submit",async event=>{
  const logForm=event.target.closest("[data-med-log]");
  if(logForm){
    event.preventDefault();const form=new FormData(logForm),status=form.get("status"),amountRaw=form.get("dose_amount"),unit=String(form.get("dose_unit")||"").trim();
    if(status==="taken"&&(!amountRaw||Number(amountRaw)<=0||!unit)){alert("ถ้าบันทึกว่ากินแล้ว กรุณาระบุจำนวนและหน่วยที่กินจริง");return;}
    const med=medications.find(m=>m.id===logForm.dataset.medLog);if(!med)return;
    const submitButton=logForm.querySelector('button[type="submit"]');submitButton.disabled=true;
    const {error}=await supabase.from("medication_logs").insert({household_id:householdId,medication_id:med.id,subject_profile_id:med.subject_profile_id,event_at:new Date(String(form.get("event_at"))).toISOString(),status,dose_amount:status==="taken"?Number(amountRaw):null,dose_unit:status==="taken"?unit:null,note:String(form.get("note")||"").trim()||null,recorded_by:user.id});
    if(error){submitButton.disabled=false;alert("บันทึกประวัติไม่สำเร็จ: "+error.message);return;}
    await loadMedicines();return;
  }
  const stockForm=event.target.closest("[data-stock-adjust]");
  if(stockForm){
    event.preventDefault();const med=medications.find(m=>m.id===stockForm.dataset.stockAdjust);if(!med)return;
    const stockFormData=new FormData(stockForm),amount=Number(stockFormData.get("stock_quantity")),unit=String(stockFormData.get("stock_unit")||"").trim();
    if(!Number.isFinite(amount)||amount<0||!unit)return;
    if(med.stock_unit&&unit!==med.stock_unit){alert("หน่วยนับของทะเบียนยานี้ถูกกำหนดไว้แล้ว เพื่อไม่ให้ยอดคลาดเคลื่อน");return;}
    if((Array.isArray(med.schedule)?med.schedule:[]).some(s=>s.unit!==unit)){alert("หน่วยนับไม่ตรงกับตารางกินยา กรุณาตรวจสอบก่อน");return;}
    const {error}=await supabase.from("medications").update({stock_quantity:amount,stock_unit:unit,updated_by:user.id}).eq("id",med.id).eq("household_id",householdId);
    if(error){alert("ปรับจำนวนยาไม่สำเร็จ: "+error.message);return;}
    msg("app-notice","ปรับจำนวนยาคงเหลือแล้ว",true);await loadMedicines();
  }
});
function updateTaskProgress(){
  const total=tasks.length,done=tasks.filter(t=>t.todayLog?.status==="done").length,remaining=Math.max(0,total-done);
  const progress=done+" / "+total;
  [["task-progress","task-progress-bar","task-progress-note"]].forEach(([valueId,barId,noteId])=>{
    const value=$(valueId),bar=$(barId),note=$(noteId);if(!value||!bar||!note)return;
    value.textContent=progress;
    bar.style.width=(total?Math.round(done/total*100):0)+"%";
    note.textContent="ทำแล้ว "+done+" · เหลือ "+remaining;
  });
}
function renderToday(){
  $("today-date").textContent=new Date(selectedTaskDate+"T12:00:00").toLocaleDateString("th-TH",{dateStyle:"long"});
  updateTaskProgress();
  renderHome();
}

let householdInventoryItems=[];
let householdInventoryEvents=[];
let inventoryFilter="all";
let editingInventoryId=null;
const inventoryNumber=(value)=>Number(value||0).toLocaleString("th-TH",{maximumFractionDigits:3});
function inventoryEstimate(item){
  const elapsed=Math.max(0,(Date.now()-new Date(item.stock_checked_at||item.created_at).getTime())/86400000);
  const rate=Number(item.daily_usage_quantity||0);
  const quantity=Math.max(0,Number(item.stock_quantity||0)-rate*elapsed);
  const days=rate>0?quantity/rate:null;
  const servings=item.serving_quantity?quantity/Number(item.serving_quantity):null;
  const warning=item.warning_threshold_quantity===null?null:Number(item.warning_threshold_quantity);
  const critical=Number(item.critical_threshold_quantity||0);
  const status=quantity<=critical?"critical":warning!==null&&quantity<=warning?"low":"ok";
  return {quantity,days,status,servings};
}
function inventoryStatusLabel(status){return status==="critical"?"ต้องซื้อ":status==="low"?"ใกล้หมด":"ปกติ";}
function inventoryOwnerName(item){return item.subject_profile_id?members.find(p=>p.id===item.subject_profile_id)?.display_name||"สมาชิก":"ส่วนกลาง";}
function inventoryPackLabel(item,quantity=Number(item.stock_quantity||0)){
  const size=Number(item.package_quantity||0);
  if(!size||!item.package_unit)return "";
  const packs=Math.floor(quantity/size);
  const loose=quantity-packs*size;
  return "บรรจุ "+inventoryNumber(size)+" "+esc(item.stock_unit)+"/"+esc(item.package_unit)+" · เหลือ "+packs+" "+esc(item.package_unit)+(loose>0?" + "+inventoryNumber(loose)+" "+esc(item.stock_unit):"");
}
function inventoryItemCard(item){
  const estimate=inventoryEstimate(item),canEdit=canEditRecord(item.created_by,item.subject_profile_id);
  const days=estimate.days===null?"ยังไม่กำหนดอัตราใช้":estimate.days<1?"น้อยกว่า 1 วัน":"ประมาณ "+inventoryNumber(estimate.days)+" วัน";
  const servings=estimate.servings===null?"": " · ทำได้อีก "+inventoryNumber(estimate.servings)+" "+esc(item.serving_unit);
  const history=householdInventoryEvents.filter(e=>e.item_id===item.id).slice(0,5);
  const historyHtml=history.length?history.map(e=>'<li><span>'+({consume:"ใช้ไป",restock:"ซื้อเพิ่ม",adjustment:"ปรับยอด"})[e.event_type]+'</span> '+inventoryNumber(e.quantity)+' '+esc(e.unit)+' · '+dateTime(e.created_at)+(e.note?"<small>"+esc(e.note)+"</small>":"")+'</li>').join(""):'<li class="muted">ยังไม่มีประวัติการเคลื่อนไหว</li>';
  return '<details class="inventory-item-card"><summary class="inventory-card-summary"><span class="inventory-card-main"><strong>'+esc(item.title)+'</strong><small>'+esc(item.category)+' · '+esc(inventoryOwnerName(item))+'</small></span><span class="inventory-card-stock"><strong>'+inventoryNumber(estimate.quantity)+' '+esc(item.stock_unit)+'</strong><small>'+esc(days+servings)+'</small></span><span class="inventory-status '+estimate.status+'">'+inventoryStatusLabel(estimate.status)+'</span></summary><div class="inventory-card-details"><p>'+esc(item.details||"ไม่มีรายละเอียดเพิ่มเติม")+'</p>'+(inventoryPackLabel(item,estimate.quantity)?'<small class="inventory-pack-note">'+inventoryPackLabel(item,estimate.quantity)+'</small>':"")+'<div class="inventory-detail-grid"><span>ยอดที่ตรวจนับล่าสุด <b>'+inventoryNumber(item.stock_quantity)+' '+esc(item.stock_unit)+'</b></span><span>ใช้เฉลี่ยต่อวัน <b>'+(item.daily_usage_quantity===null?"ยังไม่กำหนด":inventoryNumber(item.daily_usage_quantity)+" "+esc(item.stock_unit))+'</b></span><span>เตือนเหลือง <b>'+(item.warning_threshold_quantity===null?"ไม่ตั้ง":inventoryNumber(item.warning_threshold_quantity)+" "+esc(item.stock_unit))+'</b></span><span>ต่อ 1 ครั้ง / มื้อ <b>'+(item.serving_quantity?inventoryNumber(item.serving_quantity)+" "+esc(item.stock_unit)+" = 1 "+esc(item.serving_unit):"ไม่ตั้ง")+'</b></span><span>เตือนแดง <b>'+inventoryNumber(item.critical_threshold_quantity)+' '+esc(item.stock_unit)+'</b></span></div><div class="inventory-actions">'+(canEdit?'<button type="button" class="mini-button" data-inventory-edit="'+item.id+'">แก้ไขข้อมูล</button><button type="button" class="mini-button" data-inventory-archive="'+item.id+'">เก็บรายการ</button>':"")+'</div><form class="inventory-event-form" data-inventory-event="'+item.id+'"><strong>บันทึกความเคลื่อนไหว</strong><div class="inventory-event-fields"><label>ทำอะไร<select name="event_type"><option value="consume">ใช้ไป</option><option value="restock">ซื้อ / รับของเข้า</option><option value="adjustment">ปรับยอดตามที่นับได้</option></select></label><label>จำนวน<input name="quantity" type="number" min="0" step="0.001" required></label></div><label>หมายเหตุ (ถ้ามี)<input name="note" maxlength="300" placeholder="เช่น ซื้อเพิ่ม 2 แพ็ก"></label><button class="mini-button" type="submit" '+(canEdit?"":"disabled")+'>บันทึกยอด</button></form><div class="inventory-history"><strong>ประวัติล่าสุด</strong><ul>'+historyHtml+'</ul></div></div></details>';
}
function renderInventory(){
  const enriched=householdInventoryItems.map(item=>({...item,estimate:inventoryEstimate(item)}));
  const critical=enriched.filter(item=>item.estimate.status==="critical").length;
  const low=enriched.filter(item=>item.estimate.status==="low").length;
  $("inventory-total").textContent=enriched.length;
  $("inventory-low").textContent=low;
  $("inventory-critical-count").textContent=critical;
  const rank={critical:0,low:1,ok:2};
  const filtered=enriched.filter(item=>inventoryFilter==="all"||item.estimate.status===inventoryFilter).sort((a,b)=>rank[a.estimate.status]-rank[b.estimate.status]||a.title.localeCompare(b.title,"th"));
  $("inventory-status-filters").querySelectorAll("[data-inventory-filter]").forEach(button=>button.classList.toggle("active",button.dataset.inventoryFilter===inventoryFilter));
  $("inventory-card-count").textContent=filtered.length+" รายการ";
  $("inventory-table-body").innerHTML=filtered.length?filtered.map(item=>{
    const days=item.estimate.days===null?"—":item.estimate.days<1?"< 1 วัน":inventoryNumber(item.estimate.days)+" วัน";
    const servings=item.estimate.servings===null?"":" · "+inventoryNumber(item.estimate.servings)+" "+esc(item.serving_unit);
    return '<tr><td><span class="inventory-status '+item.estimate.status+'">'+inventoryStatusLabel(item.estimate.status)+'</span><strong>'+esc(item.title)+'</strong><small>'+esc(item.category)+'</small></td><td>'+esc(inventoryOwnerName(item))+'</td><td>'+inventoryNumber(item.estimate.quantity)+' '+esc(item.stock_unit)+'</td><td>'+days+servings+'</td></tr>';
  }).join(""):'';
  $("inventory-table-empty").classList.toggle("hidden",filtered.length>0);
  $("inventory-cards").innerHTML=filtered.length?filtered.map(inventoryItemCard).join(""):'<p class="empty">ยังไม่มีรายการในสถานะนี้</p>';
}
async function loadInventory(){
  if(!householdId)return;
  const [itemsResult,eventsResult]=await Promise.all([
    supabase.from("household_inventory_items").select("*").eq("household_id",householdId).eq("is_active",true).order("title",{ascending:true}),
    supabase.from("household_inventory_events").select("id,item_id,event_type,quantity,unit,note,created_at,created_by,title").eq("household_id",householdId).order("created_at",{ascending:false}).limit(300)
  ]);
  if(itemsResult.error||eventsResult.error){
    msg("inventory-message","โหลดคลังของใช้ไม่สำเร็จ: "+(itemsResult.error||eventsResult.error).message);
    $("inventory-cards").innerHTML='<p class="empty">โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>';return;
  }
  householdInventoryItems=itemsResult.data||[];
  householdInventoryEvents=eventsResult.data||[];
  const profileSelect=$("inventory-profile"),selected=profileSelect.value;
  profileSelect.innerHTML='<option value="">ของใช้ส่วนกลางทั้งบ้าน</option>'+members.filter(p=>p.canManage||householdUsers.some(u=>u.user_id===user?.id&&u.role==="owner")).map(p=>'<option value="'+p.id+'">'+esc(p.display_name)+'</option>').join("");
  if(selected&&[...profileSelect.options].some(o=>o.value===selected))profileSelect.value=selected;
  renderInventory();
}
function resetInventoryForm(){
  editingInventoryId=null;
  $("inventory-form").reset();
  $("inventory-category").value="อาหาร";
  $("inventory-stock").disabled=false;
  $("inventory-unit").disabled=false;
  $("inventory-profile").disabled=false;
  $("inventory-form").querySelector("h3").textContent="เพิ่มรายการของใช้";
  $("inventory-form").querySelector('button[type="submit"]').textContent="บันทึกรายการ";
  hide("inventory-cancel-edit");
}
$("inventory-cancel-edit").addEventListener("click",()=>{resetInventoryForm();closeCreateForm("inventory-form");});
$("inventory-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const title=$("inventory-title").value.trim(),unit=$("inventory-unit").value.trim();
  const stock=Number($("inventory-stock").value),packRaw=$("inventory-pack-quantity").value,dailyRaw=$("inventory-daily-use").value,servingRaw=$("inventory-serving-quantity").value,servingUnit=$("inventory-serving-unit").value.trim(),warningRaw=$("inventory-warning").value,criticalRaw=$("inventory-critical").value;
  if(!title||!unit||!Number.isFinite(stock)||stock<0){msg("inventory-message","กรุณาตรวจสอบชื่อรายการ ยอดคงเหลือ และหน่วยนับ");return;}
  if((packRaw!==""&&!$("inventory-pack-unit").value.trim())||($("inventory-pack-unit").value.trim()&&packRaw==="")){msg("inventory-message","กรอกจำนวนต่อแพ็กและหน่วยบรรจุให้ครบทั้งสองช่อง");return;}
  if((servingRaw!==""&&!servingUnit)||(servingUnit&&servingRaw==="")){msg("inventory-message","กรอกปริมาณต่อหนึ่งครั้งและหน่วยผลลัพธ์ให้ครบทั้งสองช่อง");return;}
  const base={title,category:$("inventory-category").value.trim()||"อื่น ๆ",details:$("inventory-details").value.trim()||null,package_quantity:packRaw===""?null:Number(packRaw),package_unit:$("inventory-pack-unit").value.trim()||null,daily_usage_quantity:dailyRaw===""?null:Number(dailyRaw),serving_quantity:servingRaw===""?null:Number(servingRaw),serving_unit:servingUnit||null,warning_threshold_quantity:warningRaw===""?null:Number(warningRaw),critical_threshold_quantity:criticalRaw===""?0:Number(criticalRaw),updated_by:user.id};
  const button=event.submitter||$("inventory-form").querySelector('button[type="submit"]');button.disabled=true;
  try{
    let result;
    if(editingInventoryId){result=await supabase.from("household_inventory_items").update(base).eq("id",editingInventoryId).eq("household_id",householdId);}
    else{result=await supabase.from("household_inventory_items").insert({...base,household_id:householdId,subject_profile_id:$("inventory-profile").value||null,stock_quantity:stock,stock_unit:unit,created_by:user.id});}
    if(result.error)throw result.error;
    resetInventoryForm();closeCreateForm("inventory-form");msg("app-notice","บันทึกคลังของใช้แล้ว",true);await loadInventory();
  }catch(error){msg("inventory-message","บันทึกไม่สำเร็จ: "+error.message);}
  finally{button.disabled=false;}
});
document.addEventListener("click",async event=>{
  const filter=event.target.closest("[data-inventory-filter]");
  if(filter){inventoryFilter=filter.dataset.inventoryFilter;renderInventory();return;}
  const edit=event.target.closest("[data-inventory-edit]");
  if(edit){
    const item=householdInventoryItems.find(x=>x.id===edit.dataset.inventoryEdit);if(!item||!canEditRecord(item.created_by,item.subject_profile_id))return;
    editingInventoryId=item.id;$("inventory-title").value=item.title;$("inventory-category").value=item.category||"อื่น ๆ";$("inventory-details").value=item.details||"";
    $("inventory-stock").value=inventoryEstimate(item).quantity;$("inventory-stock").disabled=true;$("inventory-unit").value=item.stock_unit;$("inventory-unit").disabled=true;$("inventory-profile").value=item.subject_profile_id||"";$("inventory-profile").disabled=true;
    $("inventory-pack-quantity").value=item.package_quantity??"";$("inventory-pack-unit").value=item.package_unit||"";$("inventory-daily-use").value=item.daily_usage_quantity??"";$("inventory-serving-quantity").value=item.serving_quantity??"";$("inventory-serving-unit").value=item.serving_unit||"";$("inventory-warning").value=item.warning_threshold_quantity??"";$("inventory-critical").value=item.critical_threshold_quantity??0;
    $("inventory-form").querySelector("h3").textContent="แก้ไขรายการของใช้";$("inventory-form").querySelector('button[type="submit"]').textContent="บันทึกการแก้ไข";show("inventory-cancel-edit");show("inventory-form");$("inventory-form").scrollIntoView({behavior:"smooth",block:"start"});return;
  }
  const archive=event.target.closest("[data-inventory-archive]");
  if(archive){
    const item=householdInventoryItems.find(x=>x.id===archive.dataset.inventoryArchive);if(!item||!canEditRecord(item.created_by,item.subject_profile_id))return;
    if(!confirm("เก็บรายการ “"+item.title+"” ออกจากคลังที่ใช้งานอยู่หรือไม่? ประวัติเดิมจะยังอยู่"))return;
    const {error}=await supabase.from("household_inventory_items").update({is_active:false,updated_by:user.id}).eq("id",item.id).eq("household_id",householdId);
    if(error){alert("เก็บรายการไม่สำเร็จ: "+error.message);return;}await loadInventory();return;
  }
});
document.addEventListener("submit",async event=>{
  const form=event.target.closest("[data-inventory-event]");if(!form)return;
  event.preventDefault();
  const item=householdInventoryItems.find(x=>x.id===form.dataset.inventoryEvent);if(!item||!canEditRecord(item.created_by,item.subject_profile_id))return;
  const data=new FormData(form),type=String(data.get("event_type")),quantity=Number(data.get("quantity")),note=String(data.get("note")||"").trim();
  if(!Number.isFinite(quantity)||quantity<0||(type!=="adjustment"&&quantity===0)){alert("กรุณาระบุจำนวนให้ถูกต้อง");return;}
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
  const {error}=await supabase.from("household_inventory_events").insert({household_id:householdId,item_id:item.id,event_type:type,quantity,unit:item.stock_unit,note:note||null,created_by:user.id});
  if(error){submit.disabled=false;alert("บันทึกยอดไม่สำเร็จ: "+error.message);return;}
  await loadInventory();
});

supabase.auth.getSession().then(({data})=>{
  user=data.session?.user||null;
  if(passwordRecovery){hide("auth-view");hide("app-view");hide("setup-view");show("password-reset-view");}
  else if(inviteToken)acceptInvitation();
  else if(user)boot();
  else renderSignedOut();
});

// Refresh date-scoped tasks when the local day changes, including when the app stays open overnight.
setInterval(()=>{if(user&&householdId&&localDate()!==lastTaskDate){const previous=lastTaskDate;if(selectedTaskDate===previous)selectedTaskDate=localDate();lastTaskDate=localDate();loadTasks(selectedTaskDate).then(renderToday);if(selectedPostDate===previous){selectedPostDate=localDate();loadFamilyMessages();}}},30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&user&&householdId&&localDate()!==lastTaskDate){const previous=lastTaskDate;if(selectedTaskDate===previous)selectedTaskDate=localDate();lastTaskDate=localDate();loadTasks(selectedTaskDate).then(renderToday);if(selectedPostDate===previous){selectedPostDate=localDate();loadFamilyMessages();}}});
