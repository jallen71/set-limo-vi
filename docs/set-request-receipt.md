# SET booking request receipt

Both existing SET forms use a single reference for the on-page receipt and the dispatch email. Neither confirms or charges for service. Dates and times for pickups and returns are St. Thomas local time (AST). A successful dispatch submission stays successful if the optional customer email fails: the page shows the reference and never asks the customer to re-submit just to get their receipt.

## Separate EmailJS template

Create a dedicated receipt template in the existing authorized SET EmailJS workspace. Do not reuse or edit the legacy “Booking Confirmation” template for this change.

| Setting | Value |
| --- | --- |
| Subject | `{{subject}}` |
| To | `{{to_email}}` |
| Reply-To | `{{reply_to}}` |
| Sender | The existing verified SET sender |
| CC/BCC | Empty |

Plain-language body:

> We received SET request {{request_id}}. Status: Waiting for confirmation. This is not a reservation. No payment has been taken.
>
> Pickup: {{date}} at {{time}}  
> Route: {{route}}  
> Passengers: {{passengers}}  
> Return, if requested: {{return_date}} {{return_time}} {{return_pickup}} → {{return_dropoff}}
>
> Keep your reference if you need to follow up. Superb Executive Transportation

Set `CUSTOMER_RECEIPT_TEMPLATE_ID` in `js/booking-receipt.js` only after verifying the new template. The app intentionally leaves this off until then. Existing operator email prints the same reference and “Needs review” within Details, so it does not depend on updating the current admin template. Preserve the customer Reply-To on admin alerts.

Acceptance before release: submit a uniquely marked request on an isolated test form with owner-controlled recipient addresses. Verify the rendered customer subject and body say “received” and “waiting,” not “confirmed”; verify the customer, dispatch and browser references match exactly. Verify operator mail failure does not send a receipt, and customer mail failure still shows the valid reference. Use the existing SET entry points; do not create a second public booking app.
