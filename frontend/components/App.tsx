"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, isAddress } from "viem";
import { ConnectButton } from "./ConnectButton";
import { TopUpPanel } from "./TopUpPanel";
const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const FONT = 'Verdana, Geneva, "DejaVu Sans", sans-serif';
const fmt = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ABI = [
  { name: "add", type: "function", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "memo", type: "string" }, { name: "amount", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "settle", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "get", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "memo", type: "string" }, { name: "amount", type: "uint256" }, { name: "settled", type: "bool" }, { name: "at", type: "uint256" }] }] },
  { name: "getFrom", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "getTo", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
function Row({ id, me, busy, write }: { id: bigint; me?: string; busy: boolean; write: (fn: string, args: any[], value?: bigint) => void }) {
  const { data: e } = useReadContract({ address: ADDR, abi: ABI, functionName: "get", args: [id] });
  if (!e) return null;
  const owe = me?.toLowerCase() === e.from.toLowerCase();
  return (<div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center gap-3 hover:border-violet-500/40 transition-colors"><div className="w-10 h-10 rounded-md bg-violet-500/15 grid place-items-center text-lg shrink-0">🧮</div><div className="flex-1 min-w-0"><div className="font-semibold truncate">{e.memo || `#${id}`}</div><div className="text-[11px] text-gray-500">{owe ? `you → ${fmt(e.to)}` : `${fmt(e.from)} → you`}</div></div><div className="text-right shrink-0"><div className="font-bold text-violet-200">${usd(e.amount)}</div>{e.settled ? <span className="text-[11px] text-gray-500">Settled ✓</span> : owe && e.amount > 0n ? <button onClick={() => write("settle", [id], e.amount)} disabled={busy} className="text-xs bg-violet-500 text-white px-3 py-1 rounded-lg disabled:opacity-40 mt-0.5">{busy ? "…" : "Settle"}</button> : <span className="text-[11px] text-gray-500">open</span>}</div></div>);
}
export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<string>("browse"); const [form, setForm] = useState({ to: "", memo: "", amount: "" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if (!isSuccess) return; reset(); setForm({ to: "", memo: "", amount: "" }); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming; const n = total !== undefined ? Number(total) : 0;
  const write = (fn: string, args: any[], value?: bigint) => writeContract({ address: ADDR, abi: ABI, functionName: fn as any, args, value });
  return (<div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0a0a0a]/80 border-b border-gray-800/80 px-5 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-md bg-gradient-to-br from-violet-500 to-violet-700 grid place-items-center text-xl shadow-lg shadow-violet-500/30">🧮</span><div className="leading-tight"><div className="text-[15px] font-bold text-violet-100" style={{ fontFamily: FONT }}>Arc Tallyup</div><div className="text-[10px] text-gray-500" style={{ fontFamily: FONT }}>Split & settle</div></div></div>
        <ConnectButton />
      </header>
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 space-y-7">
        <div className="text-center space-y-2"><h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-violet-300 to-violet-400" style={{ fontFamily: FONT }}>Tally up</h1><p className="text-gray-400 text-sm">Track who owes what in a group and settle balances in USDC.</p></div>
        <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1 w-fit mx-auto">{([["browse","Tally"],["topup","Top up"],["new","New"]] as const).map(([t, label]) => <button key={t} onClick={() => setTab(t as any)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-gradient-to-r from-violet-500 to-violet-600 text-white shadow-lg shadow-violet-500/20" : "text-gray-400 hover:text-gray-200"}`}>{label}</button>)}</div>
        {busy && <div className="text-center text-sm text-violet-300 bg-violet-500/10 border border-violet-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet…" : "Processing…"}</div>}
        {tab === "browse" && (n > 0 ? <div className="space-y-3">{Array.from({ length: n }, (_, i) => BigInt(n - 1 - i)).map(id => <Row key={id.toString()} id={id} me={address} busy={busy} write={write} />)}</div> : <div className="text-center text-sm text-gray-500 py-10">Nothing yet 🧮</div>)}
        {tab === "new" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <input value={form.to} onChange={e => setForm(f => ({ ...f, to: e.target.value }))} placeholder="Counterparty (0x…)" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-violet-500" />
          <input value={form.memo} onChange={e => setForm(f => ({ ...f, memo: e.target.value }))} placeholder="What's it for?" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500" />
          <div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-lg">$</span><input value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} type="number" placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-8 pr-4 py-3 text-lg font-semibold focus:outline-none focus:border-violet-500" /></div>
          <button onClick={() => write("add", [form.to as `0x${string}`, form.memo, parseEther(form.amount || "0")])} disabled={!isConnected || busy || !isAddress(form.to) || !(Number(form.amount) > 0)} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-violet-500 to-violet-600 text-white hover:opacity-90 disabled:opacity-40">{busy ? "…" : "Add entry 🧮"}</button>
        </div>}
        {tab === "topup" && <TopUpPanel heading="Top up balance" color="violet" />}
      </main>
      <footer className="border-t border-gray-800 py-5 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}