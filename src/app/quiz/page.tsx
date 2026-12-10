import type { Metadata } from 'next';
import QuizListClient from './QuizListClient';
import LessonDocumentView from '@/components/Lesson/LessonDocument';
import { getExamsPageSettings } from '@/lib/site-settings';
import { prepareExplanationContent } from '@/lib/lesson-document';
import { SITE_NAME } from '@/lib/constants';
import { resolveSeoDescription, resolveSeoTitle } from '@/lib/seo-meta';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getExamsPageSettings();
  const title = resolveSeoTitle(settings.examsMetaTitle, settings.examsTitle || 'All Quizzes');
  const description =
    resolveSeoDescription(
      settings.examsMetaDescription,
      `Discover all our interactive quizzes on various mathematics topics at ${SITE_NAME}`
    ) || `Discover all our interactive quizzes on various mathematics topics at ${SITE_NAME}`;

  return {
    title,
    description,
    alternates: { canonical: '/quiz' },
  };
}

export default async function QuizPage() {
  const settings = await getExamsPageSettings();
  const customLanding = prepareExplanationContent(settings.examsLandingHtml || '');

  if (customLanding && (customLanding.html.trim() || customLanding.css.trim())) {
    return <LessonDocumentView html={customLanding.html} css={customLanding.css} />;
  }

  return (
    <QuizListClient title={settings.examsTitle} subtitleTemplate={settings.examsSubtitle} />
  );
}
