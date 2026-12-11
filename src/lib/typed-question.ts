const TYPED_QUESTION_TYPES = new Set([
  'textelibre',
  'text_input',
  'open_ended',
  'short_answer',
  'fill_in_the_blank',
  'fill_in_blank',
  'fill_blank',
  'essay',
  'single_line',
  'text',
]);

export type TypedGradeItem = {
  id: string;
  prompt: string;
  expected: string;
  answer: string;
};

/** « TexteLibre ».toLowerCase() vaut « textelibre ». */
export function isTypedQuestion(type: unknown): boolean {
  const normalized = String(type ?? '').trim().toLowerCase();
  return TYPED_QUESTION_TYPES.has(normalized);
}

export function mapStoredQuestionType(type: unknown): 'QCM' | 'VraiFaux' | 'TexteLibre' {
  if (isTypedQuestion(type)) return 'TexteLibre';
  if (type === 'true_false') return 'VraiFaux';
  return 'QCM';
}

export function normalizeTypedAnswer(value: string): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\$/g, '')
    .replace(/\s+/g, '');
}

const EXPECTED_SEPARATOR = '\n---\n';

/** Correspondance exacte après retrait des balises, des $ et des espaces. */
export function typedAnswersMatch(expected: string, answer: string): boolean {
  const student = normalizeTypedAnswer(answer);
  if (!student) return false;

  return String(expected ?? '')
    .split(EXPECTED_SEPARATOR)
    .some((part) => {
      const normalized = normalizeTypedAnswer(part);
      return normalized.length > 0 && normalized === student;
    });
}

export async function gradeTypedAnswersOnClient(items: TypedGradeItem[]): Promise<Map<string, boolean>> {
  const fallback = new Map<string, boolean>();
  for (const item of items) {
    fallback.set(item.id, typedAnswersMatch(item.expected, item.answer));
  }
  if (items.length === 0) return fallback;

  try {
    const response = await fetch('/api/quiz/grade-typed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(180000),
      body: JSON.stringify({
        items: items.map((item) => ({
          id: item.id,
          prompt: item.prompt,
          expected: item.expected,
          answer: item.answer,
        })),
      }),
    });
    if (!response.ok) return fallback;

    const data = await response.json();
    const grades = Array.isArray(data?.grades) ? data.grades : [];
    const result = new Map<string, boolean>();
    for (const grade of grades) {
      if (grade && grade.id != null) {
        result.set(String(grade.id), grade.correct === true);
      }
    }
    for (const item of items) {
      if (!result.has(item.id)) {
        result.set(item.id, typedAnswersMatch(item.expected, item.answer));
      }
    }
    return result;
  } catch {
    return fallback;
  }
}
