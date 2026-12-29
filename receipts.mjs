import { createHash } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest('hex');
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const turn = index => `sim-turn-${index + 1}`;

function identify(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9:_-]{16,128}$/.test(id)) {
    throw new Error('INVALID_REQUEST_ID');
  }
  return digest(id);
}

// One simulated job, with a sequence of turns. All transitions are synchronous.
export class ReceiptBook {
  #entries = [];
  #dispatches = 0;

  // Count simulated attempts in this instance only. Restoring a book does no work.
  get dispatches() { return this.#dispatches; }
  get status() { return this.#entries.at(-1)?.phase ?? 'idle'; }

  receipt(id) {
    const key = identify(id);
    const index = this.#entries.findIndex(entry => entry.key === key);
    if (index < 0) return { delivery: 'unknown' };
    if (this.#entries[index].phase === 'unconfirmed') {
      return { delivery: 'unconfirmed' };
    }
    return {
      delivery: 'accepted',
      turn: turn(index),
      is_current: index === this.#entries.length - 1
    };
  }

  submit({ id, action, input }, outcome = 'recorded') {
    const key = identify(id);
    if (!['start', 'continue'].includes(action) || typeof input !== 'string' || !input.trim()) {
      throw new Error('INVALID_REQUEST');
    }
    if (!['recorded', 'reply-lost', 'uncertain'].includes(outcome)) {
      throw new Error('INVALID_OUTCOME');
    }

    // Check the original binding before checking whether a new turn can start.
    // Otherwise a valid retry could fail just because this job has progressed.
    const binding = digest(JSON.stringify([action, input]));
    const previous = this.#entries.find(entry => entry.key === key);
    if (previous) {
      if (previous.binding !== binding) throw new Error('REQUEST_ID_CONFLICT');
      if (previous.phase === 'unconfirmed') throw new Error('DELIVERY_UNCONFIRMED');
      return this.receipt(id);
    }

    if (this.status === 'unconfirmed') throw new Error('DELIVERY_UNCONFIRMED');
    const required = action === 'start' ? 'idle' : 'completed';
    if (this.status !== required) throw new Error('INVALID_TRANSITION');

    // The two loss points leave different evidence for a subsequent lookup.
    const entry = { key, binding, phase: 'unconfirmed' };
    this.#entries.push(entry);
    this.#dispatches++;
    if (outcome === 'uncertain') throw new Error('REPLY_LOST');
    entry.phase = 'running';
    if (outcome === 'reply-lost') throw new Error('REPLY_LOST');
    return this.receipt(id);
  }

  complete(turnId) {
    const current = this.#entries.at(-1);
    if (current?.phase !== 'running' || turnId !== turn(this.#entries.length - 1)) {
      throw new Error('NO_MATCHING_RUNNING_TURN');
    }
    current.phase = 'completed';
  }

  snapshot() {
    return JSON.stringify({ version: 1, entries: this.#entries });
  }

  static restore(snapshot) {
    const data = JSON.parse(snapshot);
    if (data?.version !== 1 || !Array.isArray(data.entries)) throw new Error('INVALID_SNAPSHOT');
    const book = new ReceiptBook();
    const seen = new Set();
    for (const entry of data.entries) {
      const { key, binding, phase } = entry ?? {};
      if (!isHash(key) || !isHash(binding) || seen.has(key) ||
          !['unconfirmed', 'running', 'completed'].includes(phase) ||
          !['idle', 'completed'].includes(book.status)) {
        throw new Error('INVALID_SNAPSHOT');
      }
      seen.add(key);
      book.#entries.push({ key, binding, phase });
    }
    return book;
  }
}

// Intentionally fixed metadata for one synthetic, explicitly shared result.
// Never spread a request, a receipt or a snapshot into a board row.
export function exampleBoard(book) {
  if (book.status !== 'completed') throw new Error('EXAMPLE_NOT_COMPLETE');
  return {
    format: 'pw-tasks/1',
    saved_at: '2026-01-01T00:00:10.000Z',
    degraded: false,
    rows: [{
      ref: '111111111111111111111111',
      turn: '222222222222222222222222',
      project: 'demo',
      revision: 2,
      status: book.status,
      updated: '2026-01-01T00:00:09.000Z',
      waiting: [],
      checks: { passed: 2, failed: 0 },
      files: 1
    }]
  };
}
