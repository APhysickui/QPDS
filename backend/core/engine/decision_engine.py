"""Transparent, legal-action EV comparison (not a game-tree solver)."""
from dataclasses import dataclass, field, replace
from enum import Enum
from typing import Any, Dict, List, Optional
import math

from .factor_engine import Factors, GameState, FactorEngine


class Action(Enum):
    FOLD = 'fold'
    CHECK = 'check'
    CALL = 'call'
    RAISE = 'raise'
    ALL_IN = 'all_in'


@dataclass
class Decision:
    action: Action
    amount: float  # Additional chips invested now; raise_to includes hero_bet.
    confidence: float
    expected_value: float
    explanation: str
    factors_used: Dict[str, Any]
    opponent_profile: Optional[Dict[str, Any]] = None
    action_distribution: Dict[str, float] = field(default_factory=dict)
    break_even_equity: float = 0.0
    strategy_mode: str = 'heuristic_equilibrium_approximation'
    confidence_kind: str = 'heuristic_stability'
    assumptions: List[str] = field(default_factory=list)
    candidates: List[Dict[str, Any]] = field(default_factory=list)
    raise_to: Optional[float] = None


class DecisionEngine:
    def __init__(self, factor_engine=None, risk_preference=5.0):
        self.factor_engine = factor_engine or FactorEngine()
        self.risk_preference = risk_preference
        self.alpha = 0.05
        self.last_factors = None

    def _calculate_risk_adjustment(self):
        return self.alpha * ((5 - self.risk_preference) / 5)

    def set_risk_preference(self, risk_level):
        self.risk_preference = max(0, min(10, risk_level))

    def _calculate_call_ev(self, state, factors):
        return factors.equity * (state.pot_size + state.to_call) - state.to_call

    def _raise_breakdown(self, state: GameState, factors: Factors, amount: float) -> Dict[str, float]:
        """If called, uncalled excess is returned and at most one opponent pays."""
        at_risk = min(amount, state.to_call + state.villain_stack)
        opponent_call = max(0.0, at_risk - state.to_call)
        equity = factors.called_equity if factors.called_equity is not None else factors.equity
        called_ev = equity * (state.pot_size + at_risk + opponent_call) - at_risk
        fold = factors.fold_equity
        return {
            'effective_investment': at_risk,
            'opponent_call': opponent_call,
            'fold_probability': fold,
            'called_equity': equity,
            'called_ev': called_ev,
            'expected_value': fold * state.pot_size + (1 - fold) * called_ev,
        }

    def _calculate_raise_ev(self, state, factors, amount=None):
        if amount is None:
            amount = min(state.hero_stack, state.to_call + state.villain_stack,
                         state.to_call + state.pot_size + state.to_call)
        return self._raise_breakdown(state, factors, amount)['expected_value']

    def _candidates(self, state, factors):
        candidates = []

        def add(action, amount, expected_value, **details):
            candidates.append({
                'action': action.value, 'amount': amount,
                'raise_to': state.hero_bet + amount if action in (Action.RAISE, Action.ALL_IN) else None,
                'expected_value': expected_value,
                'utility': expected_value - self._calculate_risk_adjustment() * details.get('effective_investment', amount),
                **details,
            })

        if state.to_call:
            add(Action.FOLD, 0.0, 0.0)
            add(Action.CALL, state.to_call, self._calculate_call_ev(state, factors))
        else:
            # This check EV assumes realization through showdown without future investment.
            add(Action.CHECK, 0.0, factors.equity * state.pot_size)

        maximum = state.hero_stack
        increment = state.min_raise if state.min_raise is not None else max(1.0, state.to_call)
        minimum = state.to_call + increment
        if state.can_raise and maximum > state.to_call and state.villain_stack > 0:
            # Clamp *after* rounding: a fractional stack must never be exceeded.
            amounts = {min(maximum, max(minimum, round(state.to_call +
                        (state.pot_size + state.to_call) * fraction, 2)))
                       for fraction in (0.33, 0.66, 1.0)}
            amounts.add(maximum)
            for amount in sorted(amounts):
                # Only the hero's genuine all-in may be an incomplete raise.
                if amount <= state.to_call or (amount < minimum and amount != state.hero_stack):
                    continue
                action = Action.ALL_IN if amount == state.hero_stack else Action.RAISE
                add(action, amount, **self._raise_breakdown(state, factors, amount))
        return candidates

    def _distribution(self, state, candidates):
        # Compare each action at its best evaluated sizing. Thus the modal
        # action, selected sizing and reported EV all share one calculation.
        best = {}
        for candidate in candidates:
            key = candidate['action']
            if key not in best or candidate['utility'] > best[key]['utility']:
                best[key] = candidate
        scale = max(1.0, state.pot_size * 0.25)
        peak = max(c['utility'] for c in best.values())
        weights = {a: math.exp((c['utility'] - peak) / scale) for a, c in best.items()}
        total = sum(weights.values())
        return {a: w / total for a, w in weights.items()}

    def get_action_distribution(self, game_state, factors):
        return {Action(a): p for a, p in self._distribution(
            game_state, self._candidates(game_state, factors)).items()}

    def make_decision(self, game_state, opponent_stats=None):
        factors = self.factor_engine.calculate_factors(game_state, opponent_stats)
        self.last_factors = factors
        candidates = self._candidates(game_state, factors)
        best = max(candidates, key=lambda c: c['utility'])
        distribution = self._distribution(game_state, candidates)
        assumptions = [
            'Uses the supplied opponent range' if game_state.villain_range else 'Assumes uniformly random opponent hole cards',
            'EV assumes equity realization; future betting and continuing-range changes are not solved',
            ('The same continuing range applies to every size; other legal holdings fold'
             if game_state.continuing_range is not None else
             'Raise EV uses the displayed investment and a heuristic all-opponents-fold rate'),
            'Action weights are a softmax of risk-adjusted EV, not Nash-equilibrium frequencies',
            'Draw completion cards are not guaranteed winning outs',
            'Stability tests equity +/- 2 percentage points and fold rate +/- 5 percentage points',
        ]
        if game_state.min_raise is None:
            assumptions.append('Minimum raise increment is assumed; supply min_raise and hero_bet for exact betting limits')
        if game_state.num_opponents > 1:
            assumptions.append('Multiway raise EV approximates one caller and excludes side pots; compare equity cautiously')
        if game_state.pot_size == 0:
            assumptions.append('SPR is undefined for an empty pot; displayed as 0')
        profile = self.factor_engine.get_latest_opponent_profile()
        action = Action(best['action'])
        perturbations = [
            replace(factors, equity=min(1.0, max(0.0, factors.equity + delta)),
                    called_equity=(None if factors.called_equity is None else
                                   min(1.0, max(0.0, factors.called_equity + delta))))
            for delta in (-0.02, 0.02)
        ]
        perturbations += [replace(factors, fold_equity=min(1.0, max(0.0, factors.fold_equity + delta))) for delta in (-0.05, 0.05)]
        stable = sum(max(self._candidates(game_state, f), key=lambda c: c['utility'])['action'] == action.value for f in perturbations)
        return Decision(
            action=action, amount=best['amount'], raise_to=best['raise_to'],
            expected_value=best['expected_value'],
            confidence=min(0.9, 0.2 + 0.7 * stable / len(perturbations)),
            explanation=f"{action.value}: invest {best['amount']:.2f}; estimated EV {best['expected_value']:.2f}. Equity {factors.equity:.1%}; call break-even {factors.pot_odds:.1%}.",
            factors_used={'equity': factors.equity, 'pot_odds': factors.pot_odds},
            opponent_profile=profile.to_dict() if profile else None,
            action_distribution=distribution, break_even_equity=factors.pot_odds,
            assumptions=assumptions, candidates=candidates,
        )
