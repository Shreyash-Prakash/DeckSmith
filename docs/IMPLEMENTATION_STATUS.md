# Implementation status

## Current milestone: recent battle analytics and personalization

Implemented the recent battle history dashboard, mode/deck filters, observed personal encounter frequencies, and evidence-limited coaching. See [BATTLE_ANALYTICS.md](BATTLE_ANALYTICS.md). Global meta data collection and historical persistence remain out of scope.

Intelligent Deck Coach: [INTELLIGENT_COACH.md](INTELLIGENT_COACH.md).

Implemented special-form selection, tower troop setup, versioned mode/arena slot validation, evolved Archer Queen exception, retained local plans, and strict official base-link import/export. See [ADVANCED_DECK_MECHANICS.md](ADVANCED_DECK_MECHANICS.md). The user previously confirmed 124 tactical profiles matched the live catalog; the live capability audit returned 59 Evolution, 18 roster-based Hero and 9 Champion forms; on-device link verification remains pending.

Implemented 124 editorial base-card profiles, including two variable-cost profiles, generalized strategy analysis and full-catalog recommendations/smart swaps. Expanded workshop API routes use server-retrieved official metadata. See [STRATEGY_ENGINE.md](STRATEGY_ENGINE.md) for coverage, sources and audit instructions. The host API check confirmed 124 tactical profiles (122 fixed-cost and two variable-cost).

The server-only official API connector, catalog browser, player lookup, and explicit base-card deck preview are implemented. The user confirmed a successful authorized live API check: 124 battle cards, four tower troops, and 24 strategy-compatible cards. The workshop now loads official battle-card metadata automatically and permits selecting, saving and text-importing/exporting unreviewed base cards without assigning them a strategy score. See [API_SETUP.md](API_SETUP.md).

User installed Next.js, React and React DOM from the host terminal. Next.js 16.5.3 / React 19.3.1 / React DOM 19.3.1 verified locally. App Router application created with client React components and server Route Handlers using the existing pure strategy engine. The original demo and legacy offline build are preserved. The main scripts now target the Next.js app.

## Verified
- Next production compilation and static prerender: passed.
- 70 automated tests, including expanded strategy profiles, advanced deck mechanics, and official-workshop API contracts using simulated upstream responses.
- Production server smoke test for root rendered HTML, dark default, assets, deck API, invalid player tag and missing-key behavior: passed.
- Standalone offline app rebuild: passed.
- Live local browser verified: 124 cards, advanced builder, coach generation and swap preview, official battle history (30/30 usable records for a public example tag), mode/deck filtering and three battle-informed suggestions.
- Remote GitHub Actions execution has not occurred.

## Remaining limitations
- JSX + plain CSS instead of TypeScript + Tailwind pending additional package installation.
- Official catalog browsing, full base-card building and standard special-slot planning are implemented. The user verified all 124 tactical profiles, including two variable-cost cards. Special effects remain qualitative rather than scored; ownership, custom-event/multi-deck legality, measured matchup data and live mobile game-link behavior are not verified. The expanded React builder and recent-battle dashboard have passed compilation, domain tests and live local browser verification.
- Local browser persistence only; no authentication, cloud database, public publishing, paid AI, or a global match-data pipeline. Recent personal battle samples are now supported.
- Next.js API is suitable for the local MVP; production authentication, centralized rate limits, monitoring and abuse controls still required.
- No public deployment or Git remote configured.

See README.md for run, build and verification commands.
