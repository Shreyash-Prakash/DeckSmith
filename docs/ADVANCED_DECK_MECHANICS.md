# Advanced battle deck setup

Updated December 23, 2026. Rule version: `december-2026-slots-v1`.

## What DeckSmith supports

- Base decks remain eight distinct battle cards. A tower troop is selected separately, using the four official catalog entries. The default is Tower Princess when that record is available.
- The battle setup accepts form assignments one per card: base, Evolution, or Hero. Champions are always treated as Champions, not as optional ordinary cards.
- Ranked and Standard Challenge use one Evolution slot, one Hero/Champion slot and one Wild slot. Trophy Road unlocks these at Arenas 3, 5 and 10; Friendly Battle / Private Tournament uses Trophy Road deck rules. Custom event-specific bans, Draft, Merge Tactics, Clan War and multi-deck Duel restrictions are not validated.
- Evolved Archer Queen consumes two allowances: it requires the three-slot layout to be unlocked and permits at most one other special form. The visual display represents the merged-slot exception rather than assuming an in-game list order.
- Special form eligibility uses API positive level fields, with a dated roster fallback when the API field is absent/null. An explicit zero prevents the fallback. The roster contains 46 Evolutions, 18 Heroes and nine Champions; actual live capability counts are audited by `npm.cmd run api:check`.
- Tower selection supplies qualitative defensive guidance. Published tower arena unlocks are checked only for modes based on Trophy Road progression. Individual card ownership, form unlocks, level restrictions and event-specific permissions are not known.
- Saved decks, draft autosave, undo and comparisons retain battle setup configuration. A removed card's form is pruned automatically. Legacy saves migrate to Ranked defaults and remain available.
- Base-card strategy scores, elixir and cycle remain the existing explainable heuristic. Special-form/tower effects are described qualitatively and do not alter the numeric rating. Hero activation costs are dated editorial references, not live ability stats.

## Sharing and API

`Copy game link` and `Open in Clash Royale` use the official `https://link.clashroyale.com/deck/en?deck=...` eight-ID format, with IDs retrieved from the official catalog, not guessed. A pasted game link is parsed locally; no arbitrary URL is fetched. Only the exact official HTTPS host and deck path are accepted. Unknown IDs, duplicate battle cards and tower IDs are rejected. Extra link parameters are deliberately ignored: the website does not claim to transfer special forms or tower selection. Real mobile app import remains a release gate.

New POST endpoints under `/api/v1/game/deck/`:

- `advanced-validate` — `{ ids, advanced, complete? }`; result includes slot assignments, tower selection, warnings and errors.
- `game-link` — `{ ids, advanced }`; invalid setup is rejected; success includes `baseCardsOnly: true`.
- `import-link` — `{ url }`; returns eight workshop IDs, `baseCardsOnly: true`.
- Existing `analyze` optionally accepts `advanced` and returns `battleSetup` without changing numeric score; `swaps` can filter candidate decks against the provided battle setup. The coach uses a conservative maximum of two Champions in base recommendations.

`advanced` shape: `{ mode: 'ranked'|'trophy'|'challenge'|'friendly', arena: 10, forms: { knight: 'hero' }, towerId: null }`. An absent tower ID selects Tower Princess when present in the retrieved catalog.

## Source notes

- https://supercell.com/en/games/clashroyale/blog/news/mid-march-update/ — three-slot rework and mode/arena progression.
- https://support.supercell.com/clash-royale/en/articles/cards-and-decks-6.html — form slots, friendly/private tournament behavior.
- https://support.supercell.com/clash-royale/en/articles/champions-10.html — two Champions in the same deck.
- https://support.supercell.com/clash-royale/en/articles/whats-new-december-2026.html and https://supercell.com/en/games/clashroyale/blog/release-notes/new-season-fight-the-holiday-spirit/ — Archer Queen exception and Barbarian King.
- https://support.supercell.com/clash-royale/en/articles/tower-troops-4.html — separate tower troop and unlock progression.
- https://games.gg/clash-royale/guides/clash-royale-characters-every-card-rarity-elixir/ — published tower arena thresholds and Hero roster (unofficial).
- https://trophycoach.com/guides/evolution-cards-guide and https://trophycoach.com/guides/hero-encyclopedia — dated form roster and hero activation costs (unofficial).
- https://royaleapi.com/blog/deck-builder?lang=en — compatible base-card share-link example (unofficial documentation; mobile behavior not verified).

## Verification

Automated tests cover normal slot combinations, two-Champion allowance, Queen exception, arena gates, unsupported settings, tower separation, legacy migration, link security, and filtering recommendation candidates. Production smoke tests verify the rendered battle setup and dark default. The user must run the live capability audit and try a link on a real device to finish integration verification.
