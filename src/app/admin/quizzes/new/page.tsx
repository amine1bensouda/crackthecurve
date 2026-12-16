import QuizForm from '@/components/Admin/QuizForm';

export default function NewQuizPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-2 bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-4xl font-bold text-transparent">
          Nouveau quiz
        </h1>
        <p className="text-gray-600">Remplissez le formulaire pour créer un quiz</p>
      </div>
      <QuizForm />
    </div>
  );
}
