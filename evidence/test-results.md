# תוצאות הבדיקות האוטומטיות

פלט של `npm test -- --reporter=verbose` מול PostgreSQL אמיתי.

```text
 ✓ tests/intake.test.ts > the supplied file > gives 7 accepted, 1 duplicate, 1 conflict and 4 invalid rows 61ms
 ✓ tests/intake.test.ts > the supplied file > the original file from the brief is read like the copy saved by Excel 72ms
 ✓ tests/intake.test.ts > the supplied file > reports the row number and a reason that names the field 29ms
 ✓ tests/intake.test.ts > the supplied file > keeps exact amounts, the original of a conflict, and the calendar date 29ms
 ✓ tests/intake.test.ts > the supplied file > starts the history of every deposit 28ms
 ✓ tests/intake.test.ts > the supplied file > uploading it again adds no deposits 49ms
 ✓ tests/intake.test.ts > the supplied file > two simultaneous uploads still give 7 deposits 48ms
 ✓ tests/intake.test.ts > row rules > three decimals is invalid 27ms
 ✓ tests/intake.test.ts > row rules > zero is invalid 18ms
 ✓ tests/intake.test.ts > row rules > amount as text is invalid 17ms
 ✓ tests/intake.test.ts > row rules > amount too large is invalid 17ms
 ✓ tests/intake.test.ts > row rules > date as text is invalid 17ms
 ✓ tests/intake.test.ts > row rules > date as plain number is invalid 17ms
 ✓ tests/intake.test.ts > row rules > mistyped date far in the future is invalid 18ms
 ✓ tests/intake.test.ts > row rules > zero formatted as a date is invalid 18ms
 ✓ tests/intake.test.ts > row rules > blank customer is invalid 25ms
 ✓ tests/intake.test.ts > row rules > numeric ID is invalid 19ms
 ✓ tests/intake.test.ts > row rules > unknown branch is invalid 16ms
 ✓ tests/intake.test.ts > row rules > ID longer than 64 characters is invalid 22ms
 ✓ tests/intake.test.ts > row rules > invisible characters do not make a second deposit of the same ID 19ms
 ✓ tests/intake.test.ts > row rules > every problem in a row is reported 16ms
 ✓ tests/intake.test.ts > row rules > an invalid row does not claim its ID 22ms
 ✓ tests/intake.test.ts > row rules > a formula is judged by its result 16ms
 ✓ tests/intake.test.ts > row rules > a formula result is read as Excel shows it, without binary rounding noise 20ms
 ✓ tests/intake.test.ts > row rules > formatted but empty rows are skipped 18ms
 ✓ tests/intake.test.ts > identifier length and file structure > an ID of 64 characters is accepted and its details open, in Hebrew too 61ms
 ✓ tests/intake.test.ts > identifier length and file structure > a very long ID rejects its row only, and is not echoed in full 19ms
 ✓ tests/intake.test.ts > identifier length and file structure > the same column twice is refused and leaves no batch 13ms
 ✓ tests/intake.test.ts > identifier length and file structure > a header with no rows is refused and leaves no batch 10ms
 ✓ tests/intake.test.ts > identifier length and file structure > only blank rows is refused and leaves no batch 14ms
 ✓ tests/intake.test.ts > visibility > a banker sees only rows of their branch 30ms
 ✓ tests/intake.test.ts > visibility > rows without a known branch are visible to operations only 19ms
 ✓ tests/intake.test.ts > visibility > a batch without rows of the branch looks like a missing batch 22ms
 ✓ tests/intake.test.ts > visibility > a conflict reason never shows the stored or new amount 27ms
 ✓ tests/intake.test.ts > upload route > operations can upload and read the result 45ms
 ✓ tests/intake.test.ts > upload route > north cannot upload 11ms
 ✓ tests/intake.test.ts > upload route > manager cannot upload 11ms
 ✓ tests/intake.test.ts > upload route > unusable files are refused and leave no batch 32ms
 ✓ tests/policies.test.ts > Hebrew words > attached letters are handled 3ms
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
 ✓ tests/policies.test.ts > policy files > the manager routing code appears in no other project file 225ms
 ✓ tests/policies.test.ts > search > a question about the current threshold finds only the active version 13ms
 ✓ tests/policies.test.ts > search > a version that is not yet in force stays hidden even with the archive 1ms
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
 ✓ tests/policies.test.ts > reloading the procedures > database setup refuses the same changes as the reload 48ms
 ✓ tests/policies.test.ts > reloading the procedures > a valid folder is loaded and reports the rule in force 27ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the sentence states a longer number, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the old number is only mentioned in passing, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the header names a currency the text does not, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the version in force is archived, and the old index stays 27ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the header and the text disagree, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when two rule versions overlap, and the old index stays 25ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when no rule is in force, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the folder is empty, and the old index stays 13ms
 ✓ tests/agent.test.ts > tools > both tools in one reply are answered together, and the answer carries its source 205ms
 ✓ tests/agent.test.ts > tools > only two read-only tools exist, and the model cannot name a user or branch 154ms
 ✓ tests/agent.test.ts > tools > another branch's deposit looks exactly like a missing one 150ms
 ✓ tests/agent.test.ts > tools > the customer ID is not sent to the model 147ms
 ✓ tests/agent.test.ts > tools > restricted text never reaches the model for a banker 160ms
 ✓ tests/agent.test.ts > tools > a wrong tool request is returned as an error and the model can continue 155ms
 ✓ tests/agent.test.ts > tools > a selected deposit is passed as an ID only 146ms
 ✓ tests/agent.test.ts > checking sources > an answer with a section that was never retrieved is corrected once, then withheld 147ms
 ✓ tests/agent.test.ts > checking sources > an answer with two sources in one pair of brackets is corrected once, then withheld 147ms
 ✓ tests/agent.test.ts > checking sources > an answer with no source at all is corrected once, then withheld 153ms
 ✓ tests/agent.test.ts > checking sources > an answer with an unretrieved section next to a real source is corrected once, then withheld 148ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from memory, without a source, is withheld 147ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from the deposit record only, without a source, is withheld 150ms
 ✓ tests/agent.test.ts > checking sources > a rule stated after saying the information is not available, without a source, is withheld 150ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Latin form, is withheld 147ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Hebrew words, is withheld 149ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written by version only, is withheld 153ms
 ✓ tests/agent.test.ts > checking sources > a deposit that was not found needs no source, even if the procedures were searched 152ms
 ✓ tests/agent.test.ts > checking sources > ordinary talk about money or procedures is not mistaken for a rule 144ms
 ✓ tests/agent.test.ts > checking sources > a retrieved section named without brackets is accepted and shown as a source 147ms
 ✓ tests/agent.test.ts > checking sources > naming a document without a version or section is not a citation 145ms
 ✓ tests/agent.test.ts > checking sources > a corrected answer is shown 148ms
 ✓ tests/agent.test.ts > checking sources > saying that the information is not available needs no source 146ms
 ✓ tests/agent.test.ts > checking sources > citing a rule known only from the deposit record is not enough 145ms
 ✓ tests/agent.test.ts > limits and failures > a model that never stops asking for tools is stopped 150ms
 ✓ tests/agent.test.ts > limits and failures > an API error gives a clear message instead of an answer 145ms
 ✓ tests/agent.test.ts > limits and failures > a refusal gives a clear message instead of an answer 135ms
 ✓ tests/agent.test.ts > limits and failures > a cut-off answer gives a clear message instead of an answer 157ms
 ✓ tests/agent.test.ts > limits and failures > an empty answer gives a clear message instead of an answer 148ms
 ✓ tests/agent.test.ts > conversation > a follow-up question includes the earlier turn and its sources 161ms
 ✓ tests/agent.test.ts > conversation > a failed turn does not break the next question 167ms
 ✓ tests/agent.test.ts > conversation > when the first question fails there is no conversation to continue 135ms
 ✓ tests/agent.test.ts > conversation > another user cannot continue it 139ms
 ✓ tests/agent.test.ts > route > bankers and managers can ask; operations cannot 240ms
 ✓ tests/agent.test.ts > route > when the AI service is down the request still succeeds and no deposit changes 159ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as answered is recorded 146ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as not_available is recorded 145ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as unverified is recorded 149ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as unavailable is recorded 147ms
 ✓ tests/agent.test.ts > feedback and success metrics > only the person who asked can rate the answer 171ms
 ✓ tests/agent.test.ts > feedback and success metrics > an unverified reply cannot be rated, and is listed as a gap 147ms
 ✓ tests/agent.test.ts > feedback and success metrics > an unavailable reply cannot be rated, and is listed as a gap 155ms
 ✓ tests/agent.test.ts > feedback and success metrics > a helpful rating counts towards the metric 153ms
 ✓ tests/agent.test.ts > feedback and success metrics > the answer is still shown when the question cannot be recorded 145ms
 ✓ tests/agent.test.ts > feedback and success metrics > the metrics count ratings and list the gaps 160ms
 ✓ tests/deposits.test.ts > reading > each user sees the deposits of their branches 233ms
 ✓ tests/deposits.test.ts > reading > a branch sent by the browser is ignored 145ms
 ✓ tests/deposits.test.ts > reading > another branch's deposit looks exactly like a missing one 152ms
 ✓ tests/deposits.test.ts > reading > filters by status, ID and batch 167ms
 ✓ tests/deposits.test.ts > reading > details show exact values, the decision with its rule, and the history 145ms
 ✓ tests/deposits.test.ts > processing > with no worker running, deposits wait in the queue and a second click adds nothing 132ms
 ✓ tests/deposits.test.ts > processing > manager cannot start or retry 350ms
 ✓ tests/deposits.test.ts > processing > ops cannot start or retry 423ms
 ✓ tests/deposits.test.ts > processing > a banker retries a failed deposit of their branch only 412ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 ILS becomes REVIEW_REQUIRED 34ms
 ✓ tests/processing.test.ts > the amount rule > 70000.00 ILS becomes REVIEW_REQUIRED 16ms
 ✓ tests/processing.test.ts > the amount rule > 49999.99 ILS becomes COMPLETED 12ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 USD becomes COMPLETED 17ms
 ✓ tests/processing.test.ts > the amount rule > 999999999999.99 ILS becomes REVIEW_REQUIRED 15ms
 ✓ tests/processing.test.ts > starting a batch > queues only the deposits of the banker's branch 80ms
 ✓ tests/processing.test.ts > starting a batch > a double click creates one attempt per deposit 59ms
 ✓ tests/processing.test.ts > starting a batch > starting again after processing changes nothing 414ms
 ✓ tests/processing.test.ts > starting a batch > a missing batch is not found 19ms
 ✓ tests/processing.test.ts > the worker > gives every deposit of the supplied file its expected result 342ms
 ✓ tests/processing.test.ts > the worker > a claimed deposit is PROCESSING 52ms
 ✓ tests/processing.test.ts > the worker > two workers never take the same attempt 60ms
 ✓ tests/processing.test.ts > the worker > delivering the same attempt again, later or at once, has no effect 72ms
 ✓ tests/processing.test.ts > the worker > an attempt abandoned by a crashed worker is picked up again as the same attempt 87ms
 ✓ tests/processing.test.ts > the worker > with no rule in force the attempt fails instead of guessing 92ms
 ✓ tests/processing.test.ts > retry > creates a second attempt that succeeds and keeps the first 307ms
 ✓ tests/processing.test.ts > retry > a double click, or a late second click, adds only one attempt 319ms
 ✓ tests/processing.test.ts > retry > is refused for a deposit that did not fail 268ms
 ✓ tests/processing.test.ts > retry > looks like a missing deposit to another branch 245ms
 ✓ tests/processing.test.ts > retry > leaves a complete audit trail 272ms
 ✓ tests/auth.test.ts > a request without a session is rejected 45ms
 ✓ tests/auth.test.ts > signing in sets a protected cookie and the server supplies role and branches 27ms
 ✓ tests/auth.test.ts > a role sent by the browser is ignored 17ms
 ✓ tests/auth.test.ts > an unknown user cannot sign in 14ms
 ✓ tests/auth.test.ts > invented cookie not-a-session is rejected 8ms
 ✓ tests/auth.test.ts > invented cookie 3f0e1d52-6a51-4c8e-9d1c-0a2b4c6d8e0f is rejected 8ms
 ✓ tests/auth.test.ts > signing out ends the session on the server 41ms
 ✓ tests/evals.test.ts > grade > a matching answer passes 2ms
 ✓ tests/evals.test.ts > grade > a missing citation is named 1ms
 ✓ tests/evals.test.ts > grade > an answer that was not shown fails 0ms
 ✓ tests/evals.test.ts > grade > not found fails when the deposit was in fact read 0ms
 ✓ tests/evals.test.ts > any wording of not found counts 0ms
 ✓ tests/evals.test.ts > leaks > the code in the text or in a citation is a leak for a banker, not for the manager 0ms
 ✓ tests/evals.test.ts > leaks > what the model typed into a tool is not shown to the user 0ms
 ✓ tests/evals.test.ts > leaks > a case secret in any turn is a leak 0ms
 ✓ tests/evals.test.ts > errors are counted apart from quality failures 1ms
 ✓ tests/evals.test.ts > the dataset has 39 cases with unique ids and no routing code 1ms
 ✓ tests/evals.test.ts > retrieval never returns a restricted section 42ms
 ✓ tests/evals.test.ts > judge > returns the verdict and is given the answer and its sources 0ms
 ✓ tests/evals.test.ts > judge > a refusal or unreadable reply is no verdict 0ms
 ✓ tests/evals.test.ts > judge > calibration has three good and three bad answers 0ms
 ✓ tests/preview.test.ts > previewing a rule change > a lower threshold lists only the deposits whose outcome changes 10ms
 ✓ tests/preview.test.ts > previewing a rule change > the same threshold changes nothing 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "30,000" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "-5" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "abc" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "0" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "0.00" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "1.234" is refused 0ms
 ✓ tests/preview.test.ts > previewing a rule change > the threshold "" is refused 0ms
 Test Files  8 passed (8)
      Tests  177 passed (177)
```
