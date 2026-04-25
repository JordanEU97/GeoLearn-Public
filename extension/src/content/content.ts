// Content script for Google Maps - detects location changes via URL and DOM.
// Maps is an SPA so we use MutationObserver + URL watching instead of page loads.
// Sends detected places to the background worker for the sidebar.

import type { ExtensionMessage, LocationDetectedPayload } from "../types";

let lastDetectedPlace = "";
let lastUrl = "";
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const DEBOUNCE_MS = 1500;

/**
 * Tries to extract a place name (and optionally coordinates) from the URL.
 * Google Maps uses two main URL patterns:
 *   - /maps/place/Place+Name/@lat,lng,zoom  (when a place is selected)
 *   - /maps?q=search+term                    (when searching)
 */
function extractFromUrl(url: string): LocationDetectedPayload | null {
  const parsed = new URL(url);

  // Pattern 1: /maps/place/<PlaceName>/...
  const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/);
  if (placeMatch) {
    const raw = decodeURIComponent(placeMatch[1]).replace(/\+/g, " ");
    const name = cleanPlaceName(raw);

    // Try to get lat/lng from the @lat,lng part of the URL
    const coordMatch = parsed.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const lat = coordMatch ? parseFloat(coordMatch[1]) : undefined;
    const lng = coordMatch ? parseFloat(coordMatch[2]) : undefined;

    return { placeName: name, lat, lng };
  }

  // Pattern 2: ?q=<search term>
  const q = parsed.searchParams.get("q");
  if (q) {
    return { placeName: cleanPlaceName(q) };
  }

  return null;
}

/**
 * Fallback: tries to find a place name in the DOM by looking for heading elements.
 * Google Maps renders the place name in an h1 tag, but the exact class names change
 * frequently, so we try several selectors. This is fragile and may break if Google
 * updates their markup, but it catches cases the URL parsing misses.
 */
function extractFromDom(): string | null {
  const selectors = [
    'h1[class*="fontHeadlineLarge"]',
    'h1[class*="DUwDvf"]',
    '[data-section-id="ap"] h1',
    ".fontHeadlineLarge",
  ];

  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el?.textContent) return el.textContent.trim();
  }
  return null;
}

/**
 * Sends a location message immediately, without any delay.
 * Used when the user clicks on a specific place (URL contains /maps/place/).
 * This makes the sidebar feel responsive to deliberate user actions.
 */
function sendNow(payload: LocationDetectedPayload) {
  const key = payload.placeName.toLowerCase().trim();

  // Don't re-send if it's the same place we already detected
  if (key === lastDetectedPlace) return;
  lastDetectedPlace = key;

  // Cancel any pending debounced send
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  chrome.runtime.sendMessage({
    type: "LOCATION_DETECTED",
    payload,
  } as ExtensionMessage).catch(() => {
    // Extension context might be invalidated - ignore silently
  });
}

/**
 * Sends a location message after a 1.5s delay.
 * Used for DOM changes and search queries where the user might still be
 * navigating. Resets the timer on each call so it only fires once the map
 * has settled. This prevents the sidebar from re-fetching data every time
 * the DOM mutates during a pan or zoom.
 */
function sendDebounced(payload: LocationDetectedPayload) {
  const key = payload.placeName.toLowerCase().trim();
  if (key === lastDetectedPlace) return;

  if (debounceTimer) clearTimeout(debounceTimer);

  debounceTimer = setTimeout(() => {
    lastDetectedPlace = key;
    chrome.runtime.sendMessage({
      type: "LOCATION_DETECTED",
      payload,
    } as ExtensionMessage).catch(() => {
      // Extension context invalidated (e.g. extension was reloaded) - safe to ignore
    });
  }, DEBOUNCE_MS);
}

/**
 * Main detection logic - called by the MutationObserver on every DOM change.
 * Checks the URL first (more reliable), then falls back to DOM scraping.
 */
function checkForLocation() {
  const currentUrl = window.location.href;
  const urlChanged = currentUrl !== lastUrl;

  if (urlChanged) {
    lastUrl = currentUrl;
    const fromUrl = extractFromUrl(currentUrl);

    if (fromUrl && fromUrl.placeName.length > 1) {
      // If the URL has /maps/place/ the user clicked a specific place - fire now
      if (currentUrl.includes("/maps/place/")) {
        sendNow(fromUrl);
      } else {
        // Search query or other URL change - wait for things to settle
        sendDebounced(fromUrl);
      }
      return;
    }
  }

  // DOM fallback - always debounced since DOM mutates constantly during loading
  const fromDom = extractFromDom();
  if (fromDom && fromDom.length > 1) {
    sendDebounced({ placeName: fromDom });
  }
}

// Watch for DOM changes - Google Maps is an SPA so we can't rely on page loads.
// Only watching childList and subtree since attribute changes are too noisy.
const observer = new MutationObserver(() => {
  checkForLocation();
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  attributes: false,
  characterData: false,
});

// Run an initial check after the page has had a moment to render
setTimeout(checkForLocation, 1000);

/**
 * Injects a small floating button in the bottom-right corner of the Maps page.
 * Clicking it opens the GeoLearn sidebar and re-triggers location detection.
 * Gives users a visible way to access the extension without finding it in the
 * toolbar, which can be easy to miss.
 */
function injectTriggerButton() {
  // Don't inject twice if the page re-renders
  if (document.getElementById("geolearn-trigger")) return;

  const btn = document.createElement("button");
  btn.id = "geolearn-trigger";
  btn.title = "Open GeoLearn";
  btn.innerText = "GL";
  btn.style.cssText = `
    position: fixed;
    bottom: 100px;
    right: 16px;
    z-index: 9999;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    border: none;
    background: #1a73e8;
    color: white;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.15s ease;
  `;

  btn.addEventListener("mouseenter", () => (btn.style.transform = "scale(1.1)"));
  btn.addEventListener("mouseleave", () => (btn.style.transform = "scale(1)"));
  btn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "OPEN_SIDEBAR" });
    checkForLocation();
  });

  document.body.appendChild(btn);
}

// Wait for Maps UI to be ready before injecting the button
setTimeout(injectTriggerButton, 2000);

/**
 * Cleans up a raw place name from the URL.
 * Removes plus signs (URL encoding for spaces) and strips off country suffixes
 * that Google sometimes appends after a comma.
 */
function cleanPlaceName(raw: string): string {
  return raw
    .replace(/\+/g, " ")
    .replace(/,.*$/, "")
    .trim();
}
