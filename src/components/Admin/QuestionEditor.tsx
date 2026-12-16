'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import RichTextEditor from './RichTextEditor';
import HtmlWithMathRenderer from '@/components/Common/HtmlWithMathRenderer';
import { restoreQuestionMarkup } from '@/lib/utils';

interface Answer {
  id?: string;
  text: string;
  isCorrect: boolean;
  explanation: string;
  imageUrl?: string;
  order: number;
}

interface Question {
  id?: string;
  text: string;
  type: string;
  points: number;
  explanation: string;
  timeLimit?: number;
  order: number;
  answers: Answer[];
}

interface QuestionEditorProps {
  question: Question;
  index: number;
  onUpdate: (question: Question) => void;
  onDelete: () => void;
  /** Contrôlé par le parent. Sans cette prop, l'état ouvert/fermé reste interne. */
  expanded?: boolean;
  onToggle?: () => void;
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default function QuestionEditor({
  question,
  index,
  onUpdate,
  onDelete,
  expanded,
  onToggle,
}: QuestionEditorProps) {
  const [localQuestion, setLocalQuestion] = useState<Question>(question);
  const [internalExpanded, setInternalExpanded] = useState(false);
  const questionIdRef = useRef<string | undefined>(question.id);
  const isExpanded = expanded ?? internalExpanded;

  // Synchroniser localQuestion avec la prop question seulement si c'est une nouvelle question (ID différent)
  // Ne pas synchroniser si c'est juste une mise à jour de la même question
  useEffect(() => {
    // Si l'ID change, c'est une nouvelle question, donc on synchronise
    if (question.id !== questionIdRef.current) {
      setLocalQuestion(question);
      questionIdRef.current = question.id;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]); // Seulement dépendre de l'ID, pas de toute la question pour éviter les boucles infinies

  const updateQuestion = useCallback((updates: Partial<Question>) => {
    setLocalQuestion((prev) => {
      const updated = { ...prev, ...updates };
      // Appeler onUpdate de manière asynchrone pour éviter les boucles infinies
      // Utiliser queueMicrotask pour garantir que l'état local est mis à jour d'abord
      queueMicrotask(() => {
        onUpdate(updated);
      });
      return updated;
    });
  }, [onUpdate]);

  const handleAnswerChange = (answerIndex: number, updates: Partial<Answer>) => {
    const newAnswers = [...localQuestion.answers];
    newAnswers[answerIndex] = { ...newAnswers[answerIndex], ...updates };
    updateQuestion({ answers: newAnswers });
  };

  const handleAddAnswer = () => {
    const newAnswer: Answer = {
      text: '',
      isCorrect: false,
      explanation: '',
      imageUrl: '',
      order: localQuestion.answers.length,
    };
    updateQuestion({ answers: [...localQuestion.answers, newAnswer] });
  };

  const handleDeleteAnswer = (answerIndex: number) => {
    const newAnswers = localQuestion.answers.filter((_, i) => i !== answerIndex);
    updateQuestion({ answers: newAnswers.map((a, i) => ({ ...a, order: i })) });
  };

  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalExpanded((open) => !open);
  };

  const correctCount = localQuestion.answers.filter((answer) => answer.isCorrect).length;
  const previewHtml = restoreQuestionMarkup(localQuestion.text || '');

  return (
    <div
      id={`admin-question-${index}`}
      className="scroll-mt-4 overflow-hidden rounded-lg border border-gray-300 bg-gray-50"
    >
      <div className="flex items-start gap-3 p-4">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isExpanded}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold text-gray-900">Question {index + 1}</span>
            <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">
              {countLabel(localQuestion.answers.length, 'réponse', 'réponses')}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              correctCount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}>
              {countLabel(correctCount, 'bonne', 'bonnes')}
            </span>
            <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-700">
              {countLabel(localQuestion.points || 0, 'pt', 'pts')}
            </span>
            <span className="ml-auto text-xs font-medium text-gray-500">
              {isExpanded ? 'Replier' : 'Ouvrir'}
            </span>
          </div>
          {!isExpanded && (
            <div className="mt-2 text-sm text-gray-800">
              {localQuestion.text?.trim() ? (
                <HtmlWithMathRenderer html={previewHtml} className="quiz-text line-clamp-3" />
              ) : (
                <span className="italic text-gray-500">Question vide</span>
              )}
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
        >
          Supprimer
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-4 border-t border-gray-200 p-6">
          <div className="rounded-lg border border-indigo-100 bg-white p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Aperçu (comme l’élève le voit)
            </p>
            {localQuestion.text?.trim() ? (
              <HtmlWithMathRenderer html={previewHtml} className="quiz-text text-lg leading-relaxed text-gray-900" />
            ) : (
              <p className="text-sm italic text-gray-500">Question vide</p>
            )}
            {localQuestion.answers.length > 0 && (
              <ul className="mt-3 space-y-2">
                {localQuestion.answers.map((answer, answerIndex) => (
                  <li
                    key={answer.id || answerIndex}
                    className={`rounded-md border px-3 py-2 text-sm ${
                      answer.isCorrect
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-gray-200 bg-gray-50 text-gray-800'
                    }`}
                  >
                    {answer.text?.trim() ? (
                      <HtmlWithMathRenderer html={restoreQuestionMarkup(answer.text)} className="quiz-text" />
                    ) : (
                      <span className="italic opacity-60">Réponse vide</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Type and points */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type
              </label>
              <select
                value={localQuestion.type}
                onChange={(e) => updateQuestion({ type: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="multiple_choice">Choix multiple</option>
                <option value="true_false">Vrai / Faux</option>
                <option value="text_input">Réponse libre</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Points
              </label>
              <input
                type="number"
                min="1"
                value={localQuestion.points}
                onChange={(e) => updateQuestion({ points: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Temps limite (secondes)
              </label>
              <input
                type="number"
                min="1"
                value={localQuestion.timeLimit || ''}
                onChange={(e) => updateQuestion({ timeLimit: e.target.value ? parseInt(e.target.value) : undefined })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Illimité"
              />
            </div>
          </div>

          {/* Question text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Énoncé *
            </label>
            <RichTextEditor
              value={localQuestion.text}
              onChange={(value) => updateQuestion({ text: value })}
              placeholder="Saisissez la question…"
              showMathPreview
            />
          </div>

          {/* Answers - Hidden for text input type */}
          {localQuestion.type !== 'text_input' ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Réponses *
                </label>
                <button
                  type="button"
                  onClick={handleAddAnswer}
                  className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                >
                  ➕ Ajouter une réponse
                </button>
              </div>
              <div className="space-y-3">
                {localQuestion.answers.map((answer, answerIndex) => (
                  <div key={answerIndex} className="rounded-lg border border-gray-200 bg-white p-4">
                    <div className="flex items-start space-x-3">
                      <input
                        type="checkbox"
                        checked={answer.isCorrect}
                        onChange={(e) => handleAnswerChange(answerIndex, { isCorrect: e.target.checked })}
                        className="mt-2 w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                      />
                      <div className="flex-1 space-y-2">
                        <label className="block text-sm font-medium text-gray-700">Texte de la réponse *</label>
                        <RichTextEditor
                          value={answer.text}
                          onChange={(value) => handleAnswerChange(answerIndex, { text: value })}
                          placeholder="Texte de la réponse…"
                          compact
                          showMathPreview
                        />
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Explication (facultatif)</label>
                          <RichTextEditor
                            value={answer.explanation}
                            onChange={(value) => handleAnswerChange(answerIndex, { explanation: value })}
                            placeholder="Explication (facultatif)…"
                            compact
                            showMathPreview
                          />
                        </div>
                      </div>
                      {localQuestion.answers.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnswer(answerIndex)}
                          className="px-2 py-1 text-red-600 hover:text-red-800 text-sm font-medium"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Réponse attendue (pour la correction) *
              </label>
              <div className="space-y-3">
                {localQuestion.answers.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const newAnswer: Answer = {
                        text: '',
                        isCorrect: true,
                        explanation: '',
                        imageUrl: '',
                        order: 0,
                      };
                      updateQuestion({ answers: [newAnswer] });
                    }}
                    className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                  >
                    ➕ Ajouter la réponse attendue
                  </button>
                ) : (
                  localQuestion.answers.map((answer, answerIndex) => (
                    <div key={answerIndex} className="rounded-lg border border-gray-200 bg-white p-4">
                      <div className="flex items-start space-x-3">
                        <div className="flex-1 space-y-2">
                          <label className="block text-sm font-medium text-gray-700">Réponse attendue *</label>
                          <RichTextEditor
                            value={answer.text}
                            onChange={(value) => handleAnswerChange(answerIndex, { text: value })}
                            placeholder="Réponse attendue…"
                            compact
                            showMathPreview
                          />
                          <label className="block text-sm font-medium text-gray-700">Explication complémentaire (facultatif)</label>
                          <RichTextEditor
                            value={answer.explanation}
                            onChange={(value) => handleAnswerChange(answerIndex, { explanation: value })}
                            placeholder="Explication complémentaire (facultatif)…"
                            compact
                            showMathPreview
                          />
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Pour une réponse libre, la comparaison ignore les majuscules et le HTML. Vous pouvez ajouter plusieurs réponses acceptées.
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* General explanation */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Explication générale (facultatif)
            </label>
            <p className="text-xs text-gray-500 mb-2">
              LaTeX : <span className="font-mono">$...$</span> pour une formule dans la ligne.{' '}
              <span className="font-mono">$$...$$</span> uniquement pour une formule centrée sur sa propre ligne.
            </p>
            <RichTextEditor
              value={localQuestion.explanation}
              onChange={(value) => updateQuestion({ explanation: value })}
              placeholder="Explication générale de la question…"
              showMathPreview
            />
          </div>
        </div>
      )}
    </div>
  );
}
