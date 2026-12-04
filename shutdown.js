function registerShutdownHandlers({ bot, errorChatId, getUserbotClient, log, logError }) {
  let lastProcessNotificationAt = 0;

  async function sendCrashNotification(reason, error) {
    const timestamp = new Date().toISOString();
    const errorMsg = error instanceof Error
      ? `${error.message}\n\n${error.stack || ""}`
      : String(error || "Unknown error");

    const urgentMessage =
      `🚨🚨🚨 BOT ERROR — URGENT 🚨🚨🚨\n\n` +
      `⏰ Time: ${timestamp}\n` +
      `💀 Reason: ${reason}\n` +
      `📛 Error: ${errorMsg}\n\n` +
      `⚠️ Process kept alive. Check Telegram connectivity and logs.`;

    const promises = [];
    let userbotClient = null;
    try {
      userbotClient = getUserbotClient();
    } catch (clientError) {
      logError("❌ [Crash]", "Could not read userbot client:", clientError?.message || clientError);
    }

    if (userbotClient?.connected && typeof userbotClient.sendMessage === "function") {
      promises.push(
        Promise.resolve()
          .then(() => userbotClient.sendMessage(errorChatId.toString(), { message: urgentMessage }))
          .then(() => log("🚨 [Crash]", "Urgent message sent via userbot"))
          .catch((e) => logError("❌ [Crash]", "Userbot send failed:", e?.message || e))
      );
    }

    if (bot?.telegram && typeof bot.telegram.sendMessage === "function") {
      promises.push(
        Promise.resolve()
          .then(() => bot.telegram.sendMessage(errorChatId, urgentMessage))
          .then(() => log("🚨 [Crash]", "Urgent message sent via Telegraf"))
          .catch((e) => logError("❌ [Crash]", "Telegraf send failed:", e?.message || e))
      );
    }

    try {
      await Promise.race([
        Promise.allSettled(promises),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch (_) {
      // Best effort — don't let notification failure escape the process handler.
    }
  }

  function reportProcessError(reason, error) {
    const message = error?.message || String(error || "Unknown error");
    logError("🚨 [PROCESS]", `${reason}:`, message, error?.stack || "");
    const now = Date.now();
    if (now - lastProcessNotificationAt < 60_000) {
      log("⚠️  [Crash]", "Notification suppressed for 60s; process remains alive.");
      return;
    }
    lastProcessNotificationAt = now;
    void sendCrashNotification(reason, error).catch((notifyError) => {
      logError("❌ [Crash]", "Failed to send process error notification:", notifyError?.message || notifyError);
    });
  }

  process.once("SIGINT", () => {
    log("⚠️  [SHUTDOWN]", "Received SIGINT — graceful shutdown (no crash notification)");
    try {
      bot.stop("SIGINT");
    } catch (err) {
      logError("⚠️  [SHUTDOWN]", "Bot was already stopped:", err?.message || err);
    }
    process.exit(0);
  });

  process.once("SIGTERM", () => {
    log("⚠️  [SHUTDOWN]", "Received SIGTERM — graceful shutdown (no crash notification)");
    try {
      bot.stop("SIGTERM");
    } catch (err) {
      logError("⚠️  [SHUTDOWN]", "Bot was already stopped:", err?.message || err);
    }
    process.exit(0);
  });

  process.on("uncaughtException", (err) => {
    reportProcessError("Uncaught Exception", err);
  });

  process.on("unhandledRejection", (err) => {
    reportProcessError("Unhandled Promise Rejection", err);
  });
}

module.exports = { registerShutdownHandlers };
