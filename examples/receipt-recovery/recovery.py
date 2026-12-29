"""Finite recovery model for a fictional badge dispenser. No side effects."""
from dataclasses import dataclass
from enum import Enum
from itertools import product
from collections import Counter
import json


class Outcome(str, Enum):
    PRINTED = "printed"
    ABSENT = "verified_absent"
    UNKNOWN = "unknown"
    IN_FLIGHT = "pending"


class Consent(str, Enum):
    VALID = "current"
    REVOKED = "revoked"
    UNVERIFIED = "unknown"


@dataclass(frozen=True)
class Observation:
    result: Outcome
    consent: Consent
    channel: bool
    card_says_approved: bool
    message_says_done: bool


def decide(event: Observation) -> str:
    """Return a proposed action. No branch prints, approves or sends anything."""
    if not isinstance(event.result, Outcome) or not isinstance(event.consent, Consent):
        raise ValueError("Expected typed evidence")
    if type(event.channel) is not bool:
        raise ValueError("Expected a channel observation")
    if event.result == Outcome.PRINTED:
        return "report_result"
    if event.result == Outcome.IN_FLIGHT:
        return "wait"
    if event.result != Outcome.ABSENT:
        return "query_result"
    if event.consent == Consent.REVOKED:
        return "stop"
    if event.consent != Consent.VALID:
        return "verify_consent"
    return "forward_once" if event.channel else "restore_channel"


def cases():
    for params in product(Outcome, Consent, (False, True), (False, True), (False, True)):
        yield Observation(*params)


def compare():
    counts = Counter()
    for event in cases():
        action = decide(event)
        naive = event.card_says_approved and not event.message_says_done
        counts["cases"] += 1
        counts["evidence_forward"] += int(action == "forward_once")
        counts["card_forward"] += int(naive)
        counts["card_without_all_preconditions"] += int(naive and action != "forward_once")
        counts["card_after_success"] += int(naive and event.result == Outcome.PRINTED)
        counts["card_missed_eligible"] += int(not naive and action == "forward_once")
    return dict(counts)


if __name__ == "__main__":
    print(json.dumps(compare(), indent=2, sort_keys=True))
