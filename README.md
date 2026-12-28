# ATM Cash Withdrawal Simulation

This is a local, sample-data demonstration, not a real ATM or banking application. Do not enter real card details, PINs, phone numbers, or customer data.

## Requirements

- Node.js 20 or later.
- No external packages or bank/ATM connections are required.

## Run

From the project directory:

```powershell
node src/cli.js
```

Choose a menu option to validate a sample card, withdraw, simulate app unlock, toggle an ATM service error, or exit. The following values are fictional and only work in this simulation:

In an interactive terminal, sample PIN entry is masked. If the terminal cannot enter raw mode, the simulation stops instead of prompting. Piped input is not protected by terminal masking. This does not make the simulation suitable for real PINs.

| Sample field | Value |
| --- | --- |
| Card ID | `CARD-1` |
| PIN | `1234` |
| Customer ID | `CUSTOMER-1` |
| Registered phone | `555-0101` |
| Account IDs | `ACCOUNT-1`, `ACCOUNT-2` |

For unlock, choose the simulated app unlock option and confirm the simulated signed-in state. This is not real sign-in or identity verification.

## Test

```powershell
node --test
```

The tests cover sample state isolation, card validation and lockout, missing or invalid sample data, simulated unlock, withdrawal boundaries and failures, and terminal workflows.

## Verification

The latest local verification run passed 26 tests. It also covered PIN masking, missing sample data, three-attempt lockout, withdrawal boundaries, and terminal workflows.

## Limitations

- Amounts must be positive whole sample units; no currency or real denomination rules are modeled.
- The per-card total starts from sample data and is updated during the run. The simulation does not calculate or expire withdrawals over a 24-hour period.
- No PIN counter reset policy was specified. The simulator does not reset failed attempts, including after unlocking; restarting resets all sample state. This is a simulation limitation, not an agreed banking policy.
- Missing or invalid PIN-attempt counters and affected card or customer data are handled as service errors. The simulation does not validate every possible corrupted sample-data scenario.
- Sign-in is simulated; authentication, recovery, real hardware, persistence, concurrent transactions, and production transaction guarantees are out of scope.
- All sample state is lost when the process exits.