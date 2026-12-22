# DeckSmith — Technical Architecture

**Version:** 1.1 proposed • 22 December 2026  
**Companion:** PRODUCT_REQUIREMENTS.md  
**Architecture:** Modular monolith with isolated optional integrations

## 1. Technical objectives

Deliver a low-cost, testable, server-rendered companion website with deterministic deck intelligence, secure user data, and an extensible AI layer. Favor one deployable application and one relational database over microservices. Keep the main workflow operational even if a third-party service fails.

## 2. Stack and rationale

| Layer | Recommended | Rationale |
|---|---|---|
| Application | Next.js App Router + TypeScript | UI, SEO pages, server handlers, shared types |
| UI | React, Tailwind CSS, accessible headless components | Original responsive design, consistent system |
| State | React state/context for builder; localStorage for guest drafts | Small footprint; no global state dependency initially |
| Validation | Zod + SQL constraints | Shared schema validation plus database enforcement |
| Database | Supabase PostgreSQL | Relational integrity, migrations, full-text search, row-level security |
| Authentication | Supabase Auth, email link and optional Google | Session management, no game account credentials |
| Analysis engine | Pure TypeScript modules | Fast, explainable, deterministic, easy to unit test |
| AI | Provider-neutral server adapter, structured JSON | Optional explanation; rules engine remains authoritative |
| Data import | Versioned JSON seed + authorized sync worker | Reproducibility and offline operation |
| Testing | Vitest, Playwright, PostgreSQL/RLS tests | Unit, integration, authorization, real user flows |
| Hosting | Vercel app; Supabase region close to users | Familiar deployment; investigate network and tier limits |
| CI | GitHub Actions | Lint, typecheck, test, build, migration validation |

Pin tested dependency versions in a lockfile once the project is scaffolded. Use a supported Node LTS release. Do not assume free-tier quotas, terms or availability remain unchanged.

## 3. System diagram

```mermaid
flowchart LR
    U[Guest / Authenticated player] --> WEB[Next.js web UI]
    WEB --> B[Builder and rules engine]
    WEB --> API[Server route handlers]
    API --> S[Supabase Auth]
    API --> DB[(PostgreSQL + RLS)]
    API --> B
    B --> C[Versioned card catalog and rules]
    API --> A[Optional AI explanation adapter]
    A --> L[Configured LLM]
    JOB[Scheduled/admin catalog sync] --> G[Authorized game API / static-egress adapter]
    JOB --> DB
    MOD[Authorized moderator] --> API
    API --> OBS[Redacted logs and metrics]
```

### Deployment boundaries

- Browser: UI, non-secret catalog, draft state, accessibility, presentation; may calculate preview metrics.
- Application server: canonical validation, scoring, authorization-aware mutations, LLM requests, rate limits, public caching.
- Database: persistence, constraints, RLS, search and derived interaction counts.
- Sync worker: isolated credentials, provider adapter, cache validation, data promotion only after tests.
- External services: optional. A disabled connector must never cause the core builder to fail.

## 4. Proposed repository layout

```text
DeckSmith/
  docs/
    PRODUCT_REQUIREMENTS.md
    TECHNICAL_ARCHITECTURE.md
  src/
    app/
      (public)/
        page.tsx
        builder/page.tsx
        coach/page.tsx
        explore/page.tsx
        learn/page.tsx
        decks/[slug]/page.tsx
        profile/[handle]/page.tsx
      (account)/my-decks/page.tsx
      (account)/settings/page.tsx
      (admin)/admin/reports/page.tsx
      api/v1/...
      layout.tsx
    components/
      cards/  builder/  analysis/  coach/  community/  ui/
    features/
      deck/        # validation, rules, normalization
      analyzer/    # scoring, issue detection, archetypes
      recommender/ # candidate generation, ranking, diversity
      community/   # publishing, forks, reporting
    lib/
      auth/  db/  schemas/  rate-limit/  providers/  telemetry/
    data/
      catalog.seed.json
      roles.v1.json
      rulesets/
  public/
    branding/
  supabase/
    migrations/
    seed.sql
    tests/
  scripts/
    validate-catalog.ts
    sync-catalog.ts
  tests/
    fixtures/  unit/  integration/  e2e/
  .github/workflows/ci.yml
  .env.example
  .gitignore
  package.json
  README.md
```

Internal feature modules expose typed functions rather than importing UI or database clients. Only adapters manage external services.

## 5. Domain model and data storage

