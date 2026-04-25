// Inline styles for sidebar components (no external CSS since Chrome extensions are sandboxed)

import type { CSSProperties } from "react";

// Colour palette matching Google's Material design for a consistent look
export const colours = {
  blue: "#1a73e8",
  green: "#34a853",
  red: "#ea4335",
  yellow: "#fbbc05",
  grey: "#5f6368",
  lightGrey: "#f1f3f4",
  white: "#ffffff",
  text: "#202124",
  subtext: "#5f6368",
};

export const styles: Record<string, CSSProperties> = {
  root: { display: "flex", flexDirection: "column", height: "100vh", background: "#fff", overflow: "hidden" },
  header: { display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", background: colours.blue, color: "#fff" },
  headerTitle: { fontWeight: 700, fontSize: 16, letterSpacing: 0.5 },
  searchRow: { display: "flex", gap: 6, padding: "10px 14px", borderBottom: `1px solid ${colours.lightGrey}` },
  searchInput: { flex: 1, border: "1px solid #ddd", borderRadius: 8, padding: "7px 10px", fontSize: 13, outline: "none" },
  searchBtn: { background: colours.blue, color: "#fff", border: "none", borderRadius: 8, padding: "7px 14px", cursor: "pointer", fontSize: 14, fontWeight: 600 },
  tabs: { display: "flex", borderBottom: `1px solid ${colours.lightGrey}` },
  tabBtn: { flex: 1, padding: "10px 0", background: "none", border: "none", cursor: "pointer", fontSize: 14 },
  scroll: { flex: 1, overflowY: "auto", padding: "12px 14px" },
  placeHeader: { marginBottom: 12 },
  placeName: { fontSize: 20, fontWeight: 700, color: colours.text },
  countryBadge: { display: "inline-block", background: colours.blue, color: "#fff", borderRadius: 12, padding: "2px 10px", fontSize: 12, marginTop: 4, marginRight: 6 },
  coords: { fontSize: 11, color: colours.subtext },
  section: { marginBottom: 16 },
  sectionTitle: { fontWeight: 700, fontSize: 13, color: colours.blue, marginBottom: 6 },
  sectionText: { fontSize: 13, color: colours.text, lineHeight: 1.6 },
  sourcesBox: { marginTop: 8 },
  sourceLink: { display: "block", fontSize: 12, color: colours.blue, marginTop: 4, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  errorBox: { margin: 14, padding: "12px 14px", background: "#fce8e6", border: `1px solid ${colours.red}`, borderRadius: 8, fontSize: 13, color: colours.red },
  emptyState: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: 24, textAlign: "center" },
  levelBtn: { border: "none", borderRadius: 12, padding: "3px 8px", fontSize: 11, cursor: "pointer" },
  factsCard: { background: "#e8f0fe", borderRadius: 10, padding: "10px 12px", marginBottom: 14 },
  articleLink: { display: "block", marginBottom: 8, textDecoration: "none", background: colours.lightGrey, borderRadius: 8, padding: "8px 10px" },
  articleTitle: { display: "block", fontSize: 12, fontWeight: 600, color: colours.text, lineHeight: 1.4 },
  articleMeta: { display: "block", fontSize: 11, color: colours.subtext, marginTop: 2 },
  chatMessages: { flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8, minHeight: 0 },
  bubble: { maxWidth: "85%", padding: "8px 12px", borderRadius: 12, fontSize: 13, lineHeight: 1.5 },
  chatInputRow: { display: "flex", gap: 6, padding: "10px 14px", borderTop: `1px solid ${colours.lightGrey}` },
  chatInputField: { flex: 1, border: "1px solid #ddd", borderRadius: 8, padding: "8px 10px", fontSize: 13, outline: "none" },
  sendBtn: { background: colours.blue, color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600 },
  suggestion: { display: "block", width: "100%", textAlign: "left", background: colours.lightGrey, border: "none", borderRadius: 8, padding: "8px 10px", fontSize: 13, cursor: "pointer", marginBottom: 6, color: colours.text },
  unavailable: { fontSize: 12, color: colours.grey, fontStyle: "italic", padding: "4px 0" },
};
