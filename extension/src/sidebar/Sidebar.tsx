// Main sidebar component - manages state, fetches data, switches between Info and Chat tabs

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ChatMessage,
  LocationDetectedPayload,
  PlaceInfo,
  ReadingLevel,
} from "../types";
import { colours, styles } from "./styles";
import { InfoPanel } from "./InfoPanel";
import { ChatPanel } from "./ChatPanel";

const BACKEND = "http://localhost:3001";

export function Sidebar() {
  const [location, setLocation] = useState<LocationDetectedPayload | null>(null);
  const [placeInfo, setPlaceInfo] = useState<PlaceInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readingLevel, setReadingLevel] = useState<ReadingLevel>("core");
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [activeTab, setActiveTab] = useState<"info" | "chat">("info");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Ref to track the current place without causing re-renders.
  // See the file-level comment for why this is needed.
  const currentPlaceRef = useRef<string>("");

  /**
   * Fetches place data from the backend. Wrapped in useCallback so it can be
   * used as a dependency in the useEffect below without recreating every render.
   * Only changes when readingLevel changes (which is intentional - we want to
   * re-fetch when the user switches levels).
   */
  const fetchInfo = useCallback(
    async (loc: LocationDetectedPayload) => {
      setLoading(true);
      setError(null);
      setPlaceInfo(null);
      setChat([]);
      setActiveTab("info");
      currentPlaceRef.current = loc.placeName.toLowerCase().trim();

      try {
        const params = new URLSearchParams({
          place: loc.placeName,
          level: readingLevel,
        });
        if (loc.lat != null) params.set("lat", String(loc.lat));
        if (loc.lng != null) params.set("lng", String(loc.lng));

        // 15s timeout - the aggregator calls several APIs so it can be slow,
        // but if it takes longer than this something is probably wrong
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        const res = await fetch(`${BACKEND}/api/places?${params}`, {
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data: PlaceInfo = await res.json();
        setPlaceInfo(data);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") {
          setError("Request timed out - the backend may be overloaded.");
        } else {
          setError(e instanceof Error ? e.message : "Unknown error");
        }
      } finally {
        setLoading(false);
      }
    },
    [readingLevel]
  );

  // Listen for location messages from the content script via the background worker.
  // Only depends on fetchInfo, which only changes when readingLevel changes.
  useEffect(() => {
    const handler = (msg: { type: string; payload?: LocationDetectedPayload }) => {
      if (msg.type === "LOCATION_DETECTED" && msg.payload) {
        const incomingName = msg.payload.placeName.toLowerCase().trim();

        // Skip if it's the same place we're already showing
        if (incomingName === currentPlaceRef.current) return;

        setLocation(msg.payload);
        fetchInfo(msg.payload);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [fetchInfo]);

  // Auto-scroll to the bottom of the chat when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  /** Handles the manual search bar at the top of the sidebar */
  const handleManualSearch = () => {
    if (!manualInput.trim()) return;
    const loc: LocationDetectedPayload = { placeName: manualInput.trim() };
    setLocation(loc);
    fetchInfo(loc);
    setManualInput("");
  };

  /** Sends a chat message to the backend and appends the response */
  const sendChat = async () => {
    if (!chatInput.trim() || !placeInfo) return;

    const userMsg: ChatMessage = {
      role: "user",
      content: chatInput.trim(),
      timestamp: Date.now(),
    };
    const updatedChat = [...chat, userMsg];
    setChat(updatedChat);
    setChatInput("");
    setChatLoading(true);

    try {
      // 20s timeout - the chat endpoint can call OpenAI which adds latency
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(`${BACKEND}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          place: placeInfo.place,
          messages: updatedChat,
          level: readingLevel,
        }),
      });
      clearTimeout(timeout);

      if (!res.ok) throw new Error(`Chat error ${res.status}`);
      const data = await res.json();
      setChat((prev) => [
        ...prev,
        { role: "assistant", content: data.answer, timestamp: Date.now() },
      ]);
    } catch (e) {
      const isTimeout = e instanceof DOMException && e.name === "AbortError";
      setChat((prev) => [
        ...prev,
        {
          role: "assistant",
          content: isTimeout
            ? "The request timed out. Try again in a moment."
            : "Sorry, I could not get a response. Is the backend running?",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // Render

  return (
    <div style={styles.root}>
      {/* Header bar with logo and reading level selector */}
      <div style={styles.header}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>GL</span>
        <span style={styles.headerTitle}>GeoLearn</span>
        <div style={{ flex: 1 }} />
        <LevelPicker value={readingLevel} onChange={(l) => setReadingLevel(l)} />
      </div>

      {/* Manual search input */}
      <div style={styles.searchRow}>
        <input
          style={styles.searchInput}
          placeholder="Search a place manually..."
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleManualSearch()}
        />
        <button style={styles.searchBtn} onClick={handleManualSearch}>
          Go
        </button>
      </div>

      {/* Show empty state if no place has been selected yet */}
      {!location && !loading && <EmptyState />}

      {loading && <Spinner label={`Loading ${location?.placeName ?? ""}...`} />}

      {error && (
        <div style={styles.errorBox}>
          <strong>Error:</strong> {error}
          <br />
          <small>Make sure the backend is running on port 3001.</small>
        </div>
      )}

      {/* Main content area with Info and Chat tabs */}
      {placeInfo && !loading && (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
          <div style={styles.tabs}>
            <TabBtn label="Info" active={activeTab === "info"} onClick={() => setActiveTab("info")} />
            <TabBtn label="Chat" active={activeTab === "chat"} onClick={() => setActiveTab("chat")} />
          </div>

          {activeTab === "info" && <InfoPanel info={placeInfo} />}
          {activeTab === "chat" && (
            <ChatPanel
              chat={chat}
              input={chatInput}
              loading={chatLoading}
              chatEndRef={chatEndRef}
              onChange={setChatInput}
              onSend={sendChat}
              placeName={placeInfo.place}
            />
          )}
        </div>
      )}
    </div>
  );
}

// Small helper components that are only used in this file

/** Reading level toggle buttons in the header */
function LevelPicker({ value, onChange }: { value: ReadingLevel; onChange: (l: ReadingLevel) => void }) {
  const levels: { key: ReadingLevel; label: string }[] = [
    { key: "foundation", label: "Foundation" },
    { key: "core", label: "Core" },
    { key: "advanced", label: "Advanced" },
  ];
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {levels.map(({ key, label }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          style={{
            ...styles.levelBtn,
            background: value === key ? colours.blue : colours.lightGrey,
            color: value === key ? "#fff" : colours.grey,
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** A single tab button (Info or Chat) */
function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        ...styles.tabBtn,
        borderBottom: active ? `2px solid ${colours.blue}` : "2px solid transparent",
        color: active ? colours.blue : colours.grey,
        fontWeight: active ? 600 : 400,
      }}
    >
      {label}
    </button>
  );
}

/** Shown when no place has been selected yet */
function EmptyState() {
  return (
    <div style={styles.emptyState}>
      <div style={{ fontSize: 48 }}>GL</div>
      <p style={{ fontWeight: 600, color: colours.text }}>No place selected yet</p>
      <p style={{ fontSize: 13, color: colours.subtext, marginTop: 4 }}>
        Click on a place in Google Maps, or search above.
      </p>
    </div>
  );
}

/** Simple loading state with a label */
function Spinner({ label }: { label: string }) {
  return (
    <div style={styles.emptyState}>
      <div style={{ fontSize: 36 }}>...</div>
      <p style={{ fontSize: 13, color: colours.subtext }}>{label}</p>
    </div>
  );
}
