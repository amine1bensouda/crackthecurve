import { typedAnswersMatch, type TypedGradeItem } from './typed-question';

const SYSTEM_PROMPT =
  'You grade typed math answers. For each item answer only yes or no: correct is true when the student value is the same as the expected value, including equivalent forms (1/2 and 0.5, 2 and 2.0, latex and plain text). correct is false when the value is different, incomplete, or blank. Do not grade multiple choice. Reply with JSON only: [{"id":"...","correct":true}].';

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';
const GROQ_MODEL = 'openai/gpt-oss-120b';
const BATCH_SIZE = 40;

const RETIRED_GROQ_MODELS = new Set([
  'gpt-4o-mini',
  'gpt-4o',
  'gpt-4',
  'gpt-3.5-turbo',
  'llama3-8b-8192',
  'llama3-70b-8192',
  'mixtral-8x7b-32768',
  'gemma-7b-it',
  'llama-3.1-70b-versatile',
]);

export function resolveQuizAiModel(baseUrl: string, configured: string | undefined): string {
  const model = (configured || '').trim();
  const isGroq = /groq\.com/i.test(baseUrl);
  if (!isGroq) return model || DEFAULT_MODEL;
  if (!model || RETIRED_GROQ_MODELS.has(model.toLowerCase())) return GROQ_MODEL;
  return model;
}

function parseGradeJson(content: string): { id: string; correct: boolean }[] {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : content;
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start === -1 || end <= start) {
    throw new Error('AI grade response is not a JSON array');
  }
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (!Array.isArray(parsed)) {
    throw new Error('AI grade response is not a JSON array');
  }
  return parsed
    .filter((item) => item && item.id != null)
    .map((item) => ({
      id: String(item.id),
      correct: item.correct === true,
    }));
}

function isRetiredModelError(status: number | undefined, body: string): boolean {
  if (status !== 400 && status !== 404 && status !== 422) return false;
  return /model[^\n]{0,80}(not found|decommission|does not exist|retired|no longer)|unknown model|invalid model|model_not_found/i.test(body);
}

async function callModel(
  baseUrl: string,
  apiKey: string,
  model: string,
  items: TypedGradeItem[]
): Promise<{ id: string; correct: boolean }[]> {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Grade only these typed answers. If expected contains several acceptable values, they are separated by ---.\n${JSON.stringify(
            items.map((item) => ({
              id: item.id,
              prompt: item.prompt,
              expected: item.expected,
              answer: item.answer,
            }))
          )}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });

  const raw = await response.text();
  if (!response.ok) {
    const error = new Error(`AI grade failed (${response.status})`) as Error & {
      status?: number;
      body?: string;
    };
    error.status = response.status;
    error.body = raw;
    throw error;
  }

  const payload = JSON.parse(raw);
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI grade response is empty');
  }
  return parseGradeJson(content);
}

async function gradeBatch(
  baseUrl: string,
  apiKey: string,
  model: string,
  items: TypedGradeItem[]
): Promise<{ id: string; correct: boolean }[]> {
  const isGroq = /groq\.com/i.test(baseUrl);
  try {
    return await callModel(baseUrl, apiKey, model, items);
  } catch (error) {
    const status = (error as { status?: number }).status;
    const body = String((error as { body?: string }).body || (error as Error).message || '');
    if (isGroq && model !== GROQ_MODEL && isRetiredModelError(status, body)) {
      return callModel(baseUrl, apiKey, GROQ_MODEL, items);
    }
    throw error;
  }
}

function asItem(raw: unknown): TypedGradeItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (item.id == null || String(item.id).trim() === '') return null;
  return {
    id: String(item.id),
    prompt: String(item.prompt ?? ''),
    expected: String(item.expected ?? ''),
    answer: String(item.answer ?? ''),
  };
}

export async function gradeTypedAnswers(rawItems: unknown[]): Promise<{ id: string; correct: boolean }[]> {
  const items = rawItems.map(asItem).filter((item): item is TypedGradeItem => item !== null);
  const results: { id: string; correct: boolean }[] = [];
  const pending: TypedGradeItem[] = [];

  for (const item of items) {
    if (!item.answer.trim()) {
      results.push({ id: item.id, correct: false });
    } else {
      pending.push(item);
    }
  }

  if (pending.length === 0) return results;

  const apiKey = process.env.QUIZ_AI_API_KEY?.trim();
  if (!apiKey) {
    return results.concat(
      pending.map((item) => ({
        id: item.id,
        correct: typedAnswersMatch(item.expected, item.answer),
      }))
    );
  }

  const baseUrl = (process.env.QUIZ_AI_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/$/, '');
  const model = resolveQuizAiModel(baseUrl, process.env.QUIZ_AI_MODEL);

  for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
    const batch = pending.slice(offset, offset + BATCH_SIZE);
    try {
      const graded = await gradeBatch(baseUrl, apiKey, model, batch);
      const byId = new Map(graded.map((grade) => [grade.id, grade.correct]));
      for (const item of batch) {
        results.push({
          id: item.id,
          correct: byId.has(item.id) ? byId.get(item.id) === true : typedAnswersMatch(item.expected, item.answer),
        });
      }
    } catch (error) {
      console.error('Typed answer grading failed, using exact text fallback', error);
      for (const item of batch) {
        results.push({
          id: item.id,
          correct: typedAnswersMatch(item.expected, item.answer),
        });
      }
    }
  }

  return results;
}
