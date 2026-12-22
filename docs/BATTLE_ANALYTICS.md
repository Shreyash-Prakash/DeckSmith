# Recent battle analytics and personalization

DeckSmith requests the official player battle log at `/v1/players/{encodedTag}/battlelog` using the existing server-only key. Local API: `POST /api/v1/game/battlelog`, JSON object with `tag`. Player lookup and history share a 10 request/minute local budget. No opponent tags, raw payloads, keys, or history snapshots are persisted; the selected browser page retains only the current response.

- Only single-participant, eight-distinct-base-card records on each side, usable crowns and timestamp, and identifiable mode are included. Multi-participant, duel, boat, training/tutorial and malformed records are counted separately. Duplicate entries are suppressed.
- The dashboard defaults to the most represented returned mode, supports changing modes and filtering to one of the player's base decks. Wins/losses/draws and win rate (wins divided by included games) describe only that scope.
- Card and deck usage is observed encounter frequency within the selected sample. Group by sorted base IDs, ignoring order, levels, tower troop and special forms. No global population statistics or matchup predictions.
- Opponent archetype signals are heuristic name/tag patterns; multiple can apply. Coaching requires a selected mode and deck, at least two losses against a recognized signal and a mapped current deck. This is a review priority, not proof of cause. Suggested swaps use the existing rule-based coach and standard Ranked planning; ownership and historical modes/forms are not checked.
- Game Data player lookup links to battle analysis and can import current base decks mapped by official ID.
- Official recent-log size is determined by the upstream response rather than a hardcoded count. No historical backfill or background collector is enabled.

Verify locally: `npm.cmd run api:battles -- "#YOURTAG"` with an actual player tag. A successful check verifies transport and normalization only, not that the sample represents the global meta.

References: https://developer.clashroyale.com/ and https://discuss.royaleapi.com/t/exporting-api-data/31173
