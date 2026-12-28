'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { PassThrough } = require('node:stream');
const { createSampleData } = require('../src/sample-data');
const { createAtm } = require('../src/atm');
const { createSimulatedDispenser } = require('../src/dispenser');
const { runCli } = require('../src/cli');

function createInteractiveTerminal() {
  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = (enabled) => { input.isRaw = enabled; return input; };
  const output = new PassThrough();
  output.isTTY = true;
  output.columns = 80;
  let transcript = '';
  output.on('data', (chunk) => { transcript += chunk.toString(); });

  function waitForOutput(text) {
    if (transcript.includes(text)) return Promise.resolve();
    return new Promise((resolve) => {
      function checkOutput() {
        if (transcript.includes(text)) {
          output.removeListener('data', checkOutput);
          resolve();
        }
      }
      output.on('data', checkOutput);
    });
  }

  return { input, output, waitForOutput, getTranscript: () => transcript };
}

test('sample data is independent for each simulation', () => {
  const first = createSampleData();
  const second = createSampleData();

  first.cards['CARD-1'].locked = true;
  first.accounts['ACCOUNT-1'].balance = 0;
  first.atmCash = 0;

  assert.equal(second.cards['CARD-1'].locked, false);
  assert.equal(second.accounts['ACCOUNT-1'].balance, 15000);
  assert.equal(second.atmCash, 20000);
  assert.deepEqual(second.cards['CARD-1'].accountIds, ['ACCOUNT-1', 'ACCOUNT-2']);
});

test('valid card and PIN allow account selection', () => {
  const atm = createAtm(createSampleData());
  const login = atm.authenticate('CARD-1', '1234');

  assert.equal(login.ok, true);
  assert.deepEqual(atm.getAccounts(login.session).accounts.map((account) => account.id), ['ACCOUNT-1', 'ACCOUNT-2']);
  assert.equal(atm.getAccounts({}).code, 'INVALID_SESSION');
  assert.equal(atm.authenticate('MISSING', '1234').code, 'INVALID_CARD_OR_PIN');
});

test('missing or invalid sample account data returns a service error during account selection', () => {
  const corruptions = [
    (data) => { delete data.accounts['ACCOUNT-1']; },
    (data) => { delete data.accounts['ACCOUNT-1'].balance; },
    (data) => { data.accounts['ACCOUNT-1'].balance = NaN; },
    (data) => { data.accounts['ACCOUNT-1'].balance = -1; },
    (data) => { data.accounts = null; },
    (data) => { data.cards['CARD-1'].accountIds = null; }
  ];

  for (const corrupt of corruptions) {
    const data = createSampleData();
    const atm = createAtm(data);
    const { session } = atm.authenticate('CARD-1', '1234');
    corrupt(data);
    const initial = structuredClone(data);

    assert.deepEqual(atm.getAccounts(session), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(data, initial);
  }
});

test('missing or invalid withdrawal data returns a service error without dispensing or changing state', () => {
  const corruptions = [
    (data) => { delete data.accounts['ACCOUNT-1']; },
    (data) => { data.accounts = null; },
    (data) => { data.cards['CARD-1'].accountIds = null; },
    (data) => { delete data.accounts['ACCOUNT-1'].balance; },
    (data) => { data.accounts['ACCOUNT-1'].balance = NaN; },
    (data) => { data.accounts['ACCOUNT-1'].balance = -1; },
    (data) => { data.accounts['ACCOUNT-1'].balance = '100'; },
    (data) => { delete data.atmCash; },
    (data) => { data.atmCash = Infinity; },
    (data) => { data.atmCash = -1; },
    (data) => { delete data.cards['CARD-1'].withdrawalTotal; },
    (data) => { data.cards['CARD-1'].withdrawalTotal = NaN; },
    (data) => { data.cards['CARD-1'].withdrawalTotal = -1; }
  ];

  for (const corrupt of corruptions) {
    const data = createSampleData();
    let dispenseCalls = 0;
    const dispenser = { dispense() { dispenseCalls += 1; return true; } };
    const atm = createAtm(data, dispenser);
    const { session } = atm.authenticate('CARD-1', '1234');
    corrupt(data);
    const initial = structuredClone(data);

    assert.deepEqual(atm.withdraw(session, 'ACCOUNT-1', 100), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.equal(dispenseCalls, 0);
    assert.deepEqual(data, initial);
  }
});

test('zero sample balances are valid and result in an insufficient-funds response', () => {
  const data = createSampleData();
  data.accounts['ACCOUNT-1'].balance = 0;
  data.atmCash = 0;
  data.cards['CARD-1'].withdrawalTotal = 0;
  const atm = createAtm(data);
  const { session } = atm.authenticate('CARD-1', '1234');

  assert.equal(atm.getAccounts(session).ok, true);
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 1).code, 'INSUFFICIENT_BALANCE');
  data.accounts['ACCOUNT-1'].balance = 1;
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 1).code, 'INSUFFICIENT_CASH');
});

