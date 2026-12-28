# ATM Cash Withdrawal Architecture

## Status and Scope

This document proposes a high-level design for the sample-data demonstration described in [.github/requirements.md](.github/requirements.md). It is not an implemented system or a production ATM design.

The demonstration has no real bank, ATM hardware, or app authentication integration. The method for measuring the 24-hour withdrawal period is out of scope.

## Component Diagram

```mermaid
flowchart LR
    Customer[Customer] --> Interface[ATM and app simulation]
    Interface --> Card[Card and PIN service]
    Interface --> Withdrawal[Withdrawal service]
    Interface --> Unlock[Card unlock service]
    Card --> Data[In-memory sample data]
    Withdrawal --> Data
    Withdrawal --> Dispenser[Simulated cash dispenser]
    Unlock --> Data
```

All components run locally in one process. The app simulation represents the unlock workflow; it does not implement sign-in.

## Components and Responsibilities

| Component | Responsibility |
| --- | --- |
| ATM and app simulation | Accept sample card, PIN, account, and amount inputs; offer a simulated unlock action; display results. |
| Card and PIN service | Validate a sample card and PIN, track failed attempts, and prevent further attempts when the card is locked. |
| Withdrawal service | Check the supplied per-card period total, account balance, and ATM cash; coordinate a simulated withdrawal and state updates. |
| Card unlock service | Unlock a sample card only when the simulation supplies a signed-in state for the associated customer and registered phone number. |
| In-memory sample data | Store sample cards, customer associations, accounts, balances, card status, failed attempts, withdrawal totals, and ATM cash. |
| Simulated cash dispenser | Model cash dispensing and the specified ATM service error without controlling hardware. |

## Technology Choices

| Choice | Recommendation and tradeoff |
| --- | --- |
| Runtime and language | Node.js and JavaScript provide a straightforward local simulation without requiring separate services. |
| Interface | A command-line interface can represent both ATM and app actions with minimal setup; it is not a real ATM or mobile app. |
| Data storage | In-memory sample data keeps the demonstration self-contained, but state is lost when the process exits. |
| Tests | The Node.js built-in test runner avoids an additional test framework dependency. |

A web interface and persistent database are alternatives if later requirements need them; neither is necessary for the current demonstration.

## Withdrawal Data Flow

1. The customer enters a sample card and PIN. The card service rejects a locked card and locks the card after three failed PIN attempts.
2. After successful validation, the customer selects an account associated with that card and a withdrawal amount. The withdrawal service accepts the request only while the simulated card validation remains valid and the card is unlocked.
3. The withdrawal service checks that the supplied period total plus the requested amount does not exceed 10,000 per card. A total of exactly 10,000 is allowed when all other checks pass.
4. The service checks the selected account balance and simulated ATM cash. Insufficient funds or cash result in no cash dispensed; an appropriate message is shown for insufficient balance.
5. On simulated success, the service records the cash dispensed and updates the account balance, ATM cash, and per-card total. For a simulated service error, the interface shows an appropriate message; no cash is dispensed and none of these sample balances or totals changes.

The demonstration processes withdrawals sequentially and treats a successful simulated withdrawal and its sample-data updates as one operation. This does not model real hardware failures or concurrent bank transactions.

## Card Unlock Data Flow

1. The app simulation supplies a signed-in state associated with a sample customer and their registered phone number.
2. The unlock service checks that the simulated signed-in customer is associated with the locked sample card.
3. The service unlocks the card and the interface reports the result.

The signed-in state is a test or demonstration input, not proof of identity. Actual sign-in, authentication, and account recovery remain out of scope.

## Assumptions and Limitations

- The per-card total for the relevant 24-hour period is supplied as sample data. The simulation compares and updates that total but does not calculate the period or expire prior withdrawals.
- Because the period measurement is unspecified, the design cannot establish or fully validate real 24-hour limit enforcement.
- The requirements do not specify currency, the PIN counter reset policy, or additional recovery rules; this design does not define them.
- The demonstration accepts positive whole sample units only. It has no automatic PIN-attempt reset; attempts remain after unlock until the simulation restarts. These are implementation limitations, not agreed currency or reset policies.
- Only sample identities, cards, and PINs are used. PINs should not be logged. This simulation is not suitable for real customer data.
- The in-memory, single-process design does not provide production persistence, concurrency control, or real transaction guarantees.

## Validation Considerations

- Verify valid and incorrect PINs, locking after three failures, and rejection while locked.
- Verify withdrawals require a valid simulated card session and an account associated with that card.
- Verify that the simulated app unlocks an associated card only with the supplied signed-in state.
- Check the per-card limit below, exactly at, and above 10,000 using supplied period totals, including withdrawals across accounts associated with the same card.
- Verify successful balance and simulated cash updates, insufficient account balance, insufficient ATM cash, and the specified service error.
- Check that failed withdrawals dispense no cash and leave the account balance, ATM cash, and per-card total unchanged.
- Treat real 24-hour window measurement and authentication as unvalidated, out-of-scope capabilities.