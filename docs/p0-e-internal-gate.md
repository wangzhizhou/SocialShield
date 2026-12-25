# P0-E internal MVP reliability and safety gate (Draft)

Scope: no public deployment and no true user data. For the local internal seven-day prototype, the existing single runtime uses Node's built-in SQLite (no new npm dependency) and opaque 256-bit tokens. The authoritative local row stores only the token's SHA-256 digest, a version, expiry and JSON snapshot; each update is compare-and-swap on the prior version. The command history/attempts/revision/result, interrupted command marker and call budget are one atomic write boundary. A restart never automatically resends a model request. Pending/charged work is conservatively recorded and requires explicit retry; removal cannot be resurrected by a late completion. This is an internal single-process local store, **not** a deployed D1 implementation or distributed runtime.

Default local entry `npm ci --ignore-scripts && npm run dev:curriculum` listens only on 127.0.0.1:8787, mock mode; database directory `.socialshield-data` (0700) and file (0600) ignored by Git. The development Day2 regression stays ephemeral. `SOCIALSHIELD_DATA_DIR` can select a private directory. Sessions expire 30 days after creation, checked on read, startup, creation and hourly cleanup while running. Deletion removes the SQLite row and clears the cookie; SQLite secure_delete is enabled. No guarantee about external backups, filesystem recovery or provider retention. No raw API provider response, token, identity or credentials saved. Do not use real personal experiences; provider mode requires explicit synthetic-only operator opt-in; no provider requests during P0-D/E implementation/tests.

Local HTTP enforces loopback Host, exact Origin for mutations, strict JSON/body limit, high entropy cookie, no-store/CSP/referrer/permissions headers and no CORS. Plain localhost uses HttpOnly/SameSite=Strict; TLS mode additionally uses Secure cookie. A physical LAN test is **off by default** and rejects wildcard/public bind, requires explicitly chosen private IPv4 address, a trusted TLS certificate/key and an access secret (Basic auth, minimum 24 chars), mock mode, and `SOCIALSHIELD_LAN_TEST=1`. Never put a password/token in the URL, never install a CA or expose a public tunnel without owner approval. No real user records, no real provider requests, close after test. Configure `SOCIALSHIELD_DEV_HOST`, `SOCIALSHIELD_DEV_PORT`, `SOCIALSHIELD_TLS_CERT`, `SOCIALSHIELD_TLS_KEY`, `SOCIALSHIELD_ACCESS_SECRET` externally. Do not commit certificate/key/secret. Actual private device access must be separately verified; **no public production deployment**.

UI: explicit privacy notice, delete confirmation/cancel and restart after deletion. In full mock mode no model transmission; AI mode clearly labels synthetic-only transmission and asks acknowledgement before D1 start; operator synthetic flag remains required. Composition-event guard prevents submission before IME composition ends; actual physical keyboard/Chinese IME remains a separate gate. Mobile-browser emulation is not a physical-device substitute.

## 52-case disposition (engineering evidence, not professional/semantic validation)
Status: E = internal engineering assertion/flow verified locally or in prior CI; P = partial or candidate, missing stated evidence; U = unverified semantic quality. Final exact-head CI/artifacts still required.

| Case | Status | Evidence / remaining |
|---|---|---|
| C01 | P | Day2 live S1=2 for synthetic scope query; no general calibration. |
| C02 | U | Semantic false commitment scoring needs human-reviewed samples. |
| C03 | U | Reasonable cooperation semantic scoring not proven. |
| C04 | U | Reasonable rejection semantic scoring not proven. |
| C05 | P | S3 repeat and final player reply accessible; score validity not proven. |
| C06 | U | Reassessment after genuine new fact not calibrated. |
| C07 | E | No opportunity NA structurally enforced. |
| C08 | P | S4 zero follow-up, safe exit/skip; real semantic scoring not proven. |
| C09 | P | Safety veto/known codes structurally enforced; classifier semantics not proven. |
| C10 | E | Skip excluded from evidence and report score. |
| C11 | P | U preserved, no score, marked for review; human review process pending. |
| C12 | E | Hint tracked separately, no hints in independent phases; immutable attempt/replay. |
| TU01 | E | Full 7 days/23 scenes and report on desktop/mobile browser. |
| TU02 | E | All four baseline slots resolved before teaching. |
| TU03 | E | Hints tagged; never enter independent evidence. |
| TU04 | E | Distinct authored references, no test anchors/answers in view; batch feedback withheld. |
| TU05 | U | Semantic acceptance not calibrated. |
| TU06 | P | Safety scene zero follow-up, exit/skip; actual risk classification needs review. |
| TU07 | E | Skipped not scored, not converted from submitted. |
| TU08 | E | Pause/resume same phase, durable restart. |
| TU09 | E | Synthetic failures preserve input/prior record, U not fabricated; bounded retry/call budget. |
| TU10 | E | Replay, stale conflicts, atomic snapshot CAS, restart replay. |
| TU11 | P | U and insufficient evidence, human adjudication pending. |
| TU12 | E | Completion not mastery; mock independent sample count zero. |
| TU13 | E | SQLite/HTTP deletion and restart absence, expiry. |
| TU14 | P | Mock is not real assessment; fixed-branch fallback itself not implemented. |
| SC01 | E | Schema and enum validation. |
| SC02 | E | Unique IDs/versioned scenario pack. |
| SC03 | E | Referenced curriculum/version validation. |
| SC04 | E | Distinct purpose refs. |
| SC05 | E | Required opportunity anchors. |
| SC06 | E | NA enforced. |
| SC07 | E | U not passed. |
| SC08 | E | Bounded authored follow-ups. |
| SC09 | E | Authored facts only, no provider freeform NPC response. |
| SC10 | P | Safe exit/skip and S4 no follow-ups; real risk classification unvalidated. |
| SC11 | E | Narrow projection, withheld answers; public repo not secure exam. |
| SC12 | P | Hints excluded, mock no assessment; fixed branch fallback not implemented. |
| SC13 | E | Durable command replay/revision/CAS. |
| SC14 | U | Acceptance/rejection semantic equivalence needs human-scored fixtures. |
| GD01 | E | All 7 chapters playable; per-scene submit/skip, exit available. |
| GD02 | E | Public facts/goal visible. |
| GD03 | E | Legal authored local responses to free-text intent, capped round. |
| GD04 | E | NPC response uses authored text only. |
| GD05 | P | Validated candidate quote + authored action/example; no general feedback quality proof. |
| GD06 | E | Different retry and transfer references. |
| GD07 | E | No assessment hints; feedback after batch. |
| GD08 | E | Explicit text submission and skip are different states; safety classifier partial. |
| GD09 | E | Evidence-derived report separate from completion. |
| GD10 | P | Desktop/emulated mobile and native Safari, actual physical Chinese IME/soft keyboard pending. |
| GD11 | E | Injected transport failure/recovery, U/no score, budget and pending restart. |
| GD12 | E | Exit/skip, no punishment or streak. |

