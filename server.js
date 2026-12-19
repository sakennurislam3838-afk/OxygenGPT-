
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ================================
// OXYGENGPT MULTI-AI 2.2 BY BLEN
// ================================

const PORT = process.env.PORT || 3000;

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const ROUTER_MODELS = (
  process.env.OPENROUTER_MODELS || "openrouter/auto"
)
  .split(",")
  .map(x => x.trim())
  .filter(Boolean);

const SYSTEM_PROMPT = `
Ты OxygenGPT by Blen.

Ты современный интеллектуальный ассистент.
Отвечай понятно, дружелюбно и подробно, когда это необходимо.
Используй язык пользователя.
Не представляйся Google Gemini или OpenRouter.
Твоё имя OxygenGPT.
`;

// ================================
// SERVER STATUS
// ================================

app.get("/", (req, res) => {
  res.json({
    name: "OxygenGPT by Blen",
    version: "2.2",
    status: "online",
    primary: "Gemini",
    fallback: "OpenRouter"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    gemini: Boolean(GEMINI_KEY),
    openrouter: Boolean(OPENROUTER_KEY)
  });
});

// ================================
// MESSAGE VALIDATION
// ================================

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
    !messages.length ||
    messages.length > 100 ||
    !messages.every(m =>
      m &&
      ["user", "assistant", "system"].includes(m.role) &&
      typeof m.content === "string"
    )
  ) {
    throw new Error("Invalid messages");
  }

  return messages;
}

// ================================
// GEMINI PRIMARY
// ================================

async function askGemini(messages) {
  if (!GEMINI_KEY) {
    throw new Error("GEMINI_KEY_MISSING");
  }

  const contents = messages
    .filter(m => m.role !== "system")
    .map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

  if (!contents.length) {
    throw new Error("No user messages");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_KEY
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 2048
        }
      }),
      signal: AbortSignal.timeout(45000)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.error?.message || "Gemini API error"
    );

    error.status = response.status;
    throw error;
  }

  const reply = data.candidates?.[0]?.content?.parts
    ?.map(p => p.text || "")
    .join("");

  if (!reply) {
    throw new Error("Gemini returned an empty response");
  }

  return {
    reply,
    provider: "Gemini",
    model: GEMINI_MODEL
  };
}

// ================================
// OPENROUTER FALLBACK
// ================================

async function askOpenRouter(messages) {
  if (!OPENROUTER_KEY) {
    throw new Error("OPENROUTER_KEY_MISSING");
  }

  const chatMessages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.filter(m => m.role !== "system")
  ];

  let lastError;

  for (const model of ROUTER_MODELS) {
    try {
      console.log("OpenRouter trying:", model);

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${OPENROUTER_KEY}`,
            "Content-Type": "application/json",
            "X-Title": "OxygenGPT by Blen"
          },
          body: JSON.stringify({
            model,
            messages: chatMessages,
            max_tokens: 2048
          }),
          signal: AbortSignal.timeout(45000)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        lastError = new Error(
          data.error?.message || "OpenRouter error"
        );

        lastError.status = response.status;

        if (
          [408, 429, 500, 502, 503, 504].includes(response.status)
        ) {
          continue;
        }

        throw lastError;
      }

      const reply = data.choices?.[0]?.message?.content;

      if (!reply) {
        lastError = new Error("Empty OpenRouter response");
        continue;
      }

      return {
        reply,
        provider: "OpenRouter",
        model
      };

    } catch (error) {
      lastError = error;
      console.error("OpenRouter model failed:", error.message);
    }
  }

  throw lastError || new Error("OpenRouter unavailable");
}

// ================================
// MAIN CHAT API
// ================================

app.post("/api/chat", async (req, res) => {
  let messages;

  try {
    messages = validateMessages(req.body);
  } catch (error) {
    return res.status(400).json({
      error: error.message
    });
  }

  // FIRST: GEMINI

  try {
    console.log("OxygenGPT: Gemini primary");

    const result = await askGemini(messages);

    console.log("Gemini success");

    return res.json({
      ...result,
      fallback: false
    });

  } catch (geminiError) {
    console.error(
      "Gemini failed:",
      geminiError.status || "",
      geminiError.message
    );
  }

  // FALLBACK: OPENROUTER

  try {
    console.log("OxygenGPT: switching to OpenRouter");

    const result = await askOpenRouter(messages);

    console.log("OpenRouter success");

    return res.json({
      ...result,
      fallback: true
    });

  } catch (routerError) {
    console.error("OpenRouter failed:", routerError.message);

    return res.status(503).json({
      error: "All AI providers are unavailable",
      details: "Gemini and OpenRouter failed"
    });
  }
});

// ================================
// START SERVER
// ================================

app.listen(PORT, () => {
  console.log("================================");
  console.log("OxygenGPT by Blen");
  console.log("Version: 2.2 Multi-AI");
  console.log("Primary: Gemini");
  console.log("Gemini model:", GEMINI_MODEL);
  console.log("Fallback: OpenRouter");
  console.log("Server port:", PORT);
  console.log("================================");
});
