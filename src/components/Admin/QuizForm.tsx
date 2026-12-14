'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QuestionEditor from './QuestionEditor';
import RichTextEditor from './RichTextEditor';
import ImageUploadField from './ImageUploadField';
import SeoFields from './SeoFields';
import { restoreQuestionMarkup, stripHtml } from '@/lib/utils';
import { replaceBase64ImagesInHtml, resolveImageUrl } from '@/lib/replace-base64-images';

interface Course {
  id: string;
  title: string;
  slug: string;
}

interface Module {
  id: string;
  title: string;
  slug: string;
  course: {
    id: string;
    title: string;
  };
}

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

interface QuizFormData {
  id?: string;
  title: string;
  slug: string;
  moduleId: string;
  description: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  duration?: number;
  difficulty?: string;
  passingGrade?: number;
  randomizeOrder: boolean;
  maxQuestions?: number;
  featuredImageUrl: string;
  questions: Question[];
}

interface QuizFormProps {
  initialData?: QuizFormData;
}

function normalizeQuestion(q: Question): Question {
  return {
    ...q,
    text: restoreQuestionMarkup(q.text || ''),
    explanation: restoreQuestionMarkup(q.explanation || ''),
    answers: (q.answers || []).map((a) => ({
      ...a,
      text: restoreQuestionMarkup(a.text || ''),
      explanation: restoreQuestionMarkup(a.explanation || ''),
    })),
  };
}

