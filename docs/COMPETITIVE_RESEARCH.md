# DeckSmith — RoyaleAPI Competitive Research

**Research date:** 22 December 2026  
**Decision:** Learn from publicly observable product patterns; design DeckSmith as an independent, coaching-first platform.

## 1. Research boundary

Reviewed RoyaleAPI's public home, deck search, card rankings, deck builder login, discovery links, public player/clan entry pages, strategy and balance update entry points, and help/blog/developer documentation. Some live deep links (player profile, specific deck statistics, filtered views) were unavailable in the research tool, and the builder requires authentication. Documented historical features are identified separately; their current private workflow has not been tested. No account was created, no restricted content was accessed, no datasets were collected, and no internal code or architecture was inspected.

Do not use this document as authorization to scrape, reproduce, redistribute or embed their content or to use proprietary statistics, card imagery, text, or branding. Their old public analytics API closed in 2020. Build using the official game developer API where authorized, our own derived data, curated knowledge and original user contributions.

## 2. Product model

RoyaleAPI organizes its public discovery experience around decks, cards, player/clan lookup, and game updates. Players can move from a broad question (what is good in a particular mode?) toward narrower card and deck queries, then drill into a selected result. This is a useful product pattern because a deck is a reusable entity that connects mechanics, authors/players, performance evidence, related decks, and guides.

DeckSmith's corresponding loop will be **discover -> build -> diagnose -> compare -> improve -> share**. A player should have an immediate useful action before account signup. The website should emphasize why a deck fits the player, not attempt to duplicate an established analytics website.

## 3. Functional benchmark

| Area | RoyaleAPI observation | Product lesson for DeckSmith | Priority |
|---|---|---|---|
| Homepage | Card-based and mode-based starting points; player/tag entry; current content | Provide obvious entry into builder, coach, discovery and selected win-condition/format shortcuts | P0 |
| Deck search | Multiple filters, including mode, time range, usage/performance, cards, cost and cycle | URL-persisted filters, included/excluded cards, exact/base forms, cost/cycle, clear active-state UI | P0 community; P1 observed analytics |
| Deck results | Metrics, counts and links to related variants, stats and players | Compact summaries that lead directly to compare, analyze, fork and copy; separate telemetry from community engagement | P0 |
| Card rankings | Usage, wins, changes and forms across modes/windows | Searchable individual card details first; performance/trends when we have sufficient authorized observations | P0/P1 |
| Ranking | Its documentation explains popularity-performance trade-offs and small-sample issues | Independent conservative rank; visible denominators; no copying proprietary rating | P1 |
| Variant exploration | Search for decks containing a selected set of cards, with form-aware options | Show related decks, shared core, changed slots, cost difference and recommendation trade-offs | P1, with P0 two-deck comparison |
| Player personalization | Public how-to describes searching for decks by card levels | Optional authorized tag import and manual card collection/level input | P0 manual; P1 API |
| Builder and collections | Public builder requires login; historical documentation describes saved collections, autosave and sharing snapshots | Guest local autosave, account-based private persistence, immutable publishing, compare/repair | P0; collections P2 |
| Matchups | Published feature descriptions discuss exact and broader matching plus sample-reliability indicators | Qualitative counterplay immediately; evidence-backed exact and separate broader group associations later | P0 qualitative/P1 stats |
| Educational content | Strategy and balance-related entry points and guide links | Our own role-based lessons, evidence-linked suggestions, official patch provenance and original notes | P0/P1 |
| Clans, competitions, leaderboards | Public entry points support larger competitive ecosystem | Defer unless core workflows and data sources are established; avoid scope expansion | P2 |

## 4. Design principles, not a visual copy

- Keep the initial interface focused on a deck task, not a large analytics dashboard or unrelated game news.
- Our original workspace defaults to a colorful navy and royal-blue dark mode; a visible switch enables a bright sky-blue canvas and white panels. Both themes preserve golden actions, violet elixir accents, vibrant card motifs, accessible controls and independent branding.
- Show a compact selected deck workspace with available card collection and evidence-based explanation panels; on narrow screens prioritize deck slots and primary actions.
- Guide novices with role labels (win conditions, support, anti-air, spell/utility) and immediate repair tips; advanced controls appear on demand.
- Route card, deck and comparison pages with stable deep links and preserve explorer filter state.
- Make copy/open-in-game, fork, compare and analyze primary contextual actions where supported.
- Never show invented popularity widgets, fake community posts presented as real people, placeholder player data as facts, or fabricated rates.
- Use an explicit empty state for missing meta data and provide a working builder/coach alternative.

## 5. User workflow proposals

### A. Find a suitable deck
Choose playstyle or win condition -> open prefiltered discovery -> include core cards/exclude unwanted cards -> check average cost, four-card theoretical cycle and supported forms -> inspect candidates -> compare two -> fork into builder -> copy or save.

### B. Repair my deck
Paste a supported link or select eight cards -> calculate mechanics/rubric -> identify weakness with supporting cards -> inspect ranked legal swaps -> compare before/after role, cost and score deltas -> apply or undo -> save/share.

