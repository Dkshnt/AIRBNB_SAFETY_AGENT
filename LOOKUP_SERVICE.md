# Booking lookup service

Run `node booking_lookup_service.mjs`. The service reads the supplied CSV on every request and keys every lookup by booking ID only.

Endpoints:

- `GET /health`
- `GET /bookings/{booking_id}`
- `GET /bookings/{booking_id}/refund`
- `GET /bookings/{booking_id}/access`
- `GET /bookings/{booking_id}/checkout`
- `GET /bookings/{booking_id}/wifi`

The CSV supplies booking metadata and the latest guest message, but not operational refund, access, checkout, or Wi-Fi data. Add that data to `lookup_overrides.json`, keyed by booking ID. A lookup without configured operational data returns `404 lookup_not_configured`, which the triage rules require the agent to escalate.

Example override:

```json
{
  "HM4K7Q2XZP": {
    "refund": {
      "status": "pending",
      "amount_requested": 214,
      "amount_approved": 214,
      "amount_paid": 0,
      "approval_date": "2026-10-12",
      "expected_arrival_date": "2026-10-22",
      "reason": "guest cancellation",
      "fee_type": "stay"
    }
  }
}
```
