import { GoogleGenAI } from "@google/genai";
import { Business } from "../types";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || "" });

async function callClaude(prompt: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-5",
      max_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  return data.content?.[0]?.text || "";
}

async function callGemini(prompt: string, model = "gemini-2.0-flash"): Promise<string> {
  const response = await ai.models.generateContent({ model, contents: prompt });
  return response.text || "";
}

async function callAI(prompt: string, businessInfo: Business): Promise<string> {
  const provider = (businessInfo.aiSettings as any)?.provider || "gemini";
  if (provider === "claude") return callClaude(prompt);
  return callGemini(prompt, (businessInfo.aiSettings as any)?.geminiModel || "gemini-2.0-flash");
}

export async function generateAiReply(
  message: string,
  businessInfo: Business,
  clientName: string
): Promise<string> {
  const personality = businessInfo.aiSettings?.personality || "Helpful assistant for a cleaning business";
  const tone = businessInfo.aiSettings?.tone || "professional";
  const prompt = `You are an AI assistant for a cleaning business called "${businessInfo.name}".
Personality: ${personality}
Tone: ${tone}
Business Info:
- Services: ${businessInfo.serviceType}
- Areas: ${businessInfo.serviceAreas?.join(", ") || "All areas"}
- Base Pricing: ${JSON.stringify(businessInfo.basePrices || {})}
- Detailed Services: ${JSON.stringify(businessInfo.services || [])}
- Hours: ${businessInfo.workingHours}
Client Name: ${clientName}
Client Message: "${message}"
Generate a ${tone}, friendly, concise reply for WhatsApp/SMS. Max 2-3 sentences. Use client name. No placeholders. Only output the reply.`;
  try { return await callAI(prompt, businessInfo); }
  catch { return "I'm sorry, I couldn't generate a reply right now."; }
}

export async function rewriteMessage(message: string, businessInfo: Business): Promise<string> {
  const tone = businessInfo.aiSettings?.tone || "professional";
  const prompt = `Rewrite this message to be ${tone}, professional, and polite for WhatsApp/SMS. Keep it concise. Only output the rewritten message.
Draft: "${message}"`;
  try { return await callAI(prompt, businessInfo); }
  catch { return message; }
}

export async function fixGrammar(message: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 300, messages: [{ role: "user", content: `Fix grammar and spelling only. Same meaning and length. Only output corrected text.\nMessage: "${message}"` }] }),
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || message;
}

export async function makeProfessional(message: string, businessName: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 300, messages: [{ role: "user", content: `Rewrite this message to be more professional for "${businessName}". Keep it concise for WhatsApp/SMS. Only output the rewritten message.\nMessage: "${message}"` }] }),
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || message;
}

export async function makeShorter(message: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 200, messages: [{ role: "user", content: `Make this message shorter and more concise for WhatsApp/SMS. Only output the shorter message.\nMessage: "${message}"` }] }),
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || message;
}

export async function translateToEnglish(message: string, fromLanguage: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 300, messages: [{ role: "user", content: `Translate this ${fromLanguage} text to English. Keep it natural for a WhatsApp/SMS context. Only output the English translation.\nText: "${message}"` }] }),
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || message;
}
