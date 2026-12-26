# Decision review, equity and private hand replay

The studio analyzes hypothetical or completed Texas Hold’em hands. A showdown calculation can be exact for a given range. The action model still uses assumptions about future behavior, even when every showdown is enumerated. Use the results for study and respect the rules of the platform where you play.

## From cards to a decision

Pick any two cards from the spread. Change suits below the cards. Select **Analyze hand** to see equity against one random opponent, or enter three flop cards followed by the turn and river. The application infers the street from the card count. Click a selected card to replace it. Use Backspace to undo and Escape to cancel an edit.

Open the opponent count for ranges and sampling options. **Compare actions** asks for the pot and call amount. Confirm the price before selecting **Analyze actions**. Saved hands remember whether they were analyzed for equity alone or for a decision.

## Reproduce the featured hand

Select **Try an example** on an empty table, expand **Compare actions & next cards** and open **Turn equity**. The same example is available through the API.

```bash
curl -fsS http://127.0.0.1:8080/api/get_equity \
  -H 'Content-Type: application/json' \
  -d '{"hero_cards":["As","Ks"],"board":["Qs","Js","2h"],"villain_range":"QQ,JJ,AQ,KQ","method":"auto"}'
```

The five known cards leave 24 legal holdings from the supplied range. For each, there are 990 unordered completions of the board. Of the 23,760 showdowns, hero wins 11,626, ties 160 and loses 11,974. The win probability is 48.93%. Counting half of each tied pot gives **49.27% equity**. Selecting T♠ reveals a royal flush with 100% equity. This does not mean T♠ is likely to arrive. Its conditional probability given the range is 2.22%.

## Equity contract

`POST /api/get_equity` accepts two distinct `hero_cards`, a `board` of 0, 3, 4 or 5 cards, an optional `villain_range`, and the following controls. `POST /api/get_factors` and `POST /api/get_recommendation` accept the same controls and include the calculation under `equity_stats`.

| Field | Default | Meaning |
|---|---|---|
| `num_opponents` | 1 | One to eight opponents. Each uses the same unweighted range. |
| `method` | `auto` | Automatically enumerate heads-up postflop spots with at most 100,000 legal showdowns. Simulate the rest. |
| `method: "exact"` | opt-in | Enumerate heads-up flops, turns and rivers, including a random opponent. Preflop and multiway requests return HTTP 400. |
| `method: "monte_carlo"` | opt-in | Force a reproducible simulation, even for a complete board. |
| `iterations` | 10,000 | Integer simulation target from 100 to 100,000. The target does not truncate enumeration. |

The Python convenience methods on `EquityCalculator` retain their historical simulation default. Pass `method="auto"` to match the HTTP API.

### Reading a response

- `equity` is expected pot share in [0, 1]. Legacy `win_percentage` is 100 times that share. Divide `outcomes.win` by `iterations` for outright win probability.
- `outcomes.win`, `outcomes.tie` and `outcomes.loss` are counts that sum to `iterations`. A three-way tie contributes 1/3 of the pot. Losing to any player counts as a loss.
- `legal_combos` counts legal hole-card combinations for one opponent after removing known cards. It does not count entire multiway deals.
- `requested_iterations` echoes the simulation target. `iterations` counts accepted samples for simulation and legal showdowns for enumeration. Exact heads-up enumeration against an unrestricted range visits 990 river, 45,540 turn or 1,070,190 flop showdowns.
- `next_cards` contains entries with `card`, conditional `equity`, `probability` and `cases` on the flop and turn. Known cards, fully blocked cards and cards with no samples are omitted. On the flop both orders of each two-card runout have equal probability. Each card contributes to its own conditional counts, so `sum(cases)` equals twice the number of showdowns. On the turn it equals the number of showdowns. Weighting each card's equity by its probability recovers total equity. A simple arithmetic average can be wrong when the range contains blockers.
- `standard_error` uses observed pot shares, including fractional ties. For simulation, `confidence_interval_95` normally uses ±1.96 standard errors, clipped to [0, 1]. This is an approximation, particularly near the endpoints or for small samples. If every simulated pot share is identical, `interval_kind=constant_sample_bound` bounds the possible mass of unseen outcomes using `0.025 ** (1/n)` as the lower bound on the observed share's probability. Exact results report zero sampling error, a point interval and `interval_kind=exact`. None of these measure error in the assumed opponent range. Individual next-card estimates have fewer samples.
- Equity estimates are cached in memory per worker. Card order and equivalent ranges share entries. The simulation uses a local random generator seeded from the canonical situation. Repeating a request on the same runtime reproduces it. Repeated cached estimates are not independent samples.

### Ranges and dealing

| Input | Expansion |
|---|---|
| Empty or omitted | All legal holdings |
| `QQ+` or `77-99` | Pair ladder or inclusive interval |
| `AKs`, `AKo`, `AK` | Suited, offsuit or both |
| `ATs+` | ATs, AJs, AQs, AKs |
| `A2s-A5s` | Fixed high card and inclusive kicker interval |
| `T9s-QJs` | T9s, JTs, QJs |
| `AdKh` | One physical combination |

