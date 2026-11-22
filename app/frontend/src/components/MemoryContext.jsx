import { useState } from "react";
import {
  ChevronDown, Brain, Wrench, BookOpen, MessageSquare, FileCode,
  ScrollText, FileText, History,
} from "lucide-react";
import { FAMILY_DOT } from "../lib/families";

const SECTION_META = {
  system_prompt:  { family: "system",  icon: ScrollText },
  messages:       { family: "message", icon: MessageSquare },
  memories:       { family: "memory",  icon: Brain },
  episodic:       { family: "memory",  icon: History },
  tool_outputs:   { family: "tool",    icon: FileCode },
  scratchpad:     { family: "tool",    icon: FileText },
  skill_manifest: { family: "skill",   icon: BookOpen },
  tool_manifest:  { family: "tool",    icon: Wrench },
};

const META = "font-mono text-[11px] text-text-muted";

function Section({ section }) {
  const [open, setOpen] = useState(true);
  const meta = SECTION_META[section.key] || { family: "system", icon: Brain };
  const Icon = meta.icon;
  const count = section.items?.length || 0;
  return (
    <div className="rounded-xl border border-line bg-bg-panel">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full h-10 flex items-center gap-2 px-3 rounded-xl hover:bg-bg-elev/50 transition-colors duration-150 ease-out"
      >
        <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${FAMILY_DOT[meta.family]}`} />
        <Icon size={14} className="text-text-muted shrink-0" />
        <span className="text-[13px] text-text-primary truncate">{section.name}</span>
        <span className={`ml-auto ${META} tabular-nums`}>{count}</span>
        <ChevronDown
          size={14}
          className={`text-text-muted transition-transform duration-150 ease-out ${open ? "" : "-rotate-90"}`}
        />
      </button>
      {open && (
        <div className="border-t border-line px-3 py-3 space-y-3">
          {count === 0 ? (
            <div className="text-xs text-text-muted">Empty</div>
          ) : (
            section.items.map((it, i) => <Item key={i} it={it} sectionKey={section.key} />)
          )}
        </div>
      )}
    </div>
  );
}

function Pre({ children }) {
  return (
    <pre className="mt-1 font-mono text-[11px] leading-4 text-text-muted whitespace-pre-wrap break-words">
      {children}
    </pre>
  );
}

function Item({ it, sectionKey }) {
  if (sectionKey === "messages") {
    return (
      <div className="text-xs leading-5">
        <span className={META}>{it.role}</span>{" "}
        <span className="text-text-secondary">{it.content}</span>
      </div>
    );
  }
  if (sectionKey === "memories") {
    const scopeLabel =
      it.scope === "this_thread" ? "this thread"
        : it.scope === "other_thread" ? `from ${(it.origin_thread_id || "").slice(0, 8)}`
        : "global";
    return (
      <div className="text-xs leading-5">
        <div className={META}>{it.kind} · {scopeLabel}</div>
        <div className="text-text-primary">{it.subject}</div>
        <div className="text-text-secondary">{it.body}</div>
      </div>
    );
  }
  if (sectionKey === "tool_outputs") {
    return (
      <div className="text-xs leading-5">
        <span className="font-mono text-text-primary">{it.tool_name}</span>{" "}
        <span className={META}>{it.args}</span>
        <Pre>{it.preview}</Pre>
      </div>
    );
  }
  if (sectionKey === "skill_manifest" || sectionKey === "tool_manifest") {
    return (
      <div className="text-xs leading-5">
        <span className="font-mono text-text-primary">{it.name}</span>
        <div className="text-text-secondary">{it.description}</div>
      </div>
    );
  }
  if (sectionKey === "system_prompt") {
    return (
      <div className="text-xs leading-5">
        <div className="text-text-secondary">{it.label}</div>
        <Pre>{it.content}</Pre>
      </div>
    );
  }
  if (sectionKey === "scratchpad") {
    return (
      <div className="text-xs leading-5">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-mono text-text-primary">{it.path}</span>
          <span className={`${META} tabular-nums`}>{it.bytes} B</span>
          {it.thread_id && it.thread_id !== "shared" && (
            <span className={`ml-auto ${META}`} title={`Physical path: ${it.full_path || it.path}`}>
              scoped {it.thread_id.slice(0, 8)}
            </span>
          )}
          {it.thread_id === "shared" && <span className={`ml-auto ${META}`}>shared</span>}
        </div>
        <Pre>{it.preview}</Pre>
      </div>
    );
  }
  if (sectionKey === "episodic") {
    return (
      <div className="text-xs leading-5">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className={META}>thread {it.thread_id}</span>
          {it.user_query && <span className="text-text-secondary truncate">{it.user_query}</span>}
        </div>
        <Pre>{it.body}</Pre>
      </div>
    );
  }
  return <Pre>{JSON.stringify(it, null, 2)}</Pre>;
}

const fmt = (v) => (v != null ? v.toLocaleString("en-US") : "—");

function TokenMeter({ usage }) {
  const lt = usage?.lastTurn;
  const cum = usage?.cumulative || { prompt: 0, completion: 0, total: 0 };
  const max = usage?.modelMax || 200_000;
  // The bar tracks the last turn's prompt tokens: the size of the context the
  // model just saw. Thread totals sit in the table below it.
  const liveUsed = lt?.prompt || 0;
  const ratio = Math.min(1, liveUsed / max);
  const pct = Math.round(ratio * 100);
  const free = Math.max(0, max - liveUsed);
  const fill = pct >= 80 ? "bg-danger" : "bg-text-primary";

  return (
    <div className="rounded-xl border border-line bg-bg-panel px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] text-text-primary">Context window</span>
        <span className={`${META} truncate`}>{usage?.model || "no model yet"}</span>
      </div>

      <div className="mt-3 flex items-baseline gap-2 tabular-nums">
        <span className="text-2xl font-medium text-text-primary">{fmt(liveUsed)}</span>
        <span className="text-xs text-text-muted">of {fmt(max)} tokens · {pct}%</span>
      </div>
      <div className="mt-2 h-1 rounded-full bg-bg-elev overflow-hidden">
        <div
          className={`h-full w-full origin-left ${fill} transition-transform duration-300 ease-out`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
      <div className="mt-1 text-[11px] text-text-muted tabular-nums">{fmt(free)} free · last turn prompt</div>

      <table className="mt-4 w-full font-mono text-[11px] tabular-nums">
        <thead>
          <tr className="text-text-muted">
            <th className="text-left font-normal pb-1" />
            <th className="text-right font-normal pb-1">Prompt</th>
            <th className="text-right font-normal pb-1">Completion</th>
            <th className="text-right font-normal pb-1">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr className="text-text-primary">
            <td className="py-1 font-sans text-xs text-text-secondary">Last turn</td>
            <td className="py-1 text-right">{fmt(lt?.prompt)}</td>
            <td className="py-1 text-right">{fmt(lt?.completion)}</td>
            <td className="py-1 text-right">{fmt(lt?.total)}</td>
          </tr>
          <tr className="text-text-secondary border-t border-line">
            <td className="py-1 font-sans text-xs">Thread total</td>
            <td className="py-1 text-right">{fmt(cum.prompt)}</td>
            <td className="py-1 text-right">{fmt(cum.completion)}</td>
            <td className="py-1 text-right">{fmt(cum.total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function MemoryContext({ contextWindow, tokenUsage }) {
  const sections = contextWindow?.sections || [];
  return (
    <aside className="w-96 shrink-0 border-l border-line bg-bg-deep overflow-y-auto px-3 pt-4 pb-3 space-y-2">
      <div className="px-1 pb-1 flex items-baseline gap-2 whitespace-nowrap">
        <span className="text-xs text-text-muted">Memory context</span>
        {contextWindow?.thread_id && (
          <span
            className={META}
            title="Thread-scoped sections (messages, tool outputs, scratchpad, episodic) are filtered to this thread"
          >
            thread {String(contextWindow.thread_id).slice(0, 8)}
          </span>
        )}
        {contextWindow?.query && (
          <span className={`ml-auto min-w-0 ${META} truncate`} title={contextWindow.query}>
            {contextWindow.query}
          </span>
        )}
      </div>

      <TokenMeter usage={tokenUsage} />

      {sections.length === 0 ? (
        <div className="px-1 pt-2 text-xs leading-5 text-text-muted">
          Prompt sections appear here after the first message: system prompt, retrieved
          memories, tools, skills and tool outputs.
        </div>
      ) : (
        sections.map((s) => <Section key={s.key} section={s} />)
      )}
    </aside>
  );
}
