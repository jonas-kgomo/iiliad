"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Compass, History, Loader2, Plus, Settings2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ChatMessage } from "@/lib/store";
import { useIliad } from "@/lib/state/provider";
import type { WorkspaceError } from "@/lib/state/use-trip";
import { cn } from "@/lib/utils";
import type { Trip } from "@/lib/wonderful/types";
import { PreferenceSummary, PreferencesPanel } from "./preferences-panel";
import { relativeTime } from "@/lib/format";
import { sampleTravellerNames } from "@/lib/travel-party";
import { SampleTravellerAvatar } from "./sample-traveller-avatar";

interface ChatPanelProps {
  trip: Trip;
  messages: ChatMessage[];
  suggestions: string[];
  busy: boolean;
  status?: string;
  error?: WorkspaceError;
  cta?: { href: string; label: string };
  onSend: (text: string) => void;
  onSwitchToDemo: () => void;
}

function Avatar() {
  return (
    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white" aria-hidden>
      <Compass className="size-4" />
    </span>
  );
}

function Bubble({ m, streaming }: { m: ChatMessage; streaming: boolean }) {
  if (m.role === "user") {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-charcoal px-4 py-2.5 text-[15px] leading-snug text-white">{m.text}</p>
      </motion.div>
    );
  }
  const isError = m.kind === "error";
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      {isError ? (
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700" aria-hidden>
          <TriangleAlert className="size-4" />
        </span>
      ) : (
        <Avatar />
      )}
      <div className="min-w-0 max-w-[88%]">
        <div className={cn("space-y-2.5 rounded-3xl rounded-tl-lg px-4 py-3 text-[15px] leading-snug", isError ? "bg-amber-50 text-amber-900" : "bg-muted text-foreground")}>
          {m.text.split(/\n{2,}/).map((p, i, arr) => (
            <p key={i} className="whitespace-pre-wrap">
              {p}
              {streaming && i === arr.length - 1 && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-brand-600" aria-hidden />}
            </p>
          ))}
        </div>
        {m.links && m.links.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {m.links.map((l) => (
              <Button key={l.url} asChild size="sm" variant={l.style === "primary" ? "brand" : "outline"}>
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              </Button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function ChatPanel({ trip, messages, suggestions, busy, status, error, cta, onSend, onSwitchToDemo }: ChatPanelProps) {
  const { store, status: apiStatus } = useIliad();
  const [input, setInput] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<Trip[]>([]);
  const prefsTriggerRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, status, suggestions.length, cta]);

  useEffect(() => {
    if (!historyOpen) return;
    store.listTrips().then(setHistory);
  }, [historyOpen, store]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 140) + "px";
  }, [input]);

  function submit(text = input) {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    onSend(t);
  }

  function openPreferences(event: MouseEvent<HTMLButtonElement>) {
    prefsTriggerRef.current = event.currentTarget;
    setPrefsOpen(true);
  }

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const sampleTravellers = trip.sampleParty ? sampleTravellerNames(trip.preferences.travellers) : [];

  return (
    <section className="flex h-full min-h-0 flex-col bg-white" aria-label="Conversation with Iliad">
      {/* header */}
      <div className="border-b border-border px-4 pb-3 pt-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate font-serif text-xl leading-tight">{trip.title}</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Powered by <span className="font-semibold text-brand-800">Wonderful Assistant</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="ghost" size="icon-sm" aria-label="Conversation history" onClick={() => setHistoryOpen(true)}>
              <History />
            </Button>
            <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={openPreferences}>
              <Settings2 /> Preferences
            </Button>
          </div>
        </div>
        <div className="mt-3">
          <PreferenceSummary prefs={trip.preferences} onOpen={openPreferences} />
        </div>
        {sampleTravellers.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <p className="font-medium text-muted-foreground">Sample travellers</p>
            <ul aria-label="Sample travellers" className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {sampleTravellers.map((name, i) => (
                <li key={name} className="flex items-center gap-1.5 font-medium">
                  <SampleTravellerAvatar index={i} name={name} />
                  {name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* messages */}
      <div className="thin-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5" role="log" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 && !busy && <p className="py-10 text-center text-sm text-muted-foreground">Say hello to start planning.</p>}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} streaming={busy && m.id === lastAssistantId && m.role === "assistant" && !status} />
        ))}
        <AnimatePresence>
          {busy && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2.5 pl-1">
              <Avatar />
              <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                {status ?? "Thinking"}
                <span className="flex gap-0.5" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="size-1 rounded-full bg-brand-600" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }} />
                  ))}
                </span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {error && error.recoverable && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 text-sm leading-snug text-amber-900">
            {error.hint && <p className="mb-2 text-[13px]">{error.hint}</p>}
            <div className="flex flex-wrap gap-2">
              {apiStatus?.canFallbackToMock && apiStatus.mode === "live" && (
                <Button size="sm" variant="brand" onClick={onSwitchToDemo}>
                  Use demo data instead
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => onSend(messages.filter((m) => m.role === "user").at(-1)?.text ?? "Hi")}>
                Try again
              </Button>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* composer */}
      <div className="border-t border-border bg-white px-4 pb-4 pt-3 sm:px-5">
        {cta && (
          <Button asChild variant="brand" size="lg" className="mb-3 w-full">
            <Link href={cta.href}>{cta.label} →</Link>
          </Button>
        )}
        <AnimatePresence initial={false}>
          {suggestions.length > 0 && !busy && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="no-scrollbar -mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Suggested replies">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => (s === "Create a group trip" ? (window.location.href = "/group/new") : submit(s))}
                  className="shrink-0 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-medium text-brand-800 transition hover:bg-brand-100 active:scale-[0.97] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-end gap-2 rounded-3xl border border-input bg-white p-2 pl-4 transition-colors focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/10"
        >
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            aria-label="Message Iliad"
            placeholder="Ask for changes, e.g. “direct flights only” or “add a car”"
            className="max-h-36 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none placeholder:text-muted-foreground/70"
          />
          <Button type="submit" variant="brand" size="icon" aria-label="Send message" disabled={busy || !input.trim()} className="size-9 shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </form>
      </div>

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent
          className="max-w-md rounded-2xl"
          onCloseAutoFocus={(event) => {
            const trigger = prefsTriggerRef.current;
            if (!trigger?.isConnected) return;
            event.preventDefault();
            trigger.focus();
          }}
        >
          <DialogTitle className="pr-8">Traveller preferences</DialogTitle>
          <DialogDescription className="mb-5 mt-1 text-sm text-muted-foreground">
            Write what matters to you. Iliad will use it in this trip’s chat.
          </DialogDescription>
          <PreferencesPanel
            busy={busy}
            onApply={(notes) => {
              setPrefsOpen(false);
              onSend(notes);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* history */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent>
          <DialogTitle>Conversation history</DialogTitle>
          <DialogDescription className="mb-4 mt-1 text-sm text-muted-foreground">Each trip keeps its own conversation.</DialogDescription>
          <ul className="space-y-1.5">
            {history.map((t) => (
              <li key={t.id}>
                <Link href={`/trips/${t.id}`} onClick={() => setHistoryOpen(false)} className={cn("flex items-center justify-between rounded-2xl border px-4 py-3 transition hover:bg-muted", t.id === trip.id ? "border-brand-600 bg-brand-50/50" : "border-border")}>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{t.title}</span>
                    <span className="text-xs text-muted-foreground">{relativeTime(t.updatedAt)}</span>
                  </span>
                  {t.id === trip.id && <span className="text-xs font-medium text-brand-700">Current</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Button asChild variant="brand" className="mt-4 w-full">
            <Link href="/trips/new" onClick={() => setHistoryOpen(false)}>
              <Plus /> New conversation
            </Link>
          </Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
