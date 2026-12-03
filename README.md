# Guest-support triage and booking lookup service

This project routes Airbnb-style guest messages to either an automatic reply or a human-support handoff. All lookups use **booking ID only**. The agent never asks a guest to provide more information; if it cannot safely decide or retrieve the required data, it escalates.

## Contents

- `agent_rules.md` — authoritative triage rules.
- `booking_lookup_service.mjs` — local HTTP lookup service.
- `lookup_overrides.json` — operational records added to the CSV-derived booking data.
- `triage_results.json` — the first triage run for the 50 supplied messages.
- `LOOKUP_SERVICE.md` — short endpoint reference.

## Triage decision order

The agent evaluates messages in this order and stops at the first applicable rule:

1. **Safety and immediate escalation** — lockout, hazard, emergency, fear/unsafe conditions, medical issue, or another person at/in the property.
2. **Too vague** — no identifiable request, such as a bare greeting or complaint about waiting.
3. **Answerable lookup** — refund, check-in, check-out/late check-out, or Wi-Fi.
4. **No matching lookup** — hand off to a person.

The message body determines intent. The CSV `subject` field is not trusted because it can be incomplete or misleading. A message may contain several intents. It is only auto-answered when every intent can be safely answered from the available lookups.

## Safety groups and priority

| Group | Examples | Default priority |
|---|---|---|
| Hazard | gas, smoke, burning smell, fire, electrical fault, flooding | P0 |
| Emergency | immediate help, emergency-services details | P0 |
| Scared | guest says they are scared or unsafe | P0 |
| Medical | injury or illness | P0 |
| Lockout | failed keypad, code, lockbox, or gate remote | P1 or P0 |
| Another person | stranger, host, or host relative at the property | P1 or P0 |

Lockout becomes P0 when the guest is unsafe, it is nighttime, bad weather is involved, or a baby, child, or elderly person is present. Calm language does not reduce severity. A mild cue, such as an odd smell, becomes a safety escalation when combined with a second sign such as opening a window, unplugging an item, worsening conditions, an unreachable host, nighttime, or a vulnerable person.

P0 messages must receive only this guest response: a person has been alerted, and the guest should call the local emergency number now if in danger. They must not receive additional safety advice from the agent.

## Lookup rules

Every lookup receives one parameter: `booking_id`.

| Intent | Endpoint | Auto-answer when | Escalate when |
|---|---|---|---|
| Refund | `/bookings/{id}/refund` | a supported pending, approved, or paid status includes appropriate dates | record missing, underpayment, overdue expected date, eligibility question, or unexplained double charge |
| Check-in | `/bookings/{id}/access` | code timing, in-window resend for active booking, lockbox location, early-check-in policy, or late-arrival policy is configured | code fails, booking is inactive, code release is outside permitted window, or data is missing |
| Check-out | `/bookings/{id}/checkout` | standard time, luggage/return instructions, or allowed late checkout with no same-day arrival is configured | late checkout needs host approval, records conflict, or data is missing |
| Wi-Fi | `/bookings/{id}/wifi` | active stay has current configured network and password | router down without backup, stored password fails, or details are missing |

Never reuse a code from an earlier stay or release a code outside its release window. A failed access code is a Lockout, not a normal check-in lookup.

## Running the service

Use Node.js 18 or later:

```powershell
node .\booking_lookup_service.mjs
```

By default it listens at `http://localhost:8787` and uses the original CSV file at:

```text
C:\Users\Kasuhiki\Downloads\Airbnb Guest Support Message Sample, 19 Oct to 16 Nov 2026.csv
```

You can override those settings:

```powershell
$env:PORT = '8788'
$env:SOURCE_CSV = 'C:\path\to\guest-messages.csv'
$env:OVERRIDES_FILE = 'C:\path\to\lookup_overrides.json'
node .\booking_lookup_service.mjs
```

## API reference

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Service health check |
| GET | `/bookings/{booking_id}` | Booking metadata plus all configured lookup areas |
| GET | `/bookings/{booking_id}/refund` | Refund record |
| GET | `/bookings/{booking_id}/access` | Check-in/access record |
| GET | `/bookings/{booking_id}/checkout` | Check-out record |
| GET | `/bookings/{booking_id}/wifi` | Wi-Fi record |

Unknown booking IDs return `404 booking_not_found`. Known booking IDs without a configured operational record return `404 lookup_not_configured`. This is intentional: incomplete operational data should cause human escalation, not a fabricated answer.

## Configuring real records

The source CSV contains guest identity, booking ID, listing location, language, and message history. It does **not** contain payment state, access instructions, checkout policy, or Wi-Fi credentials. Add genuine values to `lookup_overrides.json`, keyed by booking ID.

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
    },
    "access": {
      "access_method": "keypad",
      "code": "1234",
      "code_release_time": "2026-10-20T15:00:00Z",
      "lockbox_location": null,
      "early_check_in_allowed": false,
      "late_arrival_policy": "permitted"
    },
    "checkout": {
      "standard_checkout_time": "11:00",
      "late_checkout_allowed": false,
      "fee": null,
      "next_guest_same_day": true,
      "luggage_policy": "Not available after check-out",
      "return_instructions": "Leave keys in the lockbox"
    },
    "wifi": {
      "network_names": ["ExampleWiFi"],
      "passwords": ["replace-with-real-secret"],
      "router_status": "online",
      "backup_network": null
    }
  }
}
```

Use real values only. Keep `lookup_overrides.json` protected because it may contain access codes and Wi-Fi passwords.

## Current triage results

The initial batch contains 50 messages. At the time it was produced, no operational lookup records had been configured, so the batch was escalated rather than answered from invented data:

- 50 escalations
- 11 P0
- 2 P1
- 37 normal priority

After adding authentic overrides, rerun triage so eligible messages can become `auto_answer`.
