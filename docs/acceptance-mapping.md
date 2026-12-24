# Acceptance mapping P0-A

Evidence: [run 51623095698](https://github.com/wangzhizhou/SocialShield/actions/runs/51623095698), head 44d0799: 12 tests passed, typecheck passed, audit failed. New changes require fresh CI. Passed below means prior narrow assertion only, not end-to-end acceptance. All test references are tests/core.test.ts.

| ID | Status | Evidence / gap | Gate |
|---|---|---|---|
| C01 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C02 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C03 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C04 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C05 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C06 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C07 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C08 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| C09 | partial | Safety veto tested; semantic classification later | P0-A core portion; integration later |
| C10 | core pass | Skip state and excluded evidence | P0-A core portion; integration later |
| C11 | partial | U not pass; review queue later | P0-A core portion; integration later |
| C12 | core pass | Hinted retry excluded; immutable attempt storage later | P0-A core portion; integration later |
| TU01 | Partial; prior assertion passed | phase sequence only | P0-B–E / semantic review |
| TU02 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU03 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU04 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU05 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU06 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU07 | Partial; new test unverified | skip/exit distinction only | P0-B–E / semantic review |
| TU08 | pass | Pause/resume | P0-A core portion; integration later |
| TU09 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU10 | core pass | Replay and conflict; persistent atomicity later | P0-A core portion; integration later |
| TU11 | partial | U excluded; review workflow later | P0-A core portion; integration later |
| TU12 | core pass | No evidence means no mastery | P0-A core portion; integration later |
| TU13 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU14 | core pass | Fixed branch excluded | P0-A core portion; integration later |
| SC01 | core pass | Full scenario/unit roundtrip and missing-field rejection | P0-A core portion; integration later |
| SC02 | pass | Unique IDs in version 3 pack | P0-A core portion; integration later |
| SC03 | core pass | Missing and mismatched reference | P0-A core portion; integration later |
| SC04 | pass | Distinct purpose references | P0-A core portion; integration later |
| SC05 | core pass | Missing anchor rejected | P0-A core portion; integration later |
| SC06 | pass | No opportunity NA | P0-A core portion; integration later |
| SC07 | pass | U accepted | P0-A core portion; integration later |
| SC08 | pass | Round limit; server ownership later | P0-A core portion; integration later |
| SC09 | pass | Authored fact disclosure | P0-A core portion; integration later |
| SC10 | core pass | Exit from active phases; external risk integration later | P0-A core portion; integration later |
| SC11 | core pass | Projection allowlist; HTTP isolation later | P0-A core portion; integration later |
| SC12 | core pass | Hint/fixed branch excluded | P0-A core portion; integration later |
| SC13 | core pass | Replay after subsequent command | P0-A core portion; integration later |
| SC14 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD01 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD02 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD03 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD04 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD05 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD06 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD07 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD08 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD09 | Partial; prior assertion passed | growth calculation | P0-B–E / semantic review |
| GD10 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD11 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| GD12 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |

Run 51623402453 on 17c80bf: 14 tests and typecheck passed; audit failed (3 packages). New evaluation validation and safety veto tests pending. C09/C11: partial structural checks only, not semantic classification. C10/TU07: skip/exit tests passed, scoring integration pending. Lockfile, persistence, full scoring semantics and UI remain pending.

P0-A gate: committed npm-generated lockfile, clean npm ci, blocking audit, typecheck and all core tests pass on same head; core portions of listed cases must have explicit assertions. Remaining end-to-end UI, persistence, AI semantic evaluation and human review are not claimed. No P0-B until gate evidence is complete.

Latest verified baseline: 112bc04, CI 51623691263, 17/17 and zero vulnerabilities. See [P0-A acceptance report](p0-a-acceptance-report.md) for blockers and new unverified assertions.

Final evidence: b510d27 / CI 51630223197, 25/25, typecheck, npm ci, zero vulnerabilities. A-01/A-02/A-03 closed for core scope. Partial rows remain open for semantic/integration validation. P0-A accepted, not full 52-case acceptance.
