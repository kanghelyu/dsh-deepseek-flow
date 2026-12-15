// Harness can retain the original slash lexicon for the entire session.
// Query its user-visible catalog only while the menu is open and contribute
// the missing DSF entries. Leave native suggestions and their picks alone.
export function flowSkillSource({ inputTriggers, sessions, remote }) {
  return {
    trigger: "/",
    name: "deepseek-flow",
    order: 3,
    showGroupTitle: false,
    async candidates({ sessionId }, { query, signal }) {
      if (signal.aborted || sessions.subagentAddress(sessionId) !== undefined) return [];
      const binding = sessions.binding(sessionId);
      if (!binding) return [];
      const controller = inputTriggers.sessionOf(binding.ctx);
      if (!controller.lexicon?.getSnapshot) return [];
      const result = await remote.skills.list({ sessionId }, signal);
      if (!result.ok || signal.aborted || sessions.binding(sessionId) !== binding) return [];
      const known = new Set(controller.lexicon.getSnapshot().get("/"));
      const search = query.trim().toLowerCase();
      return result.value.skills
        .filter(({ name }) => name.startsWith("dsf-") && !known.has(name) && name.includes(search))
        .map(({ name, description }) => ({ name, description }));
    },
    onPick({ candidate }) {
      return { text: `/${candidate.name} ` };
    }
  };
}
