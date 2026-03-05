"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { Auction } from "@/lib/store";

function timeLeft(endsAt: number): string {
  const diff = endsAt - Date.now();
  if (diff <= 0) return "Ended";
  const s = Math.ceil(diff / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function AuctionCard({ auction }: { auction: Auction }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (auction.winner) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [auction.winner]);

  const ended = !!auction.winner || Date.now() >= auction.endsAt;
  const tl = timeLeft(auction.endsAt);

  return (
    <Link
      href={`/auctions/${auction.id}`}
      className="block rounded-xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-semibold text-gray-900 leading-tight">{auction.title}</h2>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            ended
              ? "bg-gray-100 text-gray-500"
              : "bg-green-100 text-green-700"
          }`}
        >
          {ended ? "Ended" : "Live"}
        </span>
      </div>
      {auction.description && (
        <p className="mt-1 text-sm text-gray-500 line-clamp-2">{auction.description}</p>
      )}
      <div className="mt-4 flex items-center justify-between text-sm">
        <div>
          <span className="text-gray-400">Current bid</span>
          <p className="text-xl font-bold text-indigo-600">${auction.currentBid.toLocaleString()}</p>
          {auction.currentBidder && (
            <p className="text-xs text-gray-400">by {auction.currentBidder}</p>
          )}
        </div>
        <div className="text-right">
          <span className="text-gray-400">Time left</span>
          <p className={`text-lg font-mono font-semibold ${ended ? "text-gray-400" : "text-orange-500"}`}>
            {tl}
          </p>
        </div>
      </div>
      {ended && auction.winner && (
        <p className="mt-2 text-xs text-gray-500">
          Winner: <span className="font-medium text-gray-700">{auction.winner}</span>
        </p>
      )}
    </Link>
  );
}

function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startingPrice, setStartingPrice] = useState("10");
  const [durationSeconds, setDurationSeconds] = useState("120");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await fetch("/api/auctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          startingPrice: Number(startingPrice),
          durationSeconds: Number(durationSeconds),
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to create auction");
        return;
      }
      setTitle("");
      setDescription("");
      setStartingPrice("10");
      setDurationSeconds("120");
      setOpen(false);
      onCreated();
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        + Create Auction
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4"
    >
      <h2 className="text-lg font-semibold">New Auction</h2>
      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. Vintage Watch"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Optional details"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Starting Price ($)</label>
          <input
            required
            type="number"
            min="1"
            step="1"
            value={startingPrice}
            onChange={(e) => setStartingPrice(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Duration (seconds)</label>
          <input
            required
            type="number"
            min="10"
            step="10"
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>
      <div className="flex gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
        >
          {pending ? "Creating…" : "Create"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function HomePage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const res = await fetch("/api/auctions", { cache: "no-store" });
      const data = await res.json();
      setAuctions(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Auctions</h1>
        <CreateForm onCreated={load} />
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : auctions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 py-16 text-center text-gray-400">
          <p className="text-lg font-medium">No auctions yet</p>
          <p className="text-sm mt-1">Create one to get started</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {auctions.map((a) => (
            <AuctionCard key={a.id} auction={a} />
          ))}
        </div>
      )}
    </div>
  );
}
