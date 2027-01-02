import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.89.0";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

async function loadPushConfig() {
  const { data, error } = await admin.rpc("get_family_push_secrets");
  if (error || !data?.public_key || !data?.private_key || !data?.subject || !data?.cron_secret) return null;
  webpush.setVapidDetails(data.subject, data.public_key, data.private_key);
  return { cronSecret: data.cron_secret };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cron-secret" }
});
const bangkokHour = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
const nextBangkokMorning = () => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = parts.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  target.setUTCHours(0); // Bangkok 07:00 is UTC 00:00.
  if (bangkokHour() >= 22) target.setUTCDate(target.getUTCDate() + 1);
  return target.toISOString();
};
async function sendPayload(userId: string, payload: { title: string; body: string; url: string; tag: string; renotify?: boolean }) {
  const { data: subs, error } = await admin.from("family_push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", userId);
  if (error) throw error;
  let sent = 0;
  for (const sub of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload));
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await admin.from("family_push_subscriptions").delete().eq("id", sub.id);
      else console.error("Push delivery failed", status);
    }
  }
  return sent;
}
const sendToUser = (userId: string, title: string, body: string, messageId: string, urlPath: string, tag = `family-message-${messageId}`, renotify = false) =>
  sendPayload(userId, { title, body, url: urlPath, tag, renotify });

