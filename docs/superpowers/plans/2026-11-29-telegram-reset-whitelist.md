# Telegram Reset Whitelist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restrict group bot behavior to configured groups, make `/reset` reset that group counter to zero, and expose `/reset` in Telegram command suggestions.

**Architecture:** `forwarder.js` will load the union of group IDs from `finput.txt` and `input.json`, gate group updates before downstream handlers, and keep forwarding/counting routes based on `finput.txt`. `index.js` will apply the same whitelist to userbot replies, persist zero on reset, send a standalone confirmation, and register the single `/reset` command with Telegram during startup.

**Tech Stack:** Node.js CommonJS, Telegraf, Telegram Bot API, JSON/text configuration files.

---

### Task 1: Gate group behavior by configured IDs

**Files:**
- Modify: `forwarder.js:4-20,43-69,135`
- Modify: `index.js:1,1048-1057`

- [x] **Step 1: Add input group loading and shared group whitelist helpers.**

  Read numeric IDs from `input.json` object entries and reuse `matchesSourceId` for supergroup ID aliases. Keep `finput.txt` loading as the forwarding source list.

- [x] **Step 2: Stop all group processing for groups absent from both config files.**

  At middleware entry, return without calling `next()` for private chats and groups absent from both config files. Only configured group/supergroup updates continue to command and message handlers.

- [x] **Step 3: Apply the same whitelist to `/reset`.**

  Only configured groups can invoke the reset callback. Ignore reset commands from other groups without forwarding, counting, or replying.

- [x] **Step 4: Ignore unsupported commands.**

  Return early for slash commands other than the accepted `/reset` form so `/start` and `/help` cannot enter forwarding or counting.

- [x] **Step 5: Apply the whitelist to GramJS userbot replies.**

  Export the shared group check and require both the shared whitelist and `output.txt` destination membership before sending processed results from the userbot.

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

  Verify an unconfigured group produces no callback or `next()`, a configured `/reset` calls reset only, and a configured normal message calls count/forward flow.

- [x] **Step 3: Inspect the final diff and configuration behavior.**

  Run `git diff --check`, review all changed lines, and confirm no existing configuration files or unrelated edits changed.
