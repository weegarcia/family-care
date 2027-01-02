import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const publicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
const privateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:family-care-admin@example.invalid";
const cronSecret = Deno.env.get("FAMILY_PUSH_CRON_SECRET")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const pushConfigured = !!(publicKey && privateKey && subject && url && serviceKey);
if (pushConfigured) webpush.setVapidDetails(subject, publicKey, privateKey);

const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-cron-secret" }
});
const sendToUser = async (userId: string, title: string, body: string, messageId: string, urlPath: string, notificationTag=`family-message-${messageId}`, renotify=false) => {
  const {data:subs,error}=await admin.from("family_push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id",userId);
  if(error) throw error;
  let sent=0;
  for(const sub of subs||[]){
    try{
      await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},JSON.stringify({
        title,body,url:urlPath,tag:notificationTag,renotify
      }));
      sent++;
    }catch(err){
      const status=(err as {statusCode?:number}).statusCode;
      if(status===404||status===410) await admin.from("family_push_subscriptions").delete().eq("id",sub.id);
      else console.error("Push delivery failed",status);
    }
  }
  return sent;
};
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-cron-secret"}});
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  try{
    if (!pushConfigured) return json({error:"Push secrets are not configured"},503);
    const body=await req.json();
    if(body.mode==="reminders"){
      if(!cronSecret||req.headers.get("x-cron-secret")!==cronSecret) return json({error:"Unauthorized"},401);
      const now=new Date();
      const bangkokHour=Number(new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Bangkok",hour:"2-digit",hourCycle:"h23"}).format(now));
      if(bangkokHour<7||bangkokHour>=22) return json({ok:true,quietHours:true,sent:0});
      const {data:due,error}=await admin.from("family_message_recipients")
        .select("message_id,recipient_user_id,household_id,reminder_count,family_messages!inner(title,body,created_at)")
        .eq("reminder_enabled",true).is("replied_at",null).lte("next_reminder_at",now.toISOString()).limit(100);
      if(error) throw error;
      let sent=0;
      for(const r of due||[]){
        const message=(r as any).family_messages;
        const n=await sendToUser(r.recipient_user_id,"ยังมีโพสต์อิทที่รอคำตอบ 💌","เปิด Family Care เพื่ออ่านข้อความจากคนในบ้าน",r.message_id,"./#postit-"+r.message_id,`family-message-${r.message_id}-reminder-${r.reminder_count+1}`,true);
        sent+=n;
        const next=new Date(now.getTime()+2*60*60*1000);
        await admin.from("family_message_recipients").update({reminder_count:r.reminder_count+1,next_reminder_at:next.toISOString()}).eq("message_id",r.message_id).eq("recipient_user_id",r.recipient_user_id).is("replied_at",null);
      }
      return json({ok:true,checked:due?.length||0,sent});
    }
    const auth=req.headers.get("Authorization")||"";
    const token=auth.replace(/^Bearer\s+/i,"");
    if(!token) return json({error:"Missing login"},401);
    const {data:userData,error:userError}=await admin.auth.getUser(token);
    if(userError||!userData.user||userData.user.is_anonymous) return json({error:"Invalid login"},401);
    if(body.mode!=="message"||typeof body.message_id!=="string") return json({error:"Invalid request"},400);
    const {data:message,error:messageError}=await admin.from("family_messages").select("id,title,body,sender_user_id").eq("id",body.message_id).maybeSingle();
    if(messageError||!message||message.sender_user_id!==userData.user.id) return json({error:"Message not found"},404);
    const {data:recipients,error:recipientError}=await admin.from("family_message_recipients").select("recipient_user_id").eq("message_id",message.id);
    if(recipientError) throw recipientError;
    let sent=0;
    for(const recipient of recipients||[]) sent+=await sendToUser(recipient.recipient_user_id,"มีโพสต์อิทถึงคุณ 💌","มีโพสต์อิทที่รอคำตอบ เปิด Family Care เพื่อดูรายละเอียด",message.id,"./#postit-"+message.id);
    return json({ok:true,sent});
  }catch(err){console.error(err);return json({error:"Push notification failed"},500);}
});
