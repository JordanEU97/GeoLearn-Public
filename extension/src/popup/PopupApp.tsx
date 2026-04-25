// Popup component - shows current status and a button to open the sidebar

import React, { useEffect, useState } from "react";

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: "16px",
    background: "#fff",
    minHeight: "120px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  logo: {
    fontSize: "24px",
  },
  title: {
    fontSize: "18px",
    fontWeight: "700",
    color: "#1a73e8",
  },
  subtitle: {
    fontSize: "13px",
    color: "#666",
    lineHeight: 1.4,
  },
  button: {
    background: "#1a73e8",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "10px 16px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    width: "100%",
  },
  onMaps: {
    fontSize: "12px",
    color: "#34a853",
    fontWeight: "600",
  },
  notOnMaps: {
    fontSize: "12px",
    color: "#ea4335",
    fontWeight: "600",
  },
};

export function PopupApp() {
  const [isOnMaps, setIsOnMaps] = useState(false);
  const [tabId, setTabId] = useState<number | null>(null);

  // Check the active tab's URL on mount to see if we're on Google Maps
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (
        tab?.url &&
        (tab.url.includes("google.com/maps") || tab.url.includes("maps.google.com"))
      ) {
        setIsOnMaps(true);
        setTabId(tab.id ?? null);
      }
    });
  }, []);

  // Opens the sidebar and closes this popup
  const openSidebar = () => {
    if (tabId) {
      chrome.sidePanel.open({ tabId });
      window.close();
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.logo}>GL</span>
        <span style={styles.title}>GeoLearn</span>
      </div>

      {isOnMaps ? (
        <>
          <span style={styles.onMaps}>Google Maps detected</span>
          <p style={styles.subtitle}>
            Click a place on the map, then open the sidebar to explore its history and facts.
          </p>
          <button style={styles.button} onClick={openSidebar}>
            Open GeoLearn Sidebar
          </button>
        </>
      ) : (
        <>
          <span style={styles.notOnMaps}>Navigate to Google Maps first</span>
          <p style={styles.subtitle}>
            Open Google Maps in this tab, click on any place, then use GeoLearn to explore it.
          </p>
          <button
            style={styles.button}
            onClick={() => chrome.tabs.create({ url: "https://www.google.com/maps" })}
          >
            Open Google Maps
          </button>
        </>
      )}
    </div>
  );
}
