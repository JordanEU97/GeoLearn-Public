// Background service worker - handles sidebar panel opening and message routing between content script and sidebar

import type { ExtensionMessage, LocationDetectedPayload } from "../types";

const BACKEND_URL = "http://localhost:3001";

// Open the side panel when the user clicks the extension icon in the toolbar.
// This only fires because we removed default_popup from the manifest - if a
// popup is set, onClicked never triggers (learned that the hard way).
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// Make sure the side panel is enabled globally so it can always be opened
chrome.sidePanel.setOptions({ enabled: true });

/**
 * Message listener - routes messages between content script and sidebar.
 *
 * The content script detects locations and sends LOCATION_DETECTED messages.
 * We forward those to the sidebar. The sidebar can also request place data
 * via GET_PLACE_INFO, which we proxy to the backend and return the result.
 */
chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse) => {
    if (message.type === "LOCATION_DETECTED") {
      const payload = message.payload as LocationDetectedPayload;

      // Forward to all extension views (the sidebar picks this up)
      chrome.runtime.sendMessage({
        type: "LOCATION_DETECTED",
        payload,
      });
      sendResponse({ ok: true });

    } else if (message.type === "GET_PLACE_INFO") {
      const payload = message.payload as LocationDetectedPayload;

      // Async response - need to return true to keep the message channel open
      fetchPlaceInfo(payload)
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({ ok: false, error: String(err.message) })
        );
      return true;

    } else if (message.type === "OPEN_SIDEBAR") {
      // Triggered by the floating button the content script injects
      const tabId = sender.tab?.id;
      if (tabId) chrome.sidePanel.open({ tabId });
      sendResponse({ ok: true });
    }
  }
);

/**
 * Calls the backend /api/places endpoint with the place name and optional coords.
 * This is used by the GET_PLACE_INFO handler above.
 */
async function fetchPlaceInfo(location: LocationDetectedPayload) {
  const params = new URLSearchParams({ place: location.placeName });
  if (location.lat != null) params.set("lat", String(location.lat));
  if (location.lng != null) params.set("lng", String(location.lng));

  // 15s timeout so we don't hang forever if the backend is down
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  const res = await fetch(`${BACKEND_URL}/api/places?${params.toString()}`, {
    signal: controller.signal,
  });
  clearTimeout(timeout);

  if (!res.ok) throw new Error(`Backend error: ${res.status}`);
  return res.json();
}
