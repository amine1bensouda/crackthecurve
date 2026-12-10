import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { adminGuard } from '@/lib/admin-auth';
import {
  DEFAULT_EXAMS_SUBTITLE,
  DEFAULT_EXAMS_TITLE,
  invalidateSiteSettingsCache,
  SITE_SETTINGS_ID,
} from '@/lib/site-settings';

export const dynamic = 'force-dynamic';

function cleanText(value: unknown, fallback: string): string {
  return value != null && String(value).trim() !== '' ? String(value).trim() : fallback;
}

function cleanOptional(value: unknown): string | null {
  return value != null && String(value).trim() !== '' ? String(value).trim() : null;
}

function cleanHtml(value: unknown): string | null {
  return value != null && String(value).trim() !== '' ? String(value) : null;
}

export async function GET() {
  try {
    const denied = await adminGuard();
    if (denied) return denied;

    const row = await prisma.siteSettings.upsert({
      where: { id: SITE_SETTINGS_ID },
      create: { id: SITE_SETTINGS_ID },
      update: {},
    });
    return NextResponse.json(row);
  } catch (error: any) {
    console.error('GET /api/admin/site-settings:', error);
    return NextResponse.json(
      { error: 'Failed to load settings', details: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const denied = await adminGuard();
    if (denied) return denied;

    const body = await request.json();
    const { examsTitle, examsSubtitle, examsLandingHtml, examsMetaTitle, examsMetaDescription } = body;

    const row = await prisma.siteSettings.upsert({
      where: { id: SITE_SETTINGS_ID },
      create: {
        id: SITE_SETTINGS_ID,
        examsTitle: cleanText(examsTitle, DEFAULT_EXAMS_TITLE),
        examsSubtitle: cleanText(examsSubtitle, DEFAULT_EXAMS_SUBTITLE),
        examsLandingHtml: cleanHtml(examsLandingHtml),
        examsMetaTitle: cleanOptional(examsMetaTitle),
        examsMetaDescription: cleanOptional(examsMetaDescription),
      },
      update: {
        ...(examsTitle !== undefined && { examsTitle: cleanText(examsTitle, DEFAULT_EXAMS_TITLE) }),
        ...(examsSubtitle !== undefined && {
          examsSubtitle: cleanText(examsSubtitle, DEFAULT_EXAMS_SUBTITLE),
        }),
        ...(examsLandingHtml !== undefined && { examsLandingHtml: cleanHtml(examsLandingHtml) }),
        ...(examsMetaTitle !== undefined && { examsMetaTitle: cleanOptional(examsMetaTitle) }),
        ...(examsMetaDescription !== undefined && {
          examsMetaDescription: cleanOptional(examsMetaDescription),
        }),
      },
    });

    invalidateSiteSettingsCache();
    return NextResponse.json(row);
  } catch (error: any) {
    console.error('PUT /api/admin/site-settings:', error);
    return NextResponse.json(
      { error: 'Failed to save settings', details: error.message },
      { status: 500 }
    );
  }
}
