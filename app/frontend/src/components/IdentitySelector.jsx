import { useEffect, useRef, useState } from "react";
import { ShieldCheck, ChevronDown } from "lucide-react";

const TAG = "inline-flex items-center h-5 px-1.5 rounded font-mono text-[11px] border";
const NEUTRAL_TAG = `${TAG} border-line text-text-secondary`;
const DENY_TAG = `${TAG} border-danger/30 text-danger`;

/**
 * Header dropdown that lets the user pick which persona ("identity") the app
 * should act as. Selecting an identity reshapes both the data explorer (rows
 * filtered by region, columns redacted by clearance) and the agent loop
 * (the system prompt is told who's asking, so denials read as DDS-style
 * authorization, not random empty results).
 */
export default function IdentitySelector({ identities, identityId, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = identities.find((i) => i.id === identityId) || identities[0];

  return (
    <div ref={wrapRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 h-8 px-3 rounded-lg text-[13px] border border-line bg-bg-panel hover:bg-bg-elev transition-colors duration-150 ease-out"
        title="Switch the active identity. Affects the data explorer and the agent"
      >
        <ShieldCheck size={14} className="text-text-muted" />
        <span className="text-text-muted">Acting as</span>
        <span className="font-mono text-xs text-text-primary">{current?.label || "—"}</span>
        <ChevronDown size={14} className="text-text-muted" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[360px] z-50 bg-bg-panel border border-line rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.4)] p-1">
          <div className="px-3 pt-2 pb-1 text-xs text-text-muted">Acting identity</div>
          <ul className="space-y-0.5">
            {identities.map((id) => {
              const isActive = id.id === identityId;
              return (
                <li
                  key={id.id}
                  className={`px-3 py-2 rounded-lg cursor-pointer transition-colors duration-150 ease-out ${
                    isActive ? "bg-bg-elev" : "hover:bg-bg-elev/60"
                  }`}
                  onClick={() => {
                    onChange(id.id);
                    setOpen(false);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-text-primary">{id.label}</span>
                    <span className="font-mono text-[11px] text-text-muted">
                      {id.clearance?.toLowerCase()}
                    </span>
                  </div>
                  <div className="text-xs text-text-secondary mt-1 leading-4">
                    {id.description}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {id.regions ? (
                      id.regions.map((r) => (
                        <span key={r} className={NEUTRAL_TAG}>{r}</span>
                      ))
                    ) : (
                      <span className={NEUTRAL_TAG}>all regions</span>
                    )}
                    {(id.mask_cols || []).map((c) => (
                      <span key={c} className={DENY_TAG} title={`Column masked: ${c}`}>
                        mask {c.split(".").pop()}
                      </span>
                    ))}
                    {(id.forbid_tables || []).map((t) => (
                      <span key={t} className={DENY_TAG} title={`Forbidden: ${t}`}>
                        deny {t.split(".").pop()}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
