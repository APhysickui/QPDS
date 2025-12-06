# Project Structure

```
QPDS/
├── backend/
│   ├── api/
│   │   └── app.py              # Flask REST API entry point
│   ├── core/
│   │   ├── __init__.py         # Public exports for core module
│   │   ├── calculator/
│   │   │   └── equity_calculator.py  # Monte Carlo equity simulation, Range parsing
│   │   ├── engine/
│   │   │   ├── decision_engine.py    # Action recommendations, EV calculations
│   │   │   ├── factor_engine.py      # Multi-factor analysis, GameState, Factors
│   │   │   └── opponent_model.py     # Opponent behavior modeling
│   │   └── evaluator/
│   │       └── hand_evaluator.py     # Hand ranking, Card class, outs calculation
│   ├── config/                 # Configuration constants
│   ├── models/                 # Data models and serialization
│   └── utils/                  # Helper functions
├── frontend/
│   ├── index.html              # Single-page application (vanilla JS)
│   └── package.json            # NPM config for future Vue migration
├── tests/
│   ├── test_hand_evaluator.py  # Hand evaluation tests
│   ├── test_equity_calculator.py
│   ├── test_factor_engine.py
│   └── test_api_validation.py
├── docs/
│   └── deployment/             # Deployment guides
├── data/                       # Sample data and hand histories
├── run.py                      # Quick-start script (venv + deps + server)
├── requirements.txt            # Python dependencies
├── setup.py                    # Package configuration
├── docker-compose.yml          # Multi-container setup
├── Dockerfile                  # Backend container
└── Dockerfile.frontend         # Frontend container
```

## Architecture Patterns

### Backend Core Module
- `backend/core/` contains all poker logic, independent of web framework
- Public API exported via `backend/core/__init__.py`
- Components: evaluator → calculator → engine (dependency flow)

### Key Classes
- `Card` - Immutable card representation with `from_string()` factory
- `HandEvaluator` - Hand ranking and comparison
- `EquityCalculator` - Monte Carlo simulation against opponent ranges
- `Range` - Opponent hand range parsing (e.g., "AA,KK,AKs")
- `FactorEngine` - Calculates all decision factors from `GameState`
- `DecisionEngine` - Produces `Decision` with action, amount, confidence, EV
- `GameState` - Dataclass holding current game situation
- `Factors` - Dataclass with all calculated metrics

### API Endpoints
- `GET /health` - Health check
- `POST /api/evaluate_hand` - Evaluate hand strength
- `POST /api/get_equity` - Calculate win probability
- `POST /api/get_factors` - Get all decision factors
- `POST /api/get_recommendation` - Get action recommendation

### Conventions
- Enums for Position, Street, Action, HandRank
- Dataclasses with `to_dict()` for JSON serialization
- Type hints throughout codebase
- Docstrings on public methods
- Tests mirror source structure in `tests/`
