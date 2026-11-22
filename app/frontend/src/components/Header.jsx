import { useState } from "react";
import { Plus, Database, Info } from "lucide-react";
import IdentitySelector from "./IdentitySelector";
import AboutModal from "./AboutModal";

export default function Header({
  connected, threadId, onNewThread,
  identities, identityId, onIdentityChange,
}) {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <>
      <header className="h-14 shrink-0 border-b border-line bg-bg-deep px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Database size={18} className="text-brand shrink-0" />
          <h1 className="text-[15px] font-medium text-text-primary whitespace-nowrap">
            Meridian Bank Data Agent
          </h1>
          <span className="text-[13px] text-text-muted whitespace-nowrap hidden lg:inline">
            on Oracle AI Database 26ai
          </span>
          <button
            onClick={() => setAboutOpen(true)}
            className="flex items-center gap-1.5 h-8 px-2 rounded-lg text-[13px] text-text-muted hover:text-text-primary hover:bg-bg-elev transition-colors duration-150 ease-out"
            title="What is this app"
          >
            <Info size={14} />
            About
          </button>
        </div>
        <div className="flex items-center gap-3">
          <IdentitySelector
            identities={identities}
            identityId={identityId}
            onChange={onIdentityChange}
          />
          <span className="text-xs text-text-muted font-mono whitespace-nowrap" title="OAMP thread id">
            thread {threadId}
          </span>
          <span
            className="flex items-center gap-2 text-xs text-text-secondary whitespace-nowrap"
            title={connected ? "Socket connected to the backend" : "Backend socket not connected"}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-positive" : "bg-danger"}`} />
            {connected ? "Connected" : "Disconnected"}
          </span>
          <button
            onClick={onNewThread}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] text-text-primary bg-bg-elev border border-line hover:bg-[#2a2a2d] transition-colors duration-150 ease-out"
          >
            <Plus size={14} /> New thread
          </button>
        </div>
      </header>
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
}
