'use strict';

function createSampleData() {
  return {
    customers: {
      'CUSTOMER-1': { id: 'CUSTOMER-1', phoneNumber: '555-0101' }
    },
    cards: {
      'CARD-1': {
        id: 'CARD-1',
        customerId: 'CUSTOMER-1',
        pin: '1234',
        failedAttempts: 0,
        locked: false,
        accountIds: ['ACCOUNT-1', 'ACCOUNT-2'],
        withdrawalTotal: 0
      }
    },
    accounts: {
      'ACCOUNT-1': { id: 'ACCOUNT-1', balance: 15000 },
      'ACCOUNT-2': { id: 'ACCOUNT-2', balance: 8000 }
    },
    atmCash: 20000
  };
}

module.exports = { createSampleData };