'use strict';

const { createSimulatedDispenser } = require('./dispenser');

function createAtm(data, dispenser = createSimulatedDispenser()) {
  const sessions = new Map();

  function invalidateSessions(cardId) {
    for (const [session, sessionCardId] of sessions) {
      if (sessionCardId === cardId) {
        sessions.delete(session);
      }
    }
  }

  function authenticatedCard(session) {
    const cardId = sessions.get(session);
    if (!cardId) {
      return { ok: false, code: 'INVALID_SESSION' };
    }
    if (!isSampleCollection(data?.cards) || !Object.hasOwn(data.cards, cardId)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    const card = data.cards[cardId];
    if (!isValidSampleCard(card)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    return card.locked ? { ok: false, code: 'INVALID_SESSION' } : { ok: true, card };
  }

  function isValidSampleAmount(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function isSampleCollection(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function isValidSampleCard(card) {
    return isSampleCollection(card) && typeof card.pin === 'string' && card.pin.length > 0
      && typeof card.locked === 'boolean' && isValidSampleAmount(card.failedAttempts);
  }

  function sampleAccount(accountId) {
    if (typeof accountId !== 'string' || !data.accounts || typeof data.accounts !== 'object' || !Object.hasOwn(data.accounts, accountId)) {
      return null;
    }
    const account = data.accounts[accountId];
    return account && isValidSampleAmount(account.balance) ? account : null;
  }

  function authenticate(cardId, pin) {
    if (!isSampleCollection(data?.cards)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    if (typeof cardId !== 'string' || !Object.hasOwn(data.cards, cardId) || typeof pin !== 'string') {
      return { ok: false, code: 'INVALID_CARD_OR_PIN' };
    }
    const card = data.cards[cardId];
    if (!isValidSampleCard(card)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    if (card.locked) {
      return { ok: false, code: 'CARD_LOCKED' };
    }
    if (pin !== card.pin) {
      if (card.failedAttempts === Number.MAX_SAFE_INTEGER) {
        return { ok: false, code: 'ATM_SERVICE_ERROR' };
      }
      card.failedAttempts += 1;
      if (card.failedAttempts >= 3) {
        card.locked = true;
        invalidateSessions(cardId);
        return { ok: false, code: 'CARD_LOCKED' };
      }
      return { ok: false, code: 'INVALID_CARD_OR_PIN' };
    }

    const session = Object.freeze({});
    sessions.set(session, cardId);
    return { ok: true, session };
  }

  function getAccounts(session) {
    const result = authenticatedCard(session);
    if (!result.ok) return result;
    const { card } = result;
    if (!Array.isArray(card.accountIds)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    const accounts = [];
    for (const accountId of card.accountIds) {
      const account = sampleAccount(accountId);
      if (!account) {
        return { ok: false, code: 'ATM_SERVICE_ERROR' };
      }
      accounts.push({ id: accountId, balance: account.balance });
    }
    return { ok: true, accounts };
  }

  function unlockCard(request) {
    const { cardId, customerId, phoneNumber, signedIn } = request ?? {};
    if (!isSampleCollection(data?.cards)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    if (typeof cardId !== 'string' || !Object.hasOwn(data.cards, cardId)) {
      return { ok: false, code: 'UNLOCK_NOT_ALLOWED' };
    }
    const card = data.cards[cardId];
    if (!isValidSampleCard(card) || typeof card.customerId !== 'string' || card.customerId.length === 0
      || !isSampleCollection(data.customers) || !Object.hasOwn(data.customers, card.customerId)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    const customer = data.customers[card.customerId];
    if (!isSampleCollection(customer) || typeof customer.phoneNumber !== 'string' || customer.phoneNumber.length === 0) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }

    if (signedIn !== true || card.customerId !== customerId || customer.phoneNumber !== phoneNumber) {
      return { ok: false, code: 'UNLOCK_NOT_ALLOWED' };
    }
    if (!card.locked) {
      return { ok: false, code: 'CARD_NOT_LOCKED' };
    }

    card.locked = false;
    invalidateSessions(cardId);
    return { ok: true };
  }

  function withdraw(session, accountId, amount) {
    const result = authenticatedCard(session);
    if (!result.ok) return result;
    const { card } = result;
    if (!Array.isArray(card.accountIds)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    if (typeof accountId !== 'string' || !card.accountIds.includes(accountId)) {
      return { ok: false, code: 'INVALID_ACCOUNT' };
    }
    const account = sampleAccount(accountId);
    if (!account || !isValidSampleAmount(data.atmCash) || !isValidSampleAmount(card.withdrawalTotal)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return { ok: false, code: 'INVALID_AMOUNT' };
    }
    if (card.withdrawalTotal + amount > 10000) {
      return { ok: false, code: 'WITHDRAWAL_LIMIT' };
    }

    if (account.balance < amount) {
      return { ok: false, code: 'INSUFFICIENT_BALANCE' };
    }
    if (data.atmCash < amount) {
      return { ok: false, code: 'INSUFFICIENT_CASH' };
    }
    if (!dispenser.dispense(amount)) {
      return { ok: false, code: 'ATM_SERVICE_ERROR' };
    }

    account.balance -= amount;
    data.atmCash -= amount;
    card.withdrawalTotal += amount;
    return { ok: true, amount, balance: account.balance };
  }

  return { authenticate, getAccounts, unlockCard, withdraw };
}

module.exports = { createAtm };