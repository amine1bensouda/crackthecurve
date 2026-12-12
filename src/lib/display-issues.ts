import { prisma } from './db';
import { completeQuizAiChat } from './grade-typed-answers';
import { normalizeUploadUrlsInHtml } from './media-url';
import { restoreQuestionMarkup, stripHtml } from './utils';

const AI_BATCH_SIZE = 20;
const MAX_AI_CANDIDATES = 160;

const DISPLAY_SYSTEM_PROMPT =
  'You review quiz questions for broken on-screen display. A question is poorly displayed only when a student would see broken math, raw HTML or LaTeX commands, missing text, a broken image, or words stuck together. Normal HTML and normal LaTeX inside $ or $$ are fine. Do not flag a question because it is short, difficult, or has several choices. Reply with JSON only: [{"id":"...","issue":"one short English sentence"}]. Include only poorly displayed questions. If none, reply [].';

export type DisplayIssue = {
  questionId: string;
  questionNumber: number;
  courseTitle: string;
  moduleTitle: string;
  quizId: string;
  quizTitle: string;
  quizSlug: string;
  issue: string;
};

type Candidate = DisplayIssue & {
  hard: boolean;
  question: string;
  answers: string[];
};

function displayedHtml(value: string): string {
  return normalizeUploadUrlsInHtml(restoreQuestionMarkup(value || ''));
}

function mathDelimiterProblem(text: string): string | null {
  let doubleOpen = false;
  let singleOpen = false;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '$' && text[index + 1] === '$') {
      if (singleOpen) return 'A math delimiter is left open before display math.';
      doubleOpen = !doubleOpen;
      index += 1;
      continue;
    }
    if (text[index] === '$' && !doubleOpen) {
      singleOpen = !singleOpen;
    }
  }
  if (doubleOpen) return 'Display math is missing its closing $$ delimiter.';
  if (singleOpen) return 'Inline math is missing its closing $ delimiter.';
  return null;
}

function latexOutsideMath(text: string): boolean {
  const withoutMath = text
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/(?<!\$)\$(?!\$)[\s\S]*?\$(?!\$)/g, ' ')
    .replace(/\\\[[\s\S]*?\\\]/g, ' ')
    .replace(/\\\([\s\S]*?\\\)/g, ' ');
  return /\\(?:frac|dfrac|sqrt|sum|int|begin|end|left|right|alpha|beta|theta|times|cdot|leq|geq|text|mathrm|overline|vec)\b/.test(
    withoutMath
  );
}

function htmlIsUnbalanced(html: string): boolean {
  const tags = html.match(/<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*\/?>/g) || [];
  const stack: string[] = [];
  const voidTags = new Set(['br', 'img', 'hr', 'input', 'meta', 'source', 'wbr', 'col']);
  for (const tag of tags) {
    const name = tag.match(/<\/?([a-zA-Z0-9]+)/)?.[1].toLowerCase();
    if (!name || voidTags.has(name) || tag.endsWith('/>')) continue;
    if (tag.startsWith('</')) {
      if (stack[stack.length - 1] === name) stack.pop();
      else return true;
    } else {
      stack.push(name);
    }
  }
  return stack.length > 0;
}

function displayHints(text: string, label: string): { hints: string[]; hard: boolean } {
  const hints: string[] = [];
  let hard = false;
  const prefix = label ? `${label}: ` : '';
  const visible = stripHtml(text).replace(/\s+/g, ' ').trim();

  if (!visible && !/<img\b/i.test(text)) {
    if (!label) {
      return { hints: ['The question text is empty on the page.'], hard: true };
    }
    return { hints: [], hard: false };
  }

  const mathProblem = mathDelimiterProblem(text);
  if (mathProblem) {
    hints.push(`${prefix}${mathProblem}`.trim());
    hard = true;
  }

  if (latexOutsideMath(text)) {
    hints.push(`${prefix}A LaTeX command is outside math delimiters and will show as raw text.`.trim());
    hard = true;
  }

  const begins = text.match(/\\begin\{/g)?.length || 0;
  const ends = text.match(/\\end\{/g)?.length || 0;
  if (begins !== ends) {
    hints.push(`${prefix}A LaTeX environment is missing its \\end.`.trim());
    hard = true;
  }

  const opens = text.match(/\\\[/g)?.length || 0;
  const closes = text.match(/\\\]/g)?.length || 0;
  if (opens !== closes) {
    hints.push(`${prefix}A \\[ math block is not closed.`.trim());
    hard = true;
  }

  if (htmlIsUnbalanced(text)) {
    hints.push(`${prefix}HTML tags are broken, so part of the question can render as raw markup.`.trim());
    hard = true;
  }

  if (/<img\b/i.test(text) && !/<img\b[^>]*\bsrc\s*=\s*["'][^"']+["']/i.test(text)) {
    hints.push(`${prefix}An image has no source, so it will not display.`.trim());
    hard = true;
  }

  if (/&(?:amp;)+lt;|&(?:amp;)+gt;|&lt;(?:p|div|span|br|img)\b/i.test(text)) {
    hints.push(`${prefix}HTML is escaped and may appear as raw tags.`.trim());
  }

  if (/[A-Za-z0-9]<(?:em|i|b|strong|span|u|sub|sup)\b/i.test(text) || /<\/(?:em|i|b|strong|span|u|sub|sup)>[A-Za-z]/i.test(text)) {
    hints.push(`${prefix}Words are stuck to formatting tags.`.trim());
  }

  return { hints, hard };
}

function parseIssues(content: string): { id: string; issue: string }[] {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : content;
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start === -1 || end <= start) return [];
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item) => item && item.id != null && typeof item.issue === 'string' && item.issue.trim())
    .map((item) => ({
      id: String(item.id),
      issue: String(item.issue)
        .replace(/\s*[—–]\s*/g, ', ')
        .replace(/\s+/g, ' ')
        .trim(),
    }));
}

