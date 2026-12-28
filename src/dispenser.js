'use strict';

function createSimulatedDispenser() {
  let serviceError = false;

  return {
    setServiceError(enabled) {
      if (typeof enabled !== 'boolean') {
        throw new TypeError('Service error state must be a boolean');
      }
      serviceError = enabled;
    },
    dispense() {
      return !serviceError;
    }
  };
}

module.exports = { createSimulatedDispenser };