Use integer stable external card IDs, UUID identifiers for application-owned entities, UTC timestamps and explicit catalog/rules/analyzer versions. Do not infer card bonuses or game modes from a card name.

| Table | Columns and invariants |
|---|---|
| profiles | user_id PK references Auth, unique normalized handle, display_name, created_at; no public email |
| catalog_versions | id PK, source, retrieved_at, status (staged/active/retired), content_hash; at most one active version |
| cards | (catalog_version, card_id) PK, name, elixir nullable when special, type, rarity, availability, image_ref nullable, metadata JSONB; no unknown defaults |
| card_roles | (catalog_version, card_id, role) PK, confidence/evidence, source; FK to cards |
| rulesets | version PK, format, effective_at, rules JSONB; validated engine-supported configuration |
| decks | id PK, owner_id, title, active_draft_revision_id, created_at, updated_at; owner-only |
| deck_revisions | id PK, deck_id FK, parent_revision_id nullable, catalog_version FK, rules_version FK, cards JSONB, format, created_at; immutable after creation |
| publications | id PK, slug unique, deck_id FK unique, revision_id, owner_id, title, description, guide, playstyle, status (active/unpublished/hidden), published_at, updated_at, fork attribution nullable |
| analyses | id PK, deck fingerprint, catalog/rules/analyzer versions, result JSONB, created_at; cache key includes all scoring inputs |
| likes | (user_id, publication_id) PK, created_at |
| bookmarks | (user_id, publication_id) PK, created_at |
| reports | id PK, publication_id FK, reporter_id, reason enum, details, status, created_at; unique open report per reporter/post |
| moderation_actions | id PK, report_id nullable, publication_id, moderator_id, action, reason, created_at; append-only |
| feedback | id PK, optional user_id, analysis/recommendation fingerprint, helpful boolean, created_at |
| rate_limits | scope, hashed identifier, window, count; atomic updates and retention |

Revision cards JSON contains an ordered array of {cardId, variant?, slot?}; use database constraint functions or guarded RPC transactions for cardinality, unique base IDs and validation against the referenced catalog/ruleset. Draft revisions permit incomplete arrays. Public revisions require exactly eight validated base-card slots under the MVP ruleset.

Use composite FKs or checks to ensure every referenced revision belongs to the same deck. Enforce owner equality between deck and publication. Publish via one database transaction: verify ownership and legality, assign/retain slug, snapshot text and revision, expose safe public record atomically. Old revisions remain private unless the active public snapshot references them. Unpublish/hidden states deny public visibility.

Indexes: publications(status, published_at DESC, id), publications(status, playstyle), full-text GIN for searchable title/guide, GIN or derived searchable card IDs for containing filters, decks(owner_id, updated_at DESC), reports(status, created_at), likes(publication_id). Paginate using stable cursor keys with ID tie-breaker.

### RLS and permissions

- All exposed tables enable RLS; explicitly grant only required role operations. Start deny-by-default.
- Authenticated owners read/write private decks, but append revisions via scoped operations; no direct cross-owner mutation.
- Public read only active, moderation-approved/visible snapshots through restricted view or RPC exposing safe columns. Public profiles expose only handle and display fields.
- Likes/bookmarks scoped to signed-in identity and an active public post; bookmarks visible only to owner.
- Reports visible to reporter (limited fields) and moderators; audit entries moderator-authorized, non-editable.
- Moderator identity held in trusted server/database authorization state, never editable user metadata.
- Service credentials only in worker/server secret context. Normal user operations use user-scoped database client and RLS, not an all-powerful service client.
- Test policies using anonymous, owner, other user, moderator, and service contexts; verify no hidden/private data leaks via search, views, related joins or counts.

## 6. Card data pipeline

1. Obtain permission-compatible card metadata and game format documentation. Use manually reviewed seed initially; generic text/icon placeholders do not imply official art.
2. Normalize each card into a stable ID, localized name, elixir, classification, mechanics and role evidence. Track unknown values and coverage.
3. Validate schema, duplicate IDs, role references, ruleset compatibility and content hash. Reject malformed datasets.
4. Stage a new version, run golden deck and migration compatibility tests, then atomically activate it.
5. Keep prior versions for deck reproduction; label old analyses stale until recalculated against current data.
6. Report freshness date and source. On failure retain last good version; never silently present snapshot as current.

