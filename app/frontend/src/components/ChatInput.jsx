import { useState } from "react";
import { ArrowUp } from "lucide-react";

export default function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState("");

  const submit = () => {
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue("");
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-line bg-bg-base px-6 pt-3 pb-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex gap-2 items-end rounded-xl bg-bg-panel border border-line focus-within:border-white/20 transition-colors duration-150 ease-out p-2">
          <textarea
            rows={2}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKey}
            placeholder={disabled ? "Agent is working" : "Ask about the FINANCE data"}
            disabled={disabled}
            aria-label="Message"
            className="flex-1 bg-transparent px-2 py-1 text-sm leading-6 text-text-primary placeholder:text-text-muted focus:outline-none focus-visible:outline-none resize-none"
          />
          <button
            onClick={submit}
            disabled={disabled || !value.trim()}
            aria-label="Send"
            className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-text-primary text-bg-base hover:bg-white active:scale-[0.97] disabled:bg-bg-elev disabled:text-text-muted transition-[background-color,color,transform] duration-150 ease-out"
          >
            <ArrowUp size={16} />
          </button>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs text-text-muted">
          <span className="kbd">Enter</span> to send
          <span className="mx-1">·</span>
          <span className="kbd">Shift</span><span className="kbd">Enter</span> for a new line
        </div>
      </div>
    </div>
  );
}
