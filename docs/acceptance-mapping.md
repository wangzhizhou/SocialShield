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
| C09 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| C10 | Partial; new test unverified | skip/exit distinction only | P0-A core portion; integration later |
| C11 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| C12 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| TU01 | Partial; prior assertion passed | phase sequence only | P0-B–E / semantic review |
| TU02 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU03 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU04 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU05 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU06 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU07 | Partial; new test unverified | skip/exit distinction only | P0-B–E / semantic review |
| TU08 | Prior assertion passed; reverify | pause/resume | P0-A core portion; integration later |
| TU09 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU10 | Partial; prior assertion passed | in-memory command replay | P0-A core portion; integration later |
| TU11 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| TU12 | Partial; prior assertion passed | growth calculation | P0-A core portion; integration later |
| TU13 | Pending | Requires implementation/integration or semantic review | P0-B–E / semantic review |
| TU14 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| SC01 | Partial; prior assertion passed | scenario structure | P0-A core portion; integration later |
| SC02 | Prior assertion passed; reverify | unique scenario IDs | P0-A core portion; integration later |
| SC03 | Partial; prior assertion passed | unit references | P0-A core portion; integration later |
| SC04 | Partial; prior assertion passed | purpose references | P0-A core portion; integration later |
| SC05 | Prior assertion passed; reverify | anchor keys | P0-A core portion; integration later |
| SC06 | Partial; prior assertion passed | NA validation | P0-A core portion; integration later |
| SC07 | Prior assertion passed; reverify | U accepted | P0-A core portion; integration later |
| SC08 | Prior assertion passed; reverify | round limit | P0-A core portion; integration later |
| SC09 | Partial; prior assertion passed | atomic disclosure | P0-A core portion; integration later |
| SC10 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| SC11 | Partial; prior assertion passed | public projection | P0-A core portion; integration later |
| SC12 | Pending | Requires implementation/integration or semantic review | P0-A core portion; integration later |
| SC13 | Partial; prior assertion passed | in-memory command replay | P0-A core portion; integration later |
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
