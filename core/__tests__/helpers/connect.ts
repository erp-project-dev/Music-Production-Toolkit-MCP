// Test helpers: an MCP server and a client linked in memory.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import type { Provider } from '../../contracts/provider.contract.ts';
import { createServer } from '../../mcp/mcp-server.util.ts';

/** The JSON payload of a tool result (our server always sends one text block). */
export function payload(r: Awaited<ReturnType<Client['callTool']>>): unknown {
  const first: unknown = Array.isArray(r.content) ? r.content[0] : undefined;
  if (typeof first !== 'object' || first === null || !('text' in first) || typeof first.text !== 'string')
    throw new Error('no text content');
  return JSON.parse(first.text) as unknown;
}

export async function connect(providers: Provider[]) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await createServer({ name: 'mpm-test', version: '9.9.9' }, providers).connect(a);
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(b);
  return client;
}
