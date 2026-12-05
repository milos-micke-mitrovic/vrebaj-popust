import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { blockBots } from "@/lib/bot-guard";
import { parsePushPrefs } from "@/lib/push-match";

// Saves/updates a browser push subscription with its alert preferences (POST) or
// removes it (DELETE). The endpoint URL is the subscription's unguessable identity.

function parseEndpoint(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 1000) return null;
  try {
    return new URL(v).protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

const isKey = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 200;

export async function POST(request: NextRequest) {
  const blocked = blockBots(request);
  if (blocked) return blocked;
  try {
    const body = await request.json();
    const endpoint = parseEndpoint(body?.subscription?.endpoint);
    const { p256dh, auth } = body?.subscription?.keys ?? {};
    const prefs = parsePushPrefs(body?.prefs);
    if (!endpoint || !isKey(p256dh) || !isKey(auth) || !prefs) {
      return NextResponse.json({ error: "Neispravni podaci." }, { status: 400 });
    }

    const prisma = await getPrisma();
    const data = { p256dh, auth, prefs: JSON.stringify(prefs) };
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: data,
      // Start the "new deals since" window now, so the first alert isn't a backlog dump.
      create: { endpoint, ...data, lastNotifiedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("push subscribe failed:", err);
    return NextResponse.json({ error: "Greška na serveru." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const endpoint = parseEndpoint(body?.endpoint);
    if (!endpoint) return NextResponse.json({ error: "Neispravni podaci." }, { status: 400 });
    const prisma = await getPrisma();
    await prisma.pushSubscription.deleteMany({ where: { endpoint } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("push unsubscribe failed:", err);
    return NextResponse.json({ error: "Greška na serveru." }, { status: 500 });
  }
}