Official developer portal: https://developer.clashroyale.com/. Expected cards/player/battlelog capabilities and auth requirements must be confirmed from actual authorized API responses and terms before integration; exact paths/fields are not treated as verified here.

IP allowlisting is an integration risk: a conventional Vercel deployment does not provide fixed outbound IPs by default. Options after authorization review: dedicated small Linux worker with stable egress; Vercel's supported static-egress feature on eligible plans; or a vetted authorized proxy if its credential handling, security and terms are acceptable. Never bypass service restrictions. Worker pulls metadata and stores normalized data; user-facing app reads database/cache instead of calling game API for every page.

## 7. Rules engine

Input: cards array, catalog version, ruleset version, mode and optional user constraints.
Output: valid boolean, errors[], warnings[], complete boolean, derived metrics and normalized card representation.

Hard validation:
- Supported rules version, known card IDs, eight distinct base cards for complete standard deck.
- Deck length 0–8 in draft, required slot/variant compatibility for selected mode.
- All locked cards present in generated candidates; excluded cards absent; availability pool respected.
- Unknown card cost/variant capability must return "insufficient data" for affected metrics rather than false values.

Example metrics:
- Average elixir = sum(cost) / 8 for complete decks with known costs.
- For partial decks use selected count as denominator; label provisional.
- Role coverage = number of selected cards tagged for each dimension, with contextual weights if evidence exists.
- Four-card cycle cost = sum of four cheapest known costs; clearly label this a theoretical cycle indicator, not guaranteed actual cycle behavior.
- Archetype estimates derived from win-condition, support and cost patterns, retaining "hybrid/unknown" where ambiguous.

Game compatibility semantics are configurable, not hardcoded unverified variant limits. Unknown format/variant returns unsupported response or a draft-only status.

## 8. Strategy analyzer

Use versioned rule weights and interpretable sub-scores, normalized to 0..1. Proposed v1 baseline:

```text
health = round(100 * (
   0.25 * win_condition_and_synergy
 + 0.25 * defensive_coverage
 + 0.20 * spell_and_utility
 + 0.15 * cycle_and_cost_fit
 + 0.15 * flexibility
))
```

This is a strategy rubric, NOT a measured win rate or PvP predictor. Each component is a configurable bounded sum of explicit checks, with positive/negative reasons and evidence card IDs.

- Win-condition/synergy: presence of a plausible tower-pressure plan plus support-compatible role combinations.
- Defense: air-targeting, ground coverage, single-target and multi-target options, contextual building/response utility.
- Spell/utility: ability to answer common categories of troops; recognize archetypes that intentionally diverge from standard distributions.
- Cycle/cost fit: compare with playstyle-specific configurable ranges. Do not penalize beatdown simply for high average.
- Flexibility: diverse role coverage and redundancy without overloading narrow roles.

Initial thresholds and role-pair weights are proposed heuristics requiring human/player calibration. For example, dimension values [0.8,0.6,0.9,0.7,0.7] give overall 74 using this formula. Clamp and round once. If coverage metadata is missing, return uncertainty rather than a misleading precise score.

Issues have code, severity (info/warn), explanation template, affected card IDs and repair role. Matchup tips are qualitative archetype guidance unless measured population data exists.

Swap algorithm:
1. Keep locked cards untouched.
2. For each replaceable current card, enumerate permitted replacement pool.
3. Validate, calculate baseline vs resulting score and dimension deltas.
4. Rank using score improvement, preferred card fit and diversity; include lost roles/cost.
5. Return up to three non-redundant alternatives. Do not claim improvements that are not supported by rubric; allow no suggestion if appropriate.

Cache by normalized deck fingerprint + mode/context + catalog + rules + analyzer version. Order/variants included when slot rules matter. UI stores user-facing result and inputs for reproducibility.

## 9. Recommendation system

No ML training infrastructure in MVP. A constrained search is more reliable than asking a model to invent legal decks from memory.

### Input contract

```typescript
type RecommendRequest = {
  catalogVersion: string;
  rulesVersion: string;
  playstyle: "cycle" | "control" | "beatdown" | "bait" | "balanced" | "any";
  unlockedCardIds?: number[]; // omitted = catalog pool; [] = no cards
  lockedCardIds: number[];
  excludedCardIds: number[];
  preferredElixir?: { min: number; max: number };
  cardLevels?: Record<string, number>;
};
```

Distinguish hard constraints (availability, legality, locks, exclusions) from soft preferences (average cost range, playstyle, optional levels). Reject contradictory constraints and impossible pool sizes up front.

