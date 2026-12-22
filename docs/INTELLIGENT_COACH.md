# Intelligent Deck Coach

Implemented December 2026. Uses original editorial, deterministic strategy rules with the normalized official catalog, not a paid model or an observed matchup database.

- Coverage: tower pressure, sustained anti-air, ground/heavy-unit and heavy-air answers, defensive buildings, cheap spells, splash, reset, removal and cheap defensive responses.
- Matchup checklists: air beatdown, ground beatdown, fast cycle, spell bait, siege/control and bridge pressure. Prepared/limited/exposed refers only to the listed coverage requirements. No actual win probabilities, timings, damage simulation, or patch-specific stats.
- Synergy: named pairings and tag-based tank/support, bait and Tornado/splash rules with both card names and tactical explanation; absence of a pairing is not proof of no synergy.
- Targeted swaps: exhaustive single replacement search on reviewed fixed-cost cards; preserve explicit locks and selected forms, do not remove the last reviewed win condition, validate battle slots, rank checklist improvements against losses and base score/elixir changes. Preview before applying; undo remains available.
- Generation: bounded beam search over the reviewed catalog, with an aggressive pressure preference plus cycle/control/beatdown/bait/balanced/any; locked and excluded names, soft elixir range, current mode and tower. Results may lie outside preferred range and are labeled. Special forms are added separately.
- Form recommendations: each is individually validated against current slot configuration; no replacing existing selections, ability damage or relative power estimates.
- API POST /api/v1/game/deck/coach, coach-swaps and coach-generate use server-owned official catalog; client card metadata ignored. Shared browser-side rules support the cached/offline deck workshop.
- Incomplete and variable-cost decks display partial qualitative coverage; no numerical score or replacement search for unreviewed/variable-cost deck lineups.
