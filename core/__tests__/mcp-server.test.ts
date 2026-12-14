import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { Provider } from '../contracts/provider.contract.ts';
import { MpmError } from '../errors/mpm.error.ts';
import { defineTool } from '../mcp/define-tool.util.ts';
import { ROLE_GUIDE } from '../mcp/mcp-server.util.ts';

import { connect, payload } from './helpers/connect.ts';

const fake: Provider = {
  id: 'fake',
  name: 'Fake DAW',
  kind: 'daw',
  version: '0.0.0',
  contract: 1,
  summary: 'echo things',
  commandsDoc: 'docs/fake.md',
  tools: () => [
    defineTool({
      name: 'fake_echo',
      title: 'Echo',
      description: 'echo',
      input: { text: z.string() },
      mutates: false,
      run: async ({ text }) => ({ text }),
    }),
    defineTool({
      name: 'fake_fail',
      title: 'Fail',
      description: 'fail',
      input: {},
      mutates: true,
      run: async () => {
        throw new MpmError('NOT_FOUND', 'no such track', 'list tracks first');
      },
    }),
  ],
};

describe('MCP server contract', () => {
  let client: Client;
  beforeAll(async () => {
    client = await connect([fake]);
  });

  it('identifies itself with the name and version it was given', () => {
    expect(client.getServerVersion()).toEqual({ name: 'mpm-test', version: '9.9.9' });
  });

  it('lists tools with read-only hints', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => [t.name, t.annotations?.readOnlyHint])).toEqual([
      ['fake_echo', true],
      ['fake_fail', false],
    ]);
  });

  it('runs a tool', async () => {
    const r = await client.callTool({ name: 'fake_echo', arguments: { text: 'hi' } });
    expect(payload(r)).toEqual({ text: 'hi' });
  });

  it('validates arguments before running', async () => {
    const r = await client.callTool({ name: 'fake_echo', arguments: { text: 42 } });
    expect(r.isError).toBe(true);
  });

  it('returns MpmError as a tool error with code and hint', async () => {
    const r = await client.callTool({ name: 'fake_fail', arguments: {} });
    expect(r.isError).toBe(true);
    expect(payload(r)).toEqual({ code: 'NOT_FOUND', message: 'no such track', hint: 'list tracks first' });
  });

  it('tells the client what each provider can do', async () => {
    const c = await connect([fake]);
    const instructions = c.getInstructions();
    expect(instructions).toContain('Fake DAW 0.0.0 (daw, fake): echo things. Commands in the repository: docs/fake.md');
    for (const tool of (await c.listTools()).tools) {
      expect(instructions).toContain(
        `${tool.name} — ${tool.title} [${tool.annotations?.readOnlyHint ? 'read-only' : 'changes the project'}]: ${tool.description}`,
      );
    }
    expect(instructions).toContain('Internal bridge operations are not additional MCP tools');
    expect(instructions).toContain(ROLE_GUIDE.daw);
    expect(instructions).not.toContain(ROLE_GUIDE.musician);
  });

  it('keeps capabilities grouped by integration and builds each tool list once', async () => {
    let calls = 0;
    const plugin: Provider = {
      id: 'fake-plugin',
      name: 'Fake Plugin',
      kind: 'musician',
      version: '0.0.0',
      contract: 1,
      summary: 'inspect the plugin',
      commandsDoc: 'docs/plugin.md',
      tools: () => {
        calls++;
        return [
          defineTool({
            name: 'plugin_inspect',
            title: 'Inspect',
            description: 'Inspect the plugin settings',
            input: {},
            mutates: false,
            run: async () => ({}),
          }),
        ];
      },
    };
    const c = await connect([fake, plugin]);
    const instructions = c.getInstructions() ?? '';
    const [daw, pluginSection] = instructions.split('- Fake Plugin');
    expect(daw).toContain('fake_echo');
    expect(daw).not.toContain('plugin_inspect');
    expect(pluginSection).toContain('(musician, fake-plugin)');
    expect(pluginSection).toContain('plugin_inspect — Inspect [read-only]: Inspect the plugin settings');
    expect(pluginSection).not.toContain('fake_echo');
    expect((await c.listTools()).tools.map((tool) => tool.name)).toEqual(['fake_echo', 'fake_fail', 'plugin_inspect']);
    expect(calls).toBe(1);
  });
});
