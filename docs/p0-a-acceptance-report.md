# P0-A acceptance report — ACCEPTED (core scope)

Verified baseline: 112bc0472db4ba3dd541e145b6282c7d3231748b, [CI 51623691263](https://github.com/wangzhizhou/SocialShield/actions/runs/51623691263): npm ci, typecheck, 17/17 tests, zero npm audit vulnerabilities. Six additional test groups committed at c7f9777; not yet verified.

| Case | Core status | Evidence / remaining boundary |
|---|---|---|
| C09 | partial | Safety veto tested; semantic classification later |
| C10 | core pass | Skip state and excluded evidence |
| C11 | partial | U not pass; review queue later |
| C12 | core pass | Hinted retry excluded; immutable attempt storage later |
| TU08 | pass | Pause/resume |
| TU10 | core pass | Replay and conflict; persistent atomicity later |
| TU11 | partial | U excluded; review workflow later |
| TU12 | core pass | No evidence means no mastery |
| TU14 | core pass | Fixed branch excluded |
| SC01 | core pass | Full authored scenario/unit roundtrip and missing-field rejection |
| SC02 | pass | Unique IDs in version 3 pack |
| SC03 | core pass | Missing and mismatched reference |
| SC04 | pass | Distinct purpose references |
| SC05 | core pass | Missing anchor rejected |
| SC06 | pass | No opportunity NA |
| SC07 | pass | U accepted |
| SC08 | pass | Round limit; server ownership later |
| SC09 | pass | Authored fact disclosure |
| SC10 | core pass | Exit from active phases; external risk integration later |
| SC11 | core pass | Projection allowlist; HTTP isolation later |
| SC12 | core pass | Hint/fixed branch excluded |
| SC13 | core pass | Replay after subsequent command |

## Historical blocking findings (resolved at core scope)
- A-01 SC01: scenarioSchema omits schema_version, npc.goal, evaluation.rubric_version, acceptable_strategies and safety. Zod strips them from parsed content; unit rubric_version also omitted. Existing positive tests cannot prove contract completeness. Repair existing contract, not a new feature.
- A-02 evaluation evidence is only substring matching against untyped strings; no turn identity, scene fact or rationale, and external risk is not separated from player safety flags. Required by rubric/contract. Clarify core representation before UI; semantic correctness remains later.
- A-03 fresh CI on new assertions required. No P0-B until blockers resolved and core evidence verified. No claim of full 52-case acceptance.

## Remediation round
Verified c7f9777, CI 51624513097: npm ci, typecheck, 23/23 tests, zero audit vulnerabilities. A-01/A-02 fixes committed b418191; regression tests cfb4ded. A-01 checks full scenario/unit roundtrip and required fields. A-02 checks player turn identity, quote, known facts, rationale and separate external risks. Disclosed fact IDs must come from authoritative runtime state in P0-B; semantic judgment remains P0-C. Both blockers are fix-submitted, not closed until CI 51630168853 verifies all 25 tests. P0-A remains NOT ACCEPTED pending evidence; no P0-B started.

## Final decision
ACCEPTED for P0-A core scope. Both runs 51630168853 (cfb4ded) and 51630223197 (b510d27) passed npm ci, typecheck, 25/25 tests and zero audit vulnerabilities. A-01, A-02 and A-03 closed at core scope. All 22 core portions have evidence; partial semantic/integration requirements remain open. P0-B authorized for Day 2 only. Server must own disclosed facts and player turn provenance; no real AI scoring claim. No merge or public deployment. CI warns about deprecated Node 20 action runtime; nonblocking maintenance item.
