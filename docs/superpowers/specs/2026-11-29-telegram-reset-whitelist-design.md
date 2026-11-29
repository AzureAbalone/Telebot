# Telegram reset and group whitelist

## Goal

Make the bot respond only in configured groups, expose `/reset` as the only group command, and reset the current group counter so the next accepted message receives `1`.

## Confirmed behavior

- A configured group is any group ID listed in `finput.txt` or in an `ID` field in `input.json`.
- Private chats are ignored.
- Groups outside both configuration files receive no forwarding, counting, command handling, error notification, or processed bot output.
- `/reset` accepts `/reset` and `/reset@bot_username` in configured groups only.
- Other slash commands, including `/start` and `/help`, are ignored rather than counted or forwarded.
- Reset stores the current group counter as `0` and sends a standalone `Đã reset về 0` message. It does not reply to the command message.
- The next eligible message increments the stored zero and receives `1` through the existing counter reply path.
- Telegram command suggestions contain only `/reset`, scoped to group chats.
- Existing `finput.txt` to `foutput.txt` forwarding routes remain unchanged for source groups listed in `finput.txt`.
- Userbot output remains restricted by `output.txt` in addition to the shared group whitelist.

## Implementation boundaries

`forwarder.js` owns configuration loading and group update gating. `counter.js` owns serialized counter persistence and message delivery. `index.js` wires the modules, registers the Telegram command, and keeps the existing processing and userbot flows.

## Error handling

- Invalid or unreadable `input.json` makes its entries unavailable; no group is treated as configured from malformed data.
- Telegram command registration failures are logged and do not stop bot startup.
- Counter writes and sends remain serialized; failures are logged through the existing logger.

## Validation

- Run syntax checks for all JavaScript files.
- Run a mocked middleware check covering private chats, unknown groups, `input.json` groups, `finput.txt` groups, reset interception, and normal-message continuation.
- Run `git diff --check` and review the final diff for unrelated changes.
