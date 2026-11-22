import { useRef, useState } from "react";
import { ChevronUp, ChevronDown, RefreshCw, Search, Database, Table2, Radar, GripHorizontal } from "lucide-react";
import { useTables } from "../hooks/useTables";

const ACTION_LABEL = { scan: "scan", write: "write", read: "read" };

function renderCell(value) {
  if (value === null || value === undefined) {
    return <span className="text-text-muted">null</span>;
  }
  if (value === "[REDACTED]") {
    return (
      <span className="text-danger" title="Masked by the current identity's column policy">
        redacted
      </span>
    );
  }
  if (typeof value === "number") {
    return (
      <span className="text-text-primary">
        {Number.isInteger(value) ? value.toLocaleString("en-US") : value.toFixed(4)}
      </span>
    );
  }
  // Truncate long strings (CLOB previews)
  if (typeof value === "string" && value.length > 80) {
    return (
      <span title={value} className="text-text-secondary">
        {value.slice(0, 80)}…
      </span>
    );
  }
  return <span className="text-text-secondary">{String(value)}</span>;
}

export default function DataExplorer({ identityId, touched = {} }) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(360);
  const resizing = useRef(false);
  const tables = useTables(identityId);

  // Resolve the agent's touched-table map into a {schema.name → action} that
  // the tab renderer can consult. Wildcard entries like 'FINANCE.*' from
  // scan_database fan out to every matching tab.
  const matchTouched = (schema, name) => {
    const exact = touched[`${schema}.${name}`];
    if (exact) return exact;
    const wild = touched[`${schema}.*`];
    if (wild) return wild;
    return null;
  };

  // Drag-to-resize
  const onMouseDown = (e) => {
    resizing.current = true;
    const onMove = (ev) => {
      if (!resizing.current) return;
      const newH = window.innerHeight - ev.clientY - 60; // 60px buffer for header
      setHeight(Math.max(200, Math.min(720, newH)));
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

  const active = tables.active;
  const scan = tables.scanState;

  return (
    <section className="border-t border-line bg-bg-base">
      {/* Toggle bar, always visible */}
      <div className="h-10 flex items-center px-4 gap-3 bg-bg-deep">
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex items-center gap-2 text-[13px] text-text-secondary hover:text-text-primary transition-colors duration-150 ease-out"
        >
          {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          <Database size={14} className="text-text-muted" />
          Data explorer
        </button>
        <span className="font-mono text-[11px] text-text-muted tabular-nums truncate">
          {tables.tables.length} tables{active ? ` · ${active.schema}.${active.name}` : ""}
        </span>
        {open && (
          <>
            {scan.status === "running" && (
              <span className="ml-auto text-xs text-text-muted">Scanning</span>
            )}
            {scan.status === "done" && scan.summary && (
              <span className="ml-auto font-mono text-[11px] text-text-secondary tabular-nums">
                scanned {scan.summary.owner} · {scan.summary.new} new · {scan.summary.updated} updated ·{" "}
                {scan.summary.skipped} skipped
              </span>
            )}
            {scan.status === "error" && (
              <span className="ml-auto font-mono text-[11px] text-danger truncate">
                scan error: {String(scan.error).slice(0, 60)}
              </span>
            )}
            {scan.status === "idle" && <span className="ml-auto" />}

            {/* Scans the active tab's schema into OAMP */}
            <button
              onClick={() => tables.scan(active?.schema)}
              disabled={!active || scan.status === "running"}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs text-text-primary bg-bg-elev border border-line hover:bg-[#2a2a2d] disabled:opacity-40 transition-colors duration-150 ease-out"
              title={
                active
                  ? `Run the schema scanner against ${active.schema} and write facts to OAMP`
                  : "Select a table first"
              }
            >
              <Radar size={14} className="text-text-muted" />
              Scan {active ? active.schema : "schema"}
            </button>

            <button
              onMouseDown={onMouseDown}
              className="p-1 text-text-muted hover:text-text-secondary cursor-ns-resize transition-colors duration-150 ease-out"
              title="Drag to resize"
              aria-label="Resize"
            >
              <GripHorizontal size={14} />
            </button>
            <button
              onClick={tables.refresh}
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
        <div className="flex flex-col border-t border-line" style={{ height }}>
          {/* Table tabs */}
          <div className="border-b border-line bg-bg-deep overflow-x-auto whitespace-nowrap">
            {tables.tables.map((t) => {
              const isActive = active && t.schema === active.schema && t.name === active.name;
              const forbidden = t.forbidden;
              const touch = matchTouched(t.schema, t.name);
              return (
                <button
                  key={`${t.schema}.${t.name}`}
                  onClick={() => tables.setActive(t)}
                  className={`relative inline-flex items-center gap-2 h-9 px-3 font-mono text-[11px] border-r border-line transition-colors duration-150 ease-out ${
                    isActive
                      ? "bg-bg-base text-text-primary shadow-[inset_0_-2px_0_#ededed]"
                      : "text-text-secondary hover:bg-bg-panel"
                  } ${forbidden ? "opacity-60" : ""} ${touch ? "data-explorer-pulse" : ""}`}
                  title={
                    touch
                      ? `Agent ${touch.action === "scan" ? "scanning" : touch.action === "write" ? "writing" : "reading"} this table`
                      : forbidden
                        ? "Forbidden by the current identity"
                        : undefined
                  }
                >
                  <Table2 size={14} className="text-text-muted" />
                  <span>
                    <span className="text-text-muted">{t.schema}.</span>
                    {t.name}
                  </span>
                  <span className="text-text-muted tabular-nums">{t.row_count ?? "?"}</span>
                  {touch && (
                    <span className="text-text-primary">{ACTION_LABEL[touch.action] || "read"}</span>
                  )}
                  {forbidden && <span className="text-danger">deny</span>}
                </button>
              );
            })}
          </div>

          {/* Filter */}
          <div className="h-9 px-4 border-b border-line flex items-center gap-2">
            <Search size={14} className="text-text-muted" />
            <input
              type="text"
              placeholder="Filter rows"
              aria-label="Filter rows across text columns"
              value={tables.search}
              onChange={(e) => tables.submitSearch(e.target.value)}
              className="flex-1 bg-transparent font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            {tables.loading && <span className="text-xs text-text-muted">Loading</span>}
            {tables.data && (
              <span className="font-mono text-[11px] text-text-muted tabular-nums">
                {Number(tables.data.returned ?? 0).toLocaleString("en-US")} of{" "}
                {Number(tables.data.row_count ?? 0).toLocaleString("en-US")} rows
              </span>
            )}
          </div>

          {/* Data grid */}
          <div className="flex-1 overflow-auto">
            {tables.error && (
              <div className="px-4 py-2 font-mono text-xs text-danger">
                error: {tables.error}
              </div>
            )}
            {!tables.error && tables.data && (
              <table className="font-mono text-[11px] w-full border-collapse tabular-nums">
                <thead className="sticky top-0 bg-bg-deep">
                  <tr className="border-b border-line">
                    {tables.data.columns.map((c) => (
                      <th
                        key={c.name}
                        className="text-left px-3 h-8 font-medium border-r border-line whitespace-nowrap"
                      >
                        <span className="text-text-primary">{c.name}</span>
                        <span className="ml-2 font-normal text-text-muted">
                          {c.type?.toLowerCase()}{c.type === "VARCHAR2" && c.length ? `(${c.length})` : ""}
                        </span>
                        {c.masked && (
                          <span
                            className="ml-2 font-normal text-danger"
                            title="Redacted by the current identity's column mask"
                          >
                            masked
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tables.data.rows.map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-line hover:bg-bg-panel transition-colors duration-150 ease-out"
                    >
                      {row.map((v, j) => (
                        <td
                          key={j}
                          className={`px-3 py-1.5 border-r border-line align-top ${
                            typeof v === "number" ? "text-right" : ""
                          }`}
                        >
                          {renderCell(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {tables.data.rows.length === 0 && (
                    <tr>
                      <td colSpan={tables.data.columns.length} className="px-3 py-4 text-center font-sans text-xs text-text-muted">
                        No rows match the filter
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
