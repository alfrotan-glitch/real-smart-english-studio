#!/usr/bin/env node
// server/index.js
// Minimal server proxy for GenAI calls. Keeps API key on server side.
import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
// load .env in dev
import dotenv from 'dotenv';
dotenv.config();

const PORT = process.env.PORT || 4000;
const rawApiKey = process.env.GENAI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;
// Treat obviously-placeholder keys as absent (e.g., 'test', 'placeholder', very short keys)
const API_KEY =
  typeof rawApiKey === 'string' &&
  rawApiKey.length > 20 &&
  !/test|placeholder|mock/i.test(rawApiKey)
    ? rawApiKey
    : undefined;

const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

if (!API_KEY) {
  console.warn(
    'No valid API key found or key looks like a placeholder. Server may run in DEV_MOCK mode.'
  );
}

// Mock/dev mode: when true, server returns canned responses so frontend can be developed
// without a valid API key. Enabled automatically if no valid API key present unless overridden.
const DEV_MOCK =
  String(process.env.DEV_MOCK ?? (API_KEY ? 'false' : 'true')).toLowerCase() === 'true';

const MOCK_RESPONSES = {
  plan: `Lesson Plan: Focus on vocabulary around 'Food and Cooking'.\n- Warm up: 2 min conversation prompts.\n- Reading: simple recipe text + comprehension questions.\n- Listening: short dialogue (host & guest) with 5 questions.\n- Speaking: roleplay ordering in a cafe.\n- Homework: shadowing exercise and 5 target phrases.`,
  booklet: `TITLE: Food and Cooking\nOVERVIEW: Short, approachable booklet on common food vocabulary...\n<SECTION:PODCAST_SCRIPT>\nLuna: Welcome to today's lesson...\n<SECTION:SHOWNOTES>\nShow notes: ...`,
  dailyScript: JSON.stringify(
    {
      meta: {
        date_iso: new Date().toISOString().slice(0, 10),
        day_index: 1,
        mode: 'Podcast',
        level: 'A2',
        duration_minutes: 10,
        pacing_wpm: 125,
        accent: 'US',
        target_language: 'English',
        seed: 'mock-seed',
        title: 'Food',
        topic: 'Food',
        technique_of_day: 'Active Recall',
      },
      technique_plan: {
        explain: 'Practice recall through short prompts.',
        why_it_works: 'Reinforces retrieval.',
        how_today_uses_it: 'Quick Q&A after listening.',
      },
      outline: {
        sections: [{ name: 'Intro', goal: 'Hook and introduce topic', target_seconds: 60 }],
      },
      script: {
        blocks: [
          {
            section: 'Intro',
            type: 'narration',
            speaker: 'Luna',
            text: 'Welcome to the Food lesson.',
          },
        ],
      },
      practice: {
        active_recall: ['What is the word for ...?'],
        micro_output_prompt: 'Say one sentence about your breakfast.',
      },
      shadowing: {
        snippet_text: 'I had toast and jam.',
        start_sec: 0,
        end_sec: 5,
        tips: 'Focus on rhythm.',
      },
      review: { spaced_items: [], from_review_queue: [] },
      glossary: [],
      timing: { wpm_estimate: 125, cues: [] },
      qa: {
        avg_sentence_length: 8,
        connectors_ok: true,
        repetition_ok: true,
        duration_fit_ok: true,
      },
      notes: { show_notes: 'Mock show notes', teaser: 'Mock teaser' },
    },
    null,
    2
  ),
};

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

function toContents(input) {
  if (typeof input === 'string') return [{ role: 'user', parts: [{ text: input }] }];
  return input;
}

// --- Daily Script prompt builder (ported from client geminiService)
const TECHNIQUES = [
  'Comprehensible Input',
  'Active Recall',
  'Spaced Repetition',
  'Shadowing',
  'Micro-Output',
  'Deliberate Practice',
  'Interleaving',
];

const DAILY_SCRIPT_SYSTEM_INSTRUCTIONS = `You are the Daily Script Engine for an ESL learning app.
Goal: Generate a complete daily teaching script in one of three modes: "Story", "Podcast", or "Conversation".
Duration strictly controls length; WPM must fit CEFR and requested pacing.
If supplemental_text is provided, use it as primary source.
Only include fields relevant to the chosen mode.
Comprehensible Input, Active Recall, Spaced Repetition, Shadowing, Micro-Output, Deliberate Practice, Interleaving are mandatory.
Podcast structures:
- Monologue: [Cold Open → Teach → Recap]
- Dialogue: [Cold Open → Segment 1 → Micro-Practice → Segment 2 → Recap → CTA]
Story: [Hook, Context, Conflict, Action, Resolution, Reflection].
Conversation: participants (2–3, roles), scenario/goal, turn_budget by duration.
Return a single JSON object that validates the schema.`;

