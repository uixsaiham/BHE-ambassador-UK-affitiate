"use client";

import React, { useState, useEffect, useMemo } from "react";
import { api, downloadFile } from "@/lib/api";
import Pagination from "@/components/Pagination";
import { usePagination } from "@/lib/usePagination";

interface Payout {
  id: string;
  user_id: string;
  amount: number;
  payment_method: string;
  status: string;
  bank_details: { holder_name?: string; sort_code?: string; account_number?: string } | null;
  gift_card_email: string | null;
  provider_ref: string | null;
  processed_at: string | null;
  created_at: string;
}

interface AmbassadorLite {
  id: string;
  full_name: string;
  email: string;
}

const statusBadge = (s: string) => {
  switch (s) {
    case "paid": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
    case "cancelled": return "bg-red-500/20 text-red-400 border-red-500/30";
    default: return "bg-amber-500/20 text-amber-400 border-amber-500/30";
  }
};

export default function AdminPayoutsPage() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [ambassadors, setAmbassadors] = useState<Record<string, AmbassadorLite>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [invBusyId, setInvBusyId] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  // Optional date range (paid date) for the bulk invoice download, so an accountant
  // can pull a single period (e.g. a tax quarter). Empty = all paid payouts.
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Deep-link from the dashboard "Payouts pending" tile (/admin/payouts?status=pending)
  // → pre-select that status filter.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const s = new URLSearchParams(window.location.search).get("status");
    if (s && ["pending", "paid", "cancelled"].includes(s)) setStatusFilter(s);
  }, []);

  const fetchData = async () => {
    try {
      const [pts, ambs] = await Promise.all([
        api.get<Payout[]>("/admin/payouts"),
        api.get<AmbassadorLite[]>("/admin/ambassadors").catch(() => [] as AmbassadorLite[]),
      ]);
      // Newest first
      pts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setPayouts(pts);
      const map: Record<string, AmbassadorLite> = {};
      ambs.forEach((a) => { map[a.id] = a; });
      setAmbassadors(map);
    } catch (err) {
      console.error("Failed to load payouts", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30000);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(
    () => (statusFilter === "all" ? payouts : payouts.filter((p) => p.status === statusFilter)),
    [payouts, statusFilter]
  );

  const { page, setPage, pageCount, pageItems, pageSize, total } = usePagination(filtered);
  useEffect(() => { setPage(1); }, [statusFilter, setPage]);

  const pendingTotal = useMemo(
    () => payouts.filter((p) => p.status === "pending").reduce((s, p) => s + Number(p.amount), 0),
    [payouts]
  );

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(val);

  // Backend timestamps are UTC but arrive without a tz marker (e.g. "2026-08-06 15:47:52"),
  // so new Date() would treat them as local and render an hour behind in BST. Append "Z"
  // when there's no explicit timezone so they parse as UTC and display in local UK time.
  const formatDate = (iso?: string | null) => {
    if (!iso) return "—";
    const s = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso.replace(" ", "T")}Z`;
    const d = new Date(s);
    return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB");
  };

  const updateStatus = async (id: string, status: "paid" | "cancelled") => {
    let payment_reference: string | undefined;
    if (status === "paid") {
      // Money is sent manually, so let the admin record the reference they used
      // (bank transfer ref / gift-card order no.). It prints on the invoice.
      const ref = window.prompt(
        "Mark this payout as PAID.\n\nOptionally enter the payment reference you used " +
          "(bank transfer reference or gift-card order number). It appears on the invoice.\n\n" +
          "Leave blank if none, or press Cancel to abort.",
        ""
      );
      if (ref === null) return; // Cancel = abort
      payment_reference = ref.trim() || undefined;
    } else {
      if (!window.confirm("CANCEL this payout? The amount is refunded to the ambassador's wallet.")) return;
    }
    setBusyId(id);
    try {
      await api.put(
        `/admin/payouts/${id}/status`,
        status === "paid" ? { status, payment_reference } : { status }
      );
      await fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update payout.");
    } finally {
      setBusyId(null);
    }
  };

  // Remittance-advice PDF for a single paid payout.
  const downloadInvoice = async (p: Payout) => {
    setInvBusyId(p.id);
    try {
      await downloadFile(`/admin/payouts/${p.id}/invoice`, `remittance-${p.id}.pdf`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to download the remittance advice.");
    } finally {
      setInvBusyId(null);
    }
  };

  // Zip of remittance-advice PDFs for paid payouts, optionally limited to the
  // selected paid-date range (server-side filter via since/until).
  const downloadAllInvoices = async () => {
    setZipBusy(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("since", fromDate);
      if (toDate) params.set("until", toDate);
      const qs = params.toString();
      const suffix = fromDate || toDate ? `-${fromDate || "start"}_to_${toDate || "today"}` : "";
      await downloadFile(`/admin/payouts/invoices.zip${qs ? `?${qs}` : ""}`, `bhe-remittances${suffix}.zip`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to download the invoices zip.");
    } finally {
      setZipBusy(false);
    }
  };

  // The paid date used for range filtering (matches the backend: processed_at, else
  // created_at). Backend timestamps are UTC without a tz marker, so append "Z".
  const paidDateOf = (p: Payout): Date | null => {
    const iso = p.processed_at || p.created_at;
    if (!iso) return null;
    const s = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso.replace(" ", "T")}Z`;
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };

  // Count of paid payouts within the selected range (inclusive), for the button label.
  const paidInRange = useMemo(() => {
    return payouts.filter((p) => {
      if (p.status !== "paid") return false;
      const d = paidDateOf(p);
      if (!d) return true;
      if (fromDate && d < new Date(`${fromDate}T00:00:00Z`)) return false;
      if (toDate && d > new Date(`${toDate}T23:59:59Z`)) return false;
      return true;
    }).length;
  }, [payouts, fromDate, toDate]);

  const nameFor = (uid: string) => ambassadors[uid]?.full_name || uid;
  const emailFor = (uid: string) => ambassadors[uid]?.email || "";

  return (
    <div>
      <header className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Payouts</h1>
          <p className="text-slate-400 text-sm">Approve or cancel ambassador withdrawal requests. Cancelling refunds the wallet.</p>
        </div>
        <div className="admin-card !p-4 !py-3">
          <p className="text-[11px] font-semibold text-slate-400">Pending total</p>
          <p className="text-xl font-black text-amber-400">{formatCurrency(pendingTotal)}</p>
        </div>
      </header>

      <div className="flex flex-wrap gap-2 mb-5 items-center justify-between">
        <div className="flex gap-2">
          {["all", "pending", "paid", "cancelled"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors border ${
                statusFilter === s ? "bg-orange-600 text-white border-orange-500" : "bg-white/5 text-slate-400 border-white/10 hover:bg-white/10"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <span className="hidden sm:inline">From</span>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
                className="admin-input !py-1.5 !px-2.5 !text-xs"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <span className="hidden sm:inline">To</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
                className="admin-input !py-1.5 !px-2.5 !text-xs"
              />
            </label>
            {(fromDate || toDate) && (
              <button
                onClick={() => { setFromDate(""); setToDate(""); }}
                title="Clear date range"
                className="text-[11px] font-semibold text-slate-400 hover:text-white px-1"
              >
                Clear
              </button>
            )}
          </div>
          <button
            onClick={downloadAllInvoices}
            disabled={zipBusy || paidInRange === 0}
            title={fromDate || toDate
              ? "Download a zip of remittance-advice PDFs for paid payouts in the selected date range"
              : "Download a zip of remittance-advice PDFs for every paid payout (pick a From/To range to limit it)"}
            className="admin-btn bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold flex items-center gap-1.5"
          >
            {zipBusy ? (
              <><i className="fa-solid fa-circle-notch animate-spin"></i> Preparing…</>
            ) : (
              <><i className="fa-solid fa-file-zipper"></i> {fromDate || toDate ? "Download invoices" : "Download all invoices"} ({paidInRange})</>
            )}
          </button>
        </div>
      </div>

      <div className="admin-card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 uppercase bg-white/5 border-b border-white/10">
              <tr>
                <th className="p-4">Ambassador</th>
                <th className="p-4 text-right">Amount</th>
                <th className="p-4 hidden md:table-cell">Method / Details</th>
                <th className="p-4 hidden sm:table-cell">Requested</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center"><i className="fa-solid fa-circle-notch animate-spin text-orange-500"></i></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500 text-sm">No payouts in this view.</td></tr>
              ) : (
                pageItems.map((p) => {
                  const busy = busyId === p.id;
                  const isGift = p.payment_method === "gift_card";
                  return (
                    <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 align-top">
                      <td className="p-4">
                        <p className="font-bold text-white">{nameFor(p.user_id)}</p>
                        <p className="text-[10px] text-slate-500">{emailFor(p.user_id)}</p>
                      </td>
                      <td className="p-4 text-right font-black text-white whitespace-nowrap">{formatCurrency(Number(p.amount))}</td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="text-slate-300 capitalize flex items-center gap-1.5">
                          <i className={`fa-solid ${isGift ? "fa-gift text-purple-400" : "fa-building-columns text-blue-400"}`}></i>
                          {p.payment_method.replace("_", " ")}
                        </span>
                        {isGift ? (
                          <p className="text-[10px] text-slate-500 mt-0.5">{p.gift_card_email}</p>
                        ) : p.bank_details ? (
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {p.bank_details.holder_name} · {p.bank_details.sort_code} · {p.bank_details.account_number}
                          </p>
                        ) : null}
                      </td>
                      <td className="p-4 hidden sm:table-cell text-slate-400 whitespace-nowrap">{formatDate(p.created_at)}</td>
                      <td className="p-4">
                        <span className={`status-badge text-[9px] border ${statusBadge(p.status)}`}>{p.status}</span>
                        {p.provider_ref && (
                          <p className="text-[9px] text-emerald-400/80 mt-1 font-mono" title="Gift card order reference">
                            <i className="fa-solid fa-gift mr-1"></i>{p.provider_ref}
                          </p>
                        )}
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        {p.status === "pending" ? (
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              onClick={() => updateStatus(p.id, "paid")}
                              disabled={busy}
                              className="admin-btn bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              {busy ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <><i className="fa-solid fa-check"></i> Mark Paid</>}
                            </button>
                            <button
                              onClick={() => updateStatus(p.id, "cancelled")}
                              disabled={busy}
                              className="admin-btn bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-slate-300 hover:text-red-400 disabled:opacity-60 text-xs font-bold"
                            >
                              <i className="fa-solid fa-xmark"></i>
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end gap-1.5">
                            <span className="text-[10px] text-slate-500">{formatDate(p.processed_at)}</span>
                            {p.status === "paid" && (
                              <button
                                onClick={() => downloadInvoice(p)}
                                disabled={invBusyId === p.id}
                                title="Download remittance advice (PDF)"
                                className="admin-btn bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 disabled:opacity-60 text-[11px] font-bold flex items-center gap-1.5"
                              >
                                {invBusyId === p.id ? (
                                  <i className="fa-solid fa-circle-notch animate-spin"></i>
                                ) : (
                                  <><i className="fa-solid fa-file-invoice"></i> Invoice</>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} />
    </div>
  );
}
