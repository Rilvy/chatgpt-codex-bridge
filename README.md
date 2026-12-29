# ChatGPT ↔ Codex Bridge · Recovering a lost reply

> **Not yet reviewed by a human · 暂未经过人工审阅**
> This is an offline model. It cannot control a computer or connect to ChatGPT or Codex.

A caller submits work, loses the reply and reconnects. Can it tell whether the bridge accepted the request? This offline demo follows one synthetic job through two possible failure points.

An AI assistant rewrote the example from rules observed in an earlier bridge recovery patch. The implementation uses Node.js built-ins and keeps all state in memory. It has no service connection, file access, command execution or device controls.

## Run

Tested with Node.js 24. No installation step is needed.

```sh
node demo.mjs
node --test *.test.mjs
node demo.mjs --board
```

## Read the trace

| Evidence after reconnecting | Lookup with the original key | Retry with identical input |
| --- | --- | --- |
| No entry | `unknown` | The model has no evidence of prior delivery |
| Submission recorded, acceptance uncertain | `unconfirmed` | Blocked with `DELIVERY_UNCONFIRMED` |
| Acceptance recorded, reply lost | `accepted` | Returns the recorded turn without another dispatch |

In the accepted case the task is still running. Only a separate completion event closes that turn. Reusing a key with changed input or action raises `REQUEST_ID_CONFLICT`. A continuation gets its own key and leaves earlier receipts available.

[receipts.mjs](receipts.mjs) models those transitions. [The tests](receipts.test.mjs) also cover stale completion, duplicate keys and malformed snapshots. A restart means reconstructing a book from a JSON string. The digests omit raw inputs but offer no confidentiality guarantee. Use synthetic data only.

## Board sample

`--board` emits one `pw-tasks/1` JSON object. The completed demo row has fixed identifiers, timestamps, file count and two synthetic passing checks. Those counts describe the fixture. A viewer with a freshness check may flag the fixed date as old.

## Scope

This synchronous example omits concurrent delivery, durable storage, approvals and live integration. Its tests cover only this model. Earlier integration tests had unresolved failures, and this rewrite does not establish their resolution.

[The Python appendix](examples/receipt-recovery/README.md) is an independent teaching model. It runs separately from the Node.js demo. See [third-party context](THIRD_PARTY.md) for provenance.
