import { NextResponse } from 'next/server';
import { gradeTypedAnswers } from '@/lib/grade-typed-answers';
import { typedAnswersMatch } from '@/lib/typed-question';

export async function POST(request: Request) {
  let items: unknown[] = [];
  try {
    const body = await request.json();
    items = Array.isArray(body?.items) ? body.items : [];
  } catch {
    return NextResponse.json({ grades: [] });
  }

  try {
    const grades = await gradeTypedAnswers(items);
    return NextResponse.json({ grades });
  } catch (error) {
    console.error('grade-typed route failed', error);
    const grades = items
      .filter((item): item is { id: unknown; expected?: unknown; answer?: unknown } => !!item && typeof item === 'object' && (item as { id?: unknown }).id != null)
      .map((item) => ({
        id: String(item.id),
        correct: String(item.answer ?? '').trim()
          ? typedAnswersMatch(String(item.expected ?? ''), String(item.answer ?? ''))
          : false,
      }));
    return NextResponse.json({ grades });
  }
}
