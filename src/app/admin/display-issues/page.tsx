import DisplayIssuesPanel from '@/components/Admin/DisplayIssuesPanel';

export const dynamic = 'force-dynamic';

export default function DisplayIssuesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-2 bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-4xl font-bold text-transparent">
          Display issues
        </h1>
        <p className="text-gray-600">
          Questions that may look wrong to students, with the course, module, quiz, and question number.
        </p>
      </div>
      <DisplayIssuesPanel />
    </div>
  );
}
