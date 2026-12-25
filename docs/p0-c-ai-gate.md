# P0-C: real AI adapter and recovery (Draft)

P0-B baseline: d280dc7. Core CI [51761018243](https://github.com/wangzhizhou/SocialShield/actions/runs/51761018243) passed 27/27, zero audit findings, full Chromium flow. Compatibility CI [51761018285](https://github.com/wangzhizhou/SocialShield/actions/runs/51761018285) passed WebKit 27.2 desktop/emulated mobile and native Safari 27.2 on macOS. 45 screenshots checked (21 Chromium, 21 WebKit, 3 native Safari). No blocking visual defect identified. Owner explicitly confirmed on 2026-12-25 that physical smartphone Chinese IME/keyboard remains a mandatory P0-E check; it has NOT passed and is not equivalent to emulation. PR #10 stays Draft and unmerged.

P0-C is a stacked Draft based on that exact P0-B head. Only Day 2 and existing contracts; no additional curriculum, no public deployment, no release. Default mode remains deterministic mock. No user or production data in provider calls. No credentials in source, transcripts, CI logs or public artifacts. No actual API request until Owner authorizes a limited synthetic-data provider test.

## Exit criteria
- C-A1: server-side DeepSeek JSON adapter with configured model, fixed trusted endpoint, bounded input/output, deadline, no tools or automatic paid retries; transport/HTTP/empty/truncated/malformed failures mapped to safe categories. Mock tests prove request/response shape; real live probe is distinct.
- C-A2: model only proposes intent, move and fact IDs. Validate exact allowlist and round limit; disclose authored text only; never expose hidden fact text to interpreter or accept provider-authored NPC text.
- C-A3: evidence-anchored evaluation using existing rubric and turn IDs; reject invented quotes, facts, scores, extra fields or safety codes. Missing/invalid model evidence is U, not a success. No disclosure of assessment rubric or early feedback; score remains candidate, not clinical/real-world assessment.
- C-A4: asynchronous server command/recovery with explicit retry, capped attempts/call budget, idempotent replay, revision conflict, skip/exit/delete winning against late results, no duplicate turns or scores. In-memory implementation is only local slice; durable transactional storage is later, as in TDD.
- C-A5: exercise genuine provider path with synthetic fixtures only after explicit bounded authorization; distinguish provider transport success, verified structural validity, semantic review. Public CI uses injected deterministic transport, no secret.
- C-A6: UI/HTTP regression: retain input on failure, clear errors, allow retry or skip, do not mislabel mock as real or claim skill mastery. Re-run core and compatibility checks. Document precise coverage and remaining gaps before P0-D.

Sources (provider contract): https://api-docs.deepseek.com/api/create-chat-completion/ and https://api-docs.deepseek.com/guides/json_mode/ . Model defaults to deepseek-flash; model name configurable on server, no silent fallback to another provider. JSON mode is not authorization; local validation remains mandatory.

Implementation sequence: adapter contract and synthetic tests; runtime integration/recovery; authorized real-provider evidence; C gate report. Do not start P0-D until gate verified.

## Internal synthetic probe
The opt-in script `scripts/p0-c-live-probe.mjs` makes at most two bounded requests with authored fictional Day 2 text. It never prints key or raw provider output. Before running, Owner must authorize the selected provider/model and cost; set the key in the local shell or approved secret manager (not chat, source or public CI). Build with `npx --no-install tsc --outDir dist --noEmit false`; then set `SOCIALSHIELD_ALLOW_PAID_SYNTHETIC_PROBE=1` for the probe process and run `node scripts/p0-c-live-probe.mjs`. A successful response proves the provider route and local structure validation, not scoring validity. Any semantic mismatch remains a failure/pending review; no automatic retry.
