'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export type ModuleQuizOrderItem = {
  id: string;
  title: string;
  slug: string;
  questionCount: number;
};

interface ModuleQuizOrderProps {
  quizzes: ModuleQuizOrderItem[];
}

export default function ModuleQuizOrder({ quizzes: initialQuizzes }: ModuleQuizOrderProps) {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState(initialQuizzes);
  const [loading, setLoading] = useState(false);

  const reorder = async (fromIndex: number, direction: 'up' | 'down') => {
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= quizzes.length || loading) return;

    const next = [...quizzes];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    setLoading(true);
    try {
      const response = await fetch('/api/admin/quizzes/order', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quizIds: next.map((quiz) => quiz.id) }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to reorder quizzes');
      }
      setQuizzes(next);
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to reorder quizzes');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900">Quiz order</h2>
        <p className="text-sm text-gray-600 mt-1">
          This is the order shown on the course page. Changes are saved immediately.
        </p>
      </div>

      {quizzes.length === 0 ? (
        <p className="text-sm text-gray-500">This module has no quizzes yet.</p>
      ) : (
        <ol className="divide-y divide-gray-200 border border-gray-200 rounded-xl overflow-hidden">
          {quizzes.map((quiz, index) => (
            <li key={quiz.id} className="flex items-center gap-3 px-4 py-3 bg-white">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => reorder(index, 'up')}
                  disabled={index === 0 || loading}
                  className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600"
                  title="Move up"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => reorder(index, 'down')}
                  disabled={index === quizzes.length - 1 || loading}
                  className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600"
                  title="Move down"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
              <span className="w-8 text-sm font-semibold text-gray-400">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 truncate">{quiz.title}</p>
                <p className="text-xs text-gray-500">
                  {quiz.questionCount} question{quiz.questionCount === 1 ? '' : 's'}
                </p>
              </div>
              <Link
                href={`/admin/quizzes/${encodeURIComponent(quiz.slug)}/edit`}
                className="px-3 py-1 text-sm font-medium text-indigo-700 bg-indigo-50 rounded-lg hover:bg-indigo-100"
              >
                Edit
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
