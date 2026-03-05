import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auction = store.getAuction(id);
  if (!auction) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(auction);
}
