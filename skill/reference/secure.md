# secure

Most backend breaches are not exotic. They're a missing ownership check, a whole entity serialized to the client, or a query built by string concatenation. This pass walks the OWASP API Security Top 10 against the code in front of you, names findings by severity, and fixes the real ones. Report what you find; don't perform security theater on what isn't there.

## Broken object-level authorization (BOLA)

The most common and most damaging API flaw. The route authenticates the user but trusts the id in the path, so user A reads user B's invoice by changing a number.

- Check: every handler that takes an object id authorizes the current principal against that specific object, server-side, on every request. Not "is logged in," but "owns/may-access this row."
- Fix: scope the query by the principal, or load then assert ownership before acting. Never derive ownership from a client-supplied field.

```
# before: trusts the path id
order = db.get(Order, req.path.id)
return order

# after: ownership is part of the query
order = db.get(Order, id=req.path.id, owner_id=ctx.user.id)
if not order: return not_found()       # 404, not 403: don't confirm existence
```

Apply the same to nested resources (`/orgs/:o/projects/:p`): verify the child belongs to the parent, not just that both exist.

## Broken authentication

- Check: tokens/sessions expire and are validated on every request; signature and issuer/audience checked; no "internal" route that skips auth because it's "behind the gateway"; no debug or impersonation path reachable in production.
- Fix: centralize auth in middleware so no handler can forget it; short-lived access tokens with rotation; reject unsigned or `alg:none` tokens; treat internal service calls as authenticated too (mTLS or signed service tokens).

## Excessive data exposure

The entity has fields the client should never see (password hash, internal flags, other users' data, PII). Serializing the model directly leaks them, and "the frontend doesn't show it" is not a control.

- Check: responses go through an explicit DTO that whitelists fields, not `return entity`.
- Fix: map to a response shape that lists exactly what's public. Adding a column to the table must not silently add it to the API.

## Injection

- Check: every query and command built from input uses parameterization, not interpolation. SQL, NoSQL operators, shell, file paths, LDAP, template engines all count.
- Fix: parameterized queries / prepared statements; pass args as arrays to exec, never through a shell string; for dynamic identifiers (table/column/sort), allowlist against a fixed set instead of interpolating. Canonicalize and confine file paths to prevent traversal.

```
db.query("SELECT * FROM users WHERE email = " + email)   # injection
db.query("SELECT * FROM users WHERE email = $1", [email]) # parameterized
sort = ALLOWED_SORTS.get(req.sort, "created_at")          # allowlist identifier
```

## Secrets and config

- Check: no secrets in source, in committed config, in logs, or in error responses; config comes from env or a secret manager.
- Fix: load from a secret manager / injected env; rotate anything that ever touched a repo or a log line; scrub credentials and tokens from error messages before they leave the process.

## Rate limiting and resource limits

- Check: expensive and auth endpoints are throttled; request bodies and page sizes are capped; no operation lets a caller request unbounded work.
- Fix: per-principal and per-IP rate limits; max body size at the edge; hard `limit` ceiling on list endpoints; bound or reject expensive queries (deep search, large exports go async).

## Mass assignment

Binding the whole request body into an update lets a caller set fields you never exposed (`role`, `is_admin`, `balance`, `owner_id`).

```
# before: client controls every column
db.update(User, id, **req.body)          # body can carry role=admin

# after: bind only the allowed fields
patch = pick(req.body, ["name", "avatar_url"])
db.update(User, id, **patch)
```

Decode into a typed input struct that simply has no privileged fields, so over-posting is impossible by construction.

## SSRF and outbound requests

- Check: any URL the server fetches on behalf of input (webhooks, image fetch, link preview) is validated; it can't be pointed at `169.254.169.254`, `localhost`, or internal ranges.
- Fix: allowlist schemes and hosts; resolve DNS and reject private/loopback/link-local addresses; disable redirects to non-allowlisted hosts; isolate the egress path.

## Sensitive data in transit and at rest

- Check: passwords hashed with a slow, salted KDF (argon2id or bcrypt), never a fast hash or plaintext; TLS enforced; sensitive columns encrypted where the threat model needs it; tokens stored hashed.
- Fix: argon2id/bcrypt with sane cost; HSTS and TLS-only; encrypt PII/secrets at rest with managed keys; store only a hash of API keys and session tokens so a DB leak isn't game over.

## Report and fix

Group findings by severity (critical: BOLA, injection, auth bypass; high: data exposure, mass assignment, secrets; medium: missing rate limits, weak hashing). For each: the concrete file/route, why it's exploitable, the fix. Fix the real ones in this pass; flag anything that needs a product or infra decision rather than silently leaving it.

## Avoid

- Authorizing on "is authenticated" instead of "may access this object."
- Returning entities directly instead of a whitelisted DTO.
- String-built queries or shelling out with interpolated input.
- Spreading the request body into an update.
- Fetching arbitrary user-supplied URLs without an allowlist.

Security primitives are the worst place to trust memory: a hashing parameter whose default cost changed, a JWT verify call whose options were renamed, a deprecated cipher mode. Before writing against an auth, crypto, or validation library, verify its current API against context7 at the project's version. See the context7 policy in SKILL.md.

Next: run `audit` to confirm the logic is still correct after these changes, and `observe` to emit audit logs for auth failures, access-denied, and other security-relevant events.