test('three failed PIN attempts lock the card and invalidate sessions', () => {
  const data = createSampleData();
  const atm = createAtm(data);
  const login = atm.authenticate('CARD-1', '1234');

  assert.equal(atm.authenticate('CARD-1', '0000').code, 'INVALID_CARD_OR_PIN');
  assert.equal(atm.authenticate('CARD-1', '0000').code, 'INVALID_CARD_OR_PIN');
  assert.equal(atm.authenticate('CARD-1', '0000').code, 'CARD_LOCKED');
  assert.equal(atm.authenticate('CARD-1', '1234').code, 'CARD_LOCKED');
  assert.equal(atm.getAccounts(login.session).code, 'INVALID_SESSION');
  assert.equal(data.cards['CARD-1'].failedAttempts, 3);
});

test('missing or invalid PIN-attempt counters fail safely without changing sample data', () => {
  for (const invalidCounter of [undefined, null, NaN, Infinity, -1, 0.5, '0']) {
    const data = createSampleData();
    const atm = createAtm(data);
    const { session } = atm.authenticate('CARD-1', '1234');
    data.cards['CARD-1'].failedAttempts = invalidCounter;
    const initial = structuredClone(data);

    assert.deepEqual(atm.authenticate('CARD-1', '0000'), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.authenticate('CARD-1', '1234'), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.getAccounts(session), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.withdraw(session, 'ACCOUNT-1', 100), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(data, initial);
  }
});

test('missing or invalid sample card records fail safely', () => {
  const corruptions = [
    (data) => { data.cards['CARD-1'] = null; },
    (data) => { delete data.cards['CARD-1'].pin; },
    (data) => { data.cards['CARD-1'].pin = ''; },
    (data) => { delete data.cards['CARD-1'].locked; },
    (data) => { data.cards['CARD-1'].locked = null; }
  ];

  for (const corrupt of corruptions) {
    const data = createSampleData();
    const atm = createAtm(data);
    const { session } = atm.authenticate('CARD-1', '1234');
    corrupt(data);
    const initial = structuredClone(data);

    assert.deepEqual(atm.authenticate('CARD-1', '1234'), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.getAccounts(session), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.withdraw(session, 'ACCOUNT-1', 100), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.unlockCard({ cardId: 'CARD-1', customerId: 'CUSTOMER-1', phoneNumber: '555-0101', signedIn: true }), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(data, initial);
  }
});

test('a removed card record invalidates an existing session without changing data', () => {
  const data = createSampleData();
  const atm = createAtm(data);
  const { session } = atm.authenticate('CARD-1', '1234');
  delete data.cards['CARD-1'];
  const initial = structuredClone(data);

  assert.deepEqual(atm.getAccounts(session), { ok: false, code: 'ATM_SERVICE_ERROR' });
  assert.deepEqual(atm.withdraw(session, 'ACCOUNT-1', 100), { ok: false, code: 'ATM_SERVICE_ERROR' });
  assert.deepEqual(atm.authenticate('CARD-1', '1234'), { ok: false, code: 'INVALID_CARD_OR_PIN' });
  assert.deepEqual(data, initial);
});

test('a PIN-attempt counter that cannot be incremented fails safely', () => {
  const data = createSampleData();
  data.cards['CARD-1'].failedAttempts = Number.MAX_SAFE_INTEGER;
  const atm = createAtm(data);
  const initial = structuredClone(data);

  assert.deepEqual(atm.authenticate('CARD-1', '0000'), { ok: false, code: 'ATM_SERVICE_ERROR' });
  assert.deepEqual(data, initial);
});

test('missing or invalid card collections fail safely for card and session operations', () => {
  for (const invalidCards of [undefined, null, [], 'invalid']) {
    const data = createSampleData();
    const atm = createAtm(data);
    const { session } = atm.authenticate('CARD-1', '1234');
    data.cards = invalidCards;
    const initial = structuredClone(data);

    assert.deepEqual(atm.authenticate('CARD-1', '1234'), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.getAccounts(session), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.withdraw(session, 'ACCOUNT-1', 100), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(atm.unlockCard({ cardId: 'CARD-1', customerId: 'CUSTOMER-1', phoneNumber: '555-0101', signedIn: true }), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(data, initial);
  }
});

test('missing or invalid associated customer data fails safely during simulated unlock', () => {
  const corruptions = [
    (data) => { delete data.customers; },
    (data) => { data.customers = null; },
    (data) => { data.customers = []; },
    (data) => { delete data.customers['CUSTOMER-1']; },
    (data) => { delete data.customers['CUSTOMER-1'].phoneNumber; },
    (data) => { data.customers['CUSTOMER-1'].phoneNumber = ''; },
    (data) => { delete data.cards['CARD-1'].customerId; }
  ];

  for (const corrupt of corruptions) {
    const data = createSampleData();
    data.cards['CARD-1'].locked = true;
    const atm = createAtm(data);
    corrupt(data);
    const initial = structuredClone(data);

    assert.deepEqual(atm.unlockCard({ cardId: 'CARD-1', customerId: 'CUSTOMER-1', phoneNumber: '555-0101', signedIn: true }), { ok: false, code: 'ATM_SERVICE_ERROR' });
    assert.deepEqual(data, initial);
  }
});

test('unlock requires the associated simulated signed-in customer', () => {
  const data = createSampleData();
  const atm = createAtm(data);
  data.cards['CARD-1'].locked = true;
  const request = { cardId: 'CARD-1', customerId: 'CUSTOMER-1', phoneNumber: '555-0101', signedIn: true };

  assert.equal(atm.unlockCard({ ...request, signedIn: false }).code, 'UNLOCK_NOT_ALLOWED');
  assert.equal(atm.unlockCard().code, 'UNLOCK_NOT_ALLOWED');
  assert.equal(atm.unlockCard(null).code, 'UNLOCK_NOT_ALLOWED');
  assert.equal(atm.unlockCard({ ...request, customerId: 'OTHER' }).code, 'UNLOCK_NOT_ALLOWED');
  assert.equal(atm.unlockCard({ ...request, phoneNumber: '555-9999' }).code, 'UNLOCK_NOT_ALLOWED');
  assert.equal(data.cards['CARD-1'].locked, true);
  assert.equal(atm.unlockCard(request).ok, true);
  assert.equal(atm.authenticate('CARD-1', '1234').ok, true);
});

test('successful withdrawals update balances and share the card limit across accounts', () => {
  const data = createSampleData();
  const atm = createAtm(data);
  const { session } = atm.authenticate('CARD-1', '1234');
  data.cards['CARD-1'].withdrawalTotal = 9000;

  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 999).ok, true);
  assert.equal(atm.withdraw(session, 'ACCOUNT-2', 1).ok, true);
  assert.equal(data.cards['CARD-1'].withdrawalTotal, 10000);
  assert.equal(data.accounts['ACCOUNT-1'].balance, 14001);
  assert.equal(data.accounts['ACCOUNT-2'].balance, 7999);
  assert.equal(data.atmCash, 19000);
  assert.equal(atm.withdraw(session, 'ACCOUNT-2', 1).code, 'WITHDRAWAL_LIMIT');
});

test('withdrawal rejects invalid sessions, accounts, and amounts without changing balances', () => {
  const data = createSampleData();
  const atm = createAtm(data);
  const { session } = atm.authenticate('CARD-1', '1234');
  const initial = structuredClone(data);

  assert.equal(atm.withdraw({}, 'ACCOUNT-1', 100).code, 'INVALID_SESSION');
  assert.equal(atm.withdraw(session, 'OTHER', 100).code, 'INVALID_ACCOUNT');
  for (const amount of [0, -1, 1.5, NaN, Infinity, '100']) {
    assert.equal(atm.withdraw(session, 'ACCOUNT-1', amount).code, 'INVALID_AMOUNT');
  }
  assert.deepEqual(data, initial);
});

test('insufficient balance, ATM cash, and service errors do not change balances', () => {
  const data = createSampleData();
  const dispenser = createSimulatedDispenser();
  const atm = createAtm(data, dispenser);
  const { session } = atm.authenticate('CARD-1', '1234');

  data.accounts['ACCOUNT-1'].balance = 50;
  let initial = structuredClone(data);
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 100).code, 'INSUFFICIENT_BALANCE');
  assert.deepEqual(data, initial);

  data.accounts['ACCOUNT-1'].balance = 1000;
  data.atmCash = 50;
  initial = structuredClone(data);
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 100).code, 'INSUFFICIENT_CASH');
  assert.deepEqual(data, initial);

  data.atmCash = 1000;
  dispenser.setServiceError(true);
  initial = structuredClone(data);
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 100).code, 'ATM_SERVICE_ERROR');
  assert.deepEqual(data, initial);
  dispenser.setServiceError(false);
  assert.equal(atm.withdraw(session, 'ACCOUNT-1', 100).ok, true);
});