### C. Learn from observed data (only when available)
Choose mode and observation window -> view sample-aware results with actual n and scope -> inspect exact/related matchups without conflating them -> review caveat and role-based strategy -> send candidate to coach and builder.

### D. Work with my collection
Select manual availability or optional authorized player-tag lookup -> specify minimum acceptable level and supported forms -> lock core cards -> exclude unavailable options -> generate legal candidates -> preview tactics and comparison.

### E. Publish, copy and iterate
Save draft -> publish a snapshot with original guide -> receive stable URL -> community user discovers it -> copies or forks privately -> edits -> may publish their own attributed edition. Editors never silently alter already-shared snapshots.

## 6. What we should not try to reproduce

- The brand, page layouts, artwork, text, deck naming catalog, actual website data or source code.
- Proprietary ranking formula or underlying database; public descriptions explain concepts but do not provide an implementation.
- Broad player/clan/leaderboard indexing, tournament management, replays, and real-time esports analytics in the first release.
- Their operational scale: this benchmark does not establish how their internal system is implemented, exact data acquisition arrangement, coverage or present throughput.
- Game-wide win rates sourced from a small volunteer sample without a visible caveat.
- Reliance on discontinued third-party API endpoints; authorized official API availability and fields require live contract tests.

## 7. How DeckSmith will differ

| User question | DeckSmith response |
|---|---|
| Why is my deck weak? | Explain component scores, missing coverage and archetype-specific exceptions. |
| Which one card should I change? | Evaluate legal swaps and display both improvements and lost roles. |
| Can I use cards I already have? | Filter candidates using manual or authorized collection data. |
| Is this deck likely strong right now? | Show real scoped observations if available; otherwise clearly state no observed evidence and use strategy guidance only. |
| Why choose one candidate over another? | Side-by-side comparison with compatible metrics, strengths and trade-offs. |
| How should I learn this deck? | Short original practice guidance, opening considerations, defensive responsibilities and known uncertainties. |
| Can my deck help other players? | Publish a guide, share a permalink and see community engagement; other players can fork with attribution. |

## 8. Build backlog after research

| Gate | Build items | Done when |
|---|---|---|
| A: deck foundations | Catalog, roles, forms/rules version, builder, local draft, search chips | Known card data, valid selection, duplicate and form validation, mobile usability |
| B: explainability | Score dimensions, issues, locks, swap previews, compare, constrained generator | Stable results, valid candidates, meaningful measured/heuristic separation |
| C: community discovery | Search with include/exclude/cost/cycle/form; card pages, profiles, immutable publish/fork | URL restoration, privacy, useful filtering and authentic community counts |
| D: authorized data readiness | Confirm API rights, response shape, formats, fixed egress, ingest quality and cost | No secret leakage; tested deduplication, provenance, adequate source sample and freshness |
| E: observed meta beta | Pre-aggregated deck/card metrics, ranked views, trend and matchup groups | Minimum sample, denominator checks, compatibility, uncaptured-data and stale states |
| F: enhancements | Optional LLM coach, collections, verified multi-deck planning | Product evidence justifies added cost/complexity |

The MVP remains intentionally independent of third-party analytics/LLM availability. See the updated PRODUCT_REQUIREMENTS.md FR-11 through FR-16 and TECHNICAL_ARCHITECTURE.md section 19 for implementation details.

## 9. Evidence and confidence

Public pages inspected:
- https://royaleapi.com/ — navigation, entry points and lookup.
- https://royaleapi.com/decks/popular — search/filter dimensions and match counts.
- https://royaleapi.com/cards/popular — card statistics and forms.
- https://royaleapi.com/deck-builder — redirects to login.
- https://royaleapi.com/players and https://royaleapi.com/clans — public directory entry points, depth limited.
- https://royaleapi.com/strategy — strategy section entry point.
- https://royaleapi.com/about — product purpose and history.

Public feature and methodology documentation (historical announcements where dated; ongoing details may differ):
- https://help.royaleapi.com/en/faq_deck_search.html — candidate pre-selection, rating and filtered denominators.
- https://royaleapi.com/blog/rating?lang=en — rationale for sample-aware ranking.
- https://help.royaleapi.com/en/howto_deck_search_player_card_levels.html — card-level filtering workflow.
- https://royaleapi.com/blog/deck-builder?lang=en — collections, autosave, snapshot sharing and multi-deck concept (2021).
- https://royaleapi.com/blog/matchup?lang=fr — documented exact/approximate matchups (2019).
- https://royaleapi.com/blog/card-matchup?lang=en — documented card/deck association reports and sample sizes (2022).
- https://docs.royaleapi.com/ — explicitly archived public developer API; links official developer resources.
- https://royaleapi.com/blog/sunset-api?lang=en — 2020 API closure and costs.
- https://royaleapi.com/tos?lang=en — terms restricting copying/republication and redistribution.
- https://discuss.royaleapi.com/t/question-about-using-battle-replay-data-for-a-personal-machine-learning-project/49696 — documented replay data restrictions.

Source references above are for research traceability only. No proprietary database or assets are a DeckSmith dependency. These findings were applied to the project specifications, not a running app; no application code existed in the local folder at the time of this research.
