// Replacement geminiService.ts - client adapter
import type { DailyScript, DailyScriptMode } from '../types/dailyScript';
import type {
  LanguageLevel,
  Accent,
  TargetLanguage,
  PodcastStyle,
  PodcastMode,
  MonologueStyle,
  TeachingTechnique,
  OverlayIntensity,
  PodcastPacing,
  PodcastInformality,
  PodcastDuration,
  EmotionalArc,
  HookStyle,
  Tab,
  LearnerDNA,
  PreviousContentItem,
  SeoBundle,
  UploadPack,
} from '../types';

import {
  createLessonPlanPrompt,
  createBookletPrompt,
  createTopicSuggestionPrompt,
  createGlossaryPrompt,
  createCoverImagePrompt,
  createRefineSelectionPrompt,
  createIllustrationPromptsPrompt,
  createLearnerDNAPrompt,
  createPronunciationAnalysisPrompt,
  createChannelTrailerPrompt,
  createFeaturedVideoPrompt,
} from './promptService';

export const MODELS = {
  TEXT: 'gemini-2.5-flash',
  TEXT_STREAM: 'gemini-2.5-flash',
  IMAGE: 'imagen-4.0-generate-001',
} as const;

const ERRORS = {
  PLAN_FAIL: 'Plan generation failed',
  BOOKLET_FAIL: 'Booklet generation failed',
  TOPIC_FAIL: 'Topic suggestions failed',
  GLOSSARY_FAIL: 'Glossary generation failed',
  IMAGE_FAIL: 'Cover image generation failed',
  ILLUSTRATION_FAIL: 'Illustration generation failed',
  DNA_FAIL: 'Learner DNA synthesis failed',
  PRONUNCIATION_FAIL: 'Pronunciation analysis failed',
  SCRIPT_REFINE_FAIL: 'Script refine failed',
  TRAILER_FAIL: 'Channel trailer generation failed',
  FEATURED_VIDEO_FAIL: 'Featured video generation failed',
  DAILY_SCRIPT_FAIL: 'Daily Script generation failed',
  SEO_FAIL: 'SEO bundle generation failed',
} as const;

type JsonValue = unknown;

