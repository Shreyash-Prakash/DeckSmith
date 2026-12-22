# DeckSmith — Product Requirements Document

**Status:** Proposed v1.1 • 22 December 2026  
**Product:** Independent Clash Royale deck-planning and community guide website  
**Audience:** Players, developers, designers and testers  
**Product owner:** Shreyash Prakash (proposed)

## 1. Product vision

Help players build and understand better decks, not just copy popular ones. DeckSmith combines an interactive deck builder, explainable strategy analysis, preference-aware recommendations and a community deck library.

**Positioning:** Build smarter. Battle better.

Unlike a list of decks, DeckSmith explains trade-offs: what the deck does well, what it struggles against, which cards can be replaced, and how to play the resulting deck.

DeckSmith is a companion website, not a game, battle simulator, official service, account controller or automated gameplay tool.

## 2. Problem and goals

| Problem | Product outcome |
|---|---|
| Players do not know how to construct a balanced deck | Guided builder teaches card roles and selection |
| Players copy decks without understanding their strengths | Explainable analysis and tactical guide |
| Generic recommendations ignore preferred playstyle or availability | Personalized, legal deck candidates |
| Useful decks are difficult to discover and share | Searchable, versioned community posts |
| Meta and balance patches change over time | Visible source dates and versioned card/rules data |

Validation targets (proposed initial beta targets, not actual measurements):
- At least 90% of usability-test participants can create, analyze and export a deck unaided within 3 minutes.
- At least 90% of generated results pass all deck constraints in automated tests; production release requires 100% validation of returned decks.
- At least 70% of beta users who rate a recommendation mark it helpful.
- At least 30% of users completing analysis save, copy, or share a deck.
- Analyze and generate locally scored decks in under 2 seconds at p95 under a defined test workload, excluding optional external AI.

## 3. Players and user stories

- **Beginner:** I want guidance on win conditions, damage coverage, spells and average elixir so I can learn to build decks.
- **Ladder player:** I want to import my current deck and discover weak matchups or lower-cost alternatives.
- **Aggressive / cycle player:** I want recommendations that maintain pressure and suit my playstyle.
- **Control / bait / beatdown player:** I want candidates that fit my strategy, without losing my preferred core cards.
- **Community creator:** I want to publish a deck, with my guide and attribution, so other players can discover and copy it.
- **Moderator:** I want to handle reports and remove abusive or misleading posts.

## 4. Scope and priorities

| Capability | Priority | Release |
|---|---|---|
| Searchable card catalog; roles, cost, rarity/type where applicable | P0 | MVP |
| Interactive eight-card deck builder and manual edits | P0 | MVP |
| Rules-based strategy score, weaknesses and swap suggestions | P0 | MVP |
| Preference-aware deck generator with locked cards | P0 | MVP |
| Copy deck, export text, import supported game deck links | P0 | MVP |
| Optional accounts, private saves, publish/unpublish, discover & fork | P0 | MVP |
| Public deck permalinks, likes/bookmarks, report | P0 | MVP |
| Beginner's guided deck selection | P0 | MVP |
| LLM explanation and conversational coach | P1 | Beta extension |
| Player-tag lookup and public battle-data insights | P1 | After API validation |
| Patch-aware meta snapshots / matchup statistics | P1 | After licensed data validation |
| Side-by-side deck comparison; card detail pages; include/exclude discovery filters | P0 | MVP |
| Collections, multi-deck planning, comments, follows and verified achievements | P2 | Later, moderation dependent |

Out of scope: gameplay bots, win guarantees, paid features built on Supercell assets without approval, game account credentials, speculative win-rate estimates, unauthorized scraping, real-time gameplay integration, and native mobile apps.

## 5. Information architecture

