#!/usr/bin/env node
// This MCP: `node server.ts` runs it on stdio; `node server.ts status | install | uninstall` is its CLI.
import { runMcp } from '@mpm/core/mcp/mcp-cli.util.ts';

import { audioAnalysis } from './index.ts';

runMcp(audioAnalysis());
