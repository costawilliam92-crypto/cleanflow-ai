import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import { fileURLToPath } from "url";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import twilio from "twilio";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId:   process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey:  process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

const db = getFirestore("ai-studio-8f148137-c2d2-40fe-8980-a40f452f3d0f");
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
const TWILIO_PHONE = process.env.TWILIO_PHONE_NUMBER || "";

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || "3001");

  app.use(cors());
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  app.post("/api/sms/webhook", async (req, res) => {
    const from = req.body.From || "";
    const body = req.body.Body || "";
    const to   = req.body.To   || "";
    console.log(`[SMS] From ${from}: "${body}"`);
    try {
      const bizSnap = await db.collection("businesses").where("smsNumber", "==", to).limit(1).get();
      if (bizSnap.empty) { res.type("text/xml").send("<Response></Response>"); return; }
      const userId = bizSnap.docs[0].data().userId || bizSnap.docs[0].id;
      const clientSnap = await db.collection("clients").where("userId", "==", userId).where("phone", "==", from).limit(1).get();
      let clientId: string;
      if (!clientSnap.empty) {
        clientId = clientSnap.docs[0].id;
      } else {
        const nc = await db.collection("clients").add({ userId, name: `Unknown (${from})`, phone: from, address: "", totalJobs: 0, totalRevenue: 0, createdAt: new Date() });
        clientId = nc.id;
      }
      await db.collection("messages").add({ userId, clientId, text: body, sender: "client", source: "sms", timestamp: new Date() });
    } catch (err) { console.error("[SMS] Webhook error:", err); }
    res.type("text/xml").send("<Response></Response>");
  });

  app.post("/api/sms/send", async (req, res) => {
    const { to, message, userId, clientId } = req.body;
    if (!to || !message) return res.status(400).json({ error: "Missing to or message" });
    try {
      await twilioClient.messages.create({ body: message, from: TWILIO_PHONE, to });
      if (userId && clientId) await db.collection("messages").add({ userId, clientId, text: message, sender: "business", source: "sms", timestamp: new Date() });
      res.json({ status: "sent" });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  app.post("/api/sms/setup", async (req, res) => {
    const { userId, phoneNumberSid, appUrl, accountSid, authToken } = req.body;
    if (!userId || !phoneNumberSid || !accountSid || !authToken) return res.status(400).json({ error: "Missing fields" });
    try {
      const webhookUrl = `${appUrl || process.env.APP_URL}/api/sms/webhook`;
      const client = twilio(accountSid, authToken);
      const phoneNumber = await client.incomingPhoneNumbers(phoneNumberSid).update({ smsUrl: webhookUrl, smsMethod: "POST" });
      const snap = await db.collection("businesses").where("userId", "==", userId).limit(1).get();
      if (!snap.empty) await snap.docs[0].ref.update({ smsNumber: phoneNumber.phoneNumber, smsPhoneNumSid: phoneNumberSid, smsConnected: true });
      res.json({ status: "ok", phone: phoneNumber.phoneNumber, webhookUrl });
    } catch (err: any) { res.status(500).json({ error: err.message }); }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server: http://0.0.0.0:${PORT} [${process.env.NODE_ENV || "development"}]`);
  });
}

startServer().catch(console.error);