| Route | Purpose |
|---|---|
| / | Brief value proposition, start building, discover decks |
| /builder | Card library, deck slots, summary and analysis |
| /coach | Choose a strategy and constraints; generate candidate decks |
| /explore | Browse community decks, search, filter, sort |
| /decks/[slug] | Published deck snapshot, guide, cards, source date, copy/fork |
| /my-decks | Private drafts, favorites, published decks |
| /learn | Guided selection lessons and glossary |
| /cards/[id] | Card mechanics, roles, permitted forms and related community decks |
| /compare | Compare two valid decks and see shared cards and trade-offs |
| /meta | Observed card/deck statistics (feature flagged, only when real data is available) |
| /profile/[handle] | Public authored decks |
| /settings | Account, privacy and deletion |
| /admin/reports | Restricted moderation queue |

Primary navigation: Build, AI Coach, Explore, Learn, My Decks. Mobile navigation must be compact and accessible.

## 6. Functional requirements and acceptance criteria

### FR-01 Card catalog (P0)

- Search by name, filter by elixir, role, type, rarity and availability where metadata exists.
- Provide distinct tags for win condition, air-targeting, splash, swarm, tank, anti-tank, spell, building and utility. A card may have multiple roles.
- Display patch/data date. Unknown attributes are labeled unknown; not fabricated.
- **Accept:** A valid search returns matching cards; filters combine; clearing restores all cards; IDs are stable across versioned catalog updates; unavailable cards cannot be selected for invalid modes.

### FR-02 Deck builder (P0)

- Eight distinct base-card slots for the initial standard battle ruleset. Add/remove/replace without drag-and-drop being mandatory.
- Show live elixir average, role coverage and selection count; permit incomplete drafts but not game-link export or publishing until valid.
- Handle mode-specific constraints, special card variants and slot eligibility through a versioned ruleset; do not invent current constraints.
- Support locks, reset with confirmation, and undo for the last edit.
- Keep draft locally for guests; signed-in users may save it.
- **Accept:** Duplicate or ninth card is rejected with a helpful message; changing one card immediately updates calculated metrics; clearing/reloading preserves expected state; keyboard operation works.

### FR-03 Deck analyzer (P0)

- Compute an explainable 0–100 strategy health score from versioned role coverage, coherence, defense, cycle and flexibility heuristics.
- Present each dimension separately, strengths, weaknesses, key matchups by archetype, and up to 3 swaps with predicted score deltas, lost/gained roles and trade-offs.
- Show deck type estimate and confidence; do not label heuristic scores as win probability.
- No absolute "perfect deck"; identify limitations and when a weakness is intentional for an archetype.
- **Accept:** Same inputs + data versions yield identical scores; incomplete decks get provisional guidance, not a final score; results are traceable to specific cards and rules; suggested swaps retain legality.

### FR-04 Recommendation coach (P0, optional LLM P1)

1. Choose playstyle (aggressive/cycle, control, beatdown, bait, balanced, or no preference).
2. Set available/unlocked cards, optionally card levels and preferred elixir range.
3. Lock must-have cards; optionally select excluded cards.
4. Generate up to 3 distinct candidates with score, role coverage and play tips.
5. Compare, edit or save any candidate.

For a player near 7,000 trophies who likes fast pressure, the coach may suggest a low-to-mid-cost pressure-focused search rather than hardcoding a single deck.

- **Accept:** Locked cards remain; exclusions are absent; all cards belong to permitted pool; impossible inputs return clear explanations; candidates are ranked by declared objective and diversity; empty/insufficient candidate sets never yield invalid decks.
- LLM enhancement must be optional, constrained to validated data and transparent when unavailable. Rule-based recommendations are clearly labeled when no generative model ran.

### FR-05 Import / export / copy (P0)

- Paste an officially supported Clash Royale deck-share URL or an internal DeckSmith link; parse locally/server-side without fetching arbitrary user URLs.
- Validate host, path and card IDs, mode and recognized variants. Display unknown/unsupported fields instead of silently losing them.
- Export card names and a readable text list; copy using browser clipboard or selectable fallback.
- Offer an "Open in Clash Royale" button only for game-supported URI formats confirmed on mobile devices; include text fallback.
- **Accept:** Supported valid links round-trip; malformed/unknown/duplicate IDs produce clear feedback; mobile open-in-game tested on Android/iOS; desktop user can still copy/share text.

