# ATM Simulation Implementation Plan

## Status and Scope

This plan is approved, based on [architecture.md](architecture.md), [.github/requirements.md](.github/requirements.md), and [design-review.md](design-review.md). The sample simulation and its planned tests are implemented; production capabilities remain out of scope.

Use Node.js, JavaScript, in-memory sample data, a terminal menu, and the Node.js built-in test runner. No real bank, ATM hardware, app authentication, or 24-hour window measurement is included.

## Prioritized Tasks

Tasks are listed in dependency order. A task is blocked until every dependency and any stated decision is complete. P1 is required for the simulation and its validation; P2 completes the demonstration and handoff.

| ID | Priority | Task and expected result | Dependencies | Blockers |
| --- | --- | --- | --- | --- |
| T01 | P1 | Choose the test runner: Node.js built-in test runner. **Complete.** | None | None. |
| T02 | P1 | Choose the demonstration interface: terminal menu. **Complete.** | None | None. |
| T03 | P1 | Set up the local Node.js and JavaScript project without real integrations. **Complete.** | None | None. |
| T04 | P1 | Create in-memory fictional customers, cards, account associations, balances, ATM cash, and supplied per-card withdrawal totals. **Complete.** | T03 | None. |
| T05 | P1 | Implement sample card and PIN validation, simulated sessions, three-attempt lockout, and locked-card rejection. **Complete.** | T04 | None. PIN counter reset remains unspecified. |
| T06 | P1 | Implement simulated card unlock using a supplied signed-in customer state and the associated registered phone number. **Complete.** | T04, T05 | None. Actual authentication remains out of scope. |
| T07 | P1 | Implement the simulated cash dispenser and a controllable service-error outcome. **Complete.** | T04 | None. |
| T08 | P1 | Implement withdrawals: check the simulated session, card-account association, supplied per-card total, account balance, and ATM cash; update sample state only on success. **Complete.** | T04, T05, T07 | None. Supplied totals do not establish a real 24-hour window. |
| T09 | P1 | Add and run component tests for cards, unlock, dispensing, and withdrawals, including failure and boundary cases below, at, and above 10,000. **Complete.** | T01, T04, T05, T06, T07, T08 | None. |
| T10 | P2 | Add the terminal menu for the ATM and simulated app workflows, including the specified messages. **Complete.** | T02, T05, T06, T08 | None. |
| T11 | P2 | Run end-to-end simulation checks for successful withdrawal, rejected withdrawals, card lockout, and simulated unlock. **Complete.** | T09, T10 | None. |
| T12 | P2 | Document setup, how to run and test the simulation, and its sample-only limitations. **Complete.** | T11 | None. |

All planned sample-simulation tasks are complete. The latest test run passed all 26 tests; see [README.md](README.md) for run instructions and implementation limitations.

## Validation and Boundaries

- Confirm incorrect PIN messages, lockout after three failures, rejection while locked, and unlock only for the associated simulated signed-in customer.
- Confirm that withdrawals require a valid simulated card session and an associated account.
- Use supplied per-card totals to test the limit below, exactly at, and above 10,000, including withdrawals across accounts associated with the same card.
- Confirm successful account balance, ATM cash, and total updates. On failed withdrawals, verify no cash is dispensed and those values are unchanged.
- Exercise insufficient account balance, insufficient ATM cash, and the specified service error; check required messages.
- Use fictional data only and avoid logging PINs. The signed-in state is a simulation input, not authentication.
- Do not claim real 24-hour enforcement, real authentication, persistence, concurrency, or hardware transaction guarantees have been implemented or validated.

## Known Limitations

The reviewed missing PIN-attempt counter and affected card or customer data cases now return a service error and have regression tests. Normal three-attempt lockout remains in scope. The simulation does not guarantee handling of every possible corrupted sample-data scenario.

## Out of Scope

Real bank and ATM integrations, authentication and recovery implementation, defining the 24-hour measurement, currency, PIN counter reset rules, and additional failure scenarios remain out of scope. Any expansion requires a separate decision before it is planned or implemented.