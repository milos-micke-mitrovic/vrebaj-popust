// Sends each push subscriber at most one notification per night, only about NEW deals
// matching their gender + categories + size (see src/lib/push-match.ts). Runs in the
// nightly workflow after the detail scrapers (they fill in sizes/categories/gender).
// No-ops cleanly if the VAPID keys aren't set.
//
// Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, INGEST_URL, INGEST_SECRET, optional SITE_URL.
import "dotenv/config";
import webpush from "web-push";
import { buildNotification, dealMatches, parsePushPrefs, type PushDeal } from "../lib/push-match";

const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, INGEST_URL, INGEST_SECRET } = process.env;
const SITE = process.env.SITE_URL || "https://www.vrebajpopust.rs";

interface Work {
  subscriptions: { endpoint: string; p256dh: string; auth: string; prefs: string; lastNotifiedAt: string }[];
  deals: (PushDeal & { createdAt: string })[];
}

async function ingest<T>(payload: object): Promise<T> {
  const res = await fetch(INGEST_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${INGEST_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`ingest ${JSON.stringify(payload).slice(0, 40)} failed: HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function main() {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    console.log("VAPID keys not set — skipping push alerts.");
    return;
  }
  if (!INGEST_URL || !INGEST_SECRET) throw new Error("INGEST_URL / INGEST_SECRET not set.");
  webpush.setVapidDetails(SITE, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const { subscriptions, deals } = await ingest<Work>({ action: "getPushWork", sinceHours: 48 });
  console.log(`${subscriptions.length} subscribers, ${deals.length} deals new in the last 48h`);

  const processed: string[] = [];
  const gone: string[] = [];
  let sent = 0;
  for (const sub of subscriptions) {
    let prefs;
    try {
      prefs = parsePushPrefs(JSON.parse(sub.prefs));
    } catch { /* fall through */ }
    if (!prefs) continue;
    processed.push(sub.endpoint);

    const since = Date.parse(sub.lastNotifiedAt);
    const matches = deals.filter((d) => Date.parse(d.createdAt) > since && dealMatches(d, prefs));
    if (matches.length === 0) continue;

    const n = buildNotification(matches, prefs);
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({ title: n.title, body: n.body, url: n.url }),
        { TTL: 12 * 60 * 60, urgency: "normal" },
      );
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      // 404/410 = the browser dropped the subscription (unsubscribed / reinstalled).
      if (status === 404 || status === 410) gone.push(sub.endpoint);
      else console.error(`send failed (${status ?? "?"}):`, (err as Error).message);
    }
  }

  await ingest({ action: "finishPushRun", processed, gone });
  console.log(`Sent ${sent} notifications, removed ${gone.length} expired subscriptions.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
