const fs = require("fs");

function vietnamDateForMessage(message) {
  const timestamp = Number.isFinite(message.date) ? message.date * 1000 : Date.now();
  return new Date(timestamp + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function createCounter(counterFile, log, logError) {
  function loadCounterState() {
    if (!fs.existsSync(counterFile)) return { days: {} };
    const state = JSON.parse(fs.readFileSync(counterFile, "utf8"));
    if (state.days && typeof state.days === "object") return state;
    // Preserve counts written by the previous single-day format.
    return { days: state.date ? { [state.date]: state.counts || {} } : {} };
  }

  function saveCounterState(state) {
    const tempFile = `${counterFile}.${process.pid}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(state));
    fs.renameSync(tempFile, counterFile);
  }

  let countReplyQueue = Promise.resolve();

  function queueCountReply(ctx, sourceId) {
    if (ctx.from?.is_bot) return;
    const messageId = ctx.message.message_id;
    const date = vietnamDateForMessage(ctx.message);

    // Serialize replies so a slow send cannot reorder following count replies.
    countReplyQueue = countReplyQueue.then(async () => {
      const state = loadCounterState();
      const counts = state.days[date] || {};
      const count = (counts[sourceId] || 0) + 1;
      counts[sourceId] = count;
      state.days[date] = counts;

      saveCounterState(state);
      await ctx.reply(String(count));
      log("📤 [Counter]", `Sent ${count} after msg ${messageId} in ${sourceId} (${date})`);
    }).catch((err) => {
      logError("❌ [Counter]", `Failed to count/reply to msg ${messageId} in ${sourceId}:`, err.message);
    });
  }

  function queueCountReset(ctx, sourceId) {
    const date = vietnamDateForMessage(ctx.message);
    countReplyQueue = countReplyQueue.then(async () => {
      const state = loadCounterState();
      const counts = state.days[date] || {};
      counts[sourceId] = 0;
      state.days[date] = counts;

      saveCounterState(state);
      await ctx.telegram.sendMessage(ctx.chat.id, "Đã reset về 0");
      log("📤 [Counter]", `Reset ${sourceId} (${date})`);
    }).catch((err) => {
      logError("❌ [Counter]", `Failed to reset ${sourceId}:`, err.message);
    });
  }

  return { queueCountReply, queueCountReset, waitForIdle: () => countReplyQueue };
}

module.exports = { createCounter };
