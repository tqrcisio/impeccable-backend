/**
 * Context loader for impeccable-backend. Answers "what is this service, what are
 * its boundaries, and what conventions does the team already hold" before any
 * design or code work. Without this the model re-derives the architecture from
 * scratch every session and quietly invents conventions that contradict the repo.
 *
 * Two files, both optional, both case-insensitive, resolved from the project
 * root with a fallback to .agents/context/ and docs/. Override the lookup dir
 * with IMPECCABLE_BACKEND_CONTEXT_DIR.
 *
 *   ARCHITECTURE.md  - the system: bounded contexts, the data stores and what
 *                      owns what, external integrations, the invariants that must
 *                      never break, the failure/error model, auth model.
 *   CONVENTIONS.md   - how this team writes backend code: layering, naming,
 *                      error envelope, validation strategy, test layering,
 *                      migration policy. The deltas from the language defaults.
 *
 * Output (JSON to stdout): { hasArchitecture, architecture, architecturePath,
 *   hasConventions, conventions, conventionsPath, contextDir }.
 */

import fs from 'node:fs';
import path from 'node:path';

const ARCHITECTURE_NAMES = ['ARCHITECTURE.md', 'Architecture.md', 'architecture.md'];
const CONVENTIONS_NAMES = ['CONVENTIONS.md', 'Conventions.md', 'conventions.md'];
const FALLBACK_DIRS = ['.agents/context', 'docs'];

function firstExisting(dir, names) {
  for (const name of names) {
    const abs = path.join(dir, name);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

function safeRead(p) {
  try { return fs.readFileSync(p, 'utf-8'); } catch { return null; }
}

export function resolveContextDir(cwd = process.cwd()) {
  const envDir = process.env.IMPECCABLE_BACKEND_CONTEXT_DIR;
  if (envDir && envDir.trim()) {
    const trimmed = envDir.trim();
    return path.isAbsolute(trimmed) ? trimmed : path.resolve(cwd, trimmed);
  }
  if (firstExisting(cwd, [...ARCHITECTURE_NAMES, ...CONVENTIONS_NAMES])) return cwd;
  for (const rel of FALLBACK_DIRS) {
    const candidate = path.resolve(cwd, rel);
    if (firstExisting(candidate, [...ARCHITECTURE_NAMES, ...CONVENTIONS_NAMES])) return candidate;
  }
  return cwd;
}

export function loadContext(cwd = process.cwd()) {
  const contextDir = resolveContextDir(cwd);
  const architecturePath = firstExisting(contextDir, ARCHITECTURE_NAMES);
  const conventionsPath = firstExisting(contextDir, CONVENTIONS_NAMES);
  const architecture = architecturePath ? safeRead(architecturePath) : null;
  const conventions = conventionsPath ? safeRead(conventionsPath) : null;
  return {
    hasArchitecture: !!architecture,
    architecture,
    architecturePath: architecturePath ? path.relative(cwd, architecturePath) : null,
    hasConventions: !!conventions,
    conventions,
    conventionsPath: conventionsPath ? path.relative(cwd, conventionsPath) : null,
    contextDir,
  };
}

const running = process.argv[1];
if (running?.endsWith('load-context.mjs')) {
  console.log(JSON.stringify(loadContext(process.cwd()), null, 2));
}
