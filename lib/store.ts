export type Bid = {
  id: string;
  bidder: string;
  amount: number;
  timestamp: number;
};

export type Auction = {
  id: string;
  title: string;
  description: string;
  startingPrice: number;
  currentBid: number;
  currentBidder: string | null;
  bids: Bid[];
  endsAt: number;
  createdAt: number;
  winner: string | null;
};

type SseController = {
  enqueue: (data: string) => void;
  close: () => void;
};

class AuctionStore {
  private auctions = new Map<string, Auction>();
  // Per-auction serialization: each entry is the tail of a promise chain
  private locks = new Map<string, Promise<void>>();
  private subscribers = new Map<string, Set<SseController>>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();

  createAuction(data: {
    title: string;
    description: string;
    startingPrice: number;
    durationSeconds: number;
  }): Auction {
    const id = Math.random().toString(36).slice(2, 9);
    const now = Date.now();
    const auction: Auction = {
      id,
      title: data.title,
      description: data.description,
      startingPrice: data.startingPrice,
      currentBid: data.startingPrice,
      currentBidder: null,
      bids: [],
      endsAt: now + data.durationSeconds * 1000,
      createdAt: now,
      winner: null,
    };
    this.auctions.set(id, auction);
    this.scheduleExpiry(id, auction.endsAt);
    return { ...auction, bids: [] };
  }

  getAuction(id: string): Auction | undefined {
    const a = this.auctions.get(id);
    return a ? { ...a, bids: [...a.bids] } : undefined;
  }

  listAuctions(): Auction[] {
    return Array.from(this.auctions.values())
      .map((a) => ({ ...a, bids: [...a.bids] }))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async placeBid(
    auctionId: string,
    bidder: string,
    amount: number
  ): Promise<{ success: boolean; error?: string }> {
    // Chain onto the previous promise so bids are processed one at a time per auction
    const prev = this.locks.get(auctionId) ?? Promise.resolve();
    let resolve!: () => void;
    const next = new Promise<void>((r) => (resolve = r));
    this.locks.set(auctionId, next);

    try {
      await prev;

      const auction = this.auctions.get(auctionId);
      if (!auction) return { success: false, error: "Auction not found" };
      if (auction.winner) return { success: false, error: "Auction has ended" };
      if (Date.now() >= auction.endsAt)
        return { success: false, error: "Auction has ended" };
      if (amount <= auction.currentBid)
        return {
          success: false,
          error: `Bid must exceed current bid of $${auction.currentBid}`,
        };
      if (!bidder.trim())
        return { success: false, error: "Bidder name is required" };

      const bid: Bid = {
        id: Math.random().toString(36).slice(2, 9),
        bidder: bidder.trim(),
        amount,
        timestamp: Date.now(),
      };

      auction.bids.push(bid);
      auction.currentBid = amount;
      auction.currentBidder = bidder.trim();

      // Extend by 20 s if bid lands in the last 20 s
      const remaining = auction.endsAt - Date.now();
      if (remaining < 20_000) {
        auction.endsAt = Date.now() + 20_000;
        this.scheduleExpiry(auctionId, auction.endsAt);
      }

      this.broadcast(auctionId, auction);
      return { success: true };
    } finally {
      resolve();
    }
  }

  subscribe(auctionId: string, ctrl: SseController) {
    if (!this.subscribers.has(auctionId)) {
      this.subscribers.set(auctionId, new Set());
    }
    this.subscribers.get(auctionId)!.add(ctrl);
  }

  unsubscribe(auctionId: string, ctrl: SseController) {
    this.subscribers.get(auctionId)?.delete(ctrl);
  }

  private scheduleExpiry(auctionId: string, endsAt: number) {
    const existing = this.timers.get(auctionId);
    if (existing) clearTimeout(existing);

    const delay = endsAt - Date.now();
    const timer = setTimeout(() => {
      const auction = this.auctions.get(auctionId);
      if (auction && !auction.winner) {
        auction.winner = auction.currentBidder ?? null;
        this.broadcast(auctionId, auction);
      }
    }, Math.max(0, delay));

    this.timers.set(auctionId, timer);
  }

  private broadcast(auctionId: string, auction: Auction) {
    const subs = this.subscribers.get(auctionId);
    if (!subs || subs.size === 0) return;
    const payload = `data: ${JSON.stringify({ ...auction, bids: [...auction.bids] })}\n\n`;
    subs.forEach((ctrl) => {
      try {
        ctrl.enqueue(payload);
      } catch {
        subs.delete(ctrl);
      }
    });
  }
}

// Survive hot-reload in development
declare global {
  // eslint-disable-next-line no-var
  var __auctionStore: AuctionStore | undefined;
}

export const store: AuctionStore =
  globalThis.__auctionStore ?? (globalThis.__auctionStore = new AuctionStore());