### FR-06 Accounts and deck ownership (P0)

- Anonymous users can build and analyze. Sign-in via email magic link or Google (after configuration).
- Signed-in users have private drafts, favorites, publish/unpublish and delete controls.
- Sign-in must not imply access to a Supercell account; never request in-game passwords.
- **Accept:** Guests are asked to sign in only when server persistence is required; users cannot access others' private decks; state persists across sessions; deletion and export flows work.

### FR-07 Publishing and community (P0)

- Publish a valid deck with title, description, optional play guide and playstyle.
- Publish an immutable deck revision; future edits create a new revision and require explicit republication.
- Public page gives author attribution, card list, analytics basis/date, guide, copy and fork.
- Explore supports text search, playstyle, elixir range, theoretical cycle cost, included and excluded cards, exact or any known form, plus recent/community engagement sorting and pagination. URL query parameters preserve filters for bookmarking and sharing.
- One like per signed-in user; bookmarks private. Popularity uses real interactions, not fabricated counts.
- Fork creates a separate private copy and records source revision, where public attribution remains permissible.
- **Accept:** Private posts never appear in search; public snapshot is stable while a draft changes; unpublishing hides it from public access; duplicate likes are prevented; fork does not mutate source.

### FR-08 Moderation and safety (P0)

- Enforce reasonable content limits, escape user text, reject unsafe markup, rate-limit publishing and reporting.
- Report inappropriate, deceptive or spam content; moderators can hide or restore posts with reason and audited action.
- No direct messages, comments or free-form public AI output in MVP.
- **Accept:** Reports can be submitted without exposing reporter identity publicly; only authorized moderators can act; hidden content is not queryable using a saved URL.

### FR-09 Learning (P0)

- Interactive checklist for choosing win condition, support, defensive coverage, spells and cycle; explain archetype-specific exceptions.
- Recruit playstyle and availability preferences rather than implying a trophy range determines a unique optimal deck.
- **Accept:** Each lesson has a practical next action into the builder and glossary definitions are accessible.

### FR-10 Live data and meta (P1)

- Optional player-tag lookup with clear consent and last-update date; import available public card data where validated by API contract.
- Sampled aggregate matchups only when source, game mode, dates, population and sample size are recorded; hide thin or stale samples.
- Player tag is public lookup input, not ownership proof. No assertion of account ownership without a supported verification method.
- **Accept:** Source errors degrade gracefully; records show observation windows, sample limits and patch versions; unavailable live data is never replaced with fictitious rates.

## 7. Design direction

Original arena-inspired dual-theme interface: dark mode is the first-visit default with colorful navy/royal-blue panels, gold primary actions, violet elixir accents and vivid card graphics. Optional light mode uses an icy sky-blue canvas and white panels. A visible theme switch remembers the user preference locally; both themes maintain readable contrast. Use an original forge-inspired DeckSmith mark; no copied game UI, logos or recreated game artwork.

- Desktop: card catalog and deck workspace side by side; results below or as a visible side panel.
- Mobile: deck summary & slots first, card search below, sticky primary action with safe-area handling.
- Accessible button labels, visible focus, keyboard support, reduced motion, text alternatives, sufficient contrast and touch-friendly controls.
- States: loading, empty, partial deck, invalid deck, offline/cache, no matches, authorization, retry, and stale data.
- Keep data clearly distinguished from recommendations.

## 8. Non-functional and operational requirements

- Responsive at 360px through wide desktop, modern browsers; test key flows against WCAG 2.2 AA goals.
- Core experience usable on modest hardware and network; lazy-load image assets and public pages.
- p95 target: <2s for cached catalog/heuristic analysis under beta load; external AI explicitly timed out.
- Initial availability target 99% excluding third-party outages, measured monthly; no unsupported SLA claims.
- Server-side secrets, least privilege, rate limits, input validation, SQL constraints and ownership policies.
- Minimize personal data; provide account deletion, public moderation policy, privacy notice and retention schedule.
- Baseline automated unit, integration, security/authorization and browser E2E tests; CI blocks merges if failed.
- Version the analyzer and catalog, retain release notes, and provide incident rollback guidance.