### Candidate generation

- Start with locked cards or suitable win-condition seeds.
- Filter eligible pool immediately; organize by role and playstyle match.
- Use deterministic beam search with bounded width (initial 32), candidate shortlist (initial max 40 per state, preserve rare roles and all locks), max eight selections and a wall-time budget.
- Score partial candidates by coverage potential; canonicalize/deduplicate equivalent states.
- Score complete validated candidates using the strategy analyzer plus explicit preference weights.
- For each result, require distance from previous results where enough options exist (e.g., at least two base-card differences); relax diversity only if disclosed.
- Return top 3 or fewer distinct legal candidates. If bounded search cannot find any, distinguish true infeasible constraints from search budget exhaustion.
- Record algorithm/catalog/rules versions and chosen deterministic ordering for reproducibility.

Use exhaustive small-pool fixtures as an oracle; beam search is approximate and does not guarantee a global best deck. Benchmark with realistic catalog size.

## 10. Optional AI coach (P1)

LLM is a rendering/explanation enhancement. It receives limited structured data: actual allowed card IDs, validated candidate decks, deterministic scores, issue codes, player preferences (not email or tag unless needed and consented), and curated strategy notes.

Pipeline:
1. Rules engine validates inputs and ranks candidates.
2. Check cache and per-user/IP quota, reserve bounded cost.
3. Server constructs instruction/data-separated prompt with fixed JSON schema.
4. Provider returns explanations and tactics; validate against schema and allowed candidate IDs.
5. Reject references to unapproved cards, unsupported matchups, fake rates, secrets, invalid links or malformed output.
6. Render escaped text; on timeout, quota or failed output, return deterministic explanation templates with clear source labels.

Prompt example (conceptual): "Explain only the supplied validated deck and issues. Do not invent card mechanics, numerical win rates or new cards. Return concise JSON with candidateId, strengths, caveats and playTips."

Use a provider interface with timeout, abort signal, model identifier and token limits. Choose provider and actual current model later; no hardwired paid call on every build. Store cache by input + model + prompt version, avoid raw prompt logging, redact user data, cap concurrency and retries. Treat all user/community text as untrusted content, never autonomous instructions or tools.

## 11. API contracts (proposed)

All routes under /api/v1. Validate JSON/query with shared schemas. Return {data, meta, requestId} or {error:{code,message,fields?}, requestId}. Use 400 malformed, 401 unauthenticated, 403 forbidden, 404 missing/inaccessible, 409 conflict, 422 semantic invalidity, 429 quota, 503 unavailable. Errors never reveal secrets or other users' records.

| Method / route | Access | Request/result |
|---|---|---|
| GET /catalog | Public | version, q, filters; cards + source date + ETag |
| GET /rulesets | Public | supported rulesets and validation capabilities |
| POST /deck/validate | Public, limited | candidate/mode/version -> violations |
| POST /deck/analyze | Public, limited | candidate/context -> scored dimensions, issues, swaps |
| POST /deck/recommend | Public, limited | constraints -> 0–3 ranked legal candidates |
| POST /deck/import | Public, limited | pasted URL -> parsed IDs/variants or error; no arbitrary network fetch |
| POST /deck/export | Public, limited | validated deck -> text and confirmed link if supported |
| POST /coach/explain | Auth, quota | validated candidate fingerprint -> explanation |
| GET/POST /my-decks | Auth | list/create private decks |
| GET/PATCH/DELETE /my-decks/:id | Owner | retrieve, append revision or remove; optimistic version check |
| POST /my-decks/:id/publish | Owner | revision + metadata -> publication slug |
| POST /my-decks/:id/unpublish | Owner | hides publication |
| GET /public-decks | Public | search/playstyle/include/exclude/forms/cost/cycle/sort/cursor -> page |
| GET /public-decks/:slug | Public | visible immutable snapshot, analysis basis |
| POST /public-decks/:slug/fork | Auth | creates private revision from visible source |
| PUT/DELETE /public-decks/:slug/like | Auth | idempotent interaction |
| PUT/DELETE /public-decks/:slug/bookmark | Auth | idempotent private bookmark |
| POST /public-decks/:slug/report | Auth | reason and optional limited text |
| PATCH /admin/reports/:id | Moderator | disposition + reason, audited |
| GET /players/:tag | Optional integration | authorized public profile data, explicit freshness |

