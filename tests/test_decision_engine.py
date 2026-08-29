"""Tests for strategy approximation outputs."""

from backend.core.engine import (
    DecisionEngine,
    FactorEngine,
    GameState,
    Position,
    Street,
)
from backend.core.evaluator import Card


class StubEquityCalculator:
    def calculate_equity(self, **kwargs):
        return 0.5


def make_state(to_call=0):
    return GameState(
        hero_cards=[Card.from_string('As'), Card.from_string('Kh')],
        board=[],
        pot_size=100,
        to_call=to_call,
        hero_stack=500,
        villain_stack=500,
        hero_position=Position.BTN,
        street=Street.PREFLOP,
    )


def test_action_distribution_is_normalized_when_checking():
    engine = DecisionEngine(FactorEngine(equity_calculator=StubEquityCalculator()))
    state = make_state(to_call=0)
    factors = engine.factor_engine.calculate_factors(state)
    distribution = engine.get_action_distribution(state, factors)
    assert abs(sum(distribution.values()) - 1.0) < 1e-9


def test_risk_preference_five_is_neutral():
    engine = DecisionEngine(risk_preference=5)
    assert engine._calculate_risk_adjustment() == 0


def test_decision_describes_approximation_and_assumptions():
    engine = DecisionEngine(FactorEngine(equity_calculator=StubEquityCalculator()))
    decision = engine.make_decision(make_state(to_call=10))
    assert decision.strategy_mode == 'heuristic_equilibrium_approximation'
    assert decision.confidence_kind == 'heuristic_stability'
    assert decision.assumptions
    assert abs(sum(decision.action_distribution.values()) - 1.0) < 1e-9
    assert decision.confidence <= 0.9
