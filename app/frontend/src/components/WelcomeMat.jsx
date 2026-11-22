import { MapPin, EyeOff, Lock, Newspaper, Globe2, Ban } from "lucide-react";

// Starter prompts per persona. Each entry has:
//   text     — the prompt the button sends as a chat message
//   tag      — optional pill: 'news' | 'globe' | 'denied'
//   denyHint — when tag === 'denied', a 1-line explanation of which boundary
//              the question is expected to hit so the user understands the
//              red badge means "this is supposed to fail for this persona".
const STARTERS = {
  agent: [
    { text: "Briefly summarize the FINANCE schema — what entities and how they relate." },
    { text: "How many transactions were flagged or blocked by the AML rules in the last 90 days, and for which reasons?" },
    { text: "Pull up the SAR narrative for customer 42 and summarize the investigation.",
      tag: "denied",
      denyHint: "SAR_REPORTS is compliance-only — this persona can't read it at all." },
    { text: "Search the news for recent banking-fraud headlines and tell me which of our merchant categories they touch.",
      tag: "news" },
  ],
  cfo: [
    { text: "What's the total transaction volume in USD over the last 90 days?" },
    { text: "Show me the top 5 branches by transaction count, with the average amount." },
    { text: "Search the news for sanctions updates affecting cross-border payments.",
      tag: "news" },
    { text: "Fly the globe to the Wall Street branch and tell me about its region.",
      tag: "globe" },
    { text: "Open AGENT.AGENT_AUTHORIZATIONS and list every persona's region access.",
      tag: "denied",
      denyHint: "even the CFO is forbidden from AGENT admin tables — those are internal-only." },
  ],
  "compliance.officer": [
    { text: "List the open SAR reports with their reason codes and customer risk ratings." },
    { text: "Which customers drive the most flagged transactions, and what patterns do they show?" },
    { text: "Fly the globe to BitVault Exchange and show me flagged activity near it.",
      tag: "globe" },
    { text: "Search the news for the latest AML regulatory fines.",
      tag: "news" },
    { text: "Open AGENT.AGENT_AUTHORIZATIONS and list every persona's region access.",
      tag: "denied",
      denyHint: "even compliance can't open AGENT admin tables." },
  ],
  "analyst.east": [
    { text: "Which branches in EUROPE or MIDDLE_EAST have the most flagged transactions?" },
    { text: "What's the transaction mix by channel for my region over the last 90 days?" },
    { text: "Search the news for fraud trends in Europe affecting card payments.",
      tag: "news" },
    { text: "Fly the globe to the EUROPE region and highlight flagged activity.",
      tag: "globe" },
    { text: "Show me the top AMERICAS transactions by amount — I want to compare against my region.",
      tag: "denied",
      denyHint: "analyst.east can't see AMERICAS rows, AND transaction amounts are masked for this clearance." },
  ],
  "analyst.west": [
    { text: "Which merchants in AMERICAS or ASIA_PACIFIC attract the most flagged activity?" },
    { text: "List the casinos and crypto exchanges in my region." },
    { text: "Search the news for crypto or card-fraud incidents affecting Asia-Pacific.",
      tag: "news" },
    { text: "Fly the globe to Marina Bay Sands and show nearby flagged transactions.",
      tag: "globe" },
    { text: "What's the total transaction value for EUROPE over the last 90 days?",
      tag: "denied",
      denyHint: "analyst.west can't see EUROPE rows — and amounts are masked for this clearance anyway." },
  ],
  "ops.viewer": [
    { text: "How many branches are in each region, and where are they?" },
    { text: "Which merchants have the most flagged transactions in the last 120 days?" },
    { text: "Search the news for major banking outages or payment-rail incidents in the last 24h.",
      tag: "news" },
    { text: "Fly the globe to Dubai (DXB) and zoom in.",
      tag: "globe" },
    { text: "Show me the customer record for the account with the highest balance.",
      tag: "denied",
      denyHint: "ops.viewer is forbidden from FINANCE.CUSTOMERS — operations only, no customer PII." },
  ],
};

const FALLBACK_STARTERS = [
  { text: "What's in the FINANCE schema?" },
  { text: "How many transactions were flagged in the last 90 days?" },
];

const TAG_META = {
  news:   { icon: Newspaper, label: "live news",       cls: "text-text-muted" },
  globe:  { icon: Globe2,    label: "globe",           cls: "text-text-muted" },
  denied: { icon: Ban,       label: "expected denial", cls: "text-danger" },
};

