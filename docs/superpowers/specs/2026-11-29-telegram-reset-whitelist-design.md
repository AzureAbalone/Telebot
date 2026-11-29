# Telegram reset and group whitelist

## Goal

Restrict `/reset`, counting, and forwarding to configured source groups while preserving header transformation in `output.txt` groups.

## Confirmed behavior

- A configured group is any group ID listed in `finput.txt` or in an `ID` field in `input.json`.
- Private chats are ignored.
- Groups outside `finput.txt` and `input.json` receive no forwarding, counting, or command handling.
- Header messages from the target bot continue through the main bot in `output.txt` groups, even when those groups are absent from the source lists.
- `/reset` accepts `/reset` and `/reset@bot_username` in configured groups only.
- Other slash commands, including `/start` and `/help`, are ignored rather than counted or forwarded.
- Reset stores the current group counter as `0` and sends a standalone `Đã reset về 0` message. It does not reply to the command message.
- The next eligible message increments the stored zero and receives `1` through the existing counter reply path.
- Telegram command suggestions contain only `/reset`, scoped to group chats.
- Existing `finput.txt` to `foutput.txt` forwarding routes remain unchanged for source groups listed in `finput.txt`.
- Userbot header output remains restricted by `output.txt`.

## Implementation boundaries

`forwarder.js` owns source-group configuration, reset, counting, and forwarding. It passes other group updates to the main bot handler. `counter.js` owns serialized counter persistence and message delivery. `index.js` accepts target-bot header messages in configured source groups or `output.txt` groups. `userbot.js` retains its `output.txt` destination check.

## Error handling

- Invalid or unreadable `input.json` makes its entries unavailable; no group is treated as configured from malformed data.
- Telegram command registration failures are logged and do not stop bot startup.
- Counter writes and sends remain serialized; failures are logged through the existing logger.

## Validation

- Run syntax checks for all JavaScript files.
- Run mocked checks covering reset interception, source-group counting, header transformation in an `output.txt` group absent from source lists, and silence in unknown groups.
- Run `git diff --check` and review the final diff for unrelated changes.
