"use client";

import { useRef, useState, useEffect } from "react";
import { Bot, Send, User, ImagePlus, X } from "lucide-react";
import Image from "next/image";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

// Neatly styled Markdown for the AI's replies (bold, bullets, headings…).
const md: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 ml-4 list-disc space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 ml-4 list-decimal space-y-1">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  h1: ({ children }) => (
    <h3 className="mb-1 mt-2 font-display text-base font-bold">{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className="mb-1 mt-2 font-display text-base font-bold">{children}</h3>
  ),
  h3: ({ children }) => <h4 className="mb-1 mt-2 font-semibold">{children}</h4>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-primary underline">
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 text-xs">{children}</code>
  ),
  hr: () => <hr className="my-2 border-border" />,
};

interface Msg {
  role: "user" | "assistant";
  content: string;
  image?: string; // data URL, shown in the user's bubble
}

const SUGGESTIONS = [
  "How was adherence this week?",
  "Should I be worried?",
  "Generate a report",
  "What patterns do you see?",
];

export function AiChat({
  patientId,
  patientName,
}: {
  patientId: string | null;
  patientName: string;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return; // keep payloads sane (~5MB)
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function send(text: string) {
    const message = text.trim();
    const img = image;
    if ((!message && !img) || busy || !patientId) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [
      ...prev,
      { role: "user", content: message, image: img ?? undefined },
      { role: "assistant", content: "" },
    ]);
    setInput("");
    setImage(null);
    setBusy(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, patient_id: patientId, history, image: img }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: `⚠️ ${err.error ?? "Something went wrong."}` };
          return copy;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: "assistant", content: "⚠️ Network error — please try again." };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-16.5rem)] min-h-[20rem] flex-col md:h-[calc(100dvh-12rem)]">
      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="relative mb-4">
              <span className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-card">
                <Bot className="h-8 w-8 text-primary" />
              </div>
            </div>
            <h2 className="font-display text-2xl font-bold">Guardian AI Copilot</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Ask anything about {patientName}&apos;s adherence — backed by live device data.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  disabled={!patientId}
                  className="surface rounded-full border border-primary/20 px-4 py-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={cn("flex gap-3", m.role === "user" ? "flex-row-reverse" : "flex-row")}
          >
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                m.role === "user"
                  ? "border-border bg-muted/50"
                  : "border-primary/30 bg-primary/10 text-primary",
              )}
            >
              {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                m.role === "user" ? "bg-primary/10 text-foreground" : "surface",
              )}
            >
              {m.image && (
                <Image
                  src={m.image}
                  alt="Attached"
                  width={240}
                  height={240}
                  unoptimized
                  className="mb-2 max-h-60 w-auto rounded-lg border border-border object-contain"
                />
              )}
              {m.content || m.image ? (
                m.role === "assistant" ? (
                  <div className="text-sm leading-relaxed">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={md}>
                      {m.content}
                    </ReactMarkdown>
                  </div>
                ) : m.content ? (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                ) : null
              ) : (
                <span className="flex items-center gap-1">
                  <span className="pulse-dot" />
                  <span className="terminal text-xs text-muted-foreground">thinking…</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="surface hud-frame sticky bottom-0 flex flex-col gap-2 rounded-2xl p-2"
      >
        {image && (
          <div className="relative ml-1 mt-1 inline-flex w-fit">
            <Image
              src={image}
              alt="Attachment preview"
              width={64}
              height={64}
              unoptimized
              className="h-16 w-16 rounded-lg border border-border object-cover"
            />
            <button
              type="button"
              onClick={() => setImage(null)}
              aria-label="Remove image"
              className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={pickImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={!patientId || busy}
            aria-label="Attach or snap a photo"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={patientId ? "Ask Guardian AI…" : "No patient registered"}
            disabled={!patientId || busy}
            className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!patientId || busy || (!input.trim() && !image)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
