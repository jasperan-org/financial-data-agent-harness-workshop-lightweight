import { Trash2 } from "lucide-react";

export default function ThreadList({ threads, currentThreadId, onSelect, onDelete }) {
  return (
    <aside className="w-60 shrink-0 border-r border-line bg-bg-deep overflow-y-auto px-2 pt-4 pb-2">
      <div className="px-2 mb-2 text-xs text-text-muted">Threads</div>
      {threads.length === 0 && (
        <div className="px-2 py-1 text-[13px] leading-5">
          <div className="text-text-secondary">No threads yet</div>
          <div className="text-text-muted">Your first message starts one</div>
        </div>
      )}
      <div className="space-y-0.5">
        {threads.map((t) => {
          const active = t.thread_id === currentThreadId;
          return (
            <div
              key={t.thread_id}
              className={`group flex items-center min-h-9 px-2 py-1.5 rounded-lg transition-colors duration-150 ease-out ${
                active
                  ? "bg-bg-elev text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-text-secondary hover:bg-bg-panel"
              }`}
            >
              <button
                onClick={() => onSelect(t.thread_id)}
                className="flex-1 text-left min-w-0"
              >
                <div className="font-mono text-xs truncate">{t.thread_id}</div>
                {t.summary && (
                  <div className="text-xs text-text-muted truncate mt-0.5">{t.summary}</div>
                )}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (
                    window.confirm(
                      `Delete thread ${t.thread_id}? This removes all of its messages and memories.`
                    )
                  ) {
                    onDelete?.(t.thread_id);
                  }
                }}
                className="ml-2 p-1 rounded text-text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-danger transition-[opacity,color] duration-150 ease-out"
                title="Delete thread"
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
