# Telegram Reset Whitelist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restrict reset/count/forward to configured source groups while preserving header transformation in `output.txt` groups.

**Architecture:** `forwarder.js` loads source IDs from `finput.txt` and `input.json`; only those groups can reset, count, or forward. Other group updates reach `index.js`, where header transformation is limited to source groups and `output.txt` groups. `userbot.js` keeps its existing `output.txt` destination check.

**Tech Stack:** Node.js CommonJS, Telegraf, Telegram Bot API, JSON/text configuration files.

---

### Task 1: Gate group behavior by configured IDs

**Files:**
- Modify: `forwarder.js:4-20,43-69,135`
- Modify: `index.js:1,1048-1057`

- [x] **Step 1: Add input group loading and shared group whitelist helpers.**

  Read numeric IDs from `input.json` object entries and reuse `matchesSourceId` for supergroup ID aliases. Keep `finput.txt` loading as the forwarding source list.

- [x] **Step 2: Stop reset/count/forward for groups absent from both source config files.**

  Ignore private chats. Pass unconfigured group updates to the main bot handler so it can still process target-bot headers in `output.txt` groups; skip source counting, forwarding, and reset.

- [x] **Step 3: Apply the same whitelist to `/reset`.**

  Only configured groups can invoke the reset callback. Ignore reset commands from other groups without forwarding, counting, or replying.

- [x] **Step 4: Ignore unsupported commands.**

  Return early for slash commands other than the accepted `/reset` form so `/start` and `/help` cannot enter forwarding or counting.

- [x] **Step 5: Preserve the GramJS userbot destination check.**

  Keep `output.txt` destination membership as the userbot header-output condition. Do not add a source-group restriction to this flow.

### Task 2: Correct reset semantics and command registration

**Files:**
- Modify: `index.js:888-924,1215-1235`
- Create: `counter.js` — serialized counter persistence and reset confirmation
- Create: `userbot.js` — extracted GramJS listener with shared whitelist check
- Create: `shutdown.js` — extracted crash and signal handlers
- Modify: `Dockerfile` — copy new runtime modules into container

- [x] **Step 1: Persist zero instead of one in `queueCountReset`.**

  Store `counts[sourceId] = 0`, then send `Đã reset về 0` with `ctx.telegram.sendMessage(ctx.chat.id, ...)` so Telegram does not attach a reply to the `/reset` message.

- [x] **Step 2: Remove unused `/start` and `/help` handlers.**

  Keep the supported group command surface to `/reset` only, matching the confirmed requirement.

- [x] **Step 3: Register the command suggestion with Telegram.**

  During startup call `setMyCommands([{ command: "reset", description: "Đặt bộ đếm nhóm về 0" }])`; log failures without stopping the bot.

- [x] **Step 4: Keep source files within the repository size limit.**

  Move counter, GramJS userbot, and shutdown responsibilities into focused modules while preserving existing callbacks, logs, and startup behavior.

### Task 3: Verify behavior

**Files:**
- No test files required; use focused Node.js harnesses and static checks.

- [x] **Step 1: Run syntax checks.**

  Run `node --check forwarder.js` and `node --check index.js`.

- [x] **Step 2: Exercise middleware with mocked Telegram contexts.**

  Verify an unconfigured group produces no reset/count/forward callback, a configured `/reset` calls reset only, and a configured normal message calls count/forward flow. Verify target-bot header text in an `output.txt` group reaches the main handler.

- [x] **Step 3: Inspect the final diff and configuration behavior.**

  Run `git diff --check`, review all changed lines, and confirm no existing configuration files or unrelated edits changed.
