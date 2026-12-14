import { homedir } from 'node:os';
import { join } from 'node:path';

/** Where the server keeps its own files on this machine (MPM_HOME overrides it). Each provider uses a sub-folder named by its id. */
export const dataDir = process.env.MPM_HOME ?? join(homedir(), 'Library/Application Support/music-production-mcp');
