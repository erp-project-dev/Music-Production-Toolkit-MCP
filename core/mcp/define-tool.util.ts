import { z } from 'zod';

import type { ToolDefinition, ToolSpec } from '@mpm/core/contracts/provider.contract.ts';

/** Declares a tool: typed arguments for the author, validated at the boundary. */
export function defineTool<Shape extends z.ZodRawShape>(spec: ToolSpec<Shape>): ToolDefinition {
  const schema = z.object(spec.input);
  return {
    name: spec.name,
    title: spec.title,
    description: spec.description,
    input: spec.input,
    mutates: spec.mutates,
    run: (args: unknown) => spec.run(schema.parse(args)),
  };
}
