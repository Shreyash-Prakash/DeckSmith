# DeckSmith strategy intelligence (base-tactics-2026-12)

## Coverage and sources

124 named base-card tactical profiles were authored for the December 2026 roster: 122 fixed-cost profiles and two contextual-cost profiles (Mirror and Spirit Empress). The live API remains the authority for card IDs, catalog membership and published elixir metadata. A profile is activated only when the card name and its expected fixed cost match; changed or unknown records remain unreviewed. `npm.cmd run api:check` now reports profile coverage and the names of mismatches without revealing the credential.

Reference material reviewed on December 23, 2026:

- https://www.royaletools.com/cards — December 16 roster cross-check (unofficial).
- https://games.gg/clash-royale/guides/clash-royale-characters-every-card-rarity-elixir/ — December 12 roster and elixir cross-check (unofficial).
- https://supercell.com/en/games/clashroyale/blog/release-notes/new-season-fight-the-holiday-spirit/ — Barbarian King and Champion Evolution.
- https://support.supercell.com/clash-royale/en/articles/whats-new-december-2026.html — Barbarian King cost and ability.
- https://supercell.com/en/games/clashroyale/blog/release-notes/december-2026-balance-changes/ — December balance notes.
- https://supercell.com/en/games/clashroyale/blog/release-notes/new-season-minion-academy/ — Minion Giant.
- https://supercell.com/en/games/clashroyale/blog/release-notes/new-season-honor-and-exile/ — Ronin.
- https://supercell.com/en/games/clashroyale/blog/news/new-season-dress-to-empress/ — Spirit Empress dual costs.
- https://supercell.com/en/games/clashroyale/blog/release-notes/new-season-back-to-drool/ — Vines.

Roles, tags and strategic judgments are DeckSmith editorial heuristics, not copied card descriptions or official performance metrics. New and changed mechanics warrant further gameplay validation.

## Engine

- The expanded workshop builds a validated catalog using official battle-card records and the versioned tactical profiles; tower troops remain outside the eight-card lineup.
- The generalized engine computes role coverage, non-spell anti-air responses, anti-tank/defensive building coverage, area damage, spell utility, approximate cycle cost and playstyle fit. Tank-support, bait, grouping, swarm vulnerability, building pressure, reset and expensive-hand patterns produce explainable findings. Coverage is deliberately conservative and does not simulate battles.
- Smart swap search tries legal base-card combinations with positive score improvements. The coach uses bounded deterministic beam search and respects locks, exclusions and target average elixir preferences. Variable-cost cards are omitted from automated numeric search.
- Mirror copies another card and Spirit Empress has two deployment costs. Their decks get qualitative guidance, not an imaginary fixed strategy score or average elixir.
- `POST /api/v1/game/deck/{validate,analyze,compare,swaps,recommend,import,export}` uses server-retrieved catalog metadata. The original `/api/v1/deck/*` contracts and offline 24-card preview remain available.

## Release gates

The exact live roster join still needs the host API audit; the agent execution environment could not reach Supercell independently. Fixture tests verify the roster profile count, expanded engine, variable-cost handling, and the API route without transmitting credentials. No measured win-rate, exact head-to-head matchup, hero/evolution/tower troop or champion slot legality is claimed. Before presenting decks as tournament-ready, implement current mode-specific slot rules, test real-game imports and validate tactical judgments against gameplay.
