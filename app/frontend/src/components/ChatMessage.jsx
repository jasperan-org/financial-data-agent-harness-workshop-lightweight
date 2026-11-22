import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import ToolCallBubble from "./ToolCallBubble";
import { User, Bot } from "lucide-react";

export default function ChatMessage({ message }) {
  const isUser = message.role === "user";
  const steps = message.trace?.length || 0;
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-bg-elev text-text-muted">
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>
      <div className={`flex-1 min-w-0 ${isUser ? "text-right" : ""}`}>
        <div
          className={`inline-block px-4 py-3 rounded-xl max-w-full text-left text-text-primary ${
            isUser ? "bg-bg-elev" : "bg-bg-panel border border-line"
          }`}
        >
          {isUser ? (
            <div className="text-sm leading-6 whitespace-pre-wrap">{message.content}</div>
          ) : (
            <div className="prose-msg">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {!isUser && steps > 0 && (
          <details className="mt-2">
            <summary className="text-xs text-text-muted cursor-pointer hover:text-text-secondary transition-colors duration-150 ease-out font-mono">
              {steps} {steps === 1 ? "step" : "steps"}
              {message.elapsed != null && ` · ${message.elapsed.toFixed(1)} s`}
            </summary>
            <div className="mt-2 space-y-1">
              {message.trace.map((t, i) => (
                <ToolCallBubble key={i} event={t} compact />
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
