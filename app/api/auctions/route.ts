import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(store.listAuctions());
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { title, description, startingPrice, durationSeconds } = body as Record<string, unknown>;

  if (typeof title !== "string" || !title.trim())
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  if (typeof startingPrice !== "number" || startingPrice <= 0)
    return NextResponse.json({ error: "startingPrice must be a positive number" }, { status: 400 });
  if (typeof durationSeconds !== "number" || durationSeconds < 10)
    return NextResponse.json({ error: "durationSeconds must be >= 10" }, { status: 400 });

  const auction = store.createAuction({
    title: title.trim(),
    description: typeof description === "string" ? description.trim() : "",
    startingPrice,
    durationSeconds,
  });

  return NextResponse.json(auction, { status: 201 });
}
