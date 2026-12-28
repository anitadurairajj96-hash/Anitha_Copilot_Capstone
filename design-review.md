# ATM Architecture Design Review

## Review Scope

Reviewed [architecture.md](architecture.md) against [.github/requirements.md](.github/requirements.md) before implementation. This review covers the sample-data demonstration, not a production banking system.

## Findings

| ID | Severity | Finding and impact | Review outcome |
| --- | --- | --- | --- |
| DR-01 | High | A supplied withdrawal total does not determine which withdrawals fall within a 24-hour period. The design cannot demonstrate complete time-based limit enforcement. | Retained as an explicit limitation: measurement of the period is out of scope. Use supplied totals to test the limit comparison only. |
| DR-02 | Medium | The withdrawal flow did not explicitly require the selected account to belong to the validated card or preserve the validation state for the request. | Updated the proposed flow to require an associated account and a valid simulated card session while the card is unlocked. |
| DR-03 | Medium | The service-error flow did not explicitly state whether simulated balances and totals remain unchanged, risking an inconsistent sample transaction. | Updated the proposed flow and validation considerations to require no simulated cash or state changes on failure. |
| DR-04 | Medium | A supplied signed-in state is not authentication. Treating it as a real identity check would create a false security assurance. | Retained as an explicit simulation boundary; real sign-in, authentication, and recovery are out of scope. |
| DR-05 | Low | The PIN counter reset policy is unspecified. Choosing one silently could change card-lock behavior. | Kept the policy out of scope; do not treat any particular reset behavior as an agreed requirement. |

## Decisions and Review Status

- **Previously agreed scope:** Use sample data; do not integrate with a real bank or ATM; exclude app authentication implementation and the method for measuring the 24-hour period.
- **Agreed technology:** Use Node.js and JavaScript with in-memory data for the simulation.
- **Agreed withdrawal safeguards:** Require a valid simulated card session and an associated account for withdrawals; keep sample balances unchanged on failed withdrawals. These decisions are reflected in [architecture.md](architecture.md).
- **Agreed interface and testing:** Use a terminal menu and the Node.js built-in test runner for the simulation.

## Validation Before Implementation

- Test card and PIN validation, lockout after three failures, and rejection while locked.
- Test that withdrawals require a valid simulated session and an account associated with the card.
- Test totals below, exactly at, and above 10,000 using supplied per-card totals.
- Test successful balance updates and unchanged balances, ATM cash, and totals for failed withdrawals.
- Test simulated unlock only for the associated signed-in sample customer; do not claim that authentication has been tested.
- Do not claim real 24-hour window enforcement has been tested while its measurement is out of scope.