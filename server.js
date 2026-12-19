
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    name: "OxygenGPT by Blen"
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const message = req.body.message;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Введите сообщение"
      });
    }

    if (!process.env.AI_API_KEY || !process.env.AI_BASE_URL || !process.env.AI_MODEL) {
      return res.status(503).json({
        error: "ИИ пока не подключён. Настройте API в Render."
      });
    }

    const response = await fetch(
      `${process.env.AI_BASE_URL.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.AI_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.AI_MODEL,
          messages: [
            {
              role: "system",
              content: "Ты OxygenGPT by Blen — полезный, дружелюбный ИИ-помощник. Отвечай на русском и казахском."
            },
            { role: "user", content: message }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: "Ошибка подключения к ИИ-провайдеру."
      });
    }

    res.json({
      reply: data.choices?.[0]?.message?.content || "Не удалось получить ответ."
    });
  } catch (error) {
    res.status(500).json({
      error: "Внутренняя ошибка сервера."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`OxygenGPT работает на порту ${PORT}`);
});
