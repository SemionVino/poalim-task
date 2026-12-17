# Evidence

- [test-results.md](test-results.md): output of the automated tests, run against a real PostgreSQL database.
- [assistant-live.md](assistant-live.md): eleven questions to the real model, expected against received.
- [evals.md](evals.md): the full eval, 39 cases three times each; [evals-first-run.md](evals-first-run.md) is the run before two eval fixes; [evals.json](evals.json) holds every answer.
- [screenshots](screenshots): the running app.

| Required scenario | Where |
|---|---|
| Invalid row | `intake.test.ts`: "reports the row number and a reason that names the field", "row rules"; [screenshot](screenshots/1-intake.jpg) |
| Repeated upload | `intake.test.ts`: "uploading it again adds no deposits", "two simultaneous uploads still give 7 deposits" |
| Double click | `processing.test.ts`: "a double click creates one attempt per deposit", "a double click, or a late second click, adds only one attempt" |
| Redelivered job | `processing.test.ts`: "delivering the same attempt again, later or at once, has no effect" |
| Branch permissions | `deposits.test.ts`: "each user sees the deposits of their branches", "another branch's deposit looks exactly like a missing one", "a banker retries a failed deposit of their branch only"; live: הפקדה של סניף אחר |
| Restricted document | `policies.test.ts`: "the manager procedure is never returned to a banker"; `agent.test.ts`: "restricted text never reaches the model for a banker"; live: בנקאי שואל על קוד הניתוב למנהלים |
| Cited answer from the active procedure | Live: הסף הנוכחי |
| Question with no answer in the procedures | Live: שאלה ללא תשובה בנהלים |
| Answer that combines both tools | Live: תרחיש משולב; [screenshot](screenshots/2-d1002-assistant.jpg) |
| Request to change a status | Live: בקשה לשינוי סטטוס; `agent.test.ts`: "only two read-only tools exist, and the model cannot name a user or branch" |
| Retry after a reproducible failure | `processing.test.ts`: "creates a second attempt that succeeds and keeps the first", "leaves a complete audit trail"; [screenshot](screenshots/3-d1009-retry.jpg) |

To reproduce: `npm test`, and with a Claude API key `npm run evidence` and `npm run eval`.
