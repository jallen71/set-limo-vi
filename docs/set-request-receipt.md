# SET booking intake and receipt

Keep both public SET forms and the existing SET booking inbox. In the Google candidate, both forms POST to the same Apps Script web app; EmailJS is not in this path. No customer Google sign-in is required on an authorized, hardened public deployment. The forms make a full-page POST, so the customer sees Google's response without relying on cross-origin fetch redirects. The live site's current transport is untouched until release.

## Request flow

1. Validate route, contact, passenger count, and St. Thomas pickup/return time on the server. Keep the reference independent of the customer name or email.
2. Write one “Needs review” record to the private register. Repeated identical submissions retain the same reference and do not resend email. No automatic confirmation, payment, or calendar change.
3. Notify the SET inbox and send the customer a “Request received / Waiting for confirmation” email, both with the same reference. Their reply goes to SET; dispatch's reply goes to the customer. If email fails after the row is saved, keep the reference on screen and flag the failed notification in the register. Do not tell the customer to rebook.
4. The booking desk checks availability and resources and qualifies the request in the existing Lead Pipeline. The register is an intake safety net, not a second dispatch calendar.

## Advance bookings and payment

The request form takes trip details, not money. Same-day trips stay call-first. Acknowledging a request does not hold a time slot or confirm a ride.

1. **Needs review → Approved, awaiting payment:** The SET operator checks the driver and van, accepts the trip, and sets the final quote and an explicit payment deadline. Record the quote, currency, pickup in St. Thomas time, payment required to reserve, and cancellation terms. Include a signed agreement before taking a required deposit on charter or multi-day work. Quote the full fare for standard transfers unless SET approves a different arrangement.
2. **Invoice:** Prepare one provider-hosted invoice per approved quote, using the same booking reference. Release it through SET only after owner approval. The invoice identifies the fare, deposit if applicable, balance, and payment deadline. Do not collect card numbers in the booking form, email, or register.
3. **Payment verified → Confirmed:** Match the provider's successful payment to the reference, currency, and amount due now. Pending, failed, short, unmatched, duplicate, late, or reversed payments do not confirm a ride. Use confirmed scheduling availability and owner approval before closing the booking. Send separate booking confirmation and payment receipt; a deposit receipt states the amount paid and balance remaining. If the hold expires, close it and void the unpaid invoice before reopening the slot. If a payment arrives after expiry or a trip change, review it before committing the ride.
4. Keep the existing booking register and Lead Pipeline. Record invoice ID, payment status, amount received, balance, and payment time under the same reference. Preserve the audit trail; do not duplicate the booking on retry.

**Payment acceptance gate:** Verify the SET merchant account can issue invoices and accept card payments in its registered market. Test with fictional details in the provider sandbox: unpaid, correct full payment, approved deposit, duplicate notice, insufficient or wrong-currency payment, and payment after a hold expires. Require one payment record and no false confirmation. No live charge or checkout change until SET approves the provider and the acceptance test passes.

## Private hosted test

Under the SET-controlled or designated test Google account, create an owner-only TEST deployment with a private test sheet. Add a tab named `SET Requests`. Put these exact headers in row 1:

```text
Ref | Request key | Payload hash | Received UTC | Received AST day | Status | Dispatch email | Customer email | Request JSON
```

Use the source and manifest in `google-intake/`. Set script properties `SET_MODE=TEST`, `SET_SHEET_ID` and `SET_TEST_RECIPIENT` to an address the owner controls. In TEST, the form refuses other customer addresses and sends only to the allowlisted address; both emails are marked [TEST]. Wire the test form to that deployment in `js/set-intake-config.js` in TEST only. Then use a fictional airport-to-ferry trip and confirm one row and the two correctly routed receipts with the same reference. Re-submit the same payload and check that neither email nor row duplicates. Test failure and no false success. Local tests use simulated Google Sheet and Mail services; they do not establish hosted deployment, browser sandbox behavior, or delivery.

## Live release gate

- Verify approval, actual limits, live SET sender and recipient permissions, and private register access. Turn on Gmail monitoring for the new admin subject after it is verified in the inbox.
- Use the existing Google reCAPTCHA v3 project if available or authorize a site key for the public SET hostname. In LIVE, the server rejects unverified or poorly scored requests, unexpected hostnames and actions before storing or sending. Configure public `siteKey` on the form and `SET_RECAPTCHA_SECRET` and `SET_PUBLIC_HOST` as script properties, never in GitHub. No public switch if that protection or quota/failure handling is unverified. Keep an email/phone fallback available. Test real browsers with ad blockers and a challenged/blocked run; consider a clearer alternative before rollout if verification impedes customers.
- Test the actual hosted form endpoint, new user navigation, real inbox delivery, rolling requests, mail quota exhaustion and failure recovery. Make register access available to the authorized operator, not public. Unsent notices need operator review; this build never blindly retries an uncertain email send.
- Cut over only after those checks; revert to the previous website revision if intake fails while preserving all saved request rows. Keep FleetCommand separate until its dispatch rollout is approved.
