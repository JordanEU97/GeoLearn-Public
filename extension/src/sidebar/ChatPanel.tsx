// Chat panel - renders the conversation UI and sends messages to /api/chat

import type { RefObject } from "react";
import type { ChatMessage } from "../types";
import { colours, styles } from "./styles";

interface ChatPanelProps {
  chat: ChatMessage[];
  input: string;
  loading: boolean;
  chatEndRef: RefObject<HTMLDivElement>;
  onChange: (v: string) => void;
  onSend: () => void;
  placeName: string;
}

/**
 * The Chat tab - shows the conversation and an input field.
 * Includes suggestion buttons for common questions when the chat is empty.
 */
export function ChatPanel({
  chat,
  input,
  loading,
  chatEndRef,
  onChange,
  onSend,
  placeName,
}: ChatPanelProps) {
  const suggestions = [
    `Why is ${placeName} historically important?`,
    "Explain that more simply",
    "What happened here in the last 20 years?",
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
      {/* Messages area */}
      <div style={styles.chatMessages}>
        {/* Show suggestion buttons when the chat is empty */}
        {chat.length === 0 && (
          <div style={{ padding: "12px 0" }}>
            <p style={{ color: colours.subtext, fontSize: 13, marginBottom: 10 }}>
              Ask follow-up questions about {placeName}:
            </p>
            {suggestions.map((text, i) => (
              <button
                key={i}
                style={styles.suggestion}
                onClick={() => { onChange(text); }}
              >
                {text}
              </button>
            ))}
          </div>
        )}

        {/* Chat bubbles */}
        {chat.map((msg, i) => (
          <div
            key={i}
            style={{
              ...styles.bubble,
              alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
              background: msg.role === "user" ? colours.blue : colours.lightGrey,
              color: msg.role === "user" ? "#fff" : colours.text,
            }}
          >
            {msg.content}
          </div>
        ))}

        {/* Loading indicator while waiting for AI response */}
        {loading && (
          <div style={{ ...styles.bubble, alignSelf: "flex-start", background: colours.lightGrey }}>
            <span style={{ color: colours.grey }}>Thinking...</span>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Chat input row */}
      <div style={styles.chatInputRow}>
        <input
          style={styles.chatInputField}
          placeholder="Ask a question..."
          value={input}
          maxLength={500}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && onSend()}
        />
        <button style={styles.sendBtn} onClick={onSend} disabled={loading}>
          Send
        </button>
      </div>
    </div>
  );
}
