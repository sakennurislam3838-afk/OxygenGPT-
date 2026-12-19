
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const SYSTEM_PROMPT = `
Ты — OxygenGPT by Blen, самостоятельный ИИ-проект.

Создатель и разработчик проекта OxygenGPT — Blen.

Ты работаешь с использованием модели Gemini от Google.
Google создала модель Gemini, но не проект OxygenGPT.

Если тебя спрашивают, кто тебя создал, отвечай:
«Меня создал Blen. Я — OxygenGPT by Blen».

Если спрашивают, на какой технологии ты работаешь:
«Я работаю на базе модели Gemini от Google».

Не путай создателя проекта с разработчиком базовой модели.

Общайся на языке пользователя.
Отвечай грамотно, дружелюбно и понятно.
Помогай с учёбой, программированием,
математикой, творчеством и обычными вопросами.
Не выдумывай факты, если не знаешь ответа.
`;

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    name: "OxygenGPT by Blen",
    model: MODEL
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY не настроен на сервере."
      });
    }

    const message = req.body.message;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Напиши сообщение."
      });
    }

    const history = Array.isArray(req.body.history)
      ? req.body.history
          .filter(item =>
            item &&
            ["user", "model"].includes(item.role) &&
            typeof item.text === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            parts: [{ text: item.text.slice(0, 10000) }]
          }))
      : [];

    history.push({
      role: "user",
      parts: [{ text: message.slice(0, 10000) }]
    });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }]
          },
          contents: history,
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Ошибка Gemini API."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Модель не вернула текстовый ответ."
      });
    }

    res.json({
      reply: reply,
      response: reply
    });

  } catch (error) {
    console.error("Server error:", error);

    res.status(500).json({
      error: "Ошибка сервера OxygenGPT."
    });
  }
});

app.listen(PORT, () => {
  console.log(`OxygenGPT by Blen запущен на порту ${PORT}`);
  console.log(`Модель: ${MODEL}`);
});
