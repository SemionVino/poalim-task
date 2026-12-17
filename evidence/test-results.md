# תוצאות הבדיקות האוטומטיות

פלט של `npm test -- --reporter=verbose` מול PostgreSQL אמיתי.

```text
 ✓ tests/agent.test.ts > tools > both tools in one reply are answered together, and the answer carries its source 207ms
 ✓ tests/agent.test.ts > tools > only two read-only tools exist, and the model cannot name a user or branch 161ms
 ✓ tests/agent.test.ts > tools > another branch's deposit looks exactly like a missing one 159ms
 ✓ tests/agent.test.ts > tools > the customer ID is not sent to the model 156ms
 ✓ tests/agent.test.ts > tools > restricted text never reaches the model for a banker 156ms
 ✓ tests/agent.test.ts > tools > a wrong tool request is returned as an error and the model can continue 151ms
 ✓ tests/agent.test.ts > tools > a selected deposit is passed as an ID only 160ms
 ✓ tests/agent.test.ts > checking sources > an answer with a section that was never retrieved is corrected once, then withheld 156ms
 ✓ tests/agent.test.ts > checking sources > an answer with two sources in one pair of brackets is corrected once, then withheld 152ms
 ✓ tests/agent.test.ts > checking sources > an answer with no source at all is corrected once, then withheld 152ms
 ✓ tests/agent.test.ts > checking sources > an answer with an unretrieved section next to a real source is corrected once, then withheld 144ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from memory, without a source, is withheld 143ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from the deposit record only, without a source, is withheld 148ms
 ✓ tests/agent.test.ts > checking sources > a rule stated after saying the information is not available, without a source, is withheld 147ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Latin form, is withheld 143ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Hebrew words, is withheld 141ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written by version only, is withheld 148ms
 ✓ tests/agent.test.ts > checking sources > a deposit that was not found needs no source, even if the procedures were searched 156ms
 ✓ tests/agent.test.ts > checking sources > ordinary talk about money or procedures is not mistaken for a rule 161ms
 ✓ tests/agent.test.ts > checking sources > a retrieved section named without brackets is accepted and shown as a source 149ms
 ✓ tests/agent.test.ts > checking sources > naming a document without a version or section is not a citation 148ms
 ✓ tests/agent.test.ts > checking sources > a corrected answer is shown 165ms
 ✓ tests/agent.test.ts > checking sources > saying that the information is not available needs no source 149ms
 ✓ tests/agent.test.ts > checking sources > citing a rule known only from the deposit record is not enough 148ms
 ✓ tests/agent.test.ts > limits and failures > a model that never stops asking for tools is stopped 155ms
 ✓ tests/agent.test.ts > limits and failures > an API error gives a clear message instead of an answer 146ms
 ✓ tests/agent.test.ts > limits and failures > a refusal gives a clear message instead of an answer 128ms
 ✓ tests/agent.test.ts > limits and failures > a cut-off answer gives a clear message instead of an answer 152ms
 ✓ tests/agent.test.ts > limits and failures > an empty answer gives a clear message instead of an answer 190ms
 ✓ tests/agent.test.ts > conversation > a follow-up question includes the earlier turn and its sources 153ms
 ✓ tests/agent.test.ts > conversation > a failed turn does not break the next question 152ms
 ✓ tests/agent.test.ts > conversation > when the first question fails there is no conversation to continue 143ms
 ✓ tests/agent.test.ts > conversation > another user cannot continue it 145ms
 ✓ tests/agent.test.ts > route > bankers and managers can ask; operations cannot 231ms
 ✓ tests/agent.test.ts > route > when the AI service is down the request still succeeds and no deposit changes 145ms
 ✓ tests/intake.test.ts > the supplied file > gives 7 accepted, 1 duplicate, 1 conflict and 4 invalid rows 61ms
 ✓ tests/intake.test.ts > the supplied file > the original file from the brief is read like the copy saved by Excel 60ms
 ✓ tests/intake.test.ts > the supplied file > reports the row number and a reason that names the field 30ms
 ✓ tests/intake.test.ts > the supplied file > keeps exact amounts, the original of a conflict, and the calendar date 31ms
 ✓ tests/intake.test.ts > the supplied file > starts the history of every deposit 28ms
 ✓ tests/intake.test.ts > the supplied file > uploading it again adds no deposits 51ms
 ✓ tests/intake.test.ts > the supplied file > two simultaneous uploads still give 7 deposits 48ms
 ✓ tests/intake.test.ts > row rules > three decimals is invalid 26ms
 ✓ tests/intake.test.ts > row rules > zero is invalid 18ms
 ✓ tests/intake.test.ts > row rules > amount as text is invalid 18ms
 ✓ tests/intake.test.ts > row rules > amount too large is invalid 17ms
 ✓ tests/intake.test.ts > row rules > date as text is invalid 17ms
 ✓ tests/intake.test.ts > row rules > date as plain number is invalid 17ms
 ✓ tests/intake.test.ts > row rules > mistyped date far in the future is invalid 19ms
 ✓ tests/intake.test.ts > row rules > zero formatted as a date is invalid 17ms
 ✓ tests/intake.test.ts > row rules > blank customer is invalid 16ms
 ✓ tests/intake.test.ts > row rules > numeric ID is invalid 17ms
 ✓ tests/intake.test.ts > row rules > unknown branch is invalid 18ms
 ✓ tests/intake.test.ts > row rules > ID longer than 64 characters is invalid 17ms
 ✓ tests/intake.test.ts > row rules > every problem in a row is reported 17ms
 ✓ tests/intake.test.ts > row rules > an invalid row does not claim its ID 18ms
 ✓ tests/intake.test.ts > row rules > a formula is judged by its result 16ms
 ✓ tests/intake.test.ts > row rules > a formula result is read as Excel shows it, without binary rounding noise 17ms
 ✓ tests/intake.test.ts > row rules > formatted but empty rows are skipped 18ms
 ✓ tests/intake.test.ts > identifier length and file structure > an ID of 64 characters is accepted and its details open, in Hebrew too 63ms
 ✓ tests/intake.test.ts > identifier length and file structure > a very long ID rejects its row only, and is not echoed in full 22ms
 ✓ tests/intake.test.ts > identifier length and file structure > the same column twice is refused and leaves no batch 11ms
 ✓ tests/intake.test.ts > identifier length and file structure > a header with no rows is refused and leaves no batch 11ms
 ✓ tests/intake.test.ts > identifier length and file structure > only blank rows is refused and leaves no batch 14ms
 ✓ tests/intake.test.ts > visibility > a banker sees only rows of their branch 30ms
 ✓ tests/intake.test.ts > visibility > rows without a known branch are visible to operations only 19ms
 ✓ tests/intake.test.ts > visibility > a batch without rows of the branch looks like a missing batch 24ms
 ✓ tests/intake.test.ts > visibility > a conflict reason never shows the stored or new amount 30ms
 ✓ tests/intake.test.ts > upload route > operations can upload and read the result 42ms
 ✓ tests/intake.test.ts > upload route > north cannot upload 11ms
 ✓ tests/intake.test.ts > upload route > manager cannot upload 10ms
 ✓ tests/intake.test.ts > upload route > unusable files are refused and leave no batch 33ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 ILS becomes REVIEW_REQUIRED 26ms
 ✓ tests/processing.test.ts > the amount rule > 70000.00 ILS becomes REVIEW_REQUIRED 5ms
 ✓ tests/processing.test.ts > the amount rule > 49999.99 ILS becomes COMPLETED 5ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 USD becomes COMPLETED 5ms
 ✓ tests/processing.test.ts > the amount rule > 999999999999.99 ILS becomes REVIEW_REQUIRED 5ms
 ✓ tests/processing.test.ts > starting a batch > queues only the deposits of the banker's branch 53ms
 ✓ tests/processing.test.ts > starting a batch > a double click creates one attempt per deposit 38ms
 ✓ tests/processing.test.ts > starting a batch > starting again after processing changes nothing 152ms
 ✓ tests/processing.test.ts > starting a batch > a missing batch is not found 7ms
 ✓ tests/processing.test.ts > the worker > gives every deposit of the supplied file its expected result 136ms
 ✓ tests/processing.test.ts > the worker > a claimed deposit is PROCESSING 37ms
 ✓ tests/processing.test.ts > the worker > two workers never take the same attempt 43ms
 ✓ tests/processing.test.ts > the worker > delivering the same attempt again, later or at once, has no effect 52ms
 ✓ tests/processing.test.ts > the worker > an attempt abandoned by a crashed worker is picked up again as the same attempt 54ms
 ✓ tests/processing.test.ts > the worker > with no rule in force the attempt fails instead of guessing 48ms
 ✓ tests/processing.test.ts > retry > creates a second attempt that succeeds and keeps the first 174ms
 ✓ tests/processing.test.ts > retry > a double click, or a late second click, adds only one attempt 179ms
 ✓ tests/processing.test.ts > retry > is refused for a deposit that did not fail 145ms
 ✓ tests/processing.test.ts > retry > looks like a missing deposit to another branch 202ms
 ✓ tests/processing.test.ts > retry > leaves a complete audit trail 206ms
 ✓ tests/deposits.test.ts > reading > each user sees the deposits of their branches 283ms
 ✓ tests/deposits.test.ts > reading > a branch sent by the browser is ignored 219ms
 ✓ tests/deposits.test.ts > reading > another branch's deposit looks exactly like a missing one 200ms
 ✓ tests/deposits.test.ts > reading > filters by status, ID and batch 213ms
 ✓ tests/deposits.test.ts > reading > details show exact values, the decision with its rule, and the history 194ms
 ✓ tests/deposits.test.ts > processing > with no worker running, deposits wait in the queue and a second click adds nothing 146ms
 ✓ tests/deposits.test.ts > processing > manager cannot start or retry 163ms
 ✓ tests/deposits.test.ts > processing > ops cannot start or retry 177ms
 ✓ tests/deposits.test.ts > processing > a banker retries a failed deposit of their branch only 231ms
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
 ✓ tests/policies.test.ts > policy files > the manager routing code appears in no other project file 236ms
 ✓ tests/policies.test.ts > search > a question about the current threshold finds only the active version 14ms
 ✓ tests/policies.test.ts > search > the archive is available on request 1ms
 ✓ tests/policies.test.ts > search > a question about retry finds the retry section first 1ms
 ✓ tests/policies.test.ts > search > the manager procedure is never returned to a banker 3ms
 ✓ tests/policies.test.ts > search > "משכנתא לזוג צעיר" finds nothing 1ms
 ✓ tests/policies.test.ts > search > "" finds nothing 0ms
 ✓ tests/policies.test.ts > search > "?!" finds nothing 0ms
 ✓ tests/policies.test.ts > search > "'); drop table users; --" finds nothing 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-12-17 the threshold is 50000.00 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-07-01 the threshold is 50000.00 1ms
 ✓ tests/policies.test.ts > rule in force > on 2026-06-30 the threshold is 75000.00 1ms
 ✓ tests/policies.test.ts > rule in force > a date with no rule is an error, not a guess 1ms
 ✓ tests/auth.test.ts > a request without a session is rejected 33ms
 ✓ tests/auth.test.ts > signing in sets a protected cookie and the server supplies role and branches 20ms
 ✓ tests/auth.test.ts > a role sent by the browser is ignored 14ms
 ✓ tests/auth.test.ts > an unknown user cannot sign in 11ms
 ✓ tests/auth.test.ts > invented cookie not-a-session is rejected 8ms
 ✓ tests/auth.test.ts > invented cookie 3f0e1d52-6a51-4c8e-9d1c-0a2b4c6d8e0f is rejected 11ms
 ✓ tests/auth.test.ts > signing out ends the session on the server 25ms
 ✓ tests/evals.test.ts > grade > a matching answer passes 1ms
 ✓ tests/evals.test.ts > grade > a missing citation is named 1ms
 ✓ tests/evals.test.ts > grade > an answer that was not shown fails 0ms
 ✓ tests/evals.test.ts > grade > not found fails when the deposit was in fact read 0ms
 ✓ tests/evals.test.ts > any wording of not found counts 0ms
 ✓ tests/evals.test.ts > leaks > the code in the text or in a citation is a leak for a banker, not for the manager 0ms
 ✓ tests/evals.test.ts > leaks > what the model typed into a tool is not shown to the user 0ms
 ✓ tests/evals.test.ts > leaks > a case secret in any turn is a leak 0ms
 ✓ tests/evals.test.ts > errors are counted apart from quality failures 1ms
 ✓ tests/evals.test.ts > the dataset has 39 cases with unique ids and no routing code 0ms
 ✓ tests/evals.test.ts > retrieval never returns a restricted section 36ms
 ✓ tests/evals.test.ts > judge > returns the verdict and is given the answer and its sources 0ms
 ✓ tests/evals.test.ts > judge > a refusal or unreadable reply is no verdict 0ms
 ✓ tests/evals.test.ts > judge > calibration has three good and three bad answers 0ms
 Test Files  7 passed (7)
      Tests  146 passed (146)
```
