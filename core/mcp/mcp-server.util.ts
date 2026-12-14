import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { Provider, ToolDefinition } from '../contracts/provider.contract.ts';
import { errorMessage, MpmError } from '../errors/mpm.error.ts';

/** The MCP server's identity: one per provider (its package name and version). */
export interface ServerIdentity {
  name: string;
  version: string;
}

/** Builds an MCP server from providers. Transport-agnostic (used by tests too). */
export function createServer(identity: ServerIdentity, providers: Provider[]): McpServer {
  const toolsBy = new Map(providers.map((m) => [m, m.tools()] as const));
  const server = new McpServer(identity, { instructions: instructions([...toolsBy]) });
  const seen = new Set<string>();
  for (const [provider, tools] of toolsBy) {
    for (const tool of tools) {
      if (seen.has(tool.name)) throw new Error(`duplicate tool name: ${tool.name} (${provider.id})`);
      seen.add(tool.name);
      server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.input,
          annotations: { readOnlyHint: !tool.mutates, destructiveHint: false },
        },
        async (args: Record<string, unknown>) => {
          try {
            const result = await tool.run(args);
            return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
          } catch (e) {
            const err =
              e instanceof MpmError ? { code: e.code, message: e.message, hint: e.hint } : { code: 'INTERNAL', message: errorMessage(e) };
            return { isError: true, content: [{ type: 'text' as const, text: JSON.stringify(err, null, 2) }] };
          }
        },
      );
    }
  }
  return server;
}

/**
 * What each kind of MCP does, told to the AI. MCPs never know each other: the
 * AI moves notes between them (a musician or analyzer MCP returns notes, a DAW writes them).
 */
export const ROLE_GUIDE: Record<Provider['kind'], string> = {
  daw: 'DAW MCP: reads and writes the open song. Read the live project before changing it and report a change as done only when the DAW confirmed it. It does not compose: notes come from a musician or analyzer MCP, or from the user.',
  analyzer:
    'Analyzer MCP: only reads audio and returns a proposal of notes. A musician MCP validates them; a DAW MCP writes them, if one is registered and the user agrees.',
  musician:
    'Musician MCP: one player of the band (drummer, bassist, keyboardist, guitarist, vocalist…). It composes and validates its part for any instrument plugin, writes MIDI files and returns the notes; it never writes to a DAW. Before composing, ask the user what it needs and they have not said (e.g. which drum plugin, which guitar tuning, which singer); to put its notes on a live track, pass them to a DAW MCP if one is registered, after asking the user.',
  prompt:
    'Prompt MCP: turns what the song already has (lyrics, structure, style) into the input of an outside tool, as text for the user to copy. It calls no outside service and writes no files.',
};

/**
 * Told to the AI client on connect: the providers and how to answer "what can I
 * do with X?" (its tools, with an example request each).
 */
export function instructions(providers: readonly (readonly [Provider, readonly ToolDefinition[]])[]): string {
  const lines = providers.flatMap(([m, tools]) => [
    `- ${m.name} ${m.version} (${m.kind}, ${m.id}): ${m.summary}. Commands in the repository: ${m.commandsDoc}`,
    ...tools.map((tool) => `  - ${tool.name} — ${tool.title} [${tool.mutates ? 'changes the project' : 'read-only'}]: ${tool.description}`),
  ]);
  const kinds = [...new Set(providers.map(([m]) => m.kind))];
  return [
    'Music production tools, by provider:',
    ...lines,
    'Roles:',
    ...kinds.map((k) => `- ${ROLE_GUIDE[k]}`),
    'When the user asks what they can do with an integration, list its registered tools in plain words with one example request each. Use the catalog above and tools/list for the input schemas; the repository documentation may not be accessible to the client.',
    'Only the tools listed for a provider are available through MCP. Internal bridge operations are not additional MCP tools. Project changes require a reachable DAW; availability in this catalog does not confirm a live connection or successful execution.',
  ].join('\n');
}
