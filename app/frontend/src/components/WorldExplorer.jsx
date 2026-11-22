import { useEffect, useMemo, useRef, useState } from "react";
import Globe from "react-globe.gl";
import { ChevronUp, ChevronDown, Globe2, Search, Building2, Store, AlertTriangle, RefreshCw, GripHorizontal, X } from "lucide-react";

// Point colors on the globe, retoned to the app palette: neutral branches,
// slate merchants, and the danger red for flagged activity.
const LAYER_COLORS = {
  branch:              "#c8c8cc",
  merchant:            "#7a9cc6",
  suspicious_activity: "#e5484d",
};

// Layer toggles are keyed by the plural data key; points by the singular kind.
const LAYER_KIND = {
  branches: "branch",
  merchants: "merchant",
  suspicious_activity: "suspicious_activity",
};

// Arc color by AML flag reason (activity_arcs). One hue per reason, each
// muted to sit on the night globe.
const FLAG_ARC_COLOR = {
  STRUCTURING:        "#e5484d",
  GEO_VELOCITY:       "#5fae94",
  HIGH_RISK_COUNTRY:  "#c9a45c",
  RAPID_CASH_OUT:     "#7a9cc6",
  LARGE_CASH_DEPOSIT: "#d98e5f",
};

const KIND_ICON = {
  branch:   Building2,
  merchant: Store,
  suspicious_activity: AlertTriangle,
};

/**
 * The World Explorer — a 3D globe under the chat panes that renders the
 * Meridian Bank dataset geographically. Branches, merchants, and the bank's
 * suspicious-activity layer (recent FLAGGED / BLOCKED transactions plotted at
 * their merchant, with arcs from the account's home branch to the merchant).
 *
 * The globe respects the "Use As:" identity: switching personas re-fetches
 * /api/world with `as_user=` so an analyst.east user only sees EUROPE +
 * MIDDLE_EAST branches, merchants, and flagged activity.
 *
 * The search bar resolves a free-text query (branch name/code, merchant,
 * customer, region) and flies the camera to it.
 */
