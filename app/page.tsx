"use client";

import { ChatMarkdown } from "@/components/chat/ChatMarkdown";
import { TopologyDiagram } from "@/components/network/TopologyDiagram";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { readClassSyncContext, type ClassSyncContext } from "@/lib/classsync-context";
import { useLiveEvidence } from "@/hooks/useLiveEvidence";
import { stripScenarioActions } from "@/lib/network/scenario/parse";
import {
  extractSceneStateFromMessage,
  type EvidenceToolAction,
} from "@/lib/network/tools";
import { applyActions, emptyTopology } from "@/lib/network/topology";
import type { TopologyState } from "@/lib/network/types";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Loader2, Send, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const CHAT_MIN = 360;
const CHAT_MAX = 720;
const CHAT_DEFAULT = 460;

function topologySignature(topology: TopologyState): string {
  return JSON.stringify({
    devices: topology.devices.map((d) => [
      d.id,
      d.hostname,
      d.label,
      d.assetId,
      d.position[0],
      d.position[2],
    ]),
    links: topology.links.map((l) => [
      l.id,
      l.fromDeviceId,
      l.toDeviceId,
      l.status,
      l.vlan ?? null,
    ]),
  });
}

export default function Page() {
  const [classSyncContext, setClassSyncContext] = useState<ClassSyncContext>();
  const [launchStatus, setLaunchStatus] = useState<"idle" | "connecting" | "unavailable">("idle");
  const contextRef = useRef<ClassSyncContext>(undefined);

  useEffect(() => {
    const launchId = new URLSearchParams(window.location.hash.slice(1)).get("classsync_launch");
    if (!launchId) return;
    const opener: Window | null = window.opener;
    if (!opener) {
      setLaunchStatus("unavailable");
      return;
    }
    const origin = process.env.NEXT_PUBLIC_CLASSSYNC_ORIGIN || "http://localhost:3000";

    function ready() {
      opener?.postMessage({ type: "classsync:pdr-ready", launchId }, origin);
    }

    function receive(event: MessageEvent) {
      if (event.source !== opener || event.origin !== origin
        || event.data?.type !== "classsync:pdr-context" || event.data.launchId !== launchId) return;
      const context = readClassSyncContext(event.data.context);
      if (!context) return;
      contextRef.current = context;
      setClassSyncContext(context);
      setLaunchStatus("idle");
      opener?.postMessage({ type: "classsync:pdr-connected", launchId }, origin);
      window.opener = null;
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      cleanUp();
    }

    function cleanUp() {
      window.removeEventListener("message", receive);
      window.clearInterval(retry);
      window.clearTimeout(timeout);
    }

    setLaunchStatus("connecting");
    window.addEventListener("message", receive);
    const retry = window.setInterval(ready, 500);
    const timeout = window.setTimeout(() => {
      setLaunchStatus("unavailable");
      window.opener = null;
      cleanUp();
    }, 15_000);
    ready();
    return cleanUp;
  }, []);

  const [topology, setTopology] = useState<TopologyState>(() => emptyTopology());
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const chatScroll = useRef<HTMLDivElement>(null);
  const [chatWidth, setChatWidth] = useState(CHAT_DEFAULT);
  const topologyRef = useRef(topology);
  topologyRef.current = topology;
  const lastTopologySigRef = useRef("");
  const lastEvidenceSigRef = useRef("");
  const {
    apply: applyEvidence,
    clear: clearEvidence,
    step: evidenceStep,
    progress: evidenceProgress,
  } = useLiveEvidence();
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ id, messages, body }) => ({
          body: {
            ...body,
            id,
            messages,
            topology: topologyRef.current,
            activePack: "networking",
            classSyncContext: contextRef.current,
          },
        }),
      }),
    []
  );

  const { messages, sendMessage, regenerate, status, error } = useChat({ transport });

  useEffect(() => {
    const latest = messages.at(-1);
    if (latest?.role !== "assistant") return;
    const updates = extractSceneStateFromMessage(latest.parts);
    const final = latest.metadata as
      | { topology?: TopologyState; evidence?: EvidenceToolAction | null }
      | undefined;
    const nextTopology = final?.topology ?? updates.topology;
    if (nextTopology) {
      const signature = topologySignature(nextTopology);
      if (signature !== lastTopologySigRef.current) {
        lastTopologySigRef.current = signature;
        topologyRef.current = nextTopology;
        setTopology(nextTopology);
      }
    }

    const nextEvidence = final?.evidence ?? updates.evidence;
    if (nextEvidence !== undefined) {
      const signature = JSON.stringify(nextEvidence);
      if (signature !== lastEvidenceSigRef.current) {
        lastEvidenceSigRef.current = signature;
        if (nextEvidence) applyEvidence(nextEvidence);
        else clearEvidence();
      }
    }
  }, [messages, applyEvidence, clearEvidence]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = dragRef.current.startX - e.clientX;
      const next = Math.min(
        CHAT_MAX,
        Math.max(CHAT_MIN, dragRef.current.startWidth + dx)
      );
      setChatWidth(next);
    };
    const onUp = () => {
      dragRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  useEffect(() => {
    const box = chatScroll.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages, status]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || launchStatus === "connecting" || status === "submitted" || status === "streaming") return;
    setDraft("");
    void sendMessage({ text });
  };

  const clearScene = () => {
    clearEvidence();
    lastTopologySigRef.current = "";
    lastEvidenceSigRef.current = "";
    setTopology(emptyTopology());
    setSelectedDeviceId(null);
  };

  const moveDevice = (deviceId: string, position: [number, number, number]) => {
    setTopology((current) => {
      const result = applyActions(current, [
        { action: "move_device", deviceId, position },
      ]);
      lastTopologySigRef.current = topologySignature(result.topology);
      topologyRef.current = result.topology;
      return result.topology;
    });
  };

  const busy = status === "submitted" || status === "streaming";
  const canDraw = status === "ready" && messages.at(-1)?.role === "assistant" && topology.devices.length === 0;

  return (
    <div className="flex h-dvh flex-col bg-[#050B14] md:flex-row">
      <div className="relative min-h-32 min-w-0 flex-1">
        <div className="absolute inset-0">
          <TopologyDiagram
            topology={topology}
            selectedDeviceId={selectedDeviceId}
            onSelectDevice={setSelectedDeviceId}
            onMoveDevice={moveDevice}
            activeStep={evidenceStep}
            packetProgress={evidenceProgress}
          />
        </div>
        {canDraw && <div className="absolute right-4 top-4">
          <Button size="sm" onClick={() => void regenerate({ body: { forceScenario: true } })}>
            Draw diagram
          </Button>
        </div>}
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-md border border-sky-900/50 bg-[#07111F]/80 px-3 py-1.5 text-xs text-sky-200/70">
          {topology.devices.length} devices · {topology.links.length} links
        </div>
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize chat"
        className="group relative z-10 hidden w-1.5 shrink-0 md:block cursor-col-resize bg-sky-950/40 hover:bg-sky-500/40"
        onPointerDown={(e) => {
          dragRef.current = { startX: e.clientX, startWidth: chatWidth };
          document.body.style.cursor = "col-resize";
          document.body.style.userSelect = "none";
        }}
      >
        <div className="absolute inset-y-0 -left-1 -right-1" />
      </div>

      <div
        className="flex h-[65dvh] w-full shrink-0 flex-col border-l border-sky-900/40 bg-background md:h-full md:w-[var(--chat-width)]"
        style={{ "--chat-width": `${chatWidth}px` } as React.CSSProperties}
      >
        <div className="border-b px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1 className="font-semibold">PDR Coach</h1>
              <ShieldCheck className="h-4 w-4 text-sky-500" />
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 px-2 text-xs"
              onClick={clearScene}
              title="Clear canvas"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
          {launchStatus === "connecting" && <p role="status" className="mt-1 text-xs text-muted-foreground">Connecting to ClassSync…</p>}
          {launchStatus === "unavailable" && <p role="status" className="mt-1 text-xs text-muted-foreground">
            ClassSync context is unavailable. Reopen the lab from the class or lecture to use its sources.
          </p>}
          {classSyncContext && <p className="mt-1 truncate text-xs text-muted-foreground">
            ClassSync · {classSyncContext.title} · {classSyncContext.excerpts.length} source excerpts
          </p>}
        </div>

        <div ref={chatScroll} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 && !busy && (
            <p className="text-sm text-muted-foreground">
              {classSyncContext
                ? "Ask about a networking concept from this class or lecture."
                : "Ask about a networking concept to start practicing."}
            </p>
          )}

          {messages.map((message) => {
            const text = message.parts
              .filter((part) => part.type === "text")
              .map((part) =>
                part.type === "text" ? stripScenarioActions(part.text) : ""
              )
              .join("\n")
              .trim();
            if (!text) return null;

            const isUser = message.role === "user";
            return (
              <div
                key={message.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <Card
                  className={`max-w-[92%] py-1 ${
                    isUser ? "bg-primary text-primary-foreground" : ""
                  }`}
                >
                  <CardContent className="px-3 py-2">
                    <ChatMarkdown
                      text={text}
                      tone={isUser ? "user" : "assistant"}
                    />
                  </CardContent>
                </Card>
              </div>
            );
          })}

          {busy && (
            <div className="flex justify-start">
              <Card>
                <CardContent className="px-3 py-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Thinking…
                  </div>
                </CardContent>
              </Card>
            </div>
          )}


        </div>

        <div className="shrink-0 border-t p-4">
          {error && <p role="alert" className="mb-2 text-sm text-destructive">{error.message}</p>}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              name="message"
              aria-label="Message"
              placeholder="Type your message…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              className="flex-1"
            />
            <Button type="submit" disabled={busy || launchStatus === "connecting" || !draft.trim()} aria-label="Send message">
              <Send aria-hidden="true" className="h-4 w-4" />
              Send
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
