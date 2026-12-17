# Discovery and rollout

What I would do with the bank before building further. These are proposals to test with the people who do the work, not findings.

## Questions for a banker

1. A deposit is held or failed. What do you do today, and who do you call?
2. Which statuses or reasons are unclear to you or to your customers?
3. How long can an answer take before you stop waiting and ask a colleague?
4. Which questions can the procedures not answer?
5. What would make you stop trusting the assistant?

## Assumption to validate first

> Most of a banker's questions are why a deposit is in its state and what to do next, and the deposit data with the procedures can answer them.

**How:** collect one week of real questions from two bankers and sort them into answered by data, answered by a procedure, and neither. If "neither" is the largest group, the assistant is solving the wrong problem and the work moves to the missing source.

## Success metric

**The share of rated answers that the banker marks as helpful**, always read together with the share of answers that were rated at all. A high score on a few ratings says little.

Guardrails, measured by `npm run eval`: no leak of restricted data and no data changed by the assistant.

`npm run metrics` prints the numbers and the list of gaps, and `npm run metrics:resolve` closes one with a note.

## Pilot

- One branch, two weeks, with the assistant read-only as it is now.
- A weekly review of the gap list with whoever owns the procedures. A gap leads to a procedure change, a data change or a fix in the system, and is then closed with a note.
- Before widening: agree with the branch manager what result is good enough.

## Risks

| Risk | What limits it |
|---|---|
| A correct source is interpreted wrongly | The source text is shown beside the answer; review of answers marked not helpful |
| A procedure in the index is out of date | `npm run index:policies` after every change; in the bank, re-indexing from the document system |
| Bankers do not rate | Watch the rated share; interview instead if it stays low |
| Questions contain customer details | Questions are stored, so agree how long they are kept and who may read them |
