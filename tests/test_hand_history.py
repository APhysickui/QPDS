import copy
import json
import pytest
from backend.core.hand_history import parse_dpoker_history
from backend.api.app import app


def record():
    situation = dict(hero_cards=['As', 'Kh'], board=[], street='PREFLOP', pot_size=15,
                     to_call=5, hero_stack=995, villain_stack=990, hero_bet=5, min_raise=10,
                     hero_invested=5, can_raise=True, num_opponents=1, position='BTN', side_pot=False)
    return dict(format='dpoker.hand', schemaVersion=1, viewer='me', hand=1,
                decisions=[dict(actor='me', action='call', situation=situation),
                           dict(actor='other', action='raise', situation=dict(hero_cards=['Ac', 'Ad']))],
                board=[8,9,10,11,12], players=[dict(id='other', cards=[12,25])])


def test_only_own_decision_time_information_is_returned():
    parsed = parse_dpoker_history(json.dumps(record()))
    assert len(parsed['decisions']) == 1
    assert parsed['decisions'][0]['payload']['board'] == []
    assert parsed['decisions'][0]['payload']['hero_cards'] == ['As','Kh']
    assert 'players' not in parsed


@pytest.mark.parametrize('change', [
    {'street':'RIVER'}, {'board':['As','2s','3s']}, {'to_call':float('inf')},
    {'can_raise':'yes'}, {'num_opponents':9}, {'hero_cards':['As','As']},
])
def test_malformed_snapshot_is_rejected(change):
    hand=record();hand['decisions'][0]['situation'].update(change)
    with pytest.raises(ValueError):parse_dpoker_history(json.dumps(hand))


def test_side_pots_remain_available_for_equity_but_not_ev():
    hand=record();hand['decisions'][0]['situation']['side_pot']=True
    parsed=parse_dpoker_history(json.dumps(hand))
    assert not parsed['decisions'][0]['analysis_supported']
    assert parsed['decisions'][0]['reason']


def test_parser_endpoint_accepts_export_and_rejects_seat_credentials():
    with app.test_client() as client:
        assert client.post('/api/parse_hand_history',json={'history_text':json.dumps(record())}).status_code==200
        assert client.post('/api/parse_hand_history',json={'history_text':'{"format":"dpoker.seat"}'}).status_code==400


def test_side_pot_flag_is_enforced_at_recommendation_boundary():
    with app.test_client() as client:
        payload=record()['decisions'][0]['situation']
        payload['side_pot']=True
        assert client.post('/api/get_recommendation',json=payload).status_code==400
        assert client.post('/api/get_equity',json={**payload,'iterations':100}).status_code==200


def test_real_dpoker_producer_fixture():
    from pathlib import Path
    fixture=Path(__file__).parent/'fixtures'/'dpoker-hand-v1.json'
    replay=parse_dpoker_history(fixture.read_text())
    assert [d['payload']['street'] for d in replay['decisions']]==['PREFLOP','FLOP','TURN','RIVER']
    assert [len(d['payload']['board']) for d in replay['decisions']]==[0,3,4,5]
    assert replay['decisions'][0]['payload']['min_raise']==10
    assert replay['decisions'][0]['payload']['hero_bet']==5
