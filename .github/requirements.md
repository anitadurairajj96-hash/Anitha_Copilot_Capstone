# ATM Cash Withdrawal Requirements

## Story and Source

As a bank customer, I want to withdraw cash from an ATM so that I can access my money.

Source: [ATM Cash Withdrawal User Story](https://anitadurairajj9-capstoneproj.atlassian.net/wiki/spaces/~712020a78ea485887244598cb2f37f91ebc3d2/pages/65652/ATM+Cash+Withdrawal+User+Story).

## Scope

This document describes the ATM story as an example for the agentic SDLC demonstration. The demonstration uses sample data and has no real ATM or bank integration.

## Functional Requirements

- FR-01: Validate the customer's card and PIN. Lock the card after three failed PIN attempts.
- FR-02: Allow the customer to select an account and a withdrawal amount.
- FR-03: Limit total withdrawals to 10,000 per card over a 24-hour period.
- FR-04: Dispense cash only when the account balance and ATM cash are sufficient.
- FR-05: Update the selected account balance after a successful withdrawal.
- FR-06: Display an appropriate message for an incorrect PIN, insufficient balance, or ATM service error.
- FR-07: Allow the customer to unlock a locked card through an app after signing in using their registered phone number.

## Non-Functional Requirements

- NFR-01: Use sample data and do not connect to a real bank or ATM.

## Acceptance Criteria

1. **Card and PIN:** A valid card and PIN allow account and amount selection. An incorrect PIN produces an error message. After three failed PIN attempts, the card is locked and no further PIN attempts are allowed while it remains locked.
2. **Card Unlock:** A locked card can be unlocked through the app after sign-in using the registered phone number.
3. **Withdrawal Limit:** A card's total withdrawals must not exceed 10,000 per 24-hour period. A withdrawal that brings the total to exactly 10,000 is accepted if all other checks pass. A withdrawal that would bring the total above 10,000 is rejected, even if the individual request is below 10,000.
4. **Successful Withdrawal:** When the selected account has sufficient balance and the ATM has sufficient cash, a successful withdrawal dispenses the requested amount and reduces the selected account's balance by that amount.
5. **Failure Handling:** If the selected account has insufficient balance, no cash is dispensed and an appropriate message is shown. If the ATM has insufficient cash, no cash is dispensed. An ATM service error produces an appropriate message.

## Additional Information

- The withdrawal limit applies per card over a 24-hour period.
- A locked card can be unlocked through the app after the customer signs in using their registered phone number.

## Out of Scope

- Real ATM hardware or bank integration.
- Defining how the 24-hour withdrawal period is measured.
- Implementing app sign-in, authentication, or account recovery; sign-in remains a prerequisite for card unlock.
- Other details not specified in the story or user clarifications, including currency and PIN counter reset.
- Additional failure scenarios beyond those identified in the story and clarifications.

## Open Questions

None requested. Unspecified details are out of scope for this demonstration.