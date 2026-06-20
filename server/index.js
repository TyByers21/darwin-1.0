import "dotenv/config";
import express from "express";
import cors from "cors";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuidv4 } from "uuid";
import { getHistory, appendMessage, clearHistory } from "./sessionStore.js";
import { DARWIN_SYSTEM_PROMPT } from "./systemPrompt.js";

const app = express();
const PORT = process.env.PORT || 3001;

if (!process.env.ANTHROPIC_API_KEY) {
  console.error(
    "ERROR: ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key."
  );
  process.exit(1);
}

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

app.use(cors());
app.use(express.json());

// Health check -- useful for confirming the server is alive
app.get("/api/health", (req, res) => {
  res.json({ status: "online", system: "D.A.R.W.I.N." });
});

// Start a new session -- the client calls this once on load
app.post("/api/session", (req, res) => {
  const sessionId = uuidv4();
  clearHistory(sessionId);
  res.json({ sessionId });
});

// Main chat endpoint
app.post("/api/chat", async (req, res) => {
  const { sessionId, message } = req.body;

  if (!sessionId || !message || typeof message !== "string") {
    return res
      .status(400)
      .json({ error: "Request must include sessionId and message." });
  }

  try {
    appendMessage(sessionId, "user", message);
    const history = getHistory(sessionId);

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: DARWIN_SYSTEM_PROMPT,
      messages: history,
    });

    const textBlock = response.content.find((block) => block.type === "text");
    const replyText = textBlock ? textBlock.text : "";

    appendMessage(sessionId, "assistant", replyText);

    res.json({ reply: replyText });
  } catch (err) {
    console.error("Error calling Claude API:", err);
    res.status(500).json({
      error:
        "D.A.R.W.I.N. had trouble reaching its reasoning engine. Check the server logs.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`D.A.R.W.I.N. server online at http://localhost:${PORT}`);
});
