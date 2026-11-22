import { useEffect } from "react";
import { X, Database, Cpu, Shield, Globe2 } from "lucide-react";

/**
 * About modal: explains the application to a first-time visitor.
 *
 * Triggered from the Header's "About" button. Dismissable via the close icon,
 * the backdrop, or the Escape key.
 */
export default function AboutModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const code = "font-mono text-xs px-1 py-0.5 rounded bg-bg-elev text-text-primary";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="w-[min(720px,92vw)] max-h-[88vh] overflow-y-auto bg-bg-panel border border-line rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 sticky top-0 bg-bg-panel z-10">
          <div className="flex items-start gap-3">
            <Database size={18} className="text-brand mt-0.5" />
            <div>
              <h2 id="about-title" className="text-[15px] font-medium text-text-primary">
                About Meridian Bank Data Agent
              </h2>
              <p className="mt-1 text-[13px] text-text-secondary">
                Ask AML and fraud questions of the FINANCE data on Oracle AI Database 26ai
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-elev transition-colors duration-150 ease-out"
            title="Close"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 pb-6 space-y-6 text-sm leading-6 text-text-secondary">
          <p>
            This application is the runnable mirror of the{" "}
            <code className={code}>enterprise_data_agent.ipynb</code> notebook. The notebook
            walks through how to build an agent harness from Oracle primitives; this app lets you
            exercise it in a browser against a live database.
          </p>

          <Section icon={Cpu} title="What's running">
            <ul className="list-disc pl-5 space-y-1">
              <li>
                A Flask + Socket.IO backend wrapping the §11 agent loop: tool retrieval, OAMP
                memory, MLE-sandboxed JS, the full skillbox.
              </li>
              <li>
                Oracle AI Database 26ai with <code className={code}>VECTOR</code> columns, HNSW
                indexes, in-database ONNX embedder and reranker, JSON Relational Duality Views,
                and a DBFS scratchpad.
              </li>
              <li>
                A React + Vite + Tailwind front end: chat pane, live tool-call trace, memory
                context on the right, and the data and globe explorers below.
              </li>
            </ul>
          </Section>

          <Section icon={Shield} title="The Acting as selector">
            <p>
              Top right of the header. Pick a persona (CFO, regional analyst, ops viewer, …) and
              the app reshapes what you can see, both in the Data explorer (rows filtered by
              region, columns redacted by clearance) and inside the agent loop, where the persona
              is stamped into the system prompt so the model can explain authorization-driven
              empty results. This mirrors the Deep Data Security (DDS) pattern in Part 8 of the
              notebook.
            </p>
          </Section>

          <Section icon={Database} title="Data explorer">
            <p>
              Browses the FINANCE demo schema (branches, customers, accounts, cards, merchants,
              transactions, loans, SAR reports) plus the agent's own bookkeeping tables (toolbox,
              skillbox, schema_acl, …) and the DBFS scratchpad. Click a tab, filter, or scan a
              schema into OAMP, the same path the agent uses.
            </p>
          </Section>

          <Section icon={Globe2} title="World explorer">
            <p>
              A 3D globe showing every branch and merchant plus the bank's suspicious-activity
              layer: recent FLAGGED and BLOCKED transactions plotted at their merchant, with arcs
              from the account's home branch, all sourced from SDO_GEOMETRY columns indexed by{" "}
              <code className={code}>MDSYS.SPATIAL_INDEX_V2</code>. Use the search box to fly to a
              branch, merchant, customer or region. The globe respects the acting identity: pick
              analyst.east and only Europe and Middle East features render.
            </p>
          </Section>

          <p className="pt-4 border-t border-line text-[13px] text-text-muted">
            Send a message in the chat pane to start a turn. The agent calls{" "}
            <code className={code}>search_knowledge</code>, <code className={code}>run_sql</code>,{" "}
            <code className={code}>exec_js</code> and the skillbox tools as needed; every step
            shows up live in the trace. The Memory context pane on the right snapshots exactly
            what entered the model's prompt this turn.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-line flex items-center justify-between text-xs text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="kbd">Esc</span> or click outside to close
          </span>
          <button
            onClick={onClose}
            className="h-8 px-4 rounded-lg text-[13px] font-medium bg-text-primary text-bg-base hover:bg-white active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-1 text-text-primary font-medium">
        <Icon size={16} className="text-text-muted" />
        {title}
      </div>
      {children}
    </section>
  );
}
