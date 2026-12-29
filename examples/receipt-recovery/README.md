# Receipt Recovery Lab

> **Not yet reviewed by a human · 暂未经过人工审阅**

A printer may have produced a visitor badge while a phone was offline. On reconnect, an approval card and a chat message disagree. Which action can a controller justify with the available evidence?

Run `python3 -B recovery.py` and `python3 -B -m unittest -v` with Python 3.10 or later. No model, account, device, network or dependency install is needed. The generator in [recovery.py](recovery.py) is the complete fixture.

## Model and comparison

The experiment crosses four device outcomes, three consent states, two channel states, two approval-card values and two message values. A verified absence includes a guarantee that no request remains in flight. The controller checks actual outcome before authorization and channel availability. It returns an action label and never executes that action.

| Synthetic observation | Proposed action |
|---|---|
| Printer reports a badge, consent later revoked | Report existing result |
| Write is in flight | Wait |
| Result unknown | Query the printer |
| Verified absence, consent withdrawn | Stop |
| Verified absence, valid consent, stale channel | Restore the channel |
| Verified absence, valid consent, live channel | Forward once |

A deliberately weak baseline forwards when the card says approved and the message does not claim completion. Across 96 equally weighted combinations it forwards in 24, including six after a completed print. Only one of the 24 satisfies all three preconditions. The evidence rule permits four and the baseline misses three of those. Eight tests cover the grid, invariants and invalid input.

## Interpretation

These counts follow from the constructed rules. The evidence policy defines the eligibility criterion, so this comparison cannot establish real-world error rates or a statistical advantage. Repeated evaluations can return the same action. Exactly-once delivery would additionally require durable coordination with an actual device. A next experiment would vary observation cost and independently model lost acknowledgements and ambiguous writes.

Rilvy selected the recovery and consent problem and requested reproducibility. An AI assistant implemented this new finite model, fixtures, tests and prose from the project scenario. No previous study data, internal code snapshot or model transcript is redistributed. This is a separate teaching experiment, with no claim of algorithmic novelty. Python standard library only. See [license](LICENSE) and [security](SECURITY.md).
