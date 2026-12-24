# Acceptance mapping P0-A

Evidence: [run 51623095698](https://github.com/wangzhizhou/SocialShield/actions/runs/51623095698), head 44d0799: 12 tests passed, typecheck passed, audit failed. New changes require fresh CI. Passed below means prior narrow assertion only, not end-to-end acceptance. All test references are tests/core.test.ts.

| ID | Status | Evidence / gap |
|---|---|---|
| C01 | Pending | Requires implementation/integration or semantic review |
| C02 | Pending | Requires implementation/integration or semantic review |
| C03 | Pending | Requires implementation/integration or semantic review |
| C04 | Pending | Requires implementation/integration or semantic review |
| C05 | Pending | Requires implementation/integration or semantic review |
| C06 | Pending | Requires implementation/integration or semantic review |
| C07 | Pending | Requires implementation/integration or semantic review |
| C08 | Pending | Requires implementation/integration or semantic review |
| C09 | Pending | Requires implementation/integration or semantic review |
| C10 | Partial; new test unverified | skip/exit distinction only |
| C11 | Pending | Requires implementation/integration or semantic review |
| C12 | Pending | Requires implementation/integration or semantic review |
| TU01 | Partial; prior assertion passed | phase sequence only |
| TU02 | Pending | Requires implementation/integration or semantic review |
| TU03 | Pending | Requires implementation/integration or semantic review |
| TU04 | Pending | Requires implementation/integration or semantic review |
| TU05 | Pending | Requires implementation/integration or semantic review |
| TU06 | Pending | Requires implementation/integration or semantic review |
| TU07 | Partial; new test unverified | skip/exit distinction only |
| TU08 | Prior assertion passed; reverify | pause/resume |
| TU09 | Pending | Requires implementation/integration or semantic review |
| TU10 | Partial; prior assertion passed | in-memory command replay |
| TU11 | Pending | Requires implementation/integration or semantic review |
| TU12 | Partial; prior assertion passed | growth calculation |
| TU13 | Pending | Requires implementation/integration or semantic review |
| TU14 | Pending | Requires implementation/integration or semantic review |
| SC01 | Partial; prior assertion passed | scenario structure |
| SC02 | Prior assertion passed; reverify | unique scenario IDs |
| SC03 | Partial; prior assertion passed | unit references |
| SC04 | Partial; prior assertion passed | purpose references |
| SC05 | Prior assertion passed; reverify | anchor keys |
| SC06 | Partial; prior assertion passed | NA validation |
| SC07 | Prior assertion passed; reverify | U accepted |
| SC08 | Prior assertion passed; reverify | round limit |
| SC09 | Partial; prior assertion passed | atomic disclosure |
| SC10 | Pending | Requires implementation/integration or semantic review |
| SC11 | Partial; prior assertion passed | public projection |
| SC12 | Pending | Requires implementation/integration or semantic review |
| SC13 | Partial; prior assertion passed | in-memory command replay |
| SC14 | Pending | Requires implementation/integration or semantic review |
| GD01 | Pending | Requires implementation/integration or semantic review |
| GD02 | Pending | Requires implementation/integration or semantic review |
| GD03 | Pending | Requires implementation/integration or semantic review |
| GD04 | Pending | Requires implementation/integration or semantic review |
| GD05 | Pending | Requires implementation/integration or semantic review |
| GD06 | Pending | Requires implementation/integration or semantic review |
| GD07 | Pending | Requires implementation/integration or semantic review |
| GD08 | Pending | Requires implementation/integration or semantic review |
| GD09 | Partial; prior assertion passed | growth calculation |
| GD10 | Pending | Requires implementation/integration or semantic review |
| GD11 | Pending | Requires implementation/integration or semantic review |
| GD12 | Pending | Requires implementation/integration or semantic review |

New curriculum graph tests extend SC02/03/04; pending fresh CI. Lockfile, persistence, full scoring semantics and UI remain pending.