test('terminal workflow completes a sample withdrawal', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js')], {
    input: '1\nCARD-1\n1234\n2\nACCOUNT-1\n100\n5\n',
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Card validated\./);
  assert.match(result.stdout, /Dispensed 100 sample units\. Balance: 14900 sample units\./);
  assert.match(result.stdout, /Simulation ended\./);
  assert.doesNotMatch(result.stdout, /1234/);
});

test('interactive terminal masks the sample PIN', { timeout: 5000 }, async () => {
  const { input, output, waitForOutput, getTranscript } = createInteractiveTerminal();
  const running = runCli(input, output);
  try {
    input.write('1\r');
    await waitForOutput('Sample card ID: ');
    input.write('CARD-1\r');
    await waitForOutput('Sample PIN: ');
    input.write('12\x7f234\r');
    await waitForOutput('Card validated.');
    input.write('5\r');
    await running;

    assert.match(getTranscript(), /\*{4}/);
    assert.doesNotMatch(getTranscript(), /1234/);
    assert.equal(input.isRaw, false);
  } finally {
    input.end();
    output.end();
  }
});

test('interactive terminal does not echo a PIN pasted with the preceding answer', { timeout: 5000 }, async () => {
  const { input, output, waitForOutput, getTranscript } = createInteractiveTerminal();
  const running = runCli(input, output);
  try {
    input.write('1\r');
    await waitForOutput('Sample card ID: ');
    input.write('CARD-1\r1234\r');
    await waitForOutput('Card validated.');
    input.write('5\r');
    await running;

    assert.doesNotMatch(getTranscript(), /1234/);
    assert.equal(input.isRaw, false);
  } finally {
    input.end();
    output.end();
  }
});

