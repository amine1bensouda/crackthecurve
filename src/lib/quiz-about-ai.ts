import { unstable_cache } from 'next/cache';
import { completeQuizAiChat } from './grade-typed-answers';
import { buildQuizAbout } from './seo-content';
import { categoryToEnglish, difficultyToEnglish, stripHtml } from './utils';

const ABOUT_SYSTEM_PROMPT =
  'You write the About this quiz section. Explain what the questions ask the student to practice. Write 2 short paragraphs in plain English. Do not reveal answers, solutions, or which choice is correct. Do not use the em dash character. Use commas and periods. Do not use markdown. Separate the paragraphs with one blank line.';

export type QuizAboutInput = {
  slug: string;
  title: string;
  category?: string;
  difficulty?: string;
  questionCount?: number;
  durationMinutes?: number;
  questionTexts?: string[];
};

function plainQuestion(text: string): string {
  return stripHtml(text)
    .replace(/\$+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function withoutDashPunctuation(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+,/g, ',')
    .replace(/,{2,}/g, ',')
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^,+|,+$/g, '')
    .trim();
}

function toParagraphs(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((paragraph) => withoutDashPunctuation(paragraph.replace(/\n/g, ' ')))
    .map((paragraph) => paragraph.replace(/^about this quiz[:,]?\s*/i, '').trim())
    .filter((paragraph) => paragraph.length > 40 && !paragraph.includes('—'))
    .slice(0, 3);
}

async function writeQuizAbout(payload: string): Promise<string[]> {
  const input = JSON.parse(payload) as QuizAboutInput;
  const questions = (input.questionTexts || [])
    .map(plainQuestion)
    .filter((text) => text.length > 0)
    .slice(0, 25)
    .map((text, index) => `${index + 1}. ${text.slice(0, 280)}`);

  const category = input.category ? categoryToEnglish(input.category) : '';
  const difficulty = input.difficulty ? difficultyToEnglish(input.difficulty) : '';
  const user = [
    `Title: ${input.title || 'Practice quiz'}`,
    category ? `Category: ${category}` : '',
    difficulty ? `Level: ${difficulty}` : '',
    input.questionCount ? `Question count: ${input.questionCount}` : '',
    input.durationMinutes ? `Duration minutes: ${input.durationMinutes}` : '',
    'Questions:',
    questions.join('\n'),
  ]
    .filter(Boolean)
    .join('\n');

  const content = await completeQuizAiChat({
    system: ABOUT_SYSTEM_PROMPT,
    user,
    temperature: 0.2,
    timeoutMs: 20000,
  });
  const paragraphs = toParagraphs(content);
  if (paragraphs.length === 0) {
    throw new Error('AI about text was empty');
  }
  return paragraphs;
}

const cachedQuizAbout = unstable_cache(writeQuizAbout, ['quiz-about'], {
  revalidate: 60 * 60 * 24,
});

export async function generateQuizAbout(input: QuizAboutInput): Promise<string[]> {
  const fallback = buildQuizAbout(input);
  if (!process.env.QUIZ_AI_API_KEY?.trim()) return fallback;

  const payload = JSON.stringify({
    slug: input.slug,
    title: input.title,
    category: input.category || '',
    difficulty: input.difficulty || '',
    questionCount: input.questionCount || 0,
    durationMinutes: input.durationMinutes || 0,
    questionTexts: (input.questionTexts || []).slice(0, 25).map((text) => plainQuestion(text).slice(0, 280)),
  });

  try {
    return await cachedQuizAbout(payload);
  } catch (error) {
    console.error('Quiz about text failed, using local explanation', error);
    return fallback;
  }
}