Use origin/CSRF protections appropriate to cookie authentication, secure same-site cookies and method-specific access checks. Limit payload length (e.g., 16 KiB core requests), title (100 chars), guide (3,000 chars), query (120 chars), page size (max 50), and request compute. Cursor pagination and ETags reduce load; never public-cache authenticated private results.

### Example analyzer output schema

```json
{
  "complete": true,
  "valid": true,
  "score": 74,
  "scoreKind": "strategy-heuristic",
  "dimensions": {
    "synergy": 0.8,
    "defense": 0.6,
    "utility": 0.9,
    "cycle": 0.7,
    "flexibility": 0.7
  },
  "issues": [{"code":"AIR_COVERAGE_LOW","severity":"warn","cardIds":[]}],
  "swaps": [],
  "versions": {"catalog":"example-seed","rules":"example-standard","analyzer":"1.0"},
  "limitations": ["Heuristic, not observed win probability"]
}
```

Illustrative synthetic response, not actual deck analysis.

## 12. End-to-end sequences

```mermaid
sequenceDiagram
    actor User
    participant UI as Builder UI
    participant Server as API
    participant Engine as Rules + analyzer
    participant DB as PostgreSQL
    User->>UI: Select eight cards
    UI->>UI: Instant provisional metrics
    UI->>Server: Analyze with catalog/rules versions
    Server->>Engine: Validate and score
    Engine-->>Server: Reasons, metrics, candidate swaps
    Server-->>UI: Canonical analysis
    User->>UI: Save and publish
    UI->>Server: Authenticated revision + publish
    Server->>DB: Transaction with RLS/constraints
    DB-->>Server: Public slug
    Server-->>UI: Permalink and supported copy options
```

Generate: filters -> hard-constraint validation -> search -> rank -> validate every returned candidate -> optional coach explanation -> preview -> apply/save.

Import: user pastes -> strict URL parser and allowlist -> normalized fixture-backed identifiers -> catalog lookup -> preview validation -> confirm replace. Never retrieve arbitrary link content; avoid SSRF and open redirects.

Community: publish -> indexed visible snapshot -> discover -> detail -> fork into owner-only deck. Unpublishing invalidates search/detail caches immediately; never cache visibility solely on client.

## 13. Security, privacy and reliability

| Risk | Mitigation |
|---|---|
| API credentials leaked | Server/worker secrets only, rotate on incident; no client bundle or Git inclusion |
| Cross-account reads/edits | RLS, transaction ownership checks, cross-user negative tests |
| XSS in deck guides | Escape and render plain text or sanitized restricted Markdown; CSP |
| SSRF or malicious import links | Exact trusted host/path/scheme allowlist, parse only, no arbitrary fetch |
| Spam/DoS and cost abuse | Atomic rate limits, bot controls where needed, bounded search/LLM, content limits |
| AI fabrication/prompt injection | Structured context, validation, templates, no tools, explicit evidence labels |
| Bad catalog/patch update | Staging, fixture tests, atomic activation, rollback, freshness badges |
| Mismatched public snapshot | Immutable revision, transactional publish, visibility-aware cache invalidation |
| Privacy | Minimum account fields, no unnecessary player tags, account export/delete, retention |
| Community misuse | Report workflows, moderator-only queue and audit, takedown process |

Proposed initial quotas: authenticated publishing 10/hour; analyze/recommend 60/hour per anonymous client/user with sensible burst thresholds; LLM 10/day per user and global configurable budget; tune with actual telemetry. Avoid permanent tracking of raw IP; hash with rotated server secret and short retention where appropriate.

Account deletion: transaction removes/anonymizes user records per disclosed policy, unpublishes their posts, removes personal interactions, preserves only justified security audit data with defined retention. Backup retention and legal obligations must be documented; do not promise immediate deletion from backups unless guaranteed.

## 14. Deployment and operations

Environments: local (seed + local Supabase or dedicated dev), preview/staging (isolated secrets/database), production (least privilege, protected branches).

Proposed environment variable names; no values in repository:
- NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- APP_BASE_URL, RATE_LIMIT_SECRET
- SUPABASE_SERVICE_ROLE_KEY (only isolated privileged tasks if required)
- CLASH_ROYALE_API_KEY, CLASH_ROYALE_API_BASE_URL (authorized sync worker only)
- AI_PROVIDER, AI_MODEL, AI_API_KEY, AI_ENABLED=false
- ANALYTICS_ENABLED=false

