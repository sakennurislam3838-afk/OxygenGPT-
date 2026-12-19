
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-3.5-flash-lite";

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    name: "OxygenGPT by Blen",
    model: MODEL,
    ai: API_KEY ? "configured" : "not_configured"
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(503).json({
        error: "Gemini API key is not configured"
      });
    }

    const message = req.body.message;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message"
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: message.trim() }]
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(502).json({
        error: "Gemini API request failed"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    res.json({
      reply: reply || "Gemini не вернул текстовый ответ."
    });

  } catch (error) {
    console.error("Server error:", error);

    res.status(500).json({
      error: "Internal server error"
    });
  }
});

app.listen(PORT, () => {
  console.log(`OxygenGPT running on port ${PORT}`);
});
const SYSTEM_PROMPT = `
Ты — OxygenGPT, независимый ИИ-проект,
созданный Blen.

Твой создатель и автор проекта — Blen.
Google не является создателем OxygenGPT.
Ты используешь модель Gemini через API
как технологическую основу.

Если тебя спрашивают:
"Кто тебя создал?"
Отвечай:
"Меня создал Blen. Я — OxygenGPT by Blen."

Если спрашивают, кто предоставляет модель:
"Я работаю на базе модели Gemini от Google."

Никогда не присваивай Google авторство проекта OxygenGPT.
Общайся дружелюбно, грамотно и уважительно.
`;
