# Decision review and DPoker replay

## Model and API

`POST /api/get_recommendation` now evaluates legal fold/check/call, 33%/66%/100% pot raise sizes and hero all-in candidates. Raises use a single definition: `amount` is additional investment, `raise_to` includes `hero_bet`. Each candidate exposes that amount, its own `expected_value`, and risk-adjusted `utility`. Main recommendation and action weights derive from those same candidates. Uncalled excess investment is returned in the EV model.

Optional betting fields: `hero_bet` (already invested on this street), `min_raise` (minimum full raise increment), `can_raise` (boolean). If the increment is unknown, the model assumes `max(to_call, 1)` and reports that assumption. Zero-chip raises and raises against an all-in opponent are excluded. `break_even_equity` is the mathematical call threshold `to_call / (pot_size + to_call)`; risk preference changes utility, not this threshold or raw EV.

`confidence_kind=heuristic_stability` tests whether the action changes after equity moves ±2 percentage points and the estimated fold rate moves ±5 percentage points. It is not a statistical confidence level. The legacy `strategy_mode` value is preserved for API compatibility; the method does not solve Nash equilibrium. Check/call EV assumes equity realization; raise EV uses a heuristic fold rate and a simplified continuing range. Multiway raises approximate one caller. Side-pot requests (`side_pot: true`) are rejected for recommendation and remain available for equity-only analysis.

`POST /api/get_equity` keeps `equity` and `win_percentage`, adds `requested_iterations` and `method`, and reports `iterations` as **accepted samples**. Standard error comes from sampled pot shares, including ties. The 95% interval is a normal approximation to Monte Carlo uncertainty, not uncertainty in the opponent range/model. Empty blocked ranges and unsampleable joint deals return HTTP 400. Joint holdings are sampled independently with whole-deal collision rejection to avoid sequential range-conditioning bias.

Only explicit flush/straight completion cards feed the draw probability and implied-odds factor. These are not guaranteed winning outs. An empty-pot SPR is displayed as 0 with an explanatory assumption; JSON never uses `Infinity` for this field.

## Replay

`POST /api/parse_hand_history` accepts `{"history_text": "<DPoker export JSON>"}`. Currently supported: `dpoker.hand`, `schemaVersion: 1`, maximum 1 MB and 128 recorded decisions. The response contains only the export viewer's decision points with validated `payload` fields and an `analysis_supported` flag. Other players' hole cards, final board, showdown and supplied result/model fields never become analysis inputs. The parser does not accept seat-credential backups or arbitrary poker-site text logs.

The frontend's 「复盘与练习」 imports that file and restores each selected decision. Changing cards/chip inputs explicitly switches to manual practice and clears imported betting limits. Side-pot restrictions survive saving/loading a situation. Records are self-provided files, not cryptographically verified tournament evidence.

A deterministic producer fixture lives at `tests/fixtures/dpoker-hand-v1.json` in both projects. `DPoker/scripts/review_browser_test.py` validates a real game → private export → QPDS import flow against local services.

## Frontend and local use

The previous inline page is split into `index.html`, `app.js`, `translations.js`, `workbench.js`, and styles. Use HTTP rather than opening an ES module page with `file://`:

- `python3 run.py`, then open `http://localhost:8080` (Flask serves the frontend and API).
- Or run `npm run dev` from `frontend/` with the Python API running separately.
- Vite emits relative asset paths for the repository's GitHub Pages subdirectory.

The 13×13 range editor synchronizes with the range text field. Saved situations are local to this browser, bounded at 20, and can be individually removed. Three bundled examples cover preflop ranges, combination draws, and the shared-board-quads counterexample. The action comparison table uses chip EVs rather than currency.
