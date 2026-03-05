import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auction = store.getAuction(id);
  if (!auction) return new Response("Not found", { status: 404 });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(ctrl) {
      const sseCtrl = {
        enqueue: (data: string) => ctrl.enqueue(encoder.encode(data)),
        close: () => { try { ctrl.close(); } catch { /* already closed */ } },
      };

      store.subscribe(id, sseCtrl);

      // Send current state immediately
      ctrl.enqueue(encoder.encode(`data: ${JSON.stringify(auction)}\n\n`));

      // Keep-alive ping every 15 s
      const ping = setInterval(() => {
        try {
          ctrl.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(ping);
        }
      }, 15_000);

      req.signal.addEventListener("abort", () => {
        clearInterval(ping);
        store.unsubscribe(id, sseCtrl);
        try { ctrl.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
