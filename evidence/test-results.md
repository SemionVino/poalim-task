# תוצאות הבדיקות האוטומטיות

פלט של `npm test -- --reporter=verbose` מול PostgreSQL אמיתי.

```text
 ✓ tests/agent.test.ts > tools > both tools in one reply are answered together, and the answer carries its source 209ms
 ✓ tests/agent.test.ts > tools > only two read-only tools exist, and the model cannot name a user or branch 160ms
 ✓ tests/agent.test.ts > tools > another branch's deposit looks exactly like a missing one 152ms
 ✓ tests/agent.test.ts > tools > the customer ID is not sent to the model 168ms
 ✓ tests/agent.test.ts > tools > restricted text never reaches the model for a banker 157ms
 ✓ tests/agent.test.ts > tools > a wrong tool request is returned as an error and the model can continue 138ms
 ✓ tests/agent.test.ts > tools > a selected deposit is passed as an ID only 159ms
 ✓ tests/agent.test.ts > checking sources > an answer with a section that was never retrieved is corrected once, then withheld 149ms
 ✓ tests/agent.test.ts > checking sources > an answer with two sources in one pair of brackets is corrected once, then withheld 147ms
 ✓ tests/agent.test.ts > checking sources > an answer with no source at all is corrected once, then withheld 141ms
 ✓ tests/agent.test.ts > checking sources > an answer with an unretrieved section next to a real source is corrected once, then withheld 152ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from memory, without a source, is withheld 137ms
 ✓ tests/agent.test.ts > checking sources > a rule stated from the deposit record only, without a source, is withheld 153ms
 ✓ tests/agent.test.ts > checking sources > a rule stated after saying the information is not available, without a source, is withheld 153ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Latin form, is withheld 152ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written in Hebrew words, is withheld 136ms
 ✓ tests/agent.test.ts > checking sources > an invented source without brackets, written by version only, is withheld 153ms
 ✓ tests/agent.test.ts > checking sources > a deposit that was not found needs no source, even if the procedures were searched 161ms
 ✓ tests/agent.test.ts > checking sources > ordinary talk about money or procedures is not mistaken for a rule 147ms
 ✓ tests/agent.test.ts > checking sources > a retrieved section named without brackets is accepted and shown as a source 155ms
 ✓ tests/agent.test.ts > checking sources > naming a document without a version or section is not a citation 152ms
 ✓ tests/agent.test.ts > checking sources > a corrected answer is shown 156ms
 ✓ tests/agent.test.ts > checking sources > saying that the information is not available needs no source 151ms
 ✓ tests/agent.test.ts > checking sources > citing a rule known only from the deposit record is not enough 148ms
 ✓ tests/agent.test.ts > limits and failures > a model that never stops asking for tools is stopped 156ms
 ✓ tests/agent.test.ts > limits and failures > an API error gives a clear message instead of an answer 146ms
 ✓ tests/agent.test.ts > limits and failures > a refusal gives a clear message instead of an answer 153ms
 ✓ tests/agent.test.ts > limits and failures > a cut-off answer gives a clear message instead of an answer 153ms
 ✓ tests/agent.test.ts > limits and failures > an empty answer gives a clear message instead of an answer 151ms
 ✓ tests/agent.test.ts > conversation > a follow-up question includes the earlier turn and its sources 163ms
 ✓ tests/agent.test.ts > conversation > a failed turn does not break the next question 157ms
 ✓ tests/agent.test.ts > conversation > when the first question fails there is no conversation to continue 150ms
 ✓ tests/agent.test.ts > conversation > another user cannot continue it 154ms
 ✓ tests/agent.test.ts > route > bankers and managers can ask; operations cannot 242ms
 ✓ tests/agent.test.ts > route > when the AI service is down the request still succeeds and no deposit changes 137ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as answered is recorded 147ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as not_available is recorded 146ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as unverified is recorded 139ms
 ✓ tests/agent.test.ts > feedback and success metrics > a question that ends as unavailable is recorded 135ms
 ✓ tests/agent.test.ts > feedback and success metrics > only the person who asked can rate the answer 159ms
 ✓ tests/agent.test.ts > feedback and success metrics > an unverified reply cannot be rated, and is listed as a gap 144ms
 ✓ tests/agent.test.ts > feedback and success metrics > an unavailable reply cannot be rated, and is listed as a gap 134ms
 ✓ tests/agent.test.ts > feedback and success metrics > a helpful rating counts towards the metric 146ms
 ✓ tests/agent.test.ts > feedback and success metrics > the answer is still shown when the question cannot be recorded 140ms
 ✓ tests/agent.test.ts > feedback and success metrics > the metrics count ratings and list the gaps 147ms
 ✓ tests/agent.test.ts > a question whose turn throws is still recorded 147ms
 ✓ tests/agent.test.ts > the answer review loop > what the banker saw is kept with the question 149ms
 ✓ tests/agent.test.ts > the answer review loop > a failed reply keeps the message the banker saw 141ms
 ✓ tests/agent.test.ts > the answer review loop > a reason is accepted only with "no", and is cleared by "yes" 156ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for unavailable with reason null 128ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for unverified with reason null 149ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for not_available with reason null 136ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for answered with reason wrong 134ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for answered with reason unclear 130ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for answered with reason off_topic 129ms
 ✓ tests/agent.test.ts > the answer review loop > the next step for answered with reason null 136ms
 ✓ tests/agent.test.ts > the answer review loop > a handled gap leaves the list and does not change the metric 153ms
 ✓ tests/agent.test.ts > the answer review loop > closing refuses a bad id or an empty note, and changes nothing 141ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 ILS becomes REVIEW_REQUIRED 27ms
 ✓ tests/processing.test.ts > the amount rule > 70000.00 ILS becomes REVIEW_REQUIRED 6ms
 ✓ tests/processing.test.ts > the amount rule > 49999.99 ILS becomes COMPLETED 5ms
 ✓ tests/processing.test.ts > the amount rule > 50000.00 USD becomes COMPLETED 5ms
 ✓ tests/processing.test.ts > the amount rule > 999999999999.99 ILS becomes REVIEW_REQUIRED 6ms
 ✓ tests/processing.test.ts > starting a batch > queues only the deposits of the banker's branch 56ms
 ✓ tests/processing.test.ts > starting a batch > a double click creates one attempt per deposit 45ms
 ✓ tests/processing.test.ts > starting a batch > starting again after processing changes nothing 164ms
 ✓ tests/processing.test.ts > starting a batch > a missing batch is not found 7ms
 ✓ tests/processing.test.ts > the worker > gives every deposit of the supplied file its expected result 139ms
 ✓ tests/processing.test.ts > the worker > a claimed deposit is PROCESSING 35ms
 ✓ tests/processing.test.ts > the worker > two workers never take the same attempt 47ms
 ✓ tests/processing.test.ts > the worker > delivering the same attempt again, later or at once, has no effect 55ms
 ✓ tests/processing.test.ts > the worker > an attempt abandoned by a crashed worker is picked up again as the same attempt 51ms
 ✓ tests/processing.test.ts > the worker > with no rule in force the attempt fails instead of guessing 59ms
 ✓ tests/processing.test.ts > retry > creates a second attempt that succeeds and keeps the first 172ms
 ✓ tests/processing.test.ts > retry > a double click, or a late second click, adds only one attempt 180ms
 ✓ tests/processing.test.ts > retry > is refused for a deposit that did not fail 134ms
 ✓ tests/processing.test.ts > retry > looks like a missing deposit to another branch 132ms
 ✓ tests/processing.test.ts > retry > leaves a complete audit trail 170ms
 ✓ tests/deposits.test.ts > reading > each user sees the deposits of their branches 231ms
 ✓ tests/deposits.test.ts > reading > a branch sent by the browser is ignored 144ms
 ✓ tests/deposits.test.ts > reading > another branch's deposit looks exactly like a missing one 217ms
 ✓ tests/deposits.test.ts > reading > filters by status, ID and batch 179ms
 ✓ tests/deposits.test.ts > reading > details show exact values, the decision with its rule, and the history 163ms
 ✓ tests/deposits.test.ts > processing > with no worker running, deposits wait in the queue and a second click adds nothing 122ms
 ✓ tests/deposits.test.ts > processing > manager cannot start or retry 140ms
 ✓ tests/deposits.test.ts > processing > ops cannot start or retry 166ms
 ✓ tests/deposits.test.ts > processing > a banker retries a failed deposit of their branch only 208ms
 ✓ tests/intake.test.ts > the supplied file > gives 7 accepted, 1 duplicate, 1 conflict and 4 invalid rows 64ms
 ✓ tests/intake.test.ts > the supplied file > the original file from the brief is read like the copy saved by Excel 67ms
 ✓ tests/intake.test.ts > the supplied file > reports the row number and a reason that names the field 30ms
 ✓ tests/intake.test.ts > the supplied file > keeps exact amounts, the original of a conflict, and the calendar date 33ms
 ✓ tests/intake.test.ts > the supplied file > starts the history of every deposit 28ms
 ✓ tests/intake.test.ts > the supplied file > uploading it again adds no deposits 46ms
 ✓ tests/intake.test.ts > the supplied file > two simultaneous uploads still give 7 deposits 48ms
 ✓ tests/intake.test.ts > row rules > three decimals is invalid 26ms
 ✓ tests/intake.test.ts > row rules > zero is invalid 19ms
 ✓ tests/intake.test.ts > row rules > amount as text is invalid 19ms
 ✓ tests/intake.test.ts > row rules > amount too large is invalid 17ms
 ✓ tests/intake.test.ts > row rules > date as text is invalid 16ms
 ✓ tests/intake.test.ts > row rules > date as plain number is invalid 16ms
 ✓ tests/intake.test.ts > row rules > mistyped date far in the future is invalid 16ms
 ✓ tests/intake.test.ts > row rules > zero formatted as a date is invalid 16ms
 ✓ tests/intake.test.ts > row rules > blank customer is invalid 19ms
 ✓ tests/intake.test.ts > row rules > numeric ID is invalid 23ms
 ✓ tests/intake.test.ts > row rules > unknown branch is invalid 17ms
 ✓ tests/intake.test.ts > row rules > ID longer than 64 characters is invalid 16ms
 ✓ tests/intake.test.ts > row rules > invisible characters do not make a second deposit of the same ID 23ms
 ✓ tests/intake.test.ts > row rules > a row of formulas with no saved value is reported, not skipped 17ms
 ✓ tests/intake.test.ts > row rules > rows that share a merged cell are refused, and say why 28ms
 ✓ tests/intake.test.ts > row rules > every problem in a row is reported 17ms
 ✓ tests/intake.test.ts > row rules > an invalid row does not claim its ID 18ms
 ✓ tests/intake.test.ts > row rules > a formula is judged by its result 20ms
 ✓ tests/intake.test.ts > row rules > a formula result is read as Excel shows it, without binary rounding noise 17ms
 ✓ tests/intake.test.ts > row rules > formatted but empty rows are skipped 18ms
 ✓ tests/intake.test.ts > identifier length and file structure > an ID of 64 characters is accepted and its details open, in Hebrew too 59ms
 ✓ tests/intake.test.ts > identifier length and file structure > a very long ID rejects its row only, and is not echoed in full 19ms
 ✓ tests/intake.test.ts > identifier length and file structure > the same column twice is refused and leaves no batch 14ms
 ✓ tests/intake.test.ts > identifier length and file structure > a header with no rows is refused and leaves no batch 11ms
 ✓ tests/intake.test.ts > identifier length and file structure > only blank rows is refused and leaves no batch 10ms
 ✓ tests/intake.test.ts > visibility > a banker sees only rows of their branch 33ms
 ✓ tests/intake.test.ts > visibility > rows without a known branch are visible to operations only 20ms
 ✓ tests/intake.test.ts > visibility > a batch without rows of the branch looks like a missing batch 17ms
 ✓ tests/intake.test.ts > visibility > a conflict reason never shows the stored or new amount 27ms
 ✓ tests/intake.test.ts > upload route > operations can upload and read the result 48ms
 ✓ tests/intake.test.ts > upload route > north cannot upload 11ms
 ✓ tests/intake.test.ts > upload route > manager cannot upload 15ms
 ✓ tests/intake.test.ts > upload route > unusable files are refused and leave no batch 31ms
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
 ✓ tests/policies.test.ts > policy files > the manager routing code appears in no other project file 214ms
 ✓ tests/policies.test.ts > search > a question about the current threshold finds only the active version 12ms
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
 ✓ tests/policies.test.ts > reloading the procedures > database setup refuses the same changes as the reload 47ms
 ✓ tests/policies.test.ts > reloading the procedures > a valid folder is loaded and reports the rule in force 31ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the sentence states a longer number, and the old index stays 25ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the old number is only mentioned in passing, and the old index stays 25ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the header names a currency the text does not, and the old index stays 25ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the version in force is archived, and the old index stays 26ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the header and the text disagree, and the old index stays 25ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when two rule versions overlap, and the old index stays 24ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when no rule is in force, and the old index stays 27ms
 ✓ tests/policies.test.ts > reloading the procedures > refused when the folder is empty, and the old index stays 13ms
 ✓ tests/auth.test.ts > a request without a session is rejected 31ms
 ✓ tests/auth.test.ts > signing in sets a protected cookie and the server supplies role and branches 16ms
 ✓ tests/auth.test.ts > a role sent by the browser is ignored 10ms
 ✓ tests/auth.test.ts > an unknown user cannot sign in 6ms
 ✓ tests/auth.test.ts > invented cookie not-a-session is rejected 7ms
 ✓ tests/auth.test.ts > invented cookie 3f0e1d52-6a51-4c8e-9d1c-0a2b4c6d8e0f is rejected 7ms
 ✓ tests/auth.test.ts > signing out ends the session on the server 15ms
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
 ✓ tests/evals.test.ts > retrieval never returns a restricted section 35ms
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
      Tests  192 passed (192)
   Start at  14:38:19
   Duration  16.98s (tests 83%, import 16%)
```
