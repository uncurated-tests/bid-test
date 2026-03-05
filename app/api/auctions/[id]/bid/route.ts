import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { bidder, amount } = body as Record<string, unknown>;

  if (typeof bidder !== "string" || !bidder.trim())
    return NextResponse.json({ error: "bidder name is required" }, { status: 400 });
  if (typeof amount !== "number" || amount <= 0)
    return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });

  const result = await store.placeBid(id, bidder, amount);

  if (!result.success)
    return NextResponse.json({ error: result.error }, { status: 409 });

  return NextResponse.json({ ok: true });
}
