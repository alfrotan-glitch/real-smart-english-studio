#!/usr/bin/env node
// server/index.js
// Minimal server proxy for GenAI calls. Keeps API key on server side.
import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
// load .env in dev
import dotenv from 'dotenv';
dotenv.config();

const PORT = process.env.PORT || 4000;
const API_KEY = process.env.GENAI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;

if (!API_KEY) {
  console.error('Server requires GENAI_API_KEY or GOOGLE_GENAI_API_KEY in environment');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

function toContents(input) {
  if (typeof input === 'string') return [{ role: 'user', parts: [{ text: input }] }];
  return input;
}

app.post('/api/generatePlan', async (req, res) => {
  try {
    const { prompt, params, systemInstruction, schema } = req.body;
    const finalPrompt = prompt ?? (params ? String(params) : null);
    if (!finalPrompt) return res.status(400).json({ error: 'missing prompt or params' });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: toContents(finalPrompt),
      config: schema
        ? {
            systemInstruction: systemInstruction || undefined,
            responseMimeType: 'application/json',
            responseSchema: schema,
          }
        : undefined,
    });
    res.json({ text: (response?.text ?? '') });
  } catch (e) {
    console.error('generatePlan failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

// Simple non-streaming booklet endpoint: accept the prompt and return accumulated text
app.post('/api/generateBooklet', async (req, res) => {
  try {
    const { prompt, params, systemInstruction, schema } = req.body;
    const finalPrompt = prompt ?? (params ? String(params) : null);
    if (!finalPrompt) return res.status(400).json({ error: 'missing prompt or params' });
    // Non-streaming: return the accumulated text
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: toContents(finalPrompt),
      config: schema
        ? {
            systemInstruction: systemInstruction || undefined,
            responseMimeType: 'application/json',
            responseSchema: schema,
          }
        : undefined,
    });
    res.json({ text: (response?.text ?? '') });
  } catch (e) {
    console.error('generateBooklet failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

app.post('/api/generateDailyScript', async (req, res) => {
  try {
    const { prompt, params, systemInstruction, schema } = req.body;
    const finalPrompt = prompt ?? (params ? String(params) : null);
    if (!finalPrompt) return res.status(400).json({ error: 'missing prompt or params' });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: toContents(finalPrompt),
      config: {
        systemInstruction: systemInstruction || undefined,
        responseMimeType: 'application/json',
        responseSchema: schema || undefined,
      },
    });
    res.json({ text: (response?.text ?? '') });
  } catch (e) {
    console.error('generateDailyScript failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`GenAI proxy server listening on http://localhost:${PORT}`);
});