## 9. Success metrics and analytics

Track anonymized/consented events where appropriate: builder_open, deck_complete, analysis_success, recommendation_generated, recommendation_applied, copy_clicked, publish_success, fork_success, report_submitted, feedback_submitted, and errors.
Never send deck author PII, account passwords, full tokens or secrets to analytics. Measure completion, helpfulness, load latency, errors, report response time and costs. A click is not proof that in-game import succeeded.

## 10. Roadmap

| Milestone | Deliverables | Indicative effort |
|---|---|---|
| 0. Foundation | Confirm supported modes, curated seed, policy, project scaffold | 2–4 days |
| 1. Builder | Card catalog, responsive builder, validated local drafts | 4–7 days |
| 2. Intelligence | Analysis, candidate search, recommendations, coach/learn | 5–8 days |
| 3. Community | Auth, persistence, publish/discover, likes/bookmarks, reports | 5–9 days |
| 4. Launch | E2E/authorization, accessibility, mobile import tests, deployment | 4–7 days |
| 5. Extensions | LLM, player API, measured meta, compare, engagement | Iterative |

These are estimates for a small project, not delivery promises; official API integration depends on credentials and formats being tested.

## 11. Release gates

- All P0 acceptance criteria pass; valid published decks always contain permitted distinct cards.
- Ownership and moderator authorization tests pass; no secrets in client or git.
- Real-device link tests pass, or unverified in-game link functionality is disabled with text fallback.
- Data version/freshness and heuristic disclaimer visible.
- No fake community stats; starter sample decks clearly identified as editorial examples.
- Public site includes privacy, reporting, and unofficial fan-site notice; review asset permissions and API terms.
- Operational backups, error monitoring and rollback documented.

## 12. Policy and open decisions

DeckSmith is a non-official fan guide. Use original branding and a verified permitted asset source or original generic placeholders. Supercell's fan policy restricts fee-based fan content without permission, misleading affiliation, game trademarks in domains, and other uses. Consider only permitted ads, donations or coaching if monetizing later, after reviewing all applicable conditions.

Display a legible notice linking to the policy: DeckSmith is unofficial and is not endorsed by Supercell.

### Decisions needing later confirmation

- Public beta domain and launch date.
- Whether to enable a paid LLM provider after the free rules-based engine proves useful.
- Exact supported standard battle mode, variant rules and import URI format at implementation time.
- Source and permission for card imagery and current card metadata.
- Email/Google sign-in configuration, data retention and report response policy.
- Whether to integrate external community statistics with permission.

References, reviewed 22 December 2026:
- Supercell Fan Content Policy: https://supercell.com/en/fan-content-policy/
- Official developer portal: https://developer.clashroyale.com/
- Companion engineering document: TECHNICAL_ARCHITECTURE.md

## 13. Competitive research integration (v1.1)

This section adds requirements based on the public RoyaleAPI product study in COMPETITIVE_RESEARCH.md. It does not authorize reuse of RoyaleAPI materials or data.

### FR-11 Discovery filters and saved views (P0)

- Separate **Community** (published deck posts) from **Meta** (observed battle aggregates; P1, gated). Never confuse community likes/copies with in-game usage or wins.
- Start discovery from a chosen win condition, archetype or game mode where catalog/rules metadata supports it.
- Card inclusion and exclusion apply concurrently; users can explicitly choose any supported form or a specified card form.
- Advanced filters: average elixir, theoretical four-card cycle, supported format, variant count where verified. Hide unavailable fields instead of offering broken filters.
- Preserve meaningful query state in the URL, display active filter chips, allow individual reset/clear all, and handle no results with suggestions to relax constraints.
- A result summarizes cards, average/cycle, archetype, source label, reason to consider it and actions: preview, compare, edit/fork, copy.
- **Accept:** Same URL restores filters; inclusion/exclusion conflicts are rejected; returning from a detail preserves the previous search; results remain usable on mobile and keyboard; community-only data never appears as match telemetry.