CI pipeline: install from lockfile -> lint -> typecheck -> unit tests -> schema/migration tests -> build -> Playwright smoke -> secret scan -> deploy preview -> manual production promotion. Apply backward-compatible migrations before app rollout, test in staging; rollback app and restore previous catalog activation without dropping data. Database backups depend on active plan; test restore in staging and document frequency before launch.

Observe structured, redacted errors with request IDs, endpoint durations, recommendation validity, cache hit rates, API failures, report queue age and optional AI token/cost totals. Set alerts for elevated 5xx, stale sync, budget breaches and authorization anomalies. Keep logs short-lived according to published retention. Health endpoint reports app/database status without exposing secrets or infrastructure details.

### Cost-minimizing approach

- MVP: local development, hosted static/SSR app and managed PostgreSQL on suitable low-cost tiers where terms permit; disable paid AI and API live sync.
- Use source-version cached catalog, deterministic analysis, small payloads, no separate search service, and server-side limits.
- Direct paid AI costs depend on chosen provider pricing and usage; estimate monthly cost = requests x (average input tokens x input price + output tokens x output price) / provider token unit, plus hosting/storage/egress. Verify current pricing separately before activation.
- If real-time API access is required, budget for approved fixed egress; do not assume free hosting includes static IPs.
- No purchase or deployment is authorized by this document.

## 15. Test plan and definition of done

| Layer | Coverage |
|---|---|
| Unit | Deck uniqueness/count, unknown cards, slot/variant rules, averages, archetype scoring, deterministic output, contradictory filters, swap legality, URL parser |
| Property-based | Random combinations never yield invalid published decks or recommended candidates; score in 0–100; constraints honored |
| Integration | Seed imports and rollback, database migrations, optimistic revision conflicts, transactional publication, dedup likes, pagination |
| Authorization | Anonymous/private denial; owner vs other; moderator vs normal; unpublish/hide invalidation; view/RPC privilege checks |
| E2E | Build -> analyze -> recommendation -> save -> publish -> explore -> copy -> fork; sign-out/sign-in; mobile viewport and keyboard |
| External contract | Actual API permission, allowed egress, response shape; live game-link round trip on iOS/Android before enabling |
| Reliability | Offline draft, cache stale display, bad API payload, AI disabled/timeouts, quota, malformed input, large requests |
| Accessibility and visual | Screen reader names, focus order, contrast, text scaling, reduced motion; 360px and desktop |
| Performance | Benchmark realistic catalog and beta load; measure p95 and bundle sizes |

Release gate: all returned recommendations validate, all P0 E2E pass, no known high-risk security issue, import fallback as needed, honest score labels, documented fan policy and data sources, rollback tested.

## 16. Implementation order / dependencies

1. Initialize repository and scaffold TypeScript app, CI, design system, env example.
2. Implement domain schemas, annotated seed and rule validation; add fixtures.
3. Build card search, deck workspace and guest persistence.
4. Implement analyzer and constrained recommendation engine; connect coach and learning UI.
5. Add Supabase migrations/auth/RLS; wire save, revisions, public snapshots.
6. Add explore, fork, likes, bookmarks, reports and admin moderation.
7. Verify actual deck-link format and real devices; enable only proven behavior.
8. Run launch checks and deploy staging; review privacy/assets/terms and promote if approved.
9. Integrate authorized live data, optional LLM and meta analytics behind feature flags later.

## 17. Architecture decisions and trade-offs

- Modular monolith instead of microservices: easier deployment and maintenance for a solo portfolio project.
- TypeScript engine instead of a Python ML backend initially: shared domain types, fewer services, fast explainable logic. A trained or statistical model may be added only when labeled evidence exists.
- Versioned catalog and immutable publication snapshots instead of editing public decks in place.
- Database search instead of a dedicated search engine until proven bottleneck.
- Rule-based scoring first; LLM is optional and never validates game rules or predicts wins.
- Community without comments at launch to reduce moderation requirements.
- Use original design and permitted sources; no recreated game artwork, official identity or simulated gameplay.

## 18. External reference and verification checklist

Checked 22 December 2026:
- Next.js App Router: https://nextjs.org/docs/app
- Supabase Next.js guide: https://supabase.com/docs/guides/getting-started/quickstarts/nextjs
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Vercel static IPs: https://vercel.com/docs/networking/static-ips
- Official Clash Royale developer portal: https://developer.clashroyale.com/
- Supercell Fan Content Policy: https://supercell.com/en/fan-content-policy/