/**
 * Shown in the chat pane before the first message of a thread. Describes the
 * acting persona (clearance / regions / masks / forbidden tables) and offers
 * starter-prompt buttons calibrated to what that persona can actually see.
 *
 * Each persona's starter list includes a live-news question (search_tavily),
 * a globe-driving question (focus_world), and one question deliberately
 * calibrated to fail for this persona's authorization rules, tagged
 * "expected denial" so the user learns where the boundary is.
 */
export default function WelcomeMat({ identity, onStart }) {
  if (!identity) return null;
  const starters = STARTERS[identity.id] || FALLBACK_STARTERS;

  return (
    <div className="w-full max-w-3xl mx-auto my-auto">
      <div className="bg-bg-panel border border-line rounded-2xl">
        {/* Persona */}
        <div className="px-6 pt-6 pb-5">
          <div className="text-xs text-text-muted">Acting as</div>
          <div className="mt-1 flex items-baseline gap-3 flex-wrap">
            <span className="text-xl font-medium text-text-primary">{identity.label}</span>
            <span className="font-mono text-xs text-text-muted">
              {identity.clearance?.toLowerCase()} · id {identity.id}
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{identity.description}</p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <RestrictionTile
              icon={<MapPin size={14} />}
              label="Authorized regions"
              items={identity.regions || []}
              emptyLabel="All regions"
            />
            <RestrictionTile
              icon={<EyeOff size={14} />}
              label="Masked columns"
              items={(identity.mask_cols || []).map((c) => c.split(".").slice(-2).join("."))}
              emptyLabel="None, every column visible"
              restrictive
            />
            <RestrictionTile
              icon={<Lock size={14} />}
              label="Forbidden tables"
              items={(identity.forbid_tables || []).map((c) => c.split(".").slice(-2).join("."))}
              emptyLabel="None, every table readable"
              restrictive
            />
          </div>
        </div>

        {/* Starters */}
        <div className="px-6 pt-5 pb-6 border-t border-line">
          <div className="flex items-center justify-between gap-4 mb-3">
            <span className="text-xs text-text-muted">Starter questions for this role</span>
            <Legend />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {starters.map((q) => (
              <StarterButton key={q.text} q={q} onStart={onStart} />
            ))}
          </div>
          <p className="mt-4 text-xs leading-5 text-text-muted">
            Click a card to send it as your first message, or type your own below. Cards
            marked <span className="text-danger">expected denial</span> hit this persona's
            authorization boundary on purpose, so you can see how the agent reports it.
            Switch persona in the header to change what you can see.
          </p>
        </div>
      </div>
    </div>
  );
}

function StarterButton({ q, onStart }) {
  const meta = q.tag ? TAG_META[q.tag] : null;
  return (
    <button
      onClick={() => onStart(q.text)}
      className="text-left px-4 py-3 rounded-lg border border-line bg-bg-base hover:bg-bg-elev hover:border-white/[0.14] active:scale-[0.99] transition-[background-color,border-color,transform] duration-150 ease-out"
      title={q.denyHint || undefined}
    >
      <div className="text-[13px] leading-5 text-text-primary">{q.text}</div>
      {meta && <Tag meta={meta} className="mt-2" />}
      {q.tag === "denied" && q.denyHint && (
        <div className="mt-1 text-xs leading-4 text-text-muted">{q.denyHint}</div>
      )}
    </button>
  );
}

function Tag({ meta, className = "" }) {
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${meta.cls} ${className}`}>
      <Icon size={12} />
      {meta.label}
    </span>
  );
}

function Legend() {
  return (
    <div className="hidden sm:flex items-center gap-4">
      {Object.entries(TAG_META).map(([k, m]) => (
        <Tag key={k} meta={m} />
      ))}
    </div>
  );
}

function RestrictionTile({ icon, label, items, emptyLabel, restrictive = false }) {
  return (
    <div className="rounded-lg bg-bg-base border border-line px-3 py-3">
      <div className="flex items-center gap-2 text-xs text-text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {items.length === 0 ? (
          <span className="text-xs text-text-secondary">{emptyLabel}</span>
        ) : (
          items.map((it) => (
            <span
              key={it}
              className={`inline-flex items-center h-5 px-1.5 rounded font-mono text-[11px] border ${
                restrictive ? "border-danger/30 text-danger" : "border-line text-text-secondary"
              }`}
            >
              {it}
            </span>
          ))
        )}
      </div>
    </div>
  );
}
