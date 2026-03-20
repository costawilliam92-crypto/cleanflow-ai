# CleanFlow AI

AI-powered management platform for cleaning services with SMS integration.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

3. Run in development:
   ```bash
   npm run dev
   ```

4. For SMS (in a second terminal):
   ```bash
   ngrok http 3000
   ```
   Then open the app → Settings → SMS → enter your Twilio credentials.

## Environment Variables

See `.env.example` for all required variables:

- `GEMINI_API_KEY` — Google AI Studio API key
- `TWILIO_ACCOUNT_SID` — Twilio Account SID
- `TWILIO_AUTH_TOKEN` — Twilio Auth Token  
- `TWILIO_PHONE_NUMBER` — Your Twilio phone number
- `FIREBASE_PROJECT_ID` — Firebase project ID
- `FIREBASE_CLIENT_EMAIL` — Firebase Admin SDK client email
- `FIREBASE_PRIVATE_KEY` — Firebase Admin SDK private key
- `APP_URL` — Your public URL (ngrok URL in development)

## SMS Flow

1. Client sends SMS to your Twilio number
2. Twilio calls `/api/sms/webhook` on your server
3. Server writes message to Firestore
4. Message appears in real-time in the Inbox
5. You reply from the Inbox → server sends SMS via Twilio

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Firebase (Auth + Firestore)
- Google Gemini 2.0 Flash
- Twilio SMS
- Express.js
