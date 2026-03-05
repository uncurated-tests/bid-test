"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { Auction } from "@/lib/store";

function formatTime(ms: number): string {
  if (ms <= 0) return "0s";
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, "0")}s`;
}

function formatTs(ts: number): string {
  return new Date(ts).toLocaleTimeString();
}

export default function AuctionPage() {
  const { id } = useParams<{ id: string }>();
  const [auction, setAuction] = useState<Auction | null>(null);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  // Bid form
  const [bidder, setBidder] = useState("");
  const [amount, setAmount] = useState("");
  const [bidError, setBidError] = useState("");
  const [bidSuccess, setBidSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  // Countdown
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(id);
  }, []);

  // SSE subscription
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!id) return;

    function connect() {
      const es = new EventSource(`/api/auctions/${id}/events`);
      esRef.current = es;

      es.onmessage = (e) => {
        try {
          const data: Auction = JSON.parse(e.data);
          setAuction(data);
          setError("");
        } catch {
          // ignore parse errors
        }
      };

      es.onerror = () => {
        es.close();
        // Reconnect after 3 s
        setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      esRef.current?.close();
    };
  }, [id]);

  // Initial fetch if SSE is slow
  useEffect(() => {
    if (!id) return;
    fetch(`/api/auctions/${id}`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d) => d && setAuction(d))
      .catch(() => setError("Failed to load auction"));
  }, [id]);

  async function placeBid(e: React.FormEvent) {
    e.preventDefault();
    setBidError("");
    setBidSuccess(false);

    startTransition(async () => {
      const res = await fetch(`/api/auctions/${id}/bid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bidder, amount: Number(amount) }),
      });
      if (!res.ok) {
        const d = await res.json();
        setBidError(d.error ?? "Failed to place bid");
        return;
      }
      setBidSuccess(true);
      setAmount("");
      setTimeout(() => setBidSuccess(false), 3000);
    });
  }

  if (notFound) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 text-lg">Auction not found.</p>
        <Link href="/" className="mt-4 inline-block text-indigo-600 hover:underline text-sm">
          Back to auctions
        </Link>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="text-center py-20 text-gray-400 text-sm">
        {error || "Loading…"}
      </div>
    );
  }

  const now = Date.now();
  const remaining = auction.endsAt - now;
  const ended = !!auction.winner || remaining <= 0;
  const urgent = !ended && remaining < 20_000;

  const minNext = auction.currentBid + 1;

  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-indigo-600 hover:underline">
        ← All auctions
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{auction.title}</h1>
            {auction.description && (
              <p className="mt-1 text-gray-500">{auction.description}</p>
            )}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              ended
                ? "bg-gray-100 text-gray-500"
                : urgent
                ? "bg-red-100 text-red-600 animate-pulse"
                : "bg-green-100 text-green-700"
            }`}
          >
            {ended ? "Ended" : urgent ? "Last chance!" : "Live"}
          </span>
        </div>

        {/* Stats row */}
        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-gray-100 pt-5">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Current Bid</p>
            <p className="text-3xl font-bold text-indigo-600">
              ${auction.currentBid.toLocaleString()}
            </p>
            {auction.currentBidder && (
              <p className="text-xs text-gray-400 mt-0.5">by {auction.currentBidder}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Time Left</p>
            <p
              className={`text-3xl font-bold font-mono ${
                ended ? "text-gray-400" : urgent ? "text-red-500" : "text-orange-500"
              }`}
            >
              {ended ? "—" : formatTime(remaining)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Total Bids</p>
            <p className="text-3xl font-bold text-gray-700">{auction.bids.length}</p>
          </div>
        </div>

        {ended && (
          <div
            className={`mt-4 rounded-lg px-4 py-3 ${
              auction.winner
                ? "bg-indigo-50 border border-indigo-200"
                : "bg-gray-50 border border-gray-200"
            }`}
          >
            {auction.winner ? (
              <p className="text-sm font-medium text-indigo-800">
                Winner: <span className="font-bold">{auction.winner}</span> with a bid of{" "}
                <span className="font-bold">${auction.currentBid.toLocaleString()}</span>
              </p>
            ) : (
              <p className="text-sm text-gray-500">No bids were placed. Auction closed.</p>
            )}
          </div>
        )}
      </div>

      {/* Two-column layout: bid form + bid history */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bid form */}
        {!ended && (
          <form
            onSubmit={placeBid}
            className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-semibold">Place a Bid</h2>
            {bidError && (
              <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{bidError}</p>
            )}
            {bidSuccess && (
              <p className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">
                Bid placed successfully!
              </p>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your name *</label>
              <input
                required
                value={bidder}
                onChange={(e) => setBidder(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Alice"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Bid amount ($) — min ${minNext}
              </label>
              <input
                required
                type="number"
                min={minNext}
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder={`${minNext}`}
              />
            </div>
            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {pending ? "Placing bid…" : "Place Bid"}
            </button>
            {urgent && (
              <p className="text-center text-xs text-red-500 font-medium">
                Bidding in the last 20s extends the auction by 20s!
              </p>
            )}
          </form>
        )}

        {/* Bid history */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold mb-4">
            Bid History{" "}
            <span className="text-sm font-normal text-gray-400">
              ({auction.bids.length})
            </span>
          </h2>
          {auction.bids.length === 0 ? (
            <p className="text-sm text-gray-400">No bids yet. Be the first!</p>
          ) : (
            <ol className="space-y-2 max-h-72 overflow-y-auto">
              {[...auction.bids].reverse().map((bid, i) => (
                <li
                  key={bid.id}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                    i === 0 ? "bg-indigo-50 border border-indigo-100" : "bg-gray-50"
                  }`}
                >
                  <span>
                    {i === 0 && (
                      <span className="mr-1.5 text-xs font-bold text-indigo-600">HIGHEST</span>
                    )}
                    <span className="font-medium text-gray-800">{bid.bidder}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-semibold text-gray-900">
                      ${bid.amount.toLocaleString()}
                    </span>
                    <span className="text-gray-400 font-mono text-xs">{formatTs(bid.timestamp)}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