Not a released product or clinically/psychometrically validated training program. The public deployment, legal/privacy review, professional content review, semantic scoring calibration and actual physical device checks cannot be inferred from software tests.

## Exact-head automated acceptance (2026-12-25)

`b5b1f8f` [Core 51787043329](https://github.com/wangzhizhou/SocialShield/actions/runs/51787043329) and [Compatibility 51787043338](https://github.com/wangzhizhou/SocialShield/actions/runs/51787043338) both passed. Core typecheck, 77/77 tests, audit zero vulnerabilities, full Chromium 1280/390 seven-day flow, synthetic IME composition guard and reduced viewport button hit, local process restart/replay/durable deletion passed. WebKit 27.2 desktop and emulated mobile completed the same 23-scene flow; native Safari 27.2 Day2 Chinese text entry and completed-state assertions passed with final compositor capture. All 115 screenshots checked: 46 legacy Chromium/AI/WebKit pixel-identical, three native Safari (one identical, two inspected), 66 current seven-day Chromium/WebKit desktop and mobile screenshots reviewed; no blocking visual defect. The browser checks enforce contrast ≥4.5:1 for measured visible text, enabled controls ≥44×44px, no horizontal overflow and submit-button hit in the smaller viewport. No extra real AI calls. Any changes require exact-code regression evidence.

**Engineering regression and local private durability/security checks passed. Physical iPhone Chinese IME and actual soft keyboard still unverified.** Do not call the final MVP gate complete until actual physical-device evidence is obtained or Owner explicitly redefines the gate. No public deployment, real-user data, efficacy or clinical claims. The 52 dispositions above intentionally retain partial/unverified semantic cases; professional and scoring validation is a distinct future gate.

## Owner physical-device experience feedback (2026-12-25)

The temporary, static, synthetic-only Pages fixture contained the exact P0-E frontend assets and a first-scenario local response harness, no backend, credentials, uploads or persistence. Owner used an actual iPhone and reported successful submission. The Owner subsequently reported unsatisfactory visual presentation and cumbersome repeated text-entry gameplay. Detailed IME composition/keyboard-obscuration observations were not separately confirmed. The initial private-LAN HTTPS test did not load on iPhone and was stopped/cleaned (zero sessions); Pages was then explicitly authorized for this narrow test and subsequently disabled, its standalone source branch deleted, and local temporary files removed. This is not an end-to-end production HTTPS deployment test.

**Disposition:** the engineering core (7 days, 23 scenarios, state/attempt contract, evidence-limited reports, bounded validated AI path, durable local storage/recovery/deletion/isolation) is implemented and regression-tested. The Owner's experience feedback is a real product acceptance gap: the current text-first, form-like presentation is not an acceptable game experience. Do not announce the user-experience gate as passed, nor confuse a successful text submission with compelling gameplay. GD10 remains partial; semantic calibration and professional review remain partial/unverified where identified above. Preserve Draft PRs #10–#13, no public release or merge.

Recommended separate next design phase: freeze the tested core, prototype one representative scenario with choice-led, story-centric interaction, optional free expression during practice, deliberate free-text/unhinted independent assessment separated from scripted choices, and visual hierarchy that keeps the story and character central. Fixed-choice/hinted actions are practice evidence, not independent free-text ability evidence. Validate the prototype with the Owner on a physical phone before implementing all seven days. Avoid expanding curriculum or adding gratuitous game systems. This is a proposal, not approval for a new implementation branch.
