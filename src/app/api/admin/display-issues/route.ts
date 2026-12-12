import { NextResponse } from 'next/server';
import { adminGuard } from '@/lib/admin-auth';
import { scanDisplayIssues } from '@/lib/display-issues';

export const dynamic = 'force-dynamic';

export async function POST() {
  const denied = await adminGuard();
  if (denied) return denied;

  try {
    const result = await scanDisplayIssues();
    return NextResponse.json(result);
  } catch (error) {
    console.error('POST /api/admin/display-issues', error);
    return NextResponse.json({ error: 'Unable to scan questions.' }, { status: 500 });
  }
}
