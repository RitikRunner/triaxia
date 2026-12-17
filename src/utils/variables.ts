import type { EmailTemplate } from '../types/template';

export const DEFAULT_SAMPLE_VARIABLES: Record<string, string> = {
  firstName: 'Alex',
  lastName: 'Morgan',
  company: 'Triaxia',
  email: 'alex@example.com',
};

const VARIABLE_TOKEN_RE = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

/**
 * Extracts unique placeholder variable names (e.g. "firstName" from "{{firstName}}")
 * found across all blocks in a template.
 */
export function extractTemplateVariables(template: EmailTemplate): string[] {
  const found = new Set<string>();

  for (const block of template.blocks) {
    let match: RegExpExecArray | null;
    const regex = new RegExp(VARIABLE_TOKEN_RE.source, 'g');
    while ((match = regex.exec(block.text)) !== null) {
      if (match[1]) {
        found.add(match[1]);
      }
    }
  }

  return Array.from(found);
}

/**
 * Replaces {{variable}} tokens with sample values when variable preview is enabled.
 */
export function interpolateVariables(
  input: string,
  variables: Record<string, string>,
  enabled: boolean
): string {
  if (!enabled || !input) {
    return input;
  }

  return input.replace(VARIABLE_TOKEN_RE, (fullMatch, key: string) => {
    const replacement = variables[key];
    return replacement !== undefined && replacement !== '' ? replacement : fullMatch;
  });
}
