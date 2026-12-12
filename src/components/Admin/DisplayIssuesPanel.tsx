'use client';

import Link from 'next/link';
import { useState } from 'react';

type DisplayIssue = {
  questionId: string;
  questionNumber: number;
  courseTitle: string;
  moduleTitle: string;
  quizId: string;
  quizTitle: string;
  quizSlug: string;
  issue: string;
};

type ScanResult = {
  issues: DisplayIssue[];
  scanned: number;
  usedAi: boolean;
};

export default function DisplayIssuesPanel() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const scan = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/display-issues', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Unable to scan questions.');
        return;
      }
      setResult(data);
    } catch {
      setError('Unable to scan questions.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-3xl text-gray-600">
          The AI checks enabled quizzes for questions that render badly on the site: broken math,
          raw HTML, missing text, broken images, or words stuck together.
        </p>
        <button
          type="button"
          onClick={scan}
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading ? 'Scanning...' : 'Scan questions'}
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {result && (
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {result.issues.length} poorly displayed question{result.issues.length === 1 ? '' : 's'} found
            in {result.scanned} scanned question{result.scanned === 1 ? '' : 's'}.
            {result.usedAi
              ? ' Reviewed by AI.'
              : ' AI review was unavailable, so only clear display breaks are listed.'}
          </p>

          {result.issues.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-600">
              No poorly displayed questions found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Course</th>
                    <th className="px-4 py-3 font-semibold">Module</th>
                    <th className="px-4 py-3 font-semibold">Quiz</th>
                    <th className="px-4 py-3 font-semibold">Question</th>
                    <th className="px-4 py-3 font-semibold">Issue</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.issues.map((issue) => (
                    <tr key={issue.questionId} className="border-b border-gray-100 align-top">
                      <td className="px-4 py-3 text-gray-900">{issue.courseTitle}</td>
                      <td className="px-4 py-3 text-gray-900">{issue.moduleTitle}</td>
                      <td className="px-4 py-3 text-gray-900">{issue.quizTitle}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">Question {issue.questionNumber}</td>
                      <td className="px-4 py-3 text-gray-700">{issue.issue}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/admin/quizzes/${encodeURIComponent(issue.quizId)}/edit`}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
                          >
                            Edit
                          </Link>
                          <a
                            href={`/quiz/${encodeURIComponent(issue.quizSlug)}?q=${issue.questionNumber}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
                          >
                            View
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
