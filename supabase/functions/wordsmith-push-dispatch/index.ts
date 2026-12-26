import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import * as WebPush from "npm:@portable/web-push@0.2.0";

const VAPID_PUBLIC_KEY = "BCoMdGSOpt9S2PvO-GeisBqc-ce6fPLgOxXvMQbUQaMOxZX4QWSyngpDUCrRtXw5eDwv0QEtqwWeOEo7DTY0JKg";
const VAPID_SUBJECT = "https://kiproo.pages.dev/";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return Response.json({ error: "Server configuration is incomplete." }, { status: 500 });

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: secrets, error: secretError } = await admin.rpc("get_wordsmith_push_runtime_secrets");
  if (secretError || !secrets?.dispatch_token || !secrets?.vapid_private_key) {
    return Response.json({ error: "Push secrets are not configured." }, { status: 503 });
  }

  const suppliedToken = req.headers.get("x-wordsmith-push-token") ?? "";
  if (suppliedToken.length !== secrets.dispatch_token.length || suppliedToken !== secrets.dispatch_token) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  await admin.from("push_outbox").update({ status: "pending", updated_at: new Date().toISOString() })
    .eq("status", "processing")
    .lt("updated_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());

  const { data: events, error: claimError } = await admin.rpc("claim_wordsmith_push_outbox", { p_limit: 25 });
  if (claimError) return Response.json({ error: claimError.message }, { status: 500 });

  let delivered = 0;
  let skipped = 0;
  let retried = 0;
  let failed = 0;

  for (const event of events ?? []) {
    const { data: subscriptions, error: subscriptionsError } = await admin
      .from("push_subscriptions")
      .select("id,endpoint,p256dh,auth")
      .eq("user_id", event.recipient_id);

    if (subscriptionsError) {
      const attempts = Number(event.attempts ?? 0) + 1;
      const terminal = attempts >= 8;
      await admin.from("push_outbox").update({
        status: terminal ? "failed" : "pending",
        attempts,
        last_error: subscriptionsError.message.slice(0, 500),
        next_attempt_at: new Date(Date.now() + Math.min(3600, 30 * (2 ** Math.min(attempts, 7))) * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", event.id);
      if (terminal) failed++; else retried++;
      continue;
    }

    if (!subscriptions?.length) {
      await admin.from("push_outbox").update({ status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", event.id);
      skipped++;
      continue;
    }

    let hadFailure = false;
    let eventDelivered = 0;
    for (const row of subscriptions) {
      try {
        const result = await WebPush.send({
          subscription: { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          payload: JSON.stringify(event.payload),
          vapid: { subject: VAPID_SUBJECT, publicKey: VAPID_PUBLIC_KEY, privateKey: secrets.vapid_private_key },
          ttl: 3600,
          urgency: "high",
        });
        if (result.kind === "gone") {
          await admin.from("push_subscriptions").delete().eq("id", row.id);
        } else {
          eventDelivered++;
        }
      } catch (error) {
        const status = Number((error as { status?: number; statusCode?: number })?.status ?? (error as { statusCode?: number })?.statusCode ?? 0);
        if (status === 404 || status === 410) {
          await admin.from("push_subscriptions").delete().eq("id", row.id);
        } else {
          hadFailure = true;
          console.error("Push delivery failed", { eventId: event.id, status, message: String(error).slice(0, 300) });
        }
      }
    }

    if (hadFailure) {
      const attempts = Number(event.attempts ?? 0) + 1;
      const terminal = attempts >= 8;
      await admin.from("push_outbox").update({
        status: terminal ? "failed" : "pending",
        attempts,
        last_error: "One or more device deliveries failed.",
        next_attempt_at: new Date(Date.now() + Math.min(3600, 30 * (2 ** Math.min(attempts, 7))) * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", event.id);
      if (terminal) failed++; else retried++;
    } else {
      await admin.from("push_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString() }).eq("id", event.id);
      delivered += eventDelivered;
      if (eventDelivered === 0) skipped++;
    }
  }

  return Response.json({ processed: (events ?? []).length, delivered, skipped, retried, failed });
});
