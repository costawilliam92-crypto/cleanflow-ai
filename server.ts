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

// ── Firebase Admin (writes messages to Firestore) ─────────────────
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

// ── Twilio client ─────────────────────────────────────────────────
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);
const TWILIO_PHONE = process.env.TWILIO_PHONE_NUMBER || "";

async function startServer() {
  const app = express();
  const PORT = 3001;

  app.use(cors());
  // Twilio sends URL-encoded bodies for webhooks
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  // ── Health ────────────────────────────────────────────────────
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  /**
   * POST /api/sms/webhook
   *
   * Twilio calls this every time someone sends an SMS to your number.
   * Twilio sends: From, To, Body, MessageSid, etc.
   *
   * Steps:
   *  1. Validate Twilio signature (security)
   *  2. Find which business owns this Twilio number
   *  3. Find or create the client by phone
   *  4. Write the message to Firestore → Inbox updates in real-time
   */
  app.post("/api/sms/webhook", async (req, res) => {
    // ── 1. Validate Twilio signature ──────────────────────────
    const signature = req.headers["x-twilio-signature"] as string;
    const url = `${process.env.APP_URL}/api/sms/webhook`;

    if (process.env.NODE_ENV === "production") {
      const isValid = twilio.validateRequest(
        process.env.TWILIO_AUTH_TOKEN!,
        signature,
        url,
        req.body
      );
      if (!isValid) {
        console.warn("[SMS] Invalid Twilio signature");
        return res.status(403).send("Forbidden");
      }
    }

    const from: string = req.body.From || "";
    const body: string = req.body.Body || "";
    const to: string   = req.body.To   || "";

    console.log("[SMS] Webhook hit! Body:", JSON.stringify(req.body));

    try {
      // ── 2. Find business by Twilio number ─────────────────
      const bizSnap = await db
        .collection("businesses")
        .where("smsNumber", "==", to)
        .limit(1)
        .get();

      if (bizSnap.empty) {
        console.warn(`[SMS] No business found for number ${to}`);
        // Still acknowledge so Twilio doesn't retry
        res.set("Content-Type", "text/xml");
        return res.send("<Response></Response>");
      }

      const bizDoc   = bizSnap.docs[0];
      const userId   = bizDoc.data().userId as string;
      const bizName  = bizDoc.data().name as string;

      // ── 3. Find or create client by phone ─────────────────
      const normalPhone = from.replace(/\s/g, "");
      const clientSnap = await db
        .collection("clients")
        .where("userId", "==", userId)
        .where("phone", "==", normalPhone)
        .limit(1)
        .get();

      let clientId: string;
      let clientName: string;

      if (clientSnap.empty) {
        // New contact — create client record
        const newClient = await db.collection("clients").add({
          userId,
          name:        `Unknown (${normalPhone})`,
          phone:       normalPhone,
          address:     "",
          totalJobs:   0,
          totalRevenue:0,
          status:      "active",
          createdAt:   new Date(),
        });
        clientId   = newClient.id;
        clientName = `Unknown (${normalPhone})`;
      } else {
        clientId   = clientSnap.docs[0].id;
        clientName = clientSnap.docs[0].data().name;
      }

      // ── 4. Write message to Firestore ─────────────────────
      await db.collection("messages").add({
        userId,
        clientId,
        text:      body,
        sender:    "client",
        source:    "sms",
        timestamp: new Date(),
        isApproved:false,
      });

      console.log(`[SMS] Saved message from ${clientName} (${clientId})`);

      // Respond to Twilio — empty TwiML = no auto-reply
      res.set("Content-Type", "text/xml");
      res.send("<Response></Response>");
    } catch (err) {
      console.error("[SMS] Error:", err);
      res.set("Content-Type", "text/xml");
      res.send("<Response></Response>");
    }
  });

  /**
   * POST /api/sms/send
   *
   * Called by the app when the user sends a reply from the Inbox.
   * Body: { to, message, userId }
   */
  app.post("/api/sms/send", async (req, res) => {
    const { to, message, userId, clientId } = req.body;

    if (!to || !message) {
      return res.status(400).json({ error: "Missing: to, message" });
    }

    try {
      // Fetch business to get their Twilio number
      const bizSnap = await db
        .collection("businesses")
        .where("userId", "==", userId)
        .limit(1)
        .get();

      const fromNumber = bizSnap.empty
        ? TWILIO_PHONE
        : (bizSnap.docs[0].data().smsNumber || TWILIO_PHONE);

      // Send SMS via Twilio
      const msg = await twilioClient.messages.create({
        body: message,
        from: fromNumber,
        to,
      });

      // Save sent message to Firestore
      await db.collection("messages").add({
        userId,
        clientId,
        text:      message,
        sender:    "business",
        source:    "sms",
        timestamp: new Date(),
        twilioSid: msg.sid,
      });

      res.json({ status: "sent", sid: msg.sid });
    } catch (err: any) {
      console.error("[SMS] Send error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * POST /api/sms/setup
   *
   * Called from Settings to save the Twilio phone number for this business
   * and auto-configure the webhook URL in Twilio.
   */
  app.post("/api/sms/setup", async (req, res) => {
    const { userId, phoneNumberSid, appUrl } = req.body;

    if (!userId || !phoneNumberSid) {
      return res.status(400).json({ error: "Missing: userId, phoneNumberSid" });
    }

    try {
      const webhookUrl = `${appUrl || process.env.APP_URL}/api/sms/webhook`;

      // Update the Twilio phone number to call our webhook
      const phoneNumber = await twilioClient
        .incomingPhoneNumbers(phoneNumberSid)
        .update({
          smsUrl:    webhookUrl,
          smsMethod: "POST",
        });

      // Save smsNumber to business doc
      await db
        .collection("businesses")
        .where("userId", "==", userId)
        .limit(1)
        .get()
        .then(snap => {
          if (!snap.empty) {
            snap.docs[0].ref.update({
              smsNumber:       phoneNumber.phoneNumber,
              smsPhoneNumSid:  phoneNumberSid,
              smsConnected:    true,
            });
          }
        });

      res.json({ status: "ok", phone: phoneNumber.phoneNumber });
    } catch (err: any) {
      console.error("[SMS] Setup error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // ── Vite middleware ───────────────────────────────────────────
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server:          http://0.0.0.0:${PORT}`);
    console.log(`SMS webhook:     POST http://0.0.0.0:${PORT}/api/sms/webhook`);
    console.log(`SMS send:        POST http://0.0.0.0:${PORT}/api/sms/send`);
  });
}

startServer();
