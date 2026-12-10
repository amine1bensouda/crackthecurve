import { revalidateTag, unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';

export const SITE_SETTINGS_CACHE_TAG = 'site-settings';
export const SITE_SETTINGS_ID = 'default';

export const DEFAULT_EXAMS_TITLE = 'All Quizzes';
export const DEFAULT_EXAMS_SUBTITLE =
  '{count} available to prepare for your licensing and certification exams';

export type ExamsPageSettings = {
  examsTitle: string;
  examsSubtitle: string;
  examsLandingHtml: string | null;
  examsMetaTitle: string | null;
  examsMetaDescription: string | null;
};

const DEFAULT_EXAMS: ExamsPageSettings = {
  examsTitle: DEFAULT_EXAMS_TITLE,
  examsSubtitle: DEFAULT_EXAMS_SUBTITLE,
  examsLandingHtml: null,
  examsMetaTitle: null,
  examsMetaDescription: null,
};

async function ensureSiteSettings() {
  return prisma.siteSettings.upsert({
    where: { id: SITE_SETTINGS_ID },
    create: { id: SITE_SETTINGS_ID },
    update: {},
  });
}

const getSiteSettingsCached = unstable_cache(
  async () => {
    const row = await ensureSiteSettings();
    return {
      examsTitle: row.examsTitle || DEFAULT_EXAMS.examsTitle,
      examsSubtitle: row.examsSubtitle || DEFAULT_EXAMS.examsSubtitle,
      examsLandingHtml: row.examsLandingHtml || null,
      examsMetaTitle: row.examsMetaTitle || null,
      examsMetaDescription: row.examsMetaDescription || null,
    } satisfies ExamsPageSettings;
  },
  ['site-settings-default'],
  { revalidate: 300, tags: [SITE_SETTINGS_CACHE_TAG] }
);

export async function getExamsPageSettings(): Promise<ExamsPageSettings> {
  try {
    return await getSiteSettingsCached();
  } catch (error) {
    console.error('getExamsPageSettings:', error);
    return DEFAULT_EXAMS;
  }
}

export function invalidateSiteSettingsCache() {
  revalidateTag(SITE_SETTINGS_CACHE_TAG);
}

export function formatQuizCountLabel(count: number): string {
  return `${count} quiz${count !== 1 ? 'zes' : ''}`;
}
