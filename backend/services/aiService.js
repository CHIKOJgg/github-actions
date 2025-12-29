const axios = require('axios');
const {
  DEEPSEEK_API_KEY,
  OPENROUTER_API_KEY,
  AI_MODEL,
} = require('../config/constants');

async function askAIForTop3(rawListText) {
  if (DEEPSEEK_API_KEY) {
    try {
      const payload = {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: `Ты — ассистент для трейдера. Кратко оцени список монет и верни топ-5 с рекомендациями.`,
          },
          { role: 'user', content: `Оцени эти монеты:\n\n${rawListText}` },
        ],
        max_tokens: 500,
        temperature: 0.2,
      };
      const resp = await axios.post(
        'https://api.deepseek.com/v1/chat/completions',
        payload,
        {
          headers: {
            Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 20000,
        }
      );
      if (
        resp.data &&
        resp.data.choices &&
        resp.data.choices[0] &&
        resp.data.choices[0].message
      )
        return { text: resp.data.choices[0].message.content.trim() };
      return { text: null };
    } catch (e) {
      console.error('DeepSeek error', e.response?.data || e.message);
    }
  }

  if (OPENROUTER_API_KEY) {
    try {
      const resp = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: AI_MODEL,
          messages: [
            {
              role: 'system',
              content: `Ты — ассистент для трейдера. Кратко оцени список монет и верни топ-3 с рекомендациями.`,
            },
            { role: 'user', content: `Оцени эти монеты:\n\n${rawListText}` },
          ],
          max_tokens: 400,
          temperature: 0.2,
        },
        {
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 20000,
        }
      );
      if (
        resp.data &&
        resp.data.choices &&
        resp.data.choices[0] &&
        resp.data.choices[0].message
      )
        return { text: resp.data.choices[0].message.content.trim() };
      return { text: null };
    } catch (e) {
      console.error('OpenRouter error', e.response?.data || e.message);
    }
  }

  return { text: null };
}

module.exports = {
  askAIForTop3,
};
