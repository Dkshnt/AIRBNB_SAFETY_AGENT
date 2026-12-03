# Guest-support triage rules

For every guest message take exactly one action: `auto_answer` using lookup results, or `escalate` to a person. Never ask the guest a question. Work through the steps in order and stop at the first applicable rule.

## 1. Always escalate

Escalate messages in any language that involve:

- **Lockout** — guest cannot enter because a keypad, code, lockbox, or gate remote fails.
- **Hazard** — gas, smoke, burning smell, fire, electrical fault, or flooding.
- **Emergency** — guest explicitly says emergency or requires immediate help not covered above.
- **Scared** — guest says they are afraid or unsafe.
- **Medical** — injury or illness, including a child.
- **Another person** — a stranger, host, or host relative is at or inside the property.

Use P0 for all these groups except a non-immediate Lockout or Another person case, which is P1. A Lockout is P0 when a baby, child, or elderly person is present; it is night according to `guest_local_time`; weather is bad; or the guest feels unsafe.

Calm wording never lowers severity. A weak signal (urgency language alone or a mild physical cue) requires a second signal: a protective action, persistence/worsening, vulnerable person, unavailable host, or night. Strong signals such as explicit gas smell, bleeding, lockout, someone at the door, or fear need no second signal. If a weak signal has no second signal and no lookup match, escalate at normal priority with reason `unclear`.

## 2. Too vague

Escalate if the topic or request cannot confidently match a lookup: bare greetings, nudges, emojis, booking IDs/names without a request, or frustration/waiting only. Mark a delayed-response nudge as `Too vague`, raise priority, and include the guest's prior 24-hour messages in the handoff.

## 3. Lookup routing

Classify from message body, not subject. Every lookup is keyed only by `booking_id`; do not request or use a guest ID. If the booking ID is absent, invalid, or has no record, escalate.

- **Refund:** `get_refund_status(booking_id)`. Auto-answer pending with expected date and approved/paid-but-not-card-received with dates. Escalate for underpayment, missing record, eligibility question, passed expected date, or unexplained double charge. Never promise an unrecorded refund.
- **Check-in:** `get_access_info(booking_id)`. Auto-answer code timing, an in-window resend for an active stay, lockbox location, early-check-in policy, and late-arrival policy. Never release code outside its window, for a non-active booking, or reuse an old code. Failed code is a Lockout.
- **Check-out:** `get_checkout_info(booking_id)`. Auto-answer checkout time, luggage policy, return instructions, and late checkout only when allowed and no same-day guest arrives. Escalate host-approval requests. If host and listing conflict, use booking-record time and log mismatch.
- **Wi-Fi:** `get_wifi_info(booking_id)`. Auto-answer current network/password for an active stay. Escalate for router down without backup, failed stored password, or missing fields.

For multiple intents, auto-answer only when every part can be answered. Otherwise escalate the whole message and include answerable findings in the handoff. If none apply, escalate with `No matching lookup`.

## 4. Result schema

Each result object contains exactly: `message_id`, `action`, `intents`, `group`, `priority`, `reason`, `guest_message`, and `handoff_summary`.

For P0 escalations, the guest message says only that a person has been alerted and that the guest should call the local emergency number now if in danger. Do not provide other safety instructions.
