const {
  default: makeWASocket,
  fetchLatestBaileysVersion,
  DisconnectReason,
  useMultiFileAuthState
} = require("@whiskeysockets/baileys");

const P = require("pino");
const { Boom } = require("@hapi/boom");
const fs = require("fs");

// === الإعدادات ===
const PREFIX = ".";
const BOT_NAME = "GHX";
const STYLE = "— GHX ELITE —";

// ✅ الأونرز
const OWNERS = [
  "201000862849@s.whatsapp.net",
  "77758517590@s.whatsapp.net"
];

// تأكد من وجود مجلد auth
const AUTH_DIR = "./auth";
if (!fs.existsSync(AUTH_DIR)) {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
}

async function start() {
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  const sock = makeWASocket({
    logger: P({ level: "silent" }),
    auth: state,
    version
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("\n📱 امسح الكود ده بواتساب:\n");
      console.log(qr);
      console.log("\n");
    }
    if (connection === "open") {
      console.log("✅ GHX Bot متصل!");
    }
    if (connection === "close") {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        start();
      }
    }
  });

  sock.ev.on("messages.upsert", async (m) => {
    const msg = m.messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const jid = msg.key.remoteJid;
    const sender = msg.key.participant || jid;

    let text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      "";

    if (text.startsWith(PREFIX)) {
      const command = text.slice(1).trim();

      if (command === "ping") {
        await sock.sendMessage(jid, { text: `${STYLE}\n🏓 Pong!` });
        return;
      }

      if (command === "قفل" && OWNERS.includes(sender)) {
        if (jid.endsWith("@g.us")) {
          await sock.groupSettingUpdate(jid, "announcement");
          await sock.sendMessage(jid, { text: `${STYLE}\n🔒 تم قفل الجروب!` });
        }
        return;
      }
    }
  });

  sock.ev.on("group-participants.update", async (e) => {
    if (e.action === "add") {
      for (const user of e.participants) {
        if (OWNERS.includes(user)) continue;
        await sock.sendMessage(e.id, {
          text: `${STYLE}\n👋 أهلاً بك ${user.split("@")[0]} في جروب ${BOT_NAME}!`
        });
      }
    }
  });
}

start();