function safeJsonParse<T extends JsonValue>(raw: string, label: string): T {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.search(/[\{\[]/);
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
    if (start >= 0 && end > start) {
      const slice = cleaned.slice(start, end + 1);
      try {
        return JSON.parse(slice) as T;
      } catch {
        // fallthrough
      }
    }
  }
  throw new Error(`Invalid ${label} JSON`);
}

function getTextSafe(response: any): string {
  return String(response?.text ?? response ?? '');
}

function toContents(input: string | Array<any>) {
  if (typeof input === 'string') return [{ role: 'user', parts: [{ text: input }] }];
  return input;
}

async function withRetry<T>(fn: () => Promise<T>, label: string, retries = 2): Promise<T> {
  let attempt = 0;
  let delay = 500;
  for (;;) {
    try {
      return await fn();
    } catch (e: any) {
      attempt++;
      if (attempt > retries) throw new Error(`${label} failed: ${String(e?.message || e)}`);
      await new Promise((r) => setTimeout(r, delay));
      delay *= 2;
    }
  }
}

async function serverPost(path: string, body: any) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Server ${path} error ${res.status}: ${txt}`);
  }
  return res.json();
}

const WPM_MAP: Record<string, number> = { veryslow: 105, slow: 125, natural: 145, fast: 165 };
const wpmFromPacing = (pacing: PodcastPacing): number =>
  WPM_MAP[String(pacing).replace(/\s+/g, '').toLowerCase()] ?? 125;

const getDayOfYearUTC = () => {
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), 0, 1);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((today - start) / 86400000) + 1;
};

/* ---------------------------
   Public API (forward to server)
--------------------------- */

export async function generatePlan(
  level: LanguageLevel,
  topic: string,
  isAdaptiveLearning: boolean,
  performanceData: Record<string, number>,
  supplementalContent: string,
  learnerInterests: string[],
  learnerDNA: LearnerDNA | null,
  channelDescription: string,
  targetAudience: string,
  defaultTags: string[],
  seoKeywords: string[],
  accent: Accent,
  targetLanguage: TargetLanguage,
  teachingTechnique: TeachingTechnique
): Promise<string> {
  const prompt = createLessonPlanPrompt(
    level,
    topic,
    isAdaptiveLearning,
    performanceData,
    supplementalContent,
    learnerInterests,
    learnerDNA,
    channelDescription,
    targetAudience,
    defaultTags,
    seoKeywords,
    accent,
    targetLanguage,
    teachingTechnique
  );
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'generatePlan'
  );
  const text = getTextSafe(res).trim();
  if (!text) throw new Error(ERRORS.PLAN_FAIL);
  return text;
}

export async function* generateBookletStream(
  args: Readonly<{
    level: LanguageLevel;
    topic: string;
    host1Persona: string;
    host2Persona: string;
    hostRelationship: string;
    channelName: string;
    podcastMode: PodcastMode;
    monologueStyle: MonologueStyle;
    podcastPacing: PodcastPacing;
    podcastInformality: PodcastInformality;
    podcastStyle: PodcastStyle;
    overlayIntensity: OverlayIntensity;
    podcastDuration: PodcastDuration;
    previousContent: PreviousContentItem[];
    supplementalContent: string;
    lessonPlan: string;
    learnerInterests: string[];
    generateShowNotes: boolean;
    generateSocialMediaTeaser: boolean;
    podcastBackstory: string;
    realismIntensity: number;
    isEcosystemEngineEnabled: boolean;
    emotionalArc: EmotionalArc;
    hookStyle: HookStyle;
    teachingTechnique: TeachingTechnique;
    channelDescription: string;
    targetAudience: string;
    defaultTags: string[];
    seoKeywords: string[];
    accent: Accent;
    targetLanguage: TargetLanguage;
    core_audio_srt?: {
      id?: string;
      filename?: string;
      content: string;
      anchor?: 'mid' | 'intro' | 'outro';
    };
  }>
): AsyncGenerator<string> {
  const prompt = createBookletPrompt(
    args.level,
    args.topic,
    args.host1Persona,
    args.host2Persona,
    args.hostRelationship,
    args.channelName,
    args.podcastMode,
    args.monologueStyle,
    args.podcastPacing,
    args.podcastInformality,
    args.podcastStyle,
    args.overlayIntensity,
    args.podcastDuration,
    args.previousContent,
    args.supplementalContent,
    args.lessonPlan,
    args.learnerInterests,
    args.generateShowNotes,
    args.generateSocialMediaTeaser,
    args.podcastBackstory,
    args.realismIntensity,
    args.isEcosystemEngineEnabled,
    args.emotionalArc,
    args.hookStyle,
    args.teachingTechnique,
    args.channelDescription,
    args.targetAudience,
    args.defaultTags,
    args.seoKeywords,
    args.accent,
    args.targetLanguage,
    args.core_audio_srt
  );
  // Server currently provides a non-streaming booklet endpoint; fetch full text and yield once.
  const res = await withRetry(
    () => serverPost('/api/generateBooklet', { prompt }),
    'generateBooklet'
  );
  const text = String(res?.text ?? '').trim();
  if (text) yield text;
}

export async function generateChannelTrailer(
  channelDescription: string,
  targetAudience: string,
  defaultTags: string[],
  seoKeywords: string[],
  host1Persona: string,
  host2Persona: string
): Promise<string> {
  const prompt = createChannelTrailerPrompt(
    channelDescription,
    targetAudience,
    defaultTags,
    seoKeywords,
    host1Persona,
    host2Persona
  );
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'generateChannelTrailer'
  );
  const text = getTextSafe(res).trim();
  if (!text) throw new Error(ERRORS.TRAILER_FAIL);
  return text;
}

export async function generateFeaturedVideo(
  channelDescription: string,
  targetAudience: string,
  defaultTags: string[],
  seoKeywords: string[],
  host1Persona: string,
  host2Persona: string
): Promise<string> {
  const prompt = createFeaturedVideoPrompt(
    channelDescription,
    targetAudience,
    defaultTags,
    seoKeywords,
    host1Persona,
    host2Persona
  );
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'generateFeaturedVideo'
  );
  const text = getTextSafe(res).trim();
  if (!text) throw new Error(ERRORS.FEATURED_VIDEO_FAIL);
  return text;
}

export const suggestTopics = async (level: LanguageLevel): Promise<string[]> => {
  const prompt = createTopicSuggestionPrompt(level);
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'suggestTopics'
  );
  try {
    const data = safeJsonParse<{ topics: string[] }>(getTextSafe(res), 'topics');
    if (Array.isArray((data as any).topics)) return (data as any).topics;
  } catch (e) {
    // fallthrough
  }
  throw new Error(ERRORS.TOPIC_FAIL);
};

export const generateGlossary = async (
  content: string,
  level: LanguageLevel
): Promise<{ term: string; definition: string }[]> => {
  const prompt = createGlossaryPrompt(content, level);
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'generateGlossary'
  );
  const parsed = safeJsonParse<{ glossary: { term: string; definition: string }[] }>(
    getTextSafe(res),
    'glossary'
  );
  if (Array.isArray((parsed as any).glossary)) return (parsed as any).glossary;
  throw new Error(ERRORS.GLOSSARY_FAIL);
};

export const generateCoverImage = async (title: string, topic: string): Promise<string> => {
  // Image generation must run on the server. Implement /api/generateImage or similar server endpoint.
  throw new Error(
    'generateCoverImage must be executed on the server. Implement a server-side image generation endpoint.'
  );
};

export const refineScriptSelection = async (
  selection: { text: string; contextBefore: string; contextAfter: string },
  command: string,
  host1Persona: string,
  host2Persona: string,
  fullContext: { [key in Tab]?: string }
): Promise<string> => {
  const prompt = createRefineSelectionPrompt(
    selection,
    command,
    host1Persona,
    host2Persona,
    fullContext
  );
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'refineScriptSelection'
  );
  const text = getTextSafe(res).trim();
  if (!text) throw new Error(ERRORS.SCRIPT_REFINE_FAIL);
  return text;
};

async function mapLimit<T, R>(
  arr: readonly T[],
  limit: number,
  fn: (x: T) => Promise<R>
): Promise<R[]> {
  const ret: R[] = new Array(arr.length);
  let i = 0;

  const workers = new Array(Math.min(limit, arr.length)).fill(0).map(async () => {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const idx = i++;
      if (idx >= arr.length) break;

      const item = arr[idx];
      if (item === undefined) continue;
      ret[idx] = await fn(item);
    }
  });

  await Promise.all(workers);
  return ret;
}

export const generateIllustrations = async (
  bookletContent: string
): Promise<{ id: string; imageBytes: string }[]> => {
  // Illustration/image generation must run on the server. Implement server endpoints to support this flow.
  throw new Error(
    'generateIllustrations must be executed on the server. Implement a server-side image generation endpoint.'
  );
};

export type PronunciationFeedback = {
  overallScore: number;
  feedback: string;
  mispronouncedWords: { expected: string; actual: string }[];
  positivePoints: string[];
};

export const analyzePronunciation = async (
  originalText: string,
  userTranscript: string
): Promise<PronunciationFeedback> => {
  const prompt = createPronunciationAnalysisPrompt(originalText, userTranscript);
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'analyzePronunciation'
  );
  return safeJsonParse<PronunciationFeedback>(getTextSafe(res), 'Pronunciation Feedback');
};

export const synthesizeLearnerDNA = async (
  performanceData: Record<string, number>,
  learnerInterests: string[],
  previousContent: PreviousContentItem[]
): Promise<LearnerDNA> => {
  const prompt = createLearnerDNAPrompt(performanceData, learnerInterests, previousContent);
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'synthesizeLearnerDNA'
  );
  return safeJsonParse<LearnerDNA>(getTextSafe(res), 'Learner DNA');
};

export async function generateSeoBundle(params: {
  topic: string;
  channelName: string;
  defaultTags: string[];
  seoKeywords: string[];
  lessonPlan?: string;
  srtText?: string;
  targetLanguage: TargetLanguage;
}): Promise<SeoBundle> {
  const srtHint =
    params.srtText && params.srtText.trim().length > 0
      ? `Use THIS transcript as the source of truth:\n---SRT_CORE---\n${params.srtText.slice(0, 20000)}\n---END---\n`
      : '';
  const prompt = `
You are a YouTube SEO pack generator for an ESL educational podcast channel.
Channel: ${params.channelName}
Topic: ${params.topic}
Target language: ${params.targetLanguage}
Default tags: ${JSON.stringify(params.defaultTags)}
Priority keywords: ${JSON.stringify(params.seoKeywords)}
${srtHint}
If lesson plan is present, align with it:
${params.lessonPlan ?? ''}

Rules:
- Title ≤ 60 chars, primary keyword near the front, no clickbait.
- Description 1–2 short paragraphs, include 2–3 key phrases naturally.
- Tags unique, concise, mix of head + long-tail, ≤ 500 chars comma-separated.
- Chapters optional; if SRT present, derive HH:MM timestamps and concise titles.
- Filenames kebab-case including main keyword.
Return a single JSON that validates the provided schema.
`.trim();
  const res = await withRetry(
    () => serverPost('/api/generate', { prompt, model: MODELS.TEXT }),
    'generateSeoBundle'
  );
  const json = safeJsonParse<SeoBundle>(getTextSafe(res), 'SEO Bundle');
  if (!json) throw new Error(ERRORS.SEO_FAIL);
  return json;
}

export async function buildUploadPackFromSeo(bundle: SeoBundle): Promise<UploadPack> {
  return {
    title: bundle.seoTitle,
    description: bundle.seoDescription,
    tags: bundle.seoTags,
    filenames: bundle.filenames,
    chapters: bundle.chapters ?? [],
  };
}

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

const TECHNIQUES = [
  'Comprehensible Input',
  'Active Recall',
  'Spaced Repetition',
  'Shadowing',
  'Micro-Output',
  'Deliberate Practice',
  'Interleaving',
] as const;

const createDailyScriptPrompt = (params: any) =>
  `\nGenerate a DAILY ESL TEACHING SCRIPT as a SINGLE JSON object that VALIDATES against the Structured Output schema.\n\nINPUTS:\ndate_iso: ${params.date_iso}\nday_index: ${params.day_index}\nmode: ${params.mode}\nlevel: ${params.level}\nduration_minutes: ${params.duration_minutes}\npacing_wpm: ${params.pacing_wpm}\naccent: ${params.accent}\ntarget_language: ${params.target_language}\nseed: ${params.seed}\ntitle: ${params.title}\ntopic: ${params.topic}\ntechnique_of_day: ${params.technique_of_day}\n\nperformance_data: ${JSON.stringify(params.performance_data || {})}\nlearner_interests: ${JSON.stringify(params.learner_interests || [])}\nreview_queue: ${JSON.stringify(params.review_queue || [])}\nsupplemental_text: ${params.supplemental_text || ''}\n\nREQUIREMENTS:\n- Follow the system pedagogy and the mode structure.\n- Duration controls allocation; compute target_seconds per section.\n- CEFR-appropriate connectors and sentence lengths.\n- Include: technique_plan, outline.sections, script.blocks, practice, shadowing, review, glossary, timing, qa, notes (optional).\n- If supplemental_text is non-empty, derive topic/chunks from it and adapt the script accordingly.\n- Output ONLY JSON.\n`.trim();

export interface DailyScriptArgs {
  date_iso: string;
  mode: DailyScriptMode;
  level: LanguageLevel;
  duration_minutes: number;
  accent: Accent;
  target_language: TargetLanguage;
  title: string;
  topic: string;
  performance_data: Record<string, number>;
  learner_interests: string[];
  review_queue: string[];
  supplemental_text: string;
  podcast_format: PodcastMode;
  host1_persona: string;
  host2_persona: string;
  informality: PodcastInformality;
  overlay_intensity: OverlayIntensity;
  pacing: PodcastPacing;
}

export async function generateDailyScript(args: DailyScriptArgs): Promise<DailyScript> {
  const dayIndex = getDayOfYearUTC();
  const promptParams = {
    ...args,
    day_index: dayIndex,
    pacing_wpm: wpmFromPacing(args.pacing),
    seed: Math.random().toString(36).slice(2),
    technique_of_day: TECHNIQUES[(dayIndex - 1) % TECHNIQUES.length],
  };
  const prompt = createDailyScriptPrompt(promptParams);
  const res = await withRetry(
    () =>
      serverPost('/api/generateDailyScript', {
        prompt,
        systemInstruction: DAILY_SCRIPT_SYSTEM_INSTRUCTIONS,
      }),
    'generateDailyScript'
  );
  const jsonText = getTextSafe(res).trim();
  if (!jsonText) throw new Error(ERRORS.DAILY_SCRIPT_FAIL);
  return safeJsonParse<DailyScript>(jsonText, 'Daily Script');
}
