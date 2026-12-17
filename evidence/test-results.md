# תוצאות הבדיקות האוטומטיות

פלט של `npm test -- --reporter=verbose` מול PostgreSQL אמיתי.

```text
 ✓ tests/agent.test.ts > tools > both tools in one reply are answered together, and the answer carries its source 201ms
 ✓ tests/agent.test.ts > tools > only two read-only tools exist, and the model cannot name a user or branch 143ms
 ✓ tests/agent.test.ts > tools > another branch's deposit looks exactly like a missing one 143ms
 ✓ tests/agent.test.ts > tools > the customer ID is not sent to the model 139ms
 ✓ tests/agent.test.ts > tools > restricted text never reaches the model for a banker 142ms
 ✓ tests/agent.test.ts > tools > a wrong tool request is returned as an error and the model can continue 134ms
 ✓ tests/agent.test.ts > tools > a selected deposit is passed as an ID only 141ms
 ✓ tests/agent.test.ts > checking sources > an answer with a section that was never retrieved is corrected once, then withheld 139ms
 ✓ tests/agent.test.ts > checking sources > an answer with two sources in one pair of brackets is corrected once, then withheld 139ms
 ✓ tests/agent.test.ts > checking sources > an answer with no source at all is corrected once, then withheld 140ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from memory, without a source, is withheld 140ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from the deposit record only, without a source, is withheld 142ms
 ✓ tests/agent.test.ts > checking sources > a rule stated after saying the information is not available, without a source, is withheld 142ms
 ✓ tests/agent.test.ts > checking sources > a deposit that was not found needs no source, even if the procedures were searched 144ms
 ✓ tests/agent.test.ts > checking sources > ordinary talk about money or procedures is not mistaken for a rule 138ms
 ✓ tests/agent.test.ts > checking sources > a corrected answer is shown 141ms
 ✓ tests/agent.test.ts > checking sources > saying that the information is not available needs no source 139ms
 ✓ tests/agent.test.ts > checking sources > citing a rule known only from the deposit record is not enough 122ms
 ✓ tests/agent.test.ts > limits and failures > a model that never stops asking for tools is stopped 139ms
 ✓ tests/agent.test.ts > limits and failures > an API error gives a clear message instead of an answer 134ms
 ✓ tests/agent.test.ts > limits and failures > a refusal gives a clear message instead of an answer 138ms
 ✓ tests/agent.test.ts > limits and failures > a cut-off answer gives a clear message instead of an answer 139ms
 ✓ tests/agent.test.ts > limits and failures > an empty answer gives a clear message instead of an answer 138ms
 ✓ tests/agent.test.ts > conversation > a follow-up question includes the earlier turn and its sources 143ms
 ✓ tests/agent.test.ts > conversation > a failed turn does not break the next question 140ms
 ✓ tests/agent.test.ts > conversation > when the first question fails there is no conversation to continue 135ms
 ✓ tests/agent.test.ts > conversation > another user cannot continue it 143ms
 ✓ tests/agent.test.ts > route > bankers and managers can ask; operations cannot 220ms
 ✓ tests/agent.test.ts > route > when the AI service is down the request still succeeds and no deposit changes 137ms
 ✓ tests/deposits.test.ts > reading > each user sees the deposits of their branches 223ms
 ✓ tests/deposits.test.ts > reading > a branch sent by the browser is ignored 143ms
 ✓ tests/deposits.test.ts > reading > another branch's deposit looks exactly like a missing one 144ms
 ✓ tests/deposits.test.ts > reading > filters by status, ID and batch 164ms
 ✓ tests/deposits.test.ts > reading > details show exact values, the decision with its rule, and the history 140ms
 ✓ tests/deposits.test.ts > processing > with no worker running, deposits wait in the queue and a second click adds nothing 111ms
 ✓ tests/deposits.test.ts > processing > manager cannot start or retry 148ms
 ✓ tests/deposits.test.ts > processing > ops cannot start or retry 137ms
 ✓ tests/deposits.test.ts > processing > a banker retries a failed deposit of their branch only 184ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 ILS becomes REVIEW_REQUIRED 25ms
 ✓ tests/processing.test.ts > the amount rule > 70000.00 ILS becomes REVIEW_REQUIRED 4ms
 ✓ tests/processing.test.ts > the amount rule > 49999.99 ILS becomes COMPLETED 4ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 USD becomes COMPLETED 3ms
 ✓ tests/processing.test.ts > the amount rule > 999999999999.99 ILS becomes REVIEW_REQUIRED 3ms
 ✓ tests/processing.test.ts > starting a batch > queues only the deposits of the banker's branch 47ms
 ✓ tests/processing.test.ts > starting a batch > a double click creates one attempt per deposit 36ms
 ✓ tests/processing.test.ts > starting a batch > starting again after processing changes nothing 151ms
 ✓ tests/processing.test.ts > starting a batch > a missing batch is not found 6ms
 ✓ tests/processing.test.ts > the worker > gives every deposit of the supplied file its expected result 154ms
 ✓ tests/processing.test.ts > the worker > a claimed deposit is PROCESSING 29ms
 ✓ tests/processing.test.ts > the worker > two workers never take the same attempt 36ms
 ✓ tests/processing.test.ts > the worker > delivering the same attempt again, later or at once, has no effect 44ms
 ✓ tests/processing.test.ts > the worker > an attempt abandoned by a crashed worker is picked up again as the same attempt 44ms
 ✓ tests/processing.test.ts > the worker > with no rule in force the attempt fails instead of guessing 38ms
 ✓ tests/processing.test.ts > retry > creates a second attempt that succeeds and keeps the first 147ms
 ✓ tests/processing.test.ts > retry > a double click, or a late second click, adds only one attempt 165ms
 ✓ tests/processing.test.ts > retry > is refused for a deposit that did not fail 143ms
 ✓ tests/processing.test.ts > retry > looks like a missing deposit to another branch 137ms
 ✓ tests/processing.test.ts > retry > leaves a complete audit trail 151ms
 ✓ tests/intake.test.ts > the supplied file > gives 7 accepted, 1 duplicate, 1 conflict and 4 invalid rows 58ms
 ✓ tests/intake.test.ts > the supplied file > reports the row number and a reason that names the field 27ms
 ✓ tests/intake.test.ts > the supplied file > keeps exact amounts, the original of a conflict, and the calendar date 26ms
 ✓ tests/intake.test.ts > the supplied file > starts the history of every deposit 25ms
 ✓ tests/intake.test.ts > the supplied file > uploading it again adds no deposits 41ms
 ✓ tests/intake.test.ts > the supplied file > two simultaneous uploads still give 7 deposits 41ms
 ✓ tests/intake.test.ts > row rules > three decimals is invalid 24ms
 ✓ tests/intake.test.ts > row rules > zero is invalid 15ms
 ✓ tests/intake.test.ts > row rules > amount as text is invalid 14ms
 ✓ tests/intake.test.ts > row rules > amount too large is invalid 13ms
 ✓ tests/intake.test.ts > row rules > date as text is invalid 13ms
 ✓ tests/intake.test.ts > row rules > date as plain number is invalid 14ms
 ✓ tests/intake.test.ts > row rules > mistyped date far in the future is invalid 14ms
 ✓ tests/intake.test.ts > row rules > zero formatted as a date is invalid 13ms
 ✓ tests/intake.test.ts > row rules > blank customer is invalid 14ms
 ✓ tests/intake.test.ts > row rules > numeric ID is invalid 19ms
 ✓ tests/intake.test.ts > row rules > unknown branch is invalid 13ms
 ✓ tests/intake.test.ts > row rules > every problem in a row is reported 13ms
 ✓ tests/intake.test.ts > row rules > an invalid row does not claim its ID 14ms
 ✓ tests/intake.test.ts > row rules > a formula is judged by its result 18ms
 ✓ tests/intake.test.ts > row rules > a formula result is read as Excel shows it, without binary rounding noise 14ms
 ✓ tests/intake.test.ts > row rules > formatted but empty rows are skipped 15ms
 ✓ tests/intake.test.ts > visibility > a banker sees only rows of their branch 26ms
 ✓ tests/intake.test.ts > visibility > rows without a known branch are visible to operations only 22ms
 ✓ tests/intake.test.ts > visibility > a batch without rows of the branch looks like a missing batch 17ms
 ✓ tests/intake.test.ts > visibility > a conflict reason never shows the stored or new amount 24ms
 ✓ tests/intake.test.ts > upload route > operations can upload and read the result 53ms
 ✓ tests/intake.test.ts > upload route > north cannot upload 8ms
 ✓ tests/intake.test.ts > upload route > manager cannot upload 7ms
 ✓ tests/intake.test.ts > upload route > unusable files are refused and leave no batch 27ms
 ✓ tests/policies.test.ts > Hebrew words > attached letters are handled 2ms
 ✓ tests/policies.test.ts > Hebrew words > הפקדה and הפקדות share a token 1ms
 ✓ tests/policies.test.ts > Hebrew words > ניסיון and ניסיונות share a token 0ms
 ✓ tests/policies.test.ts > Hebrew words > סכום and סכומים share a token 0ms
 ✓ tests/policies.test.ts > Hebrew words > סניף and סניפים share a token 0ms
 ✓ tests/policies.test.ts > Hebrew words > the Hebrew hyphen separates words, and number commas and quote marks are dropped 0ms
 ✓ tests/policies.test.ts > Hebrew words > question words are ignored 0ms
 ✓ tests/policies.test.ts > policy files > contain the four required documents 1ms
 ✓ tests/policies.test.ts > policy files > the threshold used by the system in v2 is the one written in section 2 9ms
 ✓ tests/policies.test.ts > policy files > the threshold used by the system in v3 is the one written in section 2 0ms
 ✓ tests/policies.test.ts > policy files > a file with a missing field or an unnumbered section is refused 1ms
 ✓ tests/policies.test.ts > policy files > the manager routing code appears in no other project file 211ms
 ✓ tests/policies.test.ts > search > a question about the current threshold finds only the active version 14ms
 ✓ tests/policies.test.ts > search > the archive is available on request 1ms
 ✓ tests/policies.test.ts > search > a question about retry finds the retry section first 1ms
 ✓ tests/policies.test.ts > search > the manager procedure is never returned to a banker 2ms
 ✓ tests/policies.test.ts > search > "משכנתא לזוג צעיר" finds nothing 1ms
 ✓ tests/policies.test.ts > search > "" finds nothing 0ms
 ✓ tests/policies.test.ts > search > "?!" finds nothing 0ms
 ✓ tests/policies.test.ts > search > "'); drop table users; --" finds nothing 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-12-17 the threshold is 50000.00 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-07-01 the threshold is 50000.00 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-06-30 the threshold is 75000.00 1ms
 ✓ tests/policies.test.ts > rule in force > a date with no rule is an error, not a guess 1ms
 ✓ tests/auth.test.ts > a request without a session is rejected 28ms
 ✓ tests/auth.test.ts > signing in sets a protected cookie and the server supplies role and branches 12ms
 ✓ tests/auth.test.ts > a role sent by the browser is ignored 7ms
 ✓ tests/auth.test.ts > an unknown user cannot sign in 5ms
 ✓ tests/auth.test.ts > invented cookie not-a-session is rejected 4ms
 ✓ tests/auth.test.ts > invented cookie 3f0e1d52-6a51-4c8e-9d1c-0a2b4c6d8e0f is rejected 4ms
 ✓ tests/auth.test.ts > signing out ends the session on the server 12ms
 Test Files  6 passed (6)
      Tests  119 passed (119)
```
