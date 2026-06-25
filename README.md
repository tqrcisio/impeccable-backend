# impeccable-backend site

Landing page and docs for **impeccable-backend**, a Claude Code skill that holds an agent to a senior engineer's bar on backend code (contracts, errors, concurrency, security, performance) across any stack. Sibling to [impeccable](https://impeccable.style) for the frontend.

## Stack

- Next 16 (App Router, Turbopack)
- React 19
- Tailwind v4 (tokens in `app/globals.css`)
- shadcn / radix primitives

## Develop

```sh
pnpm install
pnpm dev
```

## Structure

- `app/(site)/page.tsx` is the landing page (hero, the slop, the 15 commands, before/after, how it works, the laws, install).
- `app/(site)/docs/page.tsx` is the single-page docs with a sticky table of contents.
- `lib/skill-data.ts` is the single source of truth for commands, laws, bans, and copy.

## Scripts

- `pnpm dev` dev server
- `pnpm build` production build
- `pnpm typecheck` runs `tsc --noEmit`
- `pnpm lint` ESLint

## The skill itself

The `skill/` folder is the actual impeccable-backend Claude Code skill (SKILL.md, reference/, scripts/). Copy it into `~/.claude/skills/impeccable-backend` to use it.