Separate tokens with commas, spaces or semicolons. Combinations are deduplicated. A pair cannot have a suited/offsuit suffix. Unknown tokens, a fully blocked explicit range or an impossible joint deal produce a JSON error with HTTP 400. Each range string is limited to 2,048 characters. In the grid a dashed selection denotes a specific combination within a class. Selecting it promotes the class to all combinations. Selecting it again removes the class.

Uniform random opponents draw without replacement. For a shared explicit range, constrained deals can be counted by recursively skipping a card or matching it to one legal partner. Each branch is sampled in proportion to its number of completions. Each unordered matching corresponds to the same number of seat assignments because all seats use the same range and only pot share matters. For broad or expensive cases, QPDS samples independent holdings and rejects the whole deal on a collision. Filtering only the next opponent's range would bias the result. The fallback stops at the earlier of 50 times the requested samples or one million attempts. Fewer than 100 accepted API samples produce an error. Otherwise the report shows the actual sample count even if the target was missed.

## Action model

Use `POST /api/get_recommendation` with a `street` matching the board (`PREFLOP`, `FLOP`, `TURN`, `RIVER`). Enter `pot_size` including bets already made, `to_call` as the additional chips needed now, and stacks as chips remaining. `hero_bet` is the amount already invested on this street. `hero_invested` is the amount invested across the hand. `min_raise` is the minimum full raise increment, defaulting to `max(to_call, 1)`. `can_raise` controls action rights.

The model compares fold/check/call, 33%, 66% and 100% pot raises and a genuine hero all-in. Only that all-in may be an incomplete raise. The API retains `raise` for an opening bet. `amount` is the extra investment and `raise_to` includes `hero_bet`. A call is priced as

```text
break_even_equity = to_call / (pot_size + to_call)
call_ev = equity * (pot_size + to_call) - to_call
```

The denominator is the pot after calling. A check assumes full realization of showdown equity. Fold EV is zero from the current decision. The raise branch uses

```text
effective_investment = min(amount, to_call + villain_stack)
opponent_call = max(0, effective_investment - to_call)
called_ev = called_equity * (pot_size + effective_investment + opponent_call) - effective_investment
raise_ev = fold_probability * pot_size + (1 - fold_probability) * called_ev
```

The optional heads-up `continuing_range` models which holdings call a raise. After card removal this must be a nonempty subset of the original range. For example, in the featured hand `"continuing_range":"QQ,JJ"` leaves 6 of 24 combinations, giving a 75% fold estimate. `continuing_stats` describes the called branch. Passive actions still use the original range. The same response is assumed for each raise size. Without this input the profile estimates fold probability and called equity is held equal to overall equity. These choices can overvalue large raises. The what-if sliders let you change both assumptions for a single size without changing the original result or sending a request.

Uncalled chips do not reduce EV or risk-adjusted utility. Risk preference (0–10, neutral at 5) changes utility, leaving raw EV and the call threshold unchanged. The highest utility at each action determines the displayed softmax weights. `confidence_kind=heuristic_stability` tests the selected action under ±2 percentage points of equity and ±5 points of fold probability. It measures sensitivity, with no statistical interpretation. `strategy_mode=heuristic_equilibrium_approximation` is a legacy API name. QPDS does not solve a game tree, calculate Nash frequencies or include rake.

Multiway raise EV approximates one caller. Per-seat ranges, re-raises and side-pot payouts remain outside this model. With `side_pot: true` the recommendation endpoint rejects the request. The equity endpoint still reports showdown shares, with no adjustment for different pot eligibility. Draw factors count explicit straight and flush completion cards. Those cards can still lose at showdown.

## Local replay and privacy

Open **Hands** and select **Import a DPoker hand**. The browser reads a DPoker `dpoker.hand` version 1 export locally (up to 1,000,000 UTF-8 bytes and 128 decisions). It selects only the viewer’s decision-time snapshots. The raw file, final board, seat credentials, other players' hole cards, payouts, and private notes are excluded from analysis requests. Pressing an analysis button sends the selected cards and relevant inputs to the configured API. **Check Settings → Analysis server before analyzing private cards.** A link suggesting a different API requires confirmation.

Use Previous, Next or Restore step to navigate. Cancelling a proposed edit keeps the original stakes, betting rights and report. Changing cards, pot, call amount, stacks or the opponent count switches to manual practice and clears recorded betting constraints. Saving a side-pot situation preserves its restriction. This browser keeps the last 20 named situations, including any saved notes, in local storage. Remove entries on shared devices. Calculation and local file review still work if storage is disabled.

Programmatic import remains available via `POST /api/parse_hand_history` with `{"history_text":"<export JSON>"}`. Calling that endpoint explicitly sends the file to the server. It returns `qpds.replay` with sanitized `payload` objects and an `analysis_supported` flag. The outer request limit is 2 MiB. Records are self-provided and not authenticated. The shared fixture is [dpoker-hand-v1.json](../tests/fixtures/dpoker-hand-v1.json).

See [the review and measurements](engineering-review.md) for independent checks and design references.
