// One default for Agent scaffolding, canvas nodes and topology review.
export function stepPrompt(label, kind) {
  if (kind === "input") return "Routing gate: collect inputs for the selected route. Benchmark gate: identify missing required values before proceeding.";
  if (kind === "output") return "Routing gate: deliver the result in the requested format. Benchmark gate: include verification evidence and disclose unmet checks.";
  if (kind === "condition") return "Routing gate: use flow_evaluate with upstream values. Benchmark gate: follow only the computed branches. Never guess missing operands.";
  if (kind === "merge") return "Routing gate: combine results from reached branches. Benchmark gate: resolve conflicts and report any required input that is missing.";
  return `Routing gate: complete "${label}" using the supplied input and hand off the result. Benchmark gate: verify the result against the workflow's acceptance criteria.`;
}