const createDailyScriptPrompt = (params) => {
  return `
Generate a DAILY ESL TEACHING SCRIPT as a SINGLE JSON object that VALIDATES against the Structured Output schema.

INPUTS:
date_iso: ${params.date_iso}
day_index: ${params.day_index}
mode: ${params.mode}
level: ${params.level}
duration_minutes: ${params.duration_minutes}
pacing_wpm: ${params.pacing_wpm}
accent: ${params.accent}
target_language: ${params.target_language}
seed: ${params.seed}
title: ${params.title}
topic: ${params.topic}
technique_of_day: ${params.technique_of_day}

performance_data: ${JSON.stringify(params.performance_data || {})}
learner_interests: ${JSON.stringify(params.learner_interests || [])}
review_queue: ${JSON.stringify(params.review_queue || [])}
supplemental_text: ${params.supplemental_text || ''}

REQUIREMENTS:
- Follow the system pedagogy and the mode structure.
- Duration controls allocation; compute target_seconds per section.
- CEFR-appropriate connectors and sentence lengths.
- Include: technique_plan, outline.sections, script.blocks, practice, shadowing, review, glossary, timing, qa, notes (optional).
- If supplemental_text is non-empty, derive topic/chunks from it and adapt the script accordingly.
- Output ONLY JSON.
`.trim();
};

// --- JSON Schema for DailyScript (partial, focused on required top-level structure)
const dailyScriptSchema = {
  type: 'object',
  properties: {
    meta: { type: 'object' },
    technique_plan: { type: 'object' },
    outline: { type: 'object' },
    script: { type: 'object' },
    practice: { type: 'object' },
    shadowing: { type: 'object' },
    review: { type: 'object' },
    glossary: { type: 'array' },
    timing: { type: 'object' },
    qa: { type: 'object' },
    notes: { type: 'object' },
  },
  required: ['meta', 'script', 'practice'],
  additionalProperties: true,
};

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateDailyScript = ajv.compile(dailyScriptSchema);

app.post('/api/generatePlan', async (req, res) => {
  try {
    if (DEV_MOCK) {
      return res.json({ text: MOCK_RESPONSES.plan });
    }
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
    res.json({ text: response?.text ?? '' });
  } catch (e) {
    console.error('generatePlan failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

// Simple non-streaming booklet endpoint: accept the prompt and return accumulated text
app.post('/api/generateBooklet', async (req, res) => {
  try {
    if (DEV_MOCK) {
      return res.json({ text: MOCK_RESPONSES.booklet });
    }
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
    res.json({ text: response?.text ?? '' });
  } catch (e) {
    console.error('generateBooklet failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

app.post('/api/generateDailyScript', async (req, res) => {
  try {
    if (DEV_MOCK) {
      return res.json({ text: MOCK_RESPONSES.dailyScript });
    }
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
    const text = response?.text ?? '';
    // Attempt to parse and validate JSON response when present
    try {
      const parsed = text ? JSON.parse(text) : null;
      if (parsed) {
        const ok = validateDailyScript(parsed);
        if (!ok) {
          return res.status(422).json({
            error: 'validation_failed',
            details: validateDailyScript.errors,
            raw: text,
          });
        }
      }
    } catch (parseErr) {
      console.warn('Failed to parse model JSON response for DailyScript:', parseErr);
      return res.status(502).json({ error: 'invalid_json', raw: text });
    }

    res.json({ text });
  } catch (e) {
    console.error('generateDailyScript failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

// Generic generation endpoint: accepts { prompt, model, systemInstruction, schema, responseMimeType }
app.post('/api/generate', async (req, res) => {
  try {
    if (DEV_MOCK) {
      // In mock mode return a helpful message so the frontend can continue to function.
      return res.json({
        text: `DEV_MOCK: no API key configured. Echoing prompt:\n${String(req.body.prompt).slice(0, 200)}`,
      });
    }
    if (!ai) return res.status(500).json({ error: 'AI client not initialized on server' });
    const {
      prompt,
      model = 'gemini-2.5-flash',
      systemInstruction,
      schema,
      responseMimeType,
    } = req.body || {};
    const finalPrompt = prompt ?? (req.body.params ? String(req.body.params) : null);
    if (!finalPrompt) return res.status(400).json({ error: 'missing prompt or params' });

    const response = await ai.models.generateContent({
      model,
      contents: toContents(finalPrompt),
      config: schema
        ? {
            systemInstruction: systemInstruction || undefined,
            responseMimeType: responseMimeType || 'text/plain',
            responseSchema: schema,
          }
        : undefined,
    });

    res.json({ text: response?.text ?? '' });
  } catch (e) {
    console.error('generic generate failed', e);
    res.status(500).json({ error: e?.message || String(e) });
  }
});

// Validation endpoint to check an arbitrary DailyScript JSON payload against schema
app.post('/api/validateDailyScript', (req, res) => {
  try {
    const payload = req.body.payload;
    if (!payload) return res.status(400).json({ error: 'missing payload' });
    const ok = validateDailyScript(payload);
    if (!ok) return res.status(422).json({ valid: false, errors: validateDailyScript.errors });
    return res.json({ valid: true });
  } catch (e) {
    console.error('validateDailyScript failed', e);
    return res.status(500).json({ error: e?.message || String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`GenAI proxy server listening on http://localhost:${PORT}`);
});
