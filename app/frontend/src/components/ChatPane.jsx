import { useEffect, useRef } from "react";
import ChatMessage from "./ChatMessage";
import ToolCallBubble from "./ToolCallBubble";
import ChatInput from "./ChatInput";
import WelcomeMat from "./WelcomeMat";

export default function ChatPane({ chat, identity }) {
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chat.messages, chat.trace]);

  const empty = chat.messages.length === 0 && !chat.isThinking;
  const liveSteps = chat.trace.filter((t) => t.type === "tool_started" || t.type === "tool_finished");

  return (
    <main className="flex-1 min-w-0 flex flex-col overflow-hidden bg-bg-base">
      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto px-6 py-6 ${empty ? "flex flex-col" : ""}`}
      >
        {empty && <WelcomeMat identity={identity} onStart={chat.sendMessage} />}

        {!empty && (
          <div className="max-w-3xl mx-auto space-y-4">
            {chat.messages.map((m, i) => (
              <ChatMessage key={i} message={m} />
            ))}

            {chat.isThinking && (
              <div className="pl-11 space-y-1">
                {liveSteps.map((t, i) => (
                  <ToolCallBubble key={i} event={t} />
                ))}
                <div className="pt-1 text-xs text-text-muted font-mono">
                  Agent is working{liveSteps.length > 0 ? ` · ${liveSteps.length} events` : ""}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ChatInput onSend={chat.sendMessage} disabled={chat.isThinking} />
    </main>
  );
}