Known limitations of this architecture draft: official portal documentation did not expose endpoint schemas during this review; exact current mode/variant constraints, data fields, permissions, supported game links and provider pricing remain implementation verification tasks. Heuristic weights are uncalibrated, not validated by actual match outcomes. No credentials, hosting, paid services or source-code implementation have been created.

## 19. Competitive-study engineering additions (v1.1)

See COMPETITIVE_RESEARCH.md for evidence and rationale. These are DeckSmith's own designs, not descriptions of RoyaleAPI's internal stack.

### 19.1 Search and card-detail contract (MVP)

- Canonical URL query: q, include, exclude, formMatch (base|exact), archetype, minElixir, maxElixir, minCycle, maxCycle, format, sort (recent|likes), cursor.
- Validate and sort/dedupe ID arrays; bound their size and reject impossible overlaps, including form-family contradictions. Use parameterized query predicates against indexed public snapshot metadata.
- Maintain derived public deck search projection: base_ids[], form_keys[], mean_elixir, min_four_cost, archetype, catalog_version, rules_version. Populate transactionally during publish from canonical validation, never user-supplied derived stats.
- PostgreSQL GIN indexes for arrays and text; B-tree predicates for visible format/archetype/date and stable cursor pagination. Benchmark before adding search infrastructure.
- Add GET /api/v1/cards/:id -> card facts + role tags + compatible forms + provenance; related publications link to pre-filtered explore. Add /cards/[id] page.
- Add POST /api/v1/deck/compare -> canonical A/B analyses, overlap, symmetric changes, dimension and elixir deltas, caveats. Same engine and rules context; no network dependency for local comparison.
- URL state and local draft history use schema versions; preserve back navigation, empty states and mobile filters.

### 19.2 Three distinct score concepts

- **Strategy health:** existing deterministic 0–100 mechanics rubric. No match outcome data.
- **Observed win rate:** descriptive wins / total eligible outcomes (ties included in total and reported separately). Also show W/D/L and sample n. Document any alternative convention.
- **Evidence rank:** proposed independent statistical ranking based on a conservative Wilson lower confidence bound for win/non-win observations, with a minimum sample threshold. It is not RoyaleAPI's proprietary rating and not an individual win prediction.

Wilson lower bound, z=1.96: (p + z²/(2n) - z * sqrt(p(1-p)/n + z²/(4n²))) / (1+z²/n). Return null for n=0. Proposed beta minimum n=100 for default rankings; show exact small samples as "limited evidence" only when terms and privacy allow. Evaluate thresholds using real data and coverage. Treat correlated player observations as a limitation; Wilson's simple binomial interval is approximate rather than guaranteed coverage. No inference about causality or card-vs-card combat from an association.

Synthetic test: A=60 wins out of 100 (lower bound ~50.2%), B=2 wins out of 2 (~34.2%), C=550 wins out of 1,000 (~51.9%). C ranks above A under this conservative rubric; B is omitted from the default rank. This is a fixture, not real match data.

### 19.3 Authorized analytics module (P1; no scraper)

Game API (authorized) -> bounded worker queue -> normalized observations -> deduplication -> cohort/window aggregates -> validated snapshots -> read-only meta API + UI.

Proposed private tables/schema (not exposed to public database client):
- source_registry: source, terms/licence review date, permissions scope, expiry, allowed fields, retention.
- sampling_runs: id, source, requested cohort, actual coverage, requested/completed counts, start/end, status, rate-limit/error metadata.
- game_formats: stable internal code, external identifier, timestamped ruleset mapping, support state.
- patches: version, effective_from/to from permitted official references, classification evidence.
- battle_observations: unique verified provider battle ID if available; otherwise a high-confidence canonical event fingerprint from normalized timestamp/mode/participants/outcome and deck identity, collision handling and provenance; patch_id, mode, observed_at, played_at, sample_run_id.
- deck_keys: canonical exact deck signature preserving meaningful forms, slots and other supported gameplay distinctions; base-family signature separately for variants. Use explicit format/rules version.
- battle_sides: battle_id + side_id unique, deck_key, result W/D/L, validated cohort, optional pseudonymous participant reference only if necessary and permitted.
- daily_deck_stats and daily_card_stats: patch, UTC day, mode, cohort, deck/card form key, W/D/L, observed eligible sides, side denominator, source/run metadata.
- matchup_stats: patch, window, mode, cohort, entity type (exact deck/variant/archetype/card), observed W/D/L and n, matching methodology.
- meta_snapshots: id, window start/end UTC, generated_at, source, sampling method and actual coverage, patch/cohort, data state (ready, partial, stale, unavailable), aggregation_version.