async function reviewWithAi(candidates: Candidate[]): Promise<Map<string, string>> {
  const confirmed = new Map<string, string>();
  for (let offset = 0; offset < candidates.length; offset += AI_BATCH_SIZE) {
    const batch = candidates.slice(offset, offset + AI_BATCH_SIZE);
    const content = await completeQuizAiChat({
      system: DISPLAY_SYSTEM_PROMPT,
      user: JSON.stringify(
        batch.map((item) => ({
          id: item.questionId,
          hints: item.issue,
          question: item.question.slice(0, 700),
          answers: item.answers.slice(0, 6).map((answer) => answer.slice(0, 220)),
        }))
      ),
      temperature: 0,
      timeoutMs: 25000,
    });
    for (const issue of parseIssues(content)) {
      confirmed.set(issue.id, issue.issue);
    }
  }
  return confirmed;
}

export async function scanDisplayIssues(): Promise<{
  issues: DisplayIssue[];
  scanned: number;
  usedAi: boolean;
}> {
  const quizzes = await prisma.quiz.findMany({
    where: { isEnabled: true },
    select: {
      id: true,
      title: true,
      slug: true,
      module: {
        select: {
          title: true,
          course: { select: { title: true } },
        },
      },
      questions: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          text: true,
          answers: {
            orderBy: { order: 'asc' },
            select: { text: true },
          },
        },
      },
    },
    orderBy: { title: 'asc' },
  });

  const candidates: Candidate[] = [];
  let scanned = 0;

  for (const quiz of quizzes) {
    quiz.questions.forEach((question, index) => {
      scanned += 1;
      const questionHtml = displayedHtml(question.text);
      const answerHtml = question.answers.map((answer) => displayedHtml(answer.text || ''));
      const collected: string[] = [];
      let hard = false;

      const questionHints = displayHints(questionHtml, '');
      collected.push(...questionHints.hints);
      hard = hard || questionHints.hard;

      answerHtml.forEach((answer, answerIndex) => {
        const answerHints = displayHints(answer, `Answer ${String.fromCharCode(65 + answerIndex)}`);
        collected.push(...answerHints.hints);
        hard = hard || answerHints.hard;
      });

      if (collected.length === 0) return;
      candidates.push({
        questionId: question.id,
        questionNumber: index + 1,
        courseTitle: quiz.module?.course?.title || 'Unassigned',
        moduleTitle: quiz.module?.title || 'Unassigned',
        quizId: quiz.id,
        quizTitle: quiz.title,
        quizSlug: quiz.slug,
        issue: collected[0],
        hard,
        question: questionHtml,
        answers: answerHtml,
      });
    });
  }

  const ranked = candidates.sort((a, b) => Number(b.hard) - Number(a.hard)).slice(0, MAX_AI_CANDIDATES);
  const apiKey = process.env.QUIZ_AI_API_KEY?.trim();
  if (!apiKey || ranked.length === 0) {
    return {
      issues: ranked.filter((item) => item.hard).map(toIssue),
      scanned,
      usedAi: false,
    };
  }

  try {
    const confirmed = await reviewWithAi(ranked);
    const issues = ranked
      .filter((item) => confirmed.has(item.questionId) || item.hard)
      .map((item) => ({
        ...toIssue(item),
        issue: confirmed.get(item.questionId) || item.issue,
      }));
    return { issues, scanned, usedAi: true };
  } catch (error) {
    console.error('Display issue AI review failed', error);
    return {
      issues: ranked.filter((item) => item.hard).map(toIssue),
      scanned,
      usedAi: false,
    };
  }
}

function toIssue(item: Candidate): DisplayIssue {
  return {
    questionId: item.questionId,
    questionNumber: item.questionNumber,
    courseTitle: item.courseTitle,
    moduleTitle: item.moduleTitle,
    quizId: item.quizId,
    quizTitle: item.quizTitle,
    quizSlug: item.quizSlug,
    issue: item.issue,
  };
}