async function processQueuedPushes() {
  if (bangkokHour() < 7 || bangkokHour() >= 22) return { checked: 0, sent: 0, quietHours: true };
  const { data: rows, error } = await admin.from("family_push_queue").select("id,household_id,profile_id,creator_user_id,recipient_user_id,title,body,url,tag")
    .is("sent_at", null).lte("available_at", new Date().toISOString()).order("available_at").limit(100);
  if (error) throw error;
  let sent = 0;
  for (const row of rows || []) {
    const { data: membership } = await admin.from("household_members").select("role").eq("household_id", row.household_id).eq("user_id", row.recipient_user_id).maybeSingle();
    let canStillView = !!membership;
    if (canStillView && row.profile_id) {
      const [{ data: profile }, { data: permission }] = await Promise.all([
        admin.from("family_profiles").select("auth_user_id").eq("id", row.profile_id).eq("household_id", row.household_id).maybeSingle(),
        admin.from("family_profile_permissions").select("can_view,can_manage").eq("profile_id", row.profile_id).eq("household_id", row.household_id).eq("member_user_id", row.recipient_user_id).maybeSingle()
      ]);
      canStillView = !!profile && (membership.role === "owner" || profile.auth_user_id === row.recipient_user_id || row.creator_user_id === row.recipient_user_id || !!permission?.can_view || !!permission?.can_manage);
    }
    if (canStillView) {
      await sendPayload(row.recipient_user_id, { title: row.title, body: row.body, url: row.url, tag: row.tag });
      sent++;
    }
    await admin.from("family_push_queue").update({ sent_at: new Date().toISOString() }).eq("id", row.id).is("sent_at", null);
  }
  return { checked: rows?.length || 0, sent, quietHours: false };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cron-secret" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const config = await loadPushConfig();
    if (!config) return json({ error: "Push secrets are not configured in Vault" }, 503);
    const body = await req.json();

    if (body.mode === "reminders") {
      if (req.headers.get("x-cron-secret") !== config.cronSecret) return json({ error: "Unauthorized" }, 401);
      const queued = await processQueuedPushes();
      if (queued.quietHours) return json({ ok: true, quietHours: true, queued });
      const now = new Date();
      const { data: due, error } = await admin.from("family_message_recipients")
        .select("message_id,recipient_user_id,household_id,reminder_count")
        .eq("reminder_enabled", true).is("replied_at", null).lte("next_reminder_at", now.toISOString()).limit(100);
      if (error) throw error;
      let sent = 0;
      for (const r of due || []) {
        const { data: messageKind } = await admin.from("family_messages").select("kind").eq("id", r.message_id).maybeSingle();
        const isNote = messageKind?.kind === "note";
        sent += await sendToUser(r.recipient_user_id,
          isNote ? "ถึงเวลาเตือนความจำ 📝" : "ยังมีโพสต์อิทที่รอคำตอบ 💌",
          isNote ? "เปิด Family Care เพื่อดูการเตือนความจำ" : "เปิด Family Care เพื่ออ่านข้อความจากคนในบ้าน",
          r.message_id, "./#postit-" + r.message_id, `family-message-${r.message_id}-reminder-${r.reminder_count + 1}`, true);
        if (isNote) {
          // A memory reminder is one-shot: it has no chat reply to stop repetition.
          await admin.from("family_message_recipients").update({ reminder_enabled: false, reminder_count: r.reminder_count + 1, next_reminder_at: null })
            .eq("message_id", r.message_id).eq("recipient_user_id", r.recipient_user_id).is("replied_at", null);
        } else {
          const next = new Date(now.getTime() + 2 * 60 * 60 * 1000);
          await admin.from("family_message_recipients").update({ reminder_count: r.reminder_count + 1, next_reminder_at: next.toISOString() })
            .eq("message_id", r.message_id).eq("recipient_user_id", r.recipient_user_id).is("replied_at", null);
        }
      }
      return json({ ok: true, queued, remindersChecked: due?.length || 0, remindersSent: sent });
    }

    if (body.mode === "event") {
      if (req.headers.get("x-cron-secret") !== config.cronSecret) return json({ error: "Unauthorized" }, 401);
      const householdId = String(body.household_id || "");
      const actorId = String(body.actor_user_id || "");
      const creatorId = String(body.creator_user_id || "");
      if (!householdId) return json({ error: "Missing household" }, 400);
      const { data: members, error: membersError } = await admin.from("household_members").select("user_id,role").eq("household_id", householdId);
      if (membersError) throw membersError;
      let allowed = new Set((members || []).map(m => m.user_id));
      const profileId = typeof body.profile_id === "string" ? body.profile_id : null;
      let profileRows: any[] = [];
      if (profileId) {
        const { data, error } = await admin.from("family_profiles").select("id,display_name,auth_user_id").eq("household_id", householdId).eq("id", profileId);
        if (error) throw error;
        profileRows = data || [];
        const { data: permissions, error: permissionError } = await admin.from("family_profile_permissions").select("member_user_id,can_view,can_manage").eq("household_id", householdId).eq("profile_id", profileId);
        if (permissionError) throw permissionError;
        const permitted = new Set((permissions || []).filter(p => p.can_view || p.can_manage).map(p => p.member_user_id));
        const ownerIds = new Set((members || []).filter(m => m.role === "owner").map(m => m.user_id));
        const profileUserIds = new Set(profileRows.map(p => p.auth_user_id).filter(Boolean));
        allowed = new Set([...allowed].filter(id => permitted.has(id) || ownerIds.has(id) || profileUserIds.has(id) || id === creatorId));
      }
      // Explicit @mentions are resolved against family profile display names, then
      // intersected with the same household/profile access boundary.
      const mentionText = String(body.mention_text || "").toLocaleLowerCase();
      if (mentionText) {
        const { data: profiles, error } = await admin.from("family_profiles").select("id,display_name,auth_user_id").eq("household_id", householdId);
        if (error) throw error;
        const mentionIds = (profiles || []).filter(p => p.auth_user_id && p.display_name && mentionText.includes("@" + p.display_name.toLocaleLowerCase())).map(p => p.auth_user_id);
        for (const id of mentionIds) if ((members || []).some(m => m.user_id === id) && (!profileId || allowed.has(id))) allowed.add(id);
      }
      allowed.delete(actorId);
      const quiet = bangkokHour() < 7 || bangkokHour() >= 22;
      const availableAt = quiet ? nextBangkokMorning() : new Date().toISOString();
      let queued = 0, sent = 0;
      for (const recipientId of allowed) {
        const payload = { title: "มีการอัปเดตใน Family Care", body: String(body.event_label || "มีข้อมูลที่คุณเข้าถึงได้ถูกอัปเดต"), url: "./", tag: String(body.event_key || crypto.randomUUID()) + ":" + recipientId };
        if (quiet) {
          const { error } = await admin.from("family_push_queue").insert({
            household_id: householdId, profile_id: profileId, creator_user_id: creatorId || null, recipient_user_id: recipientId, title: payload.title, body: payload.body,
            url: payload.url, tag: payload.tag, available_at: availableAt
          });
          if (error) throw error;
          queued++;
        } else sent += await sendPayload(recipientId, payload);
      }
      return json({ ok: true, recipients: allowed.size, sent, queued, quietHours: quiet });
    }

    const auth = req.headers.get("Authorization") || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Missing login" }, 401);
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user || userData.user.is_anonymous) return json({ error: "Invalid login" }, 401);
    if (body.mode === "call_accepted") {
      if (typeof body.message_id !== "string") return json({ error: "Invalid request" }, 400);
      const { data: call, error: callError } = await admin.from("family_messages")
        .select("id,title,sender_user_id,household_id,kind").eq("id", body.message_id).maybeSingle();
      if (callError || !call || call.kind !== "call") return json({ error: "Call not found" }, 404);
      const { data: accepted, error: acceptedError } = await admin.from("family_message_recipients")
        .select("accepted_at").eq("message_id", call.id).eq("recipient_user_id", userData.user.id).maybeSingle();
      if (acceptedError || !accepted?.accepted_at) return json({ error: "Call acceptance not found" }, 403);
      const quiet = bangkokHour() < 7 || bangkokHour() >= 22;
      const responseMode = body.response_mode === "poke" ? "poke" : "chat";\n      const payload = { title: responseMode === "poke" ? "มีคนสะกิดตอบกลับแล้ว 👋" : "มีคนตอบรับและพร้อมพูดคุย 💬", body: responseMode === "poke" ? "อีกฝ่ายรับรู้แล้ว เปิด Family Care หากต้องการคุยต่อ" : "เปิด Family Care เพื่อเริ่มพูดคุย", url: "./#postit-" + call.id, tag: "family-call-response-" + call.id + "-" + responseMode };
      if (quiet) {
        const { error } = await admin.from("family_push_queue").insert({
          household_id: call.household_id, recipient_user_id: call.sender_user_id, title: payload.title,
          body: payload.body, url: payload.url, tag: payload.tag, available_at: nextBangkokMorning()
        });
        if (error) throw error;
        return json({ ok: true, queued: 1, quietHours: true });
      }
      const sent = await sendPayload(call.sender_user_id, payload);
      return json({ ok: true, sent, queued: 0, quietHours: false });
    }

    if (body.mode !== "message" || typeof body.message_id !== "string") return json({ error: "Invalid request" }, 400);
    const { data: message, error: messageError } = await admin.from("family_messages").select("id,title,body,sender_user_id,household_id,kind").eq("id", body.message_id).maybeSingle();
    if (messageError || !message || message.sender_user_id !== userData.user.id) return json({ error: "Message not found" }, 404);
    const { data: recipients, error: recipientError } = await admin.from("family_message_recipients").select("recipient_user_id").eq("message_id", message.id);
    if (recipientError) throw recipientError;
    const { data: householdMembers, error: householdMembersError } = await admin.from("household_members").select("user_id").eq("household_id", message.household_id);
    if (householdMembersError) throw householdMembersError;
    const memberIds = new Set((householdMembers || []).map(m => m.user_id));
    const recipientIds = new Set((recipients || []).map(r => r.recipient_user_id).filter(id => memberIds.has(id)));
    const { data: profiles, error: profilesError } = await admin.from("family_profiles").select("display_name,auth_user_id").eq("household_id", message.household_id);
    if (profilesError) throw profilesError;
    const textToScan = (message.title + " " + message.body).toLocaleLowerCase();
    for (const p of profiles || []) {
      if (p.auth_user_id && memberIds.has(p.auth_user_id) && p.display_name && textToScan.includes("@" + p.display_name.toLocaleLowerCase())) recipientIds.add(p.auth_user_id);
    }
    const quiet = bangkokHour() < 7 || bangkokHour() >= 22;
    const availableAt = quiet ? nextBangkokMorning() : new Date().toISOString();
    let sent = 0, queued = 0;
    for (const recipientId of recipientIds) {
      const isCall = message.kind === "call", isNote = message.kind === "note";
      const payload = {
        title: isCall ? "มีคนเรียกคุณ 📣" : isNote ? "มีโน้ตเตือนความจำถึงคุณ 📝" : "มีโพสต์อิทถึงคุณ 💌",
        body: isCall ? "เปิด Family Care เพื่อตอบรับและเริ่มคุย" : isNote ? "เปิด Family Care เพื่อดูการเตือนความจำ" : "มีโพสต์อิทที่รอคำตอบ เปิด Family Care เพื่อดูรายละเอียด",
        url: "./#postit-" + message.id,
        tag: (isCall ? "family-call-" : "family-message-") + message.id + ":" + recipientId
      };
      if (quiet) {
        const { error } = await admin.from("family_push_queue").insert({ household_id: message.household_id, recipient_user_id: recipientId, title: payload.title, body: payload.body, url: payload.url, tag: payload.tag, available_at: availableAt });
        if (error) throw error;
        queued++;
      } else sent += await sendPayload(recipientId, payload);
    }
    return json({ ok: true, sent, queued, quietHours: quiet });
  } catch (err) {
    console.error(err);
    return json({ error: "Push notification failed" }, 500);
  }
});