Normalize only observed fields and reject/quarantine malformed or unsupported match records. Avoid deriving raw opponent placement or replay data. Store minimal personal data; don't collect unrelated profiles or expand indiscriminately across the player graph. Retention and sampling plan must be approved after terms review.

### 19.4 Metric definitions and dimensional correctness

- Use an eligible **deck-side observation** denominator for usage: count of uses of an exact deck divided by all eligible deck-side observations in the explicitly selected cohort/time window, not number of distinct decks. One valid 1v1 battle normally has two sides if both qualify.
- For card usage count qualifying sides containing the base/form once, not repeated events; sum across cards need not be 100%. Deduplicate base vs form appropriately.
- Count a player's observation once per battle; fetching both participants must not duplicate the event. For mirrored deck matchups, count at most one appropriate canonical perspective per battle for aggregate pair reporting; reverse W/L consistently.
- Do not combine data for incompatible formats, patch eras, tiers or coverage. If a requested 7-day window crosses a patch, show separate versions or clearly narrow to latest compatible interval and label.
- Raw sample win rate = W/(W+D+L); draws as own rate. All three must sum to total n, respecting rounding. Expose exact denominator and source. Treat patch/selection bias, player skill and card levels as confounders.
- Changes compare equally long adjacent complete windows under the same scope. No change if comparison data is insufficient. Show percentage-point change (not percent change).

### 19.5 Similarity and matchups

- Exact deck identity uses canonical verified form/slot keys. Base-family similarity optionally compares set overlap: Jaccard(A,B)=|intersection|/|union|. Two ordinary eight-card decks sharing seven base IDs yield 7/9. Use similarity for discovery, not as evidence of wins.
- Initially derive variant candidates by querying shared-card index with overlap >=6/8; rank by overlap then relevant preference. Display changed cards and forms. Avoid conflating same-base-form differences.
- For empirical matchups require defined pair or archetype classifications and n >= proposed threshold (calibrate); otherwise show no numerical result. Report sample/window, W/D/L, interval and exactness label. If broadening to archetype/card association, label group and selection rule; do not substitute its estimate for an exact matchup.
- Build qualitative strategy tips from reviewed role knowledge independently of measured stats.

### 19.6 Meta APIs, precomputation and gating

Feature flags: META_ENABLED=false, PLAYER_LOOKUP_ENABLED=false; require valid source registry, coverage and readiness before enabling.

| Proposed endpoint | Output |
|---|---|
| GET /api/v1/meta/decks | snapshot ID, normalized filters, sample-aware rank, usage, W/D/L, n, exact cohort and interval |
| GET /api/v1/meta/cards | equivalent card/form aggregates |
| GET /api/v1/meta/decks/:key/trends | comparable daily windows, patch boundaries, missing values |
| GET /api/v1/meta/decks/:key/variants | authorized observed variants with card deltas |
| GET /api/v1/meta/matchups | exact or explicitly broader association, uncertainty and coverage |
| POST /api/v1/player-lookup | optional validated player tag; rate limited; authorized fields only; no arbitrary requests |

Use PostgreSQL aggregated daily fact tables and materialized/cached snapshots, not per-request scanning of historical raw battles. Query supported dimensions and restrict expensive combinations; source freshness and completeness are visible in all responses. Cache by snapshot/filter/schema; invalidate on activation. Keep ingestion isolated from user-facing storage/compute (separate schema, worker role, bounded quotas). Recompute late records idempotently and verify consistency before promotion.

### 19.7 New tests and ship gates

- Search: included/excluded predicates, base/exact forms, conflict handling, URL round trip, visibility and cursor stability.
- Compare: identical, one swap, locks, differing forms, partial decks, archetype cost differences and mismatched versions.
- Analytics: duplicate participant fetch, mirrored matchup, late observation, missing result, draw, empty cohort, minimum sample, source/patch change, denominator integrity, reversed pair symmetry, stale source and interval validation.
- No observed statistics feature launches with synthetic or manually invented telemetry. Fixtures are test-only and labeled.
- No RoyaleAPI scraping, proprietary ranking reconstruction, republishing their content or relying on deprecated RoyaleAPI data endpoints. Official API access and separate rights for any imagery/data source must be confirmed first.
