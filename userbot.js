const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const { NewMessage } = require("telegram/events");
const input = require("input");
const { isConfiguredGroup } = require("./forwarder");

async function startUserbot({
  apiId,
  apiHash,
  sessionString,
  targetBotId,
  errorChatId,
  bot,
  log,
  logError,
  preview,
  processMessage,
  escapeHtml,
  loadChatIds,
  onClientReady,
}) {
  const session = new StringSession(sessionString);
  const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: Infinity,
    retryDelay: 3000,
    autoReconnect: true,
    timeout: 30,
    useWSS: false,
  });

  log("🔑 [Userbot]", "Logging in to Telegram user account...");
  await client.start({
    phoneNumber: async () => await input.text("📱 Enter your phone number: "),
    password: async () => await input.text("🔒 Enter 2FA password (if any): "),
    phoneCode: async () => await input.text("📟 Enter the code you received: "),
    onError: (err) => logError("❌ [Userbot]", "Login error:", err),
  });

  log("✅ [Userbot]", "Logged in successfully!");
  onClientReady(client);

  client.addEventHandler(async (event) => {
    try {
      const message = event.message;
      if (!message || !message.text) return;

      const senderId = message.senderId?.toString();
      const chatId = message.chatId || message.peerId;

      if (senderId !== targetBotId.toString()) return;
      if (!isConfiguredGroup(chatId.toString(), "supergroup")) return;

      if (message.text.includes("Cú pháp không hợp lệ")) {
        log("⚠️  [Userbot]", `Bot reported invalid syntax in chat ${chatId}`);
        try {
          await bot.telegram.sendMessage(errorChatId, "⚠️ Bot báo lỗi cú pháp:\n\n" + message.text);
        } catch (notifyErr) {
          logError("❌ [Userbot]", "Failed to notify ERROR_CHAT_ID about syntax error:", notifyErr.message);
        }
        return;
      }

      if (!message.text.includes("📌 Tin vượt chuẩn trả lại những số sau:")) return;

      log("📩 [Userbot]", `Header message detected from bot ${targetBotId} in chat ${chatId} | preview: ${preview(message.text)}`);

      let result = processMessage(message.text);
      if (!result) return;
      result = result.replace(/\bth\b/gi, "hue");

      log("⚙️  [Userbot]", `Processed result: ${preview(result)}`);

      const allowedChats = loadChatIds();
      const botChatId = Number(chatId);
      if (!allowedChats.includes(chatId.toString()) && !allowedChats.includes(botChatId.toString())) {
        log("⛔ [Userbot]", `REJECTED — chat ${chatId} (botId: ${botChatId}) not in output.txt (output allowed: [${allowedChats.join(", ")}])`);
        return;
      }
      try {
        const html = `<pre>${escapeHtml(result)}</pre>`;
        await bot.telegram.sendMessage(botChatId, html, { parse_mode: "HTML" });
        log("📤 [Bot via Userbot]", `✅ Replied to msg ${message.id} in chat ${botChatId} | result: ${preview(result)}`);
      } catch (e) {
        logError("❌ [Userbot]", `Failed to reply in chat ${chatId}:`, e.message);
      }
    } catch (err) {
      logError("❌ [Userbot]", "Error handling message:", err.message, err.stack);
    }
  }, new NewMessage({ fromUsers: [targetBotId] }));

  log("👁️  [Userbot]", `Monitoring for messages from bot ${targetBotId}`);

  setInterval(async () => {
    try {
      if (client.connected) {
        await client.invoke(new (require("telegram/tl").Api.Ping)({ pingId: BigInt(Math.floor(Math.random() * 1e15)) }));
      } else {
        log("🔄 [Userbot]", "Reconnecting...");
        await client.connect();
        log("✅ [Userbot]", "Reconnected!");
      }
    } catch (err) {
      logError("⚠️  [Userbot]", "Keep-alive/reconnect error:", err.message);
      try {
        await client.connect();
        log("✅ [Userbot]", "Reconnected after keep-alive failure!");
      } catch (reconnectErr) {
        logError("❌ [Userbot]", "Reconnect failed:", reconnectErr.message);
      }
    }
  }, 60000);
}

module.exports = { startUserbot };