export default function QuizForm({ initialData }: QuizFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [showCreateModule, setShowCreateModule] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', slug: '', description: '' });
  const [newModule, setNewModule] = useState({ title: '', slug: '', courseId: '', description: '', order: 0 });
  const [questionQuery, setQuestionQuery] = useState('');
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [openQuestionIndex, setOpenQuestionIndex] = useState<number | null>(null);
  const [formData, setFormData] = useState<QuizFormData>({
    title: '',
    slug: '',
    moduleId: '',
    description: '',
    excerpt: '',
    metaTitle: '',
    metaDescription: '',
    duration: undefined,
    difficulty: undefined,
    passingGrade: undefined,
    randomizeOrder: false,
    maxQuestions: undefined,
    featuredImageUrl: '',
    ...initialData,
    questions: (initialData?.questions || []).map(normalizeQuestion),
  });

  useEffect(() => {
    fetchCourses();
    fetchModules();
  }, []);

  const fetchCourses = async () => {
    try {
      const response = await fetch('/api/admin/courses');
      if (response.ok) {
        const data = await response.json();
        setCourses(data);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
    }
  };

  const fetchModules = async () => {
    try {
      const response = await fetch('/api/admin/modules');
      if (response.ok) {
        const data = await response.json();
        setModules(data);
      }
    } catch (error) {
      console.error('Error fetching modules:', error);
    }
  };

  const handleCreateCourse = async () => {
    try {
      const response = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCourse),
      });

      if (response.ok) {
        const course = await response.json();
        setCourses([...courses, course]);
        setNewCourse({ title: '', slug: '', description: '' });
        setShowCreateCourse(false);
        alert('Course created successfully!');
      } else {
        const data = await response.json();
        alert(data.error || 'Error creating course');
      }
    } catch (error) {
      console.error('Error creating course:', error);
      alert('Error creating course');
    }
  };

  const handleCreateModule = async () => {
    if (!newModule.courseId) {
      alert('Please select a course');
      return;
    }

    try {
      const response = await fetch('/api/admin/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newModule),
      });

      if (response.ok) {
        const moduleItem = await response.json();
        setModules([...modules, moduleItem]);
        setFormData((prev) => ({ ...prev, moduleId: moduleItem.id }));
        setNewModule({ title: '', slug: '', courseId: '', description: '', order: 0 });
        setShowCreateModule(false);
        alert('Module created successfully!');
      } else {
        const data = await response.json();
        alert(data.error || 'Error creating module');
      }
    } catch (error) {
      console.error('Error creating module:', error);
      alert('Error creating module');
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  };

  const handleTitleChange = (title: string) => {
    setFormData((prev) => ({
      ...prev,
      title,
      slug: prev.slug || generateSlug(title),
    }));
  };

  const jumpToQuestion = (index: number) => {
    setQuestionQuery('');
    setSelectedQuestionIndex(index);
    setOpenQuestionIndex(null);
    window.requestAnimationFrame(() => {
      document.getElementById(`admin-question-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleAddQuestion = () => {
    const nextIndex = formData.questions.length;
    setFormData((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          text: '',
          type: 'multiple_choice',
          points: 1,
          explanation: '',
          order: prev.questions.length,
          answers: [
            { text: '', isCorrect: false, explanation: '', order: 0 },
            { text: '', isCorrect: false, explanation: '', order: 1 },
          ],
        },
      ],
    }));
    setQuestionQuery('');
    setSelectedQuestionIndex(nextIndex);
    setOpenQuestionIndex(nextIndex);
  };

  const handleUpdateQuestion = (index: number, question: Question) => {
    setFormData((prev) => {
      const currentQuestion = prev.questions[index];
      // Vérifier si la question a vraiment changé pour éviter les re-renders inutiles
      if (currentQuestion && JSON.stringify(currentQuestion) === JSON.stringify(question)) {
        return prev; // Pas de changement, retourner l'état précédent
      }
      const newQuestions = [...prev.questions];
      newQuestions[index] = question;
      return { ...prev, questions: newQuestions };
    });
  };

  const handleDeleteQuestion = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index).map((q, i) => ({ ...q, order: i })),
    }));
    setSelectedQuestionIndex((current) => {
      if (current > index) return current - 1;
      return Math.min(current, Math.max(0, formData.questions.length - 2));
    });
    setOpenQuestionIndex((current) => {
      if (current == null) return null;
      if (current === index) return null;
      if (current > index) return current - 1;
      return current;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Convertir les images base64 → fichiers /uploads (évite payload trop gros / Error saving)
      const description = await replaceBase64ImagesInHtml(formData.description || '');
      const excerpt = await replaceBase64ImagesInHtml(formData.excerpt || '');
      const questions = [];
      for (let qIndex = 0; qIndex < formData.questions.length; qIndex++) {
        const q = formData.questions[qIndex];
        const text = await replaceBase64ImagesInHtml(q.text || '');
        const explanation = await replaceBase64ImagesInHtml(q.explanation || '');
        const answers = [];
        for (let aIndex = 0; aIndex < (q.answers || []).length; aIndex++) {
          const a = q.answers[aIndex];
          answers.push({
            ...a,
            text: await replaceBase64ImagesInHtml(a.text || ''),
            explanation: await replaceBase64ImagesInHtml(a.explanation || ''),
            imageUrl: await resolveImageUrl(a.imageUrl),
            order: aIndex,
          });
        }
        questions.push({
          ...q,
          text,
          explanation,
          order: qIndex,
          answers,
        });
      }

      const url = initialData
        ? `/api/admin/quizzes/${initialData.id}`
        : '/api/admin/quizzes';
      const method = initialData ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          description,
          excerpt,
          moduleId: formData.moduleId || null,
          duration: formData.duration || null,
          difficulty: formData.difficulty ?? '',
          passingGrade: formData.passingGrade || null,
          maxQuestions: formData.maxQuestions || null,
          questions,
        }),
      });

      if (response.ok) {
        router.push('/admin/quizzes');
        router.refresh();
      } else {
        const data = await response.json().catch(() => ({}));
        if (response.status === 413) {
          alert('Payload too large (413). Too many embedded images. Wait for uploads to finish, then save again.');
        } else {
          const message = data.details
            ? `${data.error || 'Error saving'}: ${data.details}`
            : data.error || `Error saving (HTTP ${response.status})`;
          alert(message);
        }
      }
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      alert(
        'Error saving: request failed (often because images are embedded as base64 and the payload is too large). Images will now be uploaded as files. Try saving again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6 space-y-6">
        {/* Informations de base */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Informations de base</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Title *
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Ex: Basic Algebra"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Slug *
              </label>
              <input
                type="text"
                required
                value={formData.slug}
                onChange={(e) => {
                  // Normaliser automatiquement le slug (remplacer les espaces par des tirets)
                  const normalizedSlug = generateSlug(e.target.value);
                  setFormData((prev) => ({ ...prev, slug: normalizedSlug }));
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="ex: basic-algebra"
              />
            </div>
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Module
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (courses.length === 0) {
                      setShowCreateCourse(true);
                    } else {
                      setShowCreateModule(true);
                    }
                  }}
                  className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                >
                  ➕ {courses.length === 0 ? 'Create a course' : 'Create a module'}
                </button>
              </div>
              <select
                value={formData.moduleId}
                onChange={(e) => setFormData((prev) => ({ ...prev, moduleId: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="">No module</option>
                {modules.map((module) => (
                  <option key={module.id} value={module.id}>
                    {module.course.title} - {module.title}
                  </option>
                ))}
              </select>
              
              {/* Formulaire de création de cours */}
              {showCreateCourse && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <h3 className="font-semibold text-gray-900 mb-3">Create a new course</h3>
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Titre du cours"
                      value={newCourse.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setNewCourse({
                          ...newCourse,
                          title,
                          slug: newCourse.slug || generateSlug(title),
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Slug"
                      value={newCourse.slug}
                      onChange={(e) => setNewCourse({ ...newCourse, slug: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <RichTextEditor
                      value={newCourse.description}
                      onChange={(value) => setNewCourse({ ...newCourse, description: value })}
                      placeholder="Enter course description (optional)..."
                      className="text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleCreateCourse}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
                      >
                        Create
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateCourse(false);
                          setNewCourse({ title: '', slug: '', description: '' });
                        }}
                        className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm font-medium"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Formulaire de création de module */}
              {showCreateModule && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <h3 className="font-semibold text-gray-900 mb-3">Create a new module</h3>
                  <div className="space-y-3">
                    <select
                      value={newModule.courseId}
                      onChange={(e) => setNewModule({ ...newModule, courseId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value="">Select a course</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Module title"
                      value={newModule.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setNewModule({
                          ...newModule,
                          title,
                          slug: newModule.slug || generateSlug(title),
                        });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Slug"
                      value={newModule.slug}
                      onChange={(e) => setNewModule({ ...newModule, slug: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleCreateModule}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
                      >
                        Create
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateModule(false);
                          setNewModule({ title: '', slug: '', courseId: '', description: '', order: 0 });
                        }}
                        className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <RichTextEditor
                value={formData.description}
                onChange={(value) => setFormData((prev) => ({ ...prev, description: value }))}
                placeholder="Enter quiz description..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Excerpt
              </label>
              <RichTextEditor
                value={formData.excerpt}
                onChange={(value) => setFormData((prev) => ({ ...prev, excerpt: value }))}
                placeholder="Enter quiz excerpt..."
              />
            </div>
          </div>
        </div>

        <SeoFields
          metaTitle={formData.metaTitle}
          metaDescription={formData.metaDescription}
          defaultTitle={formData.title}
          defaultDescription={stripHtml(formData.excerpt || formData.description || '')}
          onMetaTitleChange={(value) =>
            setFormData((prev) => ({ ...prev, metaTitle: value }))
          }
          onMetaDescriptionChange={(value) =>
            setFormData((prev) => ({ ...prev, metaDescription: value }))
          }
        />

        {/* Paramètres */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Duration (minutes) <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="number"
                min="1"
                value={formData.duration || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, duration: e.target.value ? parseInt(e.target.value) : undefined }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Leave empty for no limit"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Difficulty <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <select
                value={formData.difficulty || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, difficulty: e.target.value === '' ? '' : e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="">Not specified</option>
                <option value="Fundamental">Fundamental</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Passing Grade (%) <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.passingGrade || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, passingGrade: e.target.value ? parseInt(e.target.value) : undefined }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Leave empty for no minimum"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Questions <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="number"
                min="1"
                value={formData.maxQuestions || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, maxQuestions: e.target.value ? parseInt(e.target.value) : undefined }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Leave empty for all questions"
              />
            </div>
            <div className="md:col-span-2">
              <ImageUploadField
                label="Image du quiz"
                value={formData.featuredImageUrl}
                onChange={(url) => setFormData((prev) => ({ ...prev, featuredImageUrl: url }))}
                placeholder="or paste a URL (https://...)"
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                id="randomizeOrder"
                checked={formData.randomizeOrder}
                onChange={(e) => setFormData((prev) => ({ ...prev, randomizeOrder: e.target.checked }))}
                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
              />
              <label htmlFor="randomizeOrder" className="ml-2 text-sm font-medium text-gray-700">
                Randomize question order
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Questions */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
        <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            Questions
            {formData.questions.length > 0 ? (
              <span className="ml-2 text-base font-medium text-gray-500">
                ({formData.questions.length})
              </span>
            ) : null}
          </h2>
          <button
            type="button"
            onClick={handleAddQuestion}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            ➕ Add Question
          </button>
        </div>

        {formData.questions.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p>No questions. Click &quot;Add Question&quot; to get started.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <input
              type="search"
              value={questionQuery}
              onChange={(e) => setQuestionQuery(e.target.value)}
              placeholder="Search a question"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
            {formData.questions.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {formData.questions.map((_, index) => (
                  <button
                    key={`jump-${index}`}
                    type="button"
                    onClick={() => jumpToQuestion(index)}
                    className={`h-8 min-w-8 rounded-md px-2 text-sm font-medium ${
                      !questionQuery.trim() && selectedQuestionIndex === index
                        ? 'bg-indigo-600 text-white'
                        : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="space-y-4">
              {(() => {
                const query = questionQuery.trim().toLowerCase();
                const selected = Math.min(selectedQuestionIndex, formData.questions.length - 1);
                const visible = formData.questions
                  .map((question, index) => ({ question, index }))
                  .filter(({ question, index }) => {
                    if (!query) return index === selected;
                    const haystack = stripHtml(
                      [
                        question.text,
                        question.explanation,
                        ...question.answers.map((answer) => `${answer.text} ${answer.explanation}`),
                      ].join(' ')
                    ).toLowerCase();
                    return haystack.includes(query);
                  });
                if (visible.length === 0) {
                  return (
                    <p className="py-8 text-center text-sm text-gray-500">
                      No question matches.
                    </p>
                  );
                }
                return visible.map(({ question, index }) => (
                  <QuestionEditor
                    key={question.id || index}
                    question={question}
                    index={index}
                    expanded={openQuestionIndex === index}
                    onToggle={() =>
                      setOpenQuestionIndex((current) => (current === index ? null : index))
                    }
                    onUpdate={(q) => handleUpdateQuestion(index, q)}
                    onDelete={() => handleDeleteQuestion(index)}
                  />
                ));
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end space-x-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || !formData.title || !formData.slug}
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all font-medium shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Saving...' : initialData ? 'Update' : 'Create Quiz'}
        </button>
      </div>
    </form>
  );
}
