import test from 'node:test';
import assert from 'node:assert/strict';
import { ReceiptBook, exampleBoard } from './receipts.mjs';

const first = { id: 'synthetic-key-001', action: 'start', input: 'Count sample rows' };
const next = { id: 'synthetic-key-002', action: 'continue', input: 'Count sample columns' };

test('acceptance and completion are separate events', () => {
  const book = new ReceiptBook();
  assert.deepEqual(book.receipt(first.id), { delivery: 'unknown' });
  const result = book.submit(first);
  assert.equal(result.delivery, 'accepted');
  assert.equal(book.status, 'running');
  assert.throws(() => book.submit(next), /INVALID_TRANSITION/);
  assert.deepEqual(book.submit(first), result);
  book.complete(result.turn);
  assert.equal(book.status, 'completed');
  assert.deepEqual(book.submit(first), result);
  assert.equal(book.status, 'completed');
  assert.equal(book.dispatches, 1);
});

test('a lost reply can be recovered by key after restarting', () => {
  const book = new ReceiptBook();
  assert.throws(() => book.submit(first, 'reply-lost'), /REPLY_LOST/);
  assert.equal(book.dispatches, 1);
  const restored = ReceiptBook.restore(book.snapshot());
  const result = restored.receipt(first.id);
  assert.equal(result.delivery, 'accepted');
  assert.equal(restored.status, 'running');
  assert.deepEqual(restored.submit(first), result);
  assert.equal(restored.dispatches, 0);
});

test('ambiguous delivery stays unresolved across a restart and blocks another attempt', () => {
  const book = new ReceiptBook();
  assert.throws(() => book.submit(first, 'uncertain'), /REPLY_LOST/);
  assert.equal(book.dispatches, 1);
  const restored = ReceiptBook.restore(book.snapshot());
  assert.deepEqual(restored.receipt(first.id), { delivery: 'unconfirmed' });
  assert.throws(() => restored.submit(first), /DELIVERY_UNCONFIRMED/);
  assert.throws(() => restored.submit({ ...first, id: next.id }), /DELIVERY_UNCONFIRMED/);
  assert.throws(() => restored.complete('sim-turn-1'), /NO_MATCHING_RUNNING_TURN/);
  assert.equal(restored.dispatches, 0);
});

test('a key binds both the action and the exact input', () => {
  const book = new ReceiptBook();
  book.submit(first);
  const restored = ReceiptBook.restore(book.snapshot());
  for (const change of [{ input: first.input + ' ' }, { action: 'continue' }]) {
    assert.throws(() => restored.submit({ ...first, ...change }), /REQUEST_ID_CONFLICT/);
  }
  assert.equal(restored.dispatches, 0);
});

test('continuations preserve prior turns and reject stale completion', () => {
  const book = new ReceiptBook();
  const a = book.submit(first);
  book.complete(a.turn);
  const b = book.submit(next);
  assert.notEqual(a.turn, b.turn);
  assert.equal(book.dispatches, 2);
  const restored = ReceiptBook.restore(book.snapshot());
  assert.deepEqual(restored.submit(first), { ...a, is_current: false });
  assert.deepEqual(restored.submit(next), b);
  assert.throws(() => restored.complete(a.turn), /NO_MATCHING_RUNNING_TURN/);
  assert.equal(restored.status, 'running');
  restored.complete(b.turn);
  assert.equal(restored.dispatches, 0);
});

test('invalid requests leave no evidence of submission', () => {
  const book = new ReceiptBook();
  assert.throws(() => book.submit({ ...first, id: 'short' }), /INVALID_REQUEST_ID/);
  assert.throws(() => book.submit({ ...first, input: '' }), /INVALID_REQUEST/);
  assert.throws(() => book.submit(next), /INVALID_TRANSITION/);
  assert.equal(book.dispatches, 0);
  assert.equal(book.status, 'idle');
});

test('a snapshot omits raw inputs and rejects duplicate keys or impossible history', () => {
  const book = new ReceiptBook();
  book.complete(book.submit(first).turn);
  book.submit(next);
  const snapshot = book.snapshot();
  for (const value of [first.id, first.input, next.id, next.input]) {
    assert.ok(!snapshot.includes(value));
  }
  const { entries: [a, b] } = JSON.parse(snapshot);
  for (const entries of [[a, a], [b, a], [{ ...a, binding: null }], [{ ...a, phase: 'bad' }]]) {
    assert.throws(() => ReceiptBook.restore(JSON.stringify({ version: 1, entries })), /INVALID_SNAPSHOT/);
  }
  assert.throws(() => ReceiptBook.restore('{'), SyntaxError);
});

test('only the fixed public fields enter the completed sample board', () => {
  const book = new ReceiptBook();
  const receipt = book.submit(first);
  assert.throws(() => exampleBoard(book), /EXAMPLE_NOT_COMPLETE/);
  book.complete(receipt.turn);
  assert.deepEqual(exampleBoard(book), {
    format: 'pw-tasks/1', saved_at: '2026-01-01T00:00:10.000Z', degraded: false,
    rows: [{
      ref: '1'.repeat(24), turn: '2'.repeat(24), project: 'demo', revision: 2,
      status: 'completed', updated: '2026-01-01T00:00:09.000Z', waiting: [],
      checks: { passed: 2, failed: 0 }, files: 1
    }]
  });
});
