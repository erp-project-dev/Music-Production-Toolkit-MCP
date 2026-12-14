// Shared by the doorbell client (in every MCP server) and its daemon.

export const DOORBELL_NOTE = 119; // must match MpmSurface.xml (address="#77")
export const VIRTUAL_PORT = process.env.MPM_MIDI_PORT ?? 'music-production-mcp';
// Unix socket paths are limited to 104 bytes on macOS; under Application
// Support they get truncated silently, so the socket lives in /tmp, per user.
export const DOORBELL_SOCKET = process.env.MPM_DOORBELL_SOCKET ?? `/tmp/music-production-mcp-${process.getuid?.() ?? 0}.sock`;
