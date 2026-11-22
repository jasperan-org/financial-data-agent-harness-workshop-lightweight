// One color per kind of thing that enters the model's prompt. The same dot
// marks a tool call in the trace and its section in the memory pane, so the
// two panes read as one ledger.
export const FAMILY_DOT = {
  tool: "bg-family-tool",
  memory: "bg-family-memory",
  skill: "bg-family-skill",
  system: "bg-text-muted",
  message: "bg-text-primary",
};

const MEMORY_TOOLS = new Set(["search_knowledge", "remember", "fetch_tool_output"]);
const SKILL_TOOLS = new Set(["load_skill", "list_skills"]);

export function toolFamily(name) {
  if (MEMORY_TOOLS.has(name)) return "memory";
  if (SKILL_TOOLS.has(name)) return "skill";
  return "tool";
}

// "#03" from a 0-based loop step.
export function stepStamp(step) {
  if (step == null || Number.isNaN(Number(step))) return "#--";
  return `#${String(Number(step) + 1).padStart(2, "0")}`;
}
