import unittest
from dataclasses import replace
from recovery import Consent, Outcome, cases, compare, decide


class RecoveryTests(unittest.TestCase):
    def test_grid_is_unique(self):
        self.assertEqual(len(set(cases())), 96)

    def test_only_eligible_worlds_forward(self):
        allowed = [x for x in cases() if decide(x) == "forward_once"]
        self.assertEqual(len(allowed), 4)
        self.assertTrue(all(x.result == Outcome.ABSENT and
                            x.consent == Consent.VALID and x.channel for x in allowed))

    def test_untrusted_signals_do_not_flip_a_decision(self):
        for x in cases():
            for key in ("card_says_approved", "message_says_done"):
                self.assertEqual(decide(x), decide(replace(x, **{key: not getattr(x, key)})))

    def test_revocation_does_not_erase_completion(self):
        for x in cases():
            if x.result == Outcome.PRINTED:
                self.assertEqual(decide(x), "report_result")

    def test_no_retry_while_outcome_is_uncertain(self):
        for x in cases():
            if x.result == Outcome.IN_FLIGHT:
                self.assertEqual(decide(x), "wait")
            if x.result == Outcome.UNKNOWN:
                self.assertEqual(decide(x), "query_result")

    def test_bad_channel_data_rejected(self):
        with self.assertRaises(ValueError):
            decide(replace(next(cases()), channel="true"))

    def test_remaining_branches(self):
        for x in cases():
            if x.result != Outcome.ABSENT:
                continue
            expected = {Consent.UNVERIFIED: "verify_consent", Consent.REVOKED: "stop",
                        Consent.VALID: "forward_once" if x.channel else "restore_channel"}
            self.assertEqual(decide(x), expected[x.consent])

    def test_baseline_counts(self):
        self.assertEqual(compare(), dict(cases=96, evidence_forward=4, card_forward=24,
            card_after_success=6, card_without_all_preconditions=23, card_missed_eligible=3))
