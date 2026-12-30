import { NextRequest, NextResponse } from "next/server";
import { blockBots } from "@/lib/bot-guard";
import { getExistingDealIds } from "@/lib/deals";

const MAX_IDS = 500; // Prevent DoS via a huge list

// POST { ids } → { ids } still live. The wishlist drawer asks this instead of every page
// shipping all deal ids in its HTML (~500 KB per page at 8,000 deals).
export async function POST(request: NextRequest) {
  const blocked = blockBots(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.ids)) {
    return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
  }
  const ids = (body.ids as unknown[]).filter((id): id is string => typeof id === "string");
  if (ids.length > MAX_IDS) {
    return NextResponse.json({ error: "Too many ids" }, { status: 400 });
  }

  try {
    return NextResponse.json({ ids: await getExistingDealIds(ids) });
  } catch (error) {
    console.error("Error checking deal availability:", error);
    return NextResponse.json({ error: "Failed to check deals" }, { status: 500 });
  }
}
