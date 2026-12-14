import type { z } from 'zod';

/**
 * A tool a provider offers, protocol-agnostic: the server turns it into an MCP
 * tool. `run` takes raw arguments and validates them against `input`.
 * Build one with defineTool() (utils/define-tool.util.ts).
 */
export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  input: z.ZodRawShape;
  /** true when the tool changes the project (clients may ask before running it). */
  mutates: boolean;
  run(args: unknown): Promise<unknown>;
}

/** Tool as authored: `run` receives arguments already typed from `input`. */
export interface ToolSpec<Shape extends z.ZodRawShape> {
  name: string;
  title: string;
  description: string;
  input: Shape;
  mutates: boolean;
  run(args: z.infer<z.ZodObject<Shape>>): Promise<unknown>;
}

/**
 * Setup a provider needs on the user's machine (e.g. a script inside the DAW).
 * Run only from the CLI, never by a tool: it changes the user's setup.
 */
/** One thing the install needs, checked on this machine before installing. */
export interface SetupRequirement {
  name: string;
  ok: boolean;
  /** What was found (a version, a path), or null. */
  found: string | null;
  /** What it needs, e.g. "3.10 or newer". */
  need: string;
  /** What the user does when it is not ok. */
  fix?: string;
}

export interface ProviderSetup {
  /** What install puts on this machine, one line each, shown before installing. */
  plan(options: { target?: string | undefined }): string[];
  /** Checked before installing: install runs only when all are ok. */
  requirements(options: { target?: string | undefined }): SetupRequirement[];
  /** Installs, and returns human-readable next steps. */
  install(options: { target?: string | undefined }): string;
  uninstall(options: { target?: string | undefined }): string;
  status(): Record<string, unknown>;
}

/**
 * Version of this contract. Bumped when Provider changes in a way providers must
 * follow; each provider says which one it implements (test/providers.test.ts).
 */
export const PROVIDER_CONTRACT = 1;

/**
 * What every provider (mcps/<name>) registers: a DAW, an analyzer, a
 * musician or a prompt. Each one is versioned on its own, like a package: `version` here, its
 * history in the CHANGELOG.md next to its index.ts.
 */
export interface Provider {
  /** Stable id, e.g. "fender-studio": tool prefix family, CLI `install <id>`, data folder. */
  id: string;
  /** Semver of this provider, independent of the app's and of other providers'. */
  version: string;
  /** The PROVIDER_CONTRACT it implements. */
  contract: number;
  name: string;
  /**
   * daw: reads and writes the open song.
   * analyzer: reads audio and returns generic data (roles, notes); never writes to a DAW.
   * musician: one player of the band (drummer, bassist…): composes and validates its part for any
   * instrument plugin, writes MIDI files and returns notes; never writes to a DAW.
   * prompt: prepares the input of an outside tool (e.g. a music generator) as text to copy; calls nothing.
   */
  kind: 'daw' | 'analyzer' | 'musician' | 'prompt';
  /** One line: what the user can do with it (the server's instructions list it). */
  summary: string;
  /** Absolute path of its user-facing command list (docs/commands.md in its folder). */
  commandsDoc: string;
  tools(): ToolDefinition[];
  setup?: ProviderSetup;
}
