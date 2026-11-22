import { FAMILY_DOT, stepStamp, toolFamily } from "../lib/families";

/**
 * One audit-trail entry: step stamp, family dot, tool name, call id, status.
 * Arguments and (when expanded) the output preview sit underneath.
 */
export default function ToolCallBubble({ event, compact = false }) {
  const finished = event.type === "tool_finished";
  const dot = FAMILY_DOT[toolFamily(event.name)];
  return (
    <div className={`rounded-lg bg-bg-panel border border-line ${compact ? "px-3 py-2" : "px-4 py-3"}`}>
      <div className="flex items-center gap-2 font-mono text-xs">
        <span className="w-7 shrink-0 text-text-muted tabular-nums">{stepStamp(event.step)}</span>
        <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${dot}`} />
        <span className="text-text-primary font-medium truncate">{event.name}</span>
        {event.tool_call_id && (
          <span className="text-[11px] text-text-muted truncate">{event.tool_call_id.slice(0, 12)}</span>
        )}
        <span className={`ml-auto shrink-0 text-[11px] ${finished ? "text-text-secondary" : "text-text-muted"}`}>
          {finished ? "done" : "running"}
        </span>
      </div>
      {event.args && (
        <pre className="ml-9 mt-1 text-[11px] leading-4 font-mono text-text-secondary whitespace-pre-wrap break-all">
          {JSON.stringify(event.args, null, 0).slice(0, 240)}
        </pre>
      )}
      {finished && event.preview && !compact && (
        <pre className="ml-9 mt-2 px-3 py-2 rounded bg-bg-deep text-[11px] leading-4 font-mono text-text-muted whitespace-pre-wrap max-h-24 overflow-y-auto">
          {event.preview}
        </pre>
      )}
    </div>
  );
}
