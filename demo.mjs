import { ReceiptBook, exampleBoard } from './receipts.mjs';

const request = { id: 'sim-request-00001', action: 'start', input: 'Count three sample rows' };

function expectError(operation, code) {
  try {
    operation();
  } catch (error) {
    if (error.message === code) return code;
    throw error;
  }
  throw new Error(`Expected ${code}`);
}

function recover() {
  const original = new ReceiptBook();
  expectError(() => original.submit(request, 'reply-lost'), 'REPLY_LOST');
  const restored = ReceiptBook.restore(original.snapshot());
  const receipt = restored.receipt(request.id);
  const statusAtLookup = restored.status;
  restored.submit(request);
  restored.complete(receipt.turn);
  return { restored, receipt, statusAtLookup };
}


function explain({ restored, receipt, statusAtLookup }) {
  console.log('Reply lost after acceptance. Restarted from an in-memory snapshot.');
  console.log('Same-key lookup:', receipt.delivery, '| task:', statusAtLookup);
  console.log('Same-key retry | new dispatches:', restored.dispatches);
  console.log('After a separate completion event:', restored.status);

  const changed = { ...request, input: 'Count seven sample rows' };
  console.log('Changed input:', expectError(() => restored.submit(changed), 'REQUEST_ID_CONFLICT'));

  const ambiguous = new ReceiptBook();
  expectError(() => ambiguous.submit(request, 'uncertain'), 'REPLY_LOST');
  const restarted = ReceiptBook.restore(ambiguous.snapshot());
  console.log('Reply lost without evidence of acceptance:', restarted.receipt(request.id).delivery);
  console.log('Retry blocked:', expectError(() => restarted.submit(request), 'DELIVERY_UNCONFIRMED'),
    '| new dispatches:', restarted.dispatches);
}

const result = recover();
if (process.argv.includes('--board')) {
  console.log(JSON.stringify(exampleBoard(result.restored)));
} else {
  explain(result);
}
