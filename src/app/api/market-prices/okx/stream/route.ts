import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { getOkxLivePriceHub } from "@/modules/market-prices/services/okx-live-price-hub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

export async function GET(request: Request): Promise<Response> {
  let userId: string;
  try {
    userId = await requireCurrentUserId();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const accounts = await getDb().investmentAccount.findMany({
    where: {
      userId,
      isActive: true,
      brokerConnection: { broker: "OKX" },
    },
    select: {
      holdings: {
        select: { asset: { select: { symbol: true } } },
      },
    },
  });
  const symbols = new Set(
    accounts.flatMap((account) =>
      account.holdings.map((holding) => holding.asset.symbol),
    ),
  );
  if (symbols.size === 0) return new Response(null, { status: 204 });

  let stop: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let active = true;
      let cleaned = false;
      const resources: {
        unsubscribe: () => void;
        heartbeat?: ReturnType<typeof setInterval>;
      } = { unsubscribe: () => {} };
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        active = false;
        if (resources.heartbeat) clearInterval(resources.heartbeat);
        resources.unsubscribe();
      };
      const send = (payload: unknown) => {
        if (!active) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        } catch {
          cleanup();
        }
      };

      controller.enqueue(encoder.encode("retry: 3000\n\n"));
      const unsubscribe = getOkxLivePriceHub().subscribe(symbols, send);
      if (cleaned) {
        unsubscribe();
      } else {
        resources.unsubscribe = unsubscribe;
        resources.heartbeat = setInterval(() => {
          if (!active) return;
          try {
            controller.enqueue(encoder.encode(": heartbeat\n\n"));
          } catch {
            cleanup();
          }
        }, 15_000);
      }

      stop = cleanup;
      request.signal.addEventListener("abort", stop, { once: true });
      if (request.signal.aborted) cleanup();
    },
    cancel() {
      stop?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
