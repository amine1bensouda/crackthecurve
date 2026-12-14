import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { SITE_URL } from '@/lib/constants';
import { extractLessonSeoDefaults } from '@/lib/lesson-document';
import { resolveSeoDescription, resolveSeoTitle } from '@/lib/seo-meta';
import { stripHtml } from '@/lib/utils';

type LayoutProps = {
  children: React.ReactNode;
  params: { id: string } | Promise<{ id: string }>;
};

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { id } = await Promise.resolve(params);
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } } },
  });

  if (!lesson || lesson.module.course.status !== 'published') {
    return {
      title: 'Lesson Not Found',
      robots: { index: false, follow: false },
    };
  }

  const fromDocument = extractLessonSeoDefaults(lesson.content || '');
  const title = resolveSeoTitle(lesson.metaTitle, fromDocument.title || lesson.title);
  const description = resolveSeoDescription(
    lesson.metaDescription,
    fromDocument.description,
    fromDocument.title ? '' : stripHtml(lesson.content || '')
  );
  const canonical = `/quiz/lesson/${lesson.id}`;
  const image = lesson.featuredImageUrl || '';
  const pageTitle = lesson.metaTitle?.trim() || fromDocument.title ? { absolute: title } : title;

  return {
    title: pageTitle,
    description: description || undefined,
    alternates: { canonical },
    openGraph: {
      title,
      description: description || undefined,
      type: 'article',
      url: `${SITE_URL}${canonical}`,
      images: image ? [{ url: image }] : [],
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description: description || undefined,
      images: image ? [image] : [],
    },
  };
}

export default function LessonLayout({ children }: LayoutProps) {
  return children;
}