### FR-12 Card intelligence (P0)

- Search by card name, roles, rarity, cost and supported form; open a dedicated detail view.
- Explain what the card contributes to a deck; list related community decks and curated strategic combinations from the versioned knowledge base.
- Link from analyzer issue evidence directly to card detail and from card details into a pre-filtered discovery result.
- **Accept:** Exact form and base-family membership are distinct; unknown mechanics are labeled; no unverified stat values are displayed; deep links work.

### FR-13 Compare and repair (P0)

- Compare up to two decks with aligned eight-card views, shared/changed cards, elixir delta, theoretical cycle delta, five analysis dimensions, detected issues and explanations.
- A suggested swap can be previewed as a comparison before the user applies it. Undo returns the prior draft.
- Label strategy rubric scores as heuristic. Any measured stats appear separately and only if cohorts, time windows and patch versions are compatible.
- **Accept:** Comparing a deck to itself produces no changes; incompatible data is not silently compared; apply preserves locks and legality; failed validation does not alter draft.

### FR-14 Evidence-backed meta insights (P1, gated)

- Users can select date window (1/3/7 days initially), supported mode and validated skill/trophy cohort. Show exact interval, patch, observation count, source and coverage.
- Deck/card performance offers observed usage, wins/draws/losses and sample-aware ranking, not a player's predicted win probability.
- Add recent usage/performance trend lines only for equivalent observation windows and sufficient samples. Mark balance changes; never merge incompatible patches without explicit grouping.
- Provide deck variants discovered by base/form overlap and show exact differences; distinguish variant similarity from actual matchup data.
- Matchup detail stages: qualitative counterplay in MVP; measured exact deck vs deck, then broader archetype/card associations when enough authorized observations exist. Distinguish exact from approximate groups; report uncertainty and selection bias.
- **Accept:** No metric if denominator/source is missing; low samples do not top default rankings; aged/incomplete data carries an explicit notice; no-data status is genuine and not filled with invented numbers.

### FR-15 Player personalization (P1, gated)

- Optional tag lookup only through authorized game API; show retrieved timestamp, available levels and current deck if supported.
- Allow manual collection/level entry as a complete fallback, including level threshold, core locks, excluded cards and optional upgraded forms.
- Player tag lookup is separate from DeckSmith account ownership and cannot prove identity. A player may remove linked preferences/data.
- Battle history, if supported and permitted, can show observed recent results plus educational analysis; do not claim full historical coverage or replay access.
- **Accept:** User controls whether lookup data is saved; stale or partial profiles are labeled; manual flow requires no game or AI account.

### FR-16 Collections and advanced formats (P2)

- Group private decks into named collections; optional explicitly published snapshots and read-only unlisted sharing later.
- Plan a multi-deck lineup with cross-deck uniqueness only for verified formats; validate exactly the appropriate format, not an assumed universal duel/war rule.
- Preserve authorship and permission; unlisted shares must not be advertised as private or guaranteed secret.
- Add patch notes sourced from official releases or original commentary, not copied articles. Tournament, clan management and esports leaderboards remain out of MVP.

### Updated product differentiators

1. Guest-first builder and analysis with no login requirement.
2. Every suggestion has a reason, trade-off, and optional one-click reversible repair.
3. Collection-aware recommendations: what works with your cards, not just what is popular.
4. Transparent contextual evidence and uncertainty, rather than a single universal ranking.
5. Public user-authored deck guides with fork lineage and moderation.
6. Original Forge Workspace: build, diagnose, compare, improve, then share.

Release sequencing: implement filters and compare directly alongside builder/coach; add community cards/details and public snapshots before live stats. Meta and profile modules remain disabled until data permissions, quality and cost are confirmed.
