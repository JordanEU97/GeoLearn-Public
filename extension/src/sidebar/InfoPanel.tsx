// Info panel - displays aggregated place data in cards (overview, history, news, facts)

import type { DataSourceStatus, PlaceInfo, WikidataFacts } from "../types";
import { colours, styles } from "./styles";

/** The Info tab - shows all the data we fetched for the current place */
export function InfoPanel({ info }: { info: PlaceInfo }) {
  return (
    <div style={styles.scroll}>
      {/* Place name, country badge, coordinates, timezone */}
      <div style={styles.placeHeader}>
        <h2 style={styles.placeName}>{info.place}</h2>
        {info.country && <span style={styles.countryBadge}>{info.country}</span>}
        {info.lat != null && info.lng != null && (
          <span style={styles.coords}>
            {info.lat.toFixed(4)}, {info.lng.toFixed(4)}
          </span>
        )}
      </div>

      {/* Status indicators - only visible when a source failed */}
      {info.data_sources && <SourceStatusBar status={info.data_sources} />}

      {/* Wikidata structured facts */}
      {info.wikidata_facts && <WikidataCard wd={info.wikidata_facts} />}

      {/* Text sections from Wikipedia and news */}
      <Section title="Overview" content={info.modern_info} />
      <Section title="History" content={info.recent_history} />
      {info.news_summary && <Section title="In the News" content={info.news_summary} />}
      {info.major_event && <Section title="Major Event" content={info.major_event} />}

      {/* Links to Guardian and NYT articles */}
      {(info.guardian_articles?.length > 0 || info.nyt_articles?.length > 0) && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Recent Articles</div>
          {[...(info.guardian_articles ?? []), ...(info.nyt_articles ?? [])]
            .slice(0, 4)
            .map((a, i) => (
              <a key={i} href={a.url} target="_blank" rel="noreferrer" style={styles.articleLink}>
                <span style={styles.articleTitle}>{a.title}</span>
                <span style={styles.articleMeta}>{a.date} - {a.section}</span>
              </a>
            ))}
        </div>
      )}

      {/* Source links at the bottom */}
      {info.sources.length > 0 && (
        <div style={styles.sourcesBox}>
          <div style={styles.sectionTitle}>Sources</div>
          {info.sources.map((src, i) => (
            <a key={i} href={src.url} target="_blank" rel="noreferrer" style={styles.sourceLink}>
              {src.title}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Card showing structured facts from Wikidata - things that Wikipedia has
 * as prose but Wikidata exposes as clean data fields.
 */
function WikidataCard({ wd }: { wd: WikidataFacts }) {
  const facts = [
    { label: "Founded", value: wd.foundingDate },
    { label: "Area", value: wd.area },
    { label: "Elevation", value: wd.elevation },
    { label: "Demonym", value: wd.demonym },
  ].filter((f) => f.value);

  if (!facts.length) return null;

  return (
    <div style={styles.factsCard}>
      <div style={{ fontWeight: 700, fontSize: 12, color: colours.blue, marginBottom: 8 }}>
        Facts
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 12px" }}>
        {facts.map((f, i) => (
          <div key={i}>
            <div style={{ fontSize: 10, color: colours.subtext }}>{f.label}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: colours.text }}>{f.value}</div>
          </div>
        ))}
      </div>
      {wd.officialWebsite && (
        <a
          href={wd.officialWebsite}
          target="_blank"
          rel="noreferrer"
          style={{ display: "block", marginTop: 8, fontSize: 11, color: colours.blue, textDecoration: "none" }}
        >
          Official website
        </a>
      )}
    </div>
  );
}

/** A titled text section used for overview, history, news, etc. */
function Section({ title, content }: { title: string; content: string }) {
  if (!content) return null;
  return (
    <div style={styles.section}>
      <div style={styles.sectionTitle}>{title}</div>
      <p style={styles.sectionText}>{content}</p>
    </div>
  );
}

/**
 * Shows a row of small status indicators for each data source.
 * Green dot = succeeded, red dot = failed, grey dot = skipped (e.g. no country).
 * This lets the user see at a glance if any data is missing and why.
 */
function SourceStatusBar({ status }: { status: DataSourceStatus }) {
  // Only show the bar if at least one source actually failed - no point
  // cluttering the UI when everything worked fine
  const hasFailed = Object.values(status).some((v) => v === "failed");
  if (!hasFailed) return null;

  const labels: Record<keyof DataSourceStatus, string> = {
    nominatim: "Geocoding",
    wikipedia: "Wikipedia",
    guardian: "Guardian",
    nyt: "NYT",
    wikidata: "Wikidata",
  };

  const dotColour = (v: string) => {
    if (v === "ok") return colours.green;
    if (v === "failed") return colours.red;
    return colours.grey;
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "6px 0", marginBottom: 10 }}>
      {(Object.entries(status) as [keyof DataSourceStatus, string][]).map(([key, val]) => (
        <span key={key} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: colours.subtext }}>
          <span style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: dotColour(val),
            display: "inline-block",
          }} />
          {labels[key]}
        </span>
      ))}
    </div>
  );
}
