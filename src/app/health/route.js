import { NextResponse } from 'next/server';
import { SYSTEM_CONFIG } from '@/config/cloudwise';

export const dynamic = 'force-dynamic';

export async function GET() {
  const commit = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT ||
    process.env.RENDER_GIT_COMMIT ||
    process.env.NEXT_PUBLIC_APP_COMMIT ||
    'dev'
  ).slice(0, 7);

  return NextResponse.json({
    roll_no: process.env.ROLL_NO || SYSTEM_CONFIG.rollNo,
    problem: SYSTEM_CONFIG.problemNumber,
    commit,
  });
}
