
const express = require("express");
const cors = require("cors");
const { generate } = require("./engine");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// =====================================
// OXYGENGPT OWN AI 1.0 BY BLEN
// INDEPENDENT LOCAL AI ENGINE
// =====================================

const BRAIN = `
Ты OxygenGPT — самостоятельный искусственный интеллект.

Твои принципы:
1. Понимай смысл сообщений и контекст.
2. Отвечай на языке пользователя.
3. Объясняй сложные вещи подробно.
4. Не выдумывай факты.
5. Пиши понятный и рабочий код.
6. Не повторяй вопрос без необходимости.
7. Будь естественным и дружелюбным.
8. Учитывай историю диалога.
9. Признавай, если не знаешь ответа.
10. Старайся давать максимально полезные ответы.

Твоё имя — OxygenGPT.
Создатель — Blen.
`;

// =====================================
// STATUS
// =====================================

app.get("/", (req, res) => {
  res.json({
    name: "OxygenGPT Own AI",
    version: "1.0",
    creator: "Blen",
    status: "online",
    engine: "llama.cpp",
    mode: "local inference"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    engine: "local",
    model: process.env.OXYGEN_MODEL_PATH || "./models/oxygen.gguf"
  });
});

// =====================================
// MESSAGE VALIDATION
// =====================================

function validateMessages(body) {
  let messages = body?.messages;

  if (!Array.isArray(messages)) {
    const prompt = body?.message || body?.prompt;

    if (typeof prompt !== "string" || !prompt.trim()) {
      throw new Error("Message is required");
    }

    messages = [{
      role: "user",
      content: prompt
    }];
  }

  if (
    messages.length === 0 ||
    messages.length > 50 ||
    !messages.every(message =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string" &&
      message.content.length <= 20000
    )
  ) {
    throw new Error("Invalid messages");
  }

  return messages;
}

// =====================================
// PROMPT BUILDER
// =====================================

function buildPrompt(messages) {
  const history = messages.map(message => {
    const role =
      message.role === "assistant"
        ? "OxygenGPT"
        : "Пользователь";

    return `${role}: ${message.content}`;
  }).join("\n\n");

  return `
${BRAIN}

ИСТОРИЯ ДИАЛОГА:

${history}

OxygenGPT:
`;
}

// =====================================
// LOCAL AI GENERATION
// =====================================

app.post("/api/chat", async (req, res) => {
  let messages;

  try {
    messages = validateMessages(req.body);
  } catch (error) {
    return res.status(400).json({
      error: error.message
    });
  }

  try {
    console.log("OxygenGPT: local generation started");

    const prompt = buildPrompt(messages);

    const reply = await generate(prompt);

    if (!reply || !reply.trim()) {
      throw new Error("Empty model response");
    }

    console.log("OxygenGPT: generation completed");

    return res.json({
      reply: reply.trim(),
      provider: "OxygenGPT",
      model: "Own AI",
      fallback: false,
      brain: "Oxygen Own AI 1.0"
    });

  } catch (error) {
    console.error("Oxygen engine error:", error.message);

    return res.status(503).json({
      error: "Oxygen local AI engine unavailable",
      details: error.message
    });
  }
});

// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
  console.log("================================");
  console.log("OXYGENGPT OWN AI 1.0");
  console.log("CREATOR: BLEN");
  console.log("ENGINE: LOCAL LLAMA.CPP");
  console.log("GEMINI: DISABLED");
  console.log("OPENROUTER: DISABLED");
  console.log("PORT:", PORT);
  console.log("================================");
});