export default function WorldExplorer({ identityId, socket }) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(560);
  // Banner shown when the chat agent drives the globe via focus_world.
  // Disappears after a few seconds so it doesn't clutter the view.
  const [agentFocus, setAgentFocus] = useState(null);
  const [data, setData] = useState({
    branches: [], merchants: [], suspicious_activity: [], activity_arcs: [],
    customers_forbidden: false,
    stats: { branches: 0, merchants: 0, suspicious_activity: 0, activity_arcs: 0 },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQ, setSearchQ] = useState("");
  const [searchResult, setSearchResult] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [layers, setLayers] = useState({
    branches: true, merchants: true, suspicious_activity: true,
  });

  const resizing = useRef(false);
  const globeRef = useRef(null);
  const wrapRef = useRef(null);
  const [globeWidth, setGlobeWidth] = useState(800);
  const [globeHeight, setGlobeHeight] = useState(480);

  const fetchWorld = () => {
    setLoading(true);
    setError(null);
    fetch(`/api/world?as_user=${encodeURIComponent(identityId || "agent")}`)
      .then(async (r) => {
        const text = await r.text();
        // If the dev server fell through to index.html (because the backend's
        // /api/world endpoint isn't registered yet — usually means the Flask
        // process needs a restart), produce a useful error instead of a JSON
        // parse error.
        if (text.startsWith("<")) {
          throw new Error(
            "/api/world returned HTML — backend likely needs a restart so the new world routes register."
          );
        }
        try {
          return JSON.parse(text);
        } catch {
          throw new Error(`/api/world returned non-JSON: ${text.slice(0, 120)}`);
        }
      })
      .then((d) => {
        if (d && d.error) {
          setError(d.error);
          return;
        }
        setData(d);
      })
      .catch((e) => setError(String(e?.message || e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open) fetchWorld();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, identityId]);

  // When the chat agent calls `focus_world(...)`, the backend emits a
  // 'focus_world' Socket.IO event. Auto-open the panel, fly the globe, and
  // show a banner with the resolved label so the user can see the agent's
  // intent. The banner clears itself after a few seconds.
  //
  // We *also* listen for `tool_started` so we can open the panel as soon as
  // the agent dispatches focus_world — that way the globe canvas is mounted
  // and the data fetch is in flight by the time the resolved focus_world
  // payload lands. Without this pre-open, the user sees a brief flicker
  // because the panel only opens AFTER the camera-move command arrives.
  useEffect(() => {
    if (!socket) return;

    const onToolStarted = (p) => {
      if (p && p.name === "focus_world") {
        setOpen(true);
        // Pre-arm the banner with the args the agent sent, so the user sees
        // "agent flew the globe → ..." even before the tool resolves a
        // lat/lng. The full payload (with coords) replaces this in onFocus.
        const args = p.args || {};
        setAgentFocus({
          kind: args.target_kind || "—",
          target: args.target || "",
          label: `resolving ${args.target_kind || ""} ${args.target || ""}…`.trim(),
          lat: 0,
          lng: 0,
          altitude: args.altitude,
          pending: true,
        });
      }
    };

    const onFocus = (p) => {
      setOpen(true);
      setAgentFocus(p);
      setSearchResult({
        kind: p.kind,
        id: p.target,
        name: p.label,
        lat: p.lat,
        lng: p.lng,
        region: p.region,
      });
      // Defer until after open=true triggers the globe to mount/resize.
      setTimeout(() => {
        if (globeRef.current && p.lat != null && p.lng != null) {
          globeRef.current.pointOfView(
            { lat: p.lat, lng: p.lng, altitude: p.altitude || 1.5 },
            1500,
          );
        }
      }, 60);
      window.setTimeout(() => setAgentFocus(null), 6000);
    };

    socket.on("tool_started", onToolStarted);
    socket.on("focus_world", onFocus);
    return () => {
      socket.off("tool_started", onToolStarted);
      socket.off("focus_world", onFocus);
    };
  }, [socket]);

  // Resize observer for the globe canvas — react-globe.gl wants explicit pixels.
  useEffect(() => {
    if (!open || !wrapRef.current) return;
    const ro = new ResizeObserver(() => {
      const rect = wrapRef.current.getBoundingClientRect();
      setGlobeWidth(Math.max(320, rect.width));
      setGlobeHeight(Math.max(280, rect.height - 92)); // minus toolbar + search
    });
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [open]);

  const onMouseDownResize = (e) => {
    resizing.current = true;
    const onMove = (ev) => {
      if (!resizing.current) return;
      const newH = window.innerHeight - ev.clientY - 60;
      setHeight(Math.max(340, Math.min(900, newH)));
    };
    const onUp = () => {
      resizing.current = false;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    e.preventDefault();
  };

  const points = useMemo(() => {
    const out = [];
    if (layers.branches) {
      for (const b of data.branches) {
        out.push({
          ...b,
          size: 0.18,
          color: LAYER_COLORS.branch,
        });
      }
    }
    if (layers.merchants) {
      for (const m of data.merchants) {
        out.push({
          ...m,
          size: 0.12,
          color: LAYER_COLORS.merchant,
        });
      }
    }
    if (layers.suspicious_activity) {
      for (const s of data.suspicious_activity || []) {
        out.push({
          ...s,
          size: 0.3,
          color: LAYER_COLORS.suspicious_activity,
        });
      }
    }
    if (searchResult) {
      out.push({
        ...searchResult,
        kind: searchResult.kind,
        size: 0.9,
        color: LAYER_COLORS[searchResult.kind] || "#ffffff",
        searchAnchor: true,
      });
    }
    return out;
  }, [data, layers, searchResult]);

  const arcs = useMemo(() => {
    if (!layers.suspicious_activity) return [];
    return (data.activity_arcs || [])
      .filter((a) => a.origin && a.destination)
      .map((a) => ({
        startLat: a.origin.lat,
        startLng: a.origin.lng,
        endLat: a.destination.lat,
        endLng: a.destination.lng,
        color: FLAG_ARC_COLOR[a.flag_reason] || "#ffffff",
        ...a,
      }));
  }, [data.activity_arcs, layers.suspicious_activity]);

  const onSearch = (e) => {
    e.preventDefault();
    const raw = searchQ.trim();
    if (!raw) return;
    // Be forgiving: if the user typed something like "branch (Wall Street)"
    // — copying the placeholder verbatim — strip the descriptive prefix and
    // the parens before sending the query.
    const cleaned = sanitizeQuery(raw);
    setSearchError(null);
    fetch(
      `/api/world/search?q=${encodeURIComponent(cleaned)}&as_user=${encodeURIComponent(identityId || "agent")}`
    )
      .then(async (r) => {
        const text = await r.text();
        if (text.startsWith("<")) {
          return { ok: false, body: { error: "backend missing /api/world/search — restart backend" } };
        }
        let body;
        try {
          body = JSON.parse(text);
        } catch {
          body = { error: `non-JSON response: ${text.slice(0, 120)}` };
        }
        return { ok: r.ok, body };
      })
      .then(({ ok, body }) => {
        if (!ok || body.error) {
          setSearchError(body.error || "search failed");
          setSearchResult(null);
          return;
        }
        setSearchResult(body);
        if (globeRef.current && body.lat != null && body.lng != null) {
          globeRef.current.pointOfView(
            { lat: body.lat, lng: body.lng, altitude: 1.6 },
            1500
          );
        }
      })
      .catch((e) => {
        setSearchError(String(e?.message || e));
        setSearchResult(null);
      });
  };

  return (
    <section className="border-t border-line bg-bg-base">
      <div className="h-10 flex items-center px-4 gap-3 bg-bg-deep">
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex items-center gap-2 text-[13px] text-text-secondary hover:text-text-primary transition-colors duration-150 ease-out"
        >
          {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          <Globe2 size={14} className="text-text-muted" />
          World explorer
        </button>
        <span className="font-mono text-[11px] text-text-muted tabular-nums truncate">
          {data.stats.branches} branches · {data.stats.merchants} merchants ·{" "}
          {data.stats.suspicious_activity} flagged · {data.stats.activity_arcs} arcs
        </span>
        {open && (
          <>
            {loading && <span className="ml-auto text-xs text-text-muted">Loading</span>}
            {!loading && error && (
              <span className="ml-auto font-mono text-[11px] text-danger truncate">
                error: {String(error).slice(0, 80)}
              </span>
            )}
            {!loading && !error && <span className="ml-auto" />}
            <button
              onMouseDown={onMouseDownResize}
              className="p-1 text-text-muted hover:text-text-secondary cursor-ns-resize transition-colors duration-150 ease-out"
              title="Drag to resize"
              aria-label="Resize"
            >
              <GripHorizontal size={14} />
            </button>
            <button
              onClick={fetchWorld}
              className="p-1 text-text-muted hover:text-text-primary transition-colors duration-150 ease-out"
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw size={14} />
            </button>
          </>
        )}
      </div>

      {open && (
        <div ref={wrapRef} className="flex flex-col border-t border-line" style={{ height }}>
          {/* Search + layer toggles */}
          <div className="min-h-10 px-4 py-1.5 border-b border-line flex items-center gap-4 flex-wrap">
            <form onSubmit={onSearch} className="flex items-center gap-2 flex-1 min-w-[260px]">
              <Search size={14} className="text-text-muted" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Fly to a branch, merchant, customer or region"
                aria-label="Fly to, for example Wall Street, BitVault Exchange, Emma Johnson or EUROPE"
                title="For example Wall Street, BitVault Exchange, Emma Johnson or EUROPE"
                className="flex-1 bg-transparent font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              <button
                type="submit"
                className="h-7 px-2.5 rounded-lg text-xs text-text-primary bg-bg-elev border border-line hover:bg-[#2a2a2d] transition-colors duration-150 ease-out"
              >
                Fly to
              </button>
            </form>
            {searchError && (
              <span className="font-mono text-[11px] text-danger">{searchError}</span>
            )}
            {searchResult && (
              <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                {searchResult.kind} · {searchResult.name || searchResult.description || searchResult.id}{" "}
                <span className="text-text-muted">
                  {searchResult.lat.toFixed(2)}, {searchResult.lng.toFixed(2)}
                </span>
              </span>
            )}
            <div className="flex items-center gap-1 font-mono text-[11px]">
              {Object.entries(layers).map(([k, v]) => {
                const kind = LAYER_KIND[k] || k;
                const Icon = KIND_ICON[kind] || Building2;
                return (
                  <button
                    key={k}
                    onClick={() => setLayers((s) => ({ ...s, [k]: !s[k] }))}
                    aria-pressed={v}
                    className={`flex items-center gap-1.5 h-7 px-2 rounded-lg transition-colors duration-150 ease-out ${
                      v
                        ? "bg-bg-elev text-text-primary"
                        : "text-text-muted hover:text-text-secondary"
                    }`}
                    title={`Toggle the ${k === "suspicious_activity" ? "flagged" : k} layer`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: v ? LAYER_COLORS[kind] : "#85858b" }}
                    />
                    <Icon size={14} className="text-text-muted" />
                    {k === "suspicious_activity" ? "flagged" : k}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Agent-driven focus banner. While the focus_world tool is still
              running the dot pulses (the call is live); once the resolved
              payload arrives it switches to where the agent flew, with coords. */}
          {agentFocus && (
            <div className="h-9 px-4 border-b border-line bg-bg-panel flex items-center gap-2 font-mono text-[11px]">
              <span
                className={`w-1.5 h-1.5 rounded-full bg-text-primary ${agentFocus.pending ? "animate-pulse" : ""}`}
              />
              {agentFocus.pending ? (
                <>
                  <span className="text-text-secondary">Agent is flying the globe</span>
                  <span className="text-text-muted">
                    {agentFocus.kind} · {agentFocus.target || "…"}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-text-secondary">Agent flew to</span>
                  <span className="text-text-primary">{agentFocus.label || agentFocus.target}</span>
                  <span className="text-text-muted tabular-nums">
                    {agentFocus.kind} · {agentFocus.lat.toFixed(2)}, {agentFocus.lng.toFixed(2)}
                  </span>
                </>
              )}
              <button
                className="ml-auto p-1 text-text-muted hover:text-text-primary transition-colors duration-150 ease-out"
                onClick={() => setAgentFocus(null)}
                title="Dismiss"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Globe canvas */}
          <div className="flex-1 relative overflow-hidden bg-[#000308]">
            {!loading && data.stats.branches === 0 && !error && (
              <div className="absolute inset-0 flex items-center justify-center text-text-muted text-xs">
                No locations yet. Run the FINANCE seed to populate the globe
              </div>
            )}
            <Globe
              ref={globeRef}
              width={globeWidth}
              height={globeHeight}
              backgroundColor="#000308"
              globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
              bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
              showAtmosphere={true}
              atmosphereColor="#5b7fa8"
              atmosphereAltitude={0.18}
              pointsData={points}
              pointLat="lat"
              pointLng="lng"
              pointColor="color"
              pointAltitude={(d) =>
                d.searchAnchor ? 0.06 : d.kind === "suspicious_activity" ? 0.012 : 0.008
              }
              pointRadius={(d) => d.size}
              pointLabel={(d) => buildLabel(d)}
              onPointClick={(d) => {
                if (globeRef.current) {
                  globeRef.current.pointOfView({ lat: d.lat, lng: d.lng, altitude: 1.4 }, 1000);
                }
              }}
              arcsData={arcs}
              arcStartLat="startLat"
              arcStartLng="startLng"
              arcEndLat="endLat"
              arcEndLng="endLng"
              arcColor={(d) => d.color}
              arcAltitudeAutoScale={0.4}
              arcStroke={0.4}
              arcDashLength={0.45}
              arcDashGap={0.15}
              arcDashAnimateTime={3500}
              arcLabel={(d) =>
                `<div style="${TOOLTIP_STYLE}">
                   <strong>txn ${d.id}</strong> · ${d.status}<br/>
                   ${d.branch} → ${d.merchant}<br/>
                   <span style="color:#85858b">${d.flag_reason || "AML"} · ${d.region}</span>
                 </div>`
              }
            />
          </div>
        </div>
      )}
    </section>
  );
}

// Pull out the value the user actually meant when they typed something like
// "branch (Wall Street)", "merchant: BitVault", or just "EUROPE". The backend's
// LIKE is wide so we mostly need to drop the descriptive label and parens.
function sanitizeQuery(raw) {
  let q = raw;
  // 1. If there's a parenthesized fragment, prefer that — "branch (NYC)" → "NYC".
  const paren = q.match(/\(([^)]+)\)/);
  if (paren) {
    q = paren[1];
  } else {
    // 2. Strip a leading "kind:" / "kind -" prefix.
    q = q.replace(/^\s*(branch|merchant|customer|region)s?\s*[:\-]\s*/i, "");
  }
  return q.trim();
}

// Defensive helpers: tooltips can fire on points whose payloads are sparse —
// in particular `searchAnchor` markers from the chat agent's focus_world call,
// which only carry kind/lat/lng/name/region until the world fetch completes
// and replaces them with the full record. Crashing on `undefined.toLocaleString`
// would break the whole globe canvas, so we guard every numeric/string read.
const _num = (v, fallback = "—") => {
  if (v == null || (typeof v === "number" && !Number.isFinite(v))) return fallback;
  try { return Number(v).toLocaleString(); } catch { return String(v); }
};
const _fix = (v, digits = 1, fallback = "—") => {
  const n = typeof v === "number" ? v : (v != null ? Number(v) : NaN);
  return Number.isFinite(n) ? n.toFixed(digits) : fallback;
};
const _txt = (v, fallback = "—") =>
  v == null || v === "" ? fallback : String(v);

const _usd = (cents) => {
  if (cents == null || !Number.isFinite(Number(cents))) return "—";
  return "$" + (Number(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
};

const TOOLTIP_STYLE =
  "font-family:'IBM Plex Mono',ui-monospace,Menlo,monospace;font-size:11px;line-height:16px;" +
  "color:#ededed;background:rgba(25,25,27,0.94);padding:8px 12px;" +
  "border:1px solid rgba(237,237,237,0.08);border-radius:8px;font-variant-numeric:tabular-nums";

function buildLabel(d) {
  const styles = `${TOOLTIP_STYLE};max-width:280px`;

  // The agent-driven focus marker is intentionally lighter than a full record;
  // render a short tooltip rather than the per-kind detailed one (which would
  // miss most fields and just print "—" everywhere).
  if (d.searchAnchor) {
    const coord = `${_fix(d.lat, 2)}, ${_fix(d.lng, 2)}`;
    return `<div style="${styles}"><strong>${_txt(d.name || d.id)}</strong><br/>` +
           `<span style="color:#85858b">${_txt(d.kind, "anchor")}</span> · ${coord}` +
           (d.region ? `<br/>region: ${_txt(d.region)}` : "") +
           "</div>";
  }

  if (d.kind === "branch") {
    return `<div style="${styles}"><strong>${_txt(d.name)}</strong> (${_txt(d.branch_code)})<br/>` +
           `${_txt(d.city)}, ${_txt(d.country)} · ${_txt(d.region)}<br/>` +
           `opened: ${_txt(d.opened_year, "—")}</div>`;
  }
  if (d.kind === "merchant") {
    return `<div style="${styles}"><strong>${_txt(d.name)}</strong><br/>` +
           `MCC ${_txt(d.mcc_code)} · ${_txt(d.category)}<br/>` +
           `${_txt(d.country)} · ${_txt(d.region)}</div>`;
  }
  if (d.kind === "suspicious_activity") {
    return `<div style="${styles}"><strong>${_txt(d.flag_reason, "AML")}</strong> · ${_txt(d.status)}<br/>` +
           `${_usd(d.amount_cents)} via ${_txt(d.channel)}<br/>` +
           `merchant: ${_txt(d.merchant, "branch cash")} (${_txt(d.merchant_category, "—")})<br/>` +
           `txn #${_txt(d.txn_id)} · ${_txt(d.region)}</div>`;
  }
  if (d.kind === "customer") {
    return `<div style="${styles}"><strong>${_txt(d.name)}</strong><br/>` +
           `branch: ${_txt(d.branch)} (${_txt(d.city)})<br/>` +
           `region: ${_txt(d.region)}</div>`;
  }
  return `<div style="${styles}">${_txt(d.name || d.id)}</div>`;
}