test('interactive input without raw-mode support fails before prompting', async () => {
  const input = new PassThrough();
  input.isTTY = true;
  const output = new PassThrough();

  await assert.rejects(runCli(input, output), /Interactive input cannot be masked/);
  input.end();
  output.end();
});

test('interactive input fails safely when raw mode is not enabled', async () => {
  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = () => input;
  const output = new PassThrough();
  output.resume();

  const running = runCli(input, output);
  input.end('5\r');
  await assert.rejects(running, /Interactive input cannot be masked/);
  assert.equal(input.isRaw, false);
  output.end();
});

test('interrupting interactive PIN entry restores terminal mode without echoing the PIN', { timeout: 5000 }, async () => {
  const { input, output, waitForOutput, getTranscript } = createInteractiveTerminal();
  const running = runCli(input, output);
  try {
    input.write('1\r');
    await waitForOutput('Sample card ID: ');
    input.write('CARD-1\r');
    await waitForOutput('Sample PIN: ');
    input.write('1234\x03');
    await running;

    assert.doesNotMatch(getTranscript(), /1234/);
    assert.equal(input.isRaw, false);
  } finally {
    input.end();
    output.end();
  }
});

test('terminal workflow locks, unlocks, and validates a sample card again', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js')], {
    input: '1\nCARD-1\n0000\n1\nCARD-1\n0000\n1\nCARD-1\n0000\n3\nCARD-1\nCUSTOMER-1\n555-0101\nyes\n1\nCARD-1\n1234\n5\n',
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Card is locked\./);
  assert.match(result.stdout, /Card unlocked\./);
  assert.match(result.stdout, /Card validated\./);
});

test('terminal workflow reports simulated ATM service errors', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js')], {
    input: '1\nCARD-1\n1234\n4\n2\nACCOUNT-1\n100\n5\n',
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ATM service error\. No cash was dispensed\./);
  assert.doesNotMatch(result.stdout, /Dispensed 100 sample units/);
});

test('terminal workflow rejects insufficient balance and an exceeded card limit', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js')], {
    input: '1\nCARD-1\n1234\n2\nACCOUNT-2\n9000\n2\nACCOUNT-1\n9000\n2\nACCOUNT-2\n1001\n5\n',
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Insufficient account balance\./);
  assert.match(result.stdout, /Dispensed 9000 sample units\. Balance: 6000 sample units\./);
  assert.match(result.stdout, /Withdrawal exceeds the per-card limit\./);
  assert.doesNotMatch(result.stdout, /Dispensed 1001 sample units/);
});

test('terminal exits cleanly when input ends during a prompt', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../src/cli.js')], {
    input: '1\nCARD-1\n',
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Simulation ended\./);
});