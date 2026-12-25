# P0-D seven-day curriculum and report (Draft)

Base: P0-C gate recorded on `daa26ab` (Draft PR #11). Scope fixed to the authored 23 scenarios, 5 units, 7 days and 4 skills. Internal localhost prototype only. No paid provider calls, no public deployment, no merges.

## Implementation
- The existing state machine/runtime is shared by the seven-day curriculum and explicit Day 2 developer test entry point. The normal local entry starts at D1; `npm run dev:day2` remains the regression harness. `npm run dev:curriculum` starts the complete seven-day mock experience.
- D1 and D7 each have four mandatory slots (submit or skip) before batch review. The server owns day, scene, phase, attempt and revision. D2–D6 use the authored unit instruction, demonstrations, practice, feedback, distinct retry and transfer. A final response after the last NPC follow-up is supported in the seven-day flow, including continued pressure; S4 has no NPC follow-up. Attempt replay is idempotent, pauses resume the same phase, completed attempts cannot be converted to a skip. A bounded practice/retry hint reuses authored instruction and marks the attempt as hinted; baseline/transfer/final never accept hints.
- The report is derived from the actual unique attempts, not completion or invented scores. It lists baseline/final candidates or missing/U, valid independent samples, sufficient distinct transfer scenes, missing/uncertain evidence and safety markers. A mock session never produces an independent competence claim. No total score or personality label. Report only after D7 completion; batch results withheld until all slots submitted or skipped.
- No static content pack/private facts/rubrics sent to the browser. No user identity or real experience requested. In-memory only; P0-E must add durable storage, safe deletion/expiry, authorization/isolation and secure deployment evidence. Existing AI budget stays capped; testing uses synthetic data/injected responses only.

## Acceptance and limits
- TU01/TU02/TU04/TU07/TU08/TU10/TU12: runtime tests cover seven-day progression, baseline before teaching, distinct authored references, delayed assessment results, pause/resume, skip semantics and report without inferred mastery.
- C09/C10/C11/SC06/SC07/SC12: structural safety marker, skip, U and insufficient-evidence behavior; not human-validated semantics. C01–C08 require separately calibrated evaluation; a single passing live fixture is not general scoring quality.
- SC08/SC09/SC11/SC13: bounded follow-up, authored disclosures, narrow public projection, revision/replay. Persistent transaction/authorization and deletion evidence remain P0-E.
- GD09: report derives samples from validated attempts; no evidence means no independent competence claim. Other GD/UI/UX cases must be verified through browser artifacts and final P0-E acceptance mapping, not presumed from test counts.
- D1/D7 assessments are separate from practice; no pre-batch scoring feedback. A skipped or unresolved observation does not count as a failure, U does not produce a score. Mock results are visibly marked.
- Explicitly out of this gate: adaptive hints or alternative fixed-branch fallback beyond the existing scope, scoring/efficacy research, production identity/storage/privacy and real-phone Chinese IME. The existing acceptance mapping must be reconciled against actual P0-D/P0-E evidence; do not label all 52 cases passed.

## Evidence pending
Local typecheck, 69/69 source tests, web build and offline probe self-test pass. Await exact-head Core and WebKit seven-day desktop/mobile browser flows; review screenshot artifacts (all 23 scenarios reached, 7 days, report, skip/pause, no overflow). Native Safari queue exceptions remain explicitly tracked for P0-E, and real mobile input is mandatory before final acceptance.
