function registerShutdownHandlers({ bot, errorChatId, getUserbotClient, log, logError }) {
  async function sendCrashNotification(reason, error) {
    const timestamp = new Date().toISOString();
    const errorMsg = error instanceof Error
      ? `${error.message}\n\n${error.stack || ""}`
      : String(error || "Unknown error");

    const urgentMessage =
      `🚨🚨🚨 BOT CRASH — URGENT 🚨🚨🚨\n\n` +
      `⏰ Time: ${timestamp}\n` +
      `💀 Reason: ${reason}\n` +
      `📛 Error: ${errorMsg}\n\n` +
      `⚠️ Bot is shutting down NOW. Auto-restart should kick in.`;

    const promises = [];
    const userbotClient = getUserbotClient();
    if (userbotClient && userbotClient.connected) {
      promises.push(
        userbotClient.sendMessage(errorChatId.toString(), { message: urgentMessage })
          .then(() => log("🚨 [Crash]", "Urgent message sent via userbot"))
          .catch((e) => logError("❌ [Crash]", "Userbot send failed:", e.message))
      );
    }

    promises.push(
      bot.telegram.sendMessage(errorChatId, urgentMessage)
        .then(() => log("🚨 [Crash]", "Urgent message sent via Telegraf"))
        .catch((e) => logError("❌ [Crash]", "Telegraf send failed:", e.message))
    );

    try {
      await Promise.race([
        Promise.allSettled(promises),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch (_) {
      // Best effort — don't let notification failure prevent exit.
    }
  }

  process.once("SIGINT", async () => {
    log("⚠️  [SHUTDOWN]", "Received SIGINT — graceful shutdown (no crash notification)");
    bot.stop("SIGINT");
    process.exit(0);
  });

  process.once("SIGTERM", async () => {
    log("⚠️  [SHUTDOWN]", "Received SIGTERM — graceful shutdown (no crash notification)");
    bot.stop("SIGTERM");
    process.exit(0);
  });

  process.on("uncaughtException", async (err) => {
    logError("🚨 [CRASH]", "Uncaught exception:", err.message, err.stack);
    await sendCrashNotification("Uncaught Exception", err);
    process.exit(1);
  });

  process.on("unhandledRejection", async (err) => {
    logError("🚨 [CRASH]", "Unhandled rejection:", err?.message || err);
    await sendCrashNotification("Unhandled Promise Rejection", err);
    process.exit(1);
  });
}

module.exports = { registerShutdownHandlers };
