'use strict';

const readline = require('node:readline');
const { Writable } = require('node:stream');
const { createSampleData } = require('./sample-data');
const { createSimulatedDispenser } = require('./dispenser');
const { createAtm } = require('./atm');

const messages = {
  INVALID_CARD_OR_PIN: 'Invalid sample card or PIN.',
  CARD_LOCKED: 'Card is locked.',
  INVALID_SESSION: 'Insert a sample card and enter its PIN first.',
  INVALID_ACCOUNT: 'Account is not associated with this card.',
  INVALID_AMOUNT: 'Enter a positive whole number of sample units.',
  WITHDRAWAL_LIMIT: 'Withdrawal exceeds the per-card limit.',
  INSUFFICIENT_BALANCE: 'Insufficient account balance.',
  INSUFFICIENT_CASH: 'Insufficient ATM cash.',
  ATM_SERVICE_ERROR: 'ATM service error. No cash was dispensed.',
  UNLOCK_NOT_ALLOWED: 'Simulated unlock is not allowed.',
  CARD_NOT_LOCKED: 'Card is not locked.'
};

async function runCli(input = process.stdin, output = process.stdout) {
  const data = createSampleData();
  const dispenser = createSimulatedDispenser();
  const atm = createAtm(data, dispenser);
  const interactive = Boolean(input.isTTY);
  if (interactive && typeof input.setRawMode !== 'function') {
    throw new Error('Interactive input cannot be masked.');
  }
  const mutedOutput = interactive ? new Writable({ write(chunk, encoding, callback) { callback(); } }) : undefined;
  if (mutedOutput) {
    mutedOutput.columns = output.columns || 80;
    mutedOutput.isTTY = true;
  }
  const reader = readline.createInterface({ input, output: mutedOutput, terminal: interactive, crlfDelay: Infinity });
  if (interactive && input.isRaw !== true) {
    reader.close();
    mutedOutput.end();
    throw new Error('Interactive input cannot be masked.');
  }
  const lines = reader[Symbol.asyncIterator]();
  let session = null;
  let serviceError = false;
  let activePrompt = null;

  function renderInput(character, key) {
    if (!activePrompt || key?.name === 'return' || key?.name === 'enter') return;
    const displayed = activePrompt.masked ? '*'.repeat(Array.from(reader.line).length) : reader.line;
    output.write(`\r\x1b[2K${activePrompt.text}${displayed}`);
  }

  if (interactive) {
    reader.on('line', () => { activePrompt = null; });
    input.on('keypress', renderInput);
  }

  async function ask(prompt, masked = false) {
    if (interactive) activePrompt = { text: prompt, masked };
    output.write(prompt);
    const answer = await lines.next();
    if (interactive) {
      activePrompt = null;
      output.write('\n');
    }
    return answer.done ? null : answer.value.trim();
  }

  function showResult(result, successMessage) {
    output.write(`${result.ok ? successMessage : messages[result.code]}\n`);
  }

  output.write('ATM simulation: fictional data only. Do not enter real card details or PINs.\n');
  try {
    while (true) {
      output.write('\n1. Insert sample card\n2. Withdraw\n3. Simulate app unlock\n4. Toggle simulated ATM service error\n5. Exit\n');
      const choice = await ask('Choose an option: ');
      if (choice === null || choice === '5') {
        break;
      }

      if (choice === '1') {
        const cardId = await ask('Sample card ID: ');
        const pin = await ask('Sample PIN: ', true);
        if (cardId === null || pin === null) break;
        const result = atm.authenticate(cardId, pin);
        session = result.ok ? result.session : null;
        showResult(result, 'Card validated.');
      } else if (choice === '2') {
        const accounts = atm.getAccounts(session);
        if (!accounts.ok) {
          showResult(accounts, '');
          continue;
        }
        for (const account of accounts.accounts) {
          output.write(`${account.id}: ${account.balance} sample units\n`);
        }
        const accountId = await ask('Account ID: ');
        const inputAmount = await ask('Amount in whole sample units: ');
        if (accountId === null || inputAmount === null) break;
        const amount = /^\d+$/.test(inputAmount) ? Number(inputAmount) : NaN;
        const result = atm.withdraw(session, accountId, amount);
        showResult(result, `Dispensed ${amount} sample units. Balance: ${result.balance} sample units.`);
      } else if (choice === '3') {
        const cardId = await ask('Sample card ID: ');
        const customerId = await ask('Sample customer ID: ');
        const phoneNumber = await ask('Sample registered phone number: ');
        const signedIn = await ask('Simulate signed-in state? (yes/no): ');
        if ([cardId, customerId, phoneNumber, signedIn].includes(null)) break;
        const result = atm.unlockCard({ cardId, customerId, phoneNumber, signedIn: signedIn.toLowerCase() === 'yes' });
        session = null;
        showResult(result, 'Card unlocked. Insert the card again.');
      } else if (choice === '4') {
        serviceError = !serviceError;
        dispenser.setServiceError(serviceError);
        output.write(`Simulated ATM service error ${serviceError ? 'enabled' : 'disabled'}.\n`);
      } else {
        output.write('Choose an option from 1 to 5.\n');
      }
    }
  } finally {
    reader.close();
    if (interactive) input.removeListener('keypress', renderInput);
    if (mutedOutput) mutedOutput.end();
  }
  output.write('Simulation ended.\n');
}

if (require.main === module) {
  runCli().catch(() => {
    process.stderr.write('The simulation could not continue.\n');
    process.exitCode = 1;
  });
}

module.exports = { runCli };