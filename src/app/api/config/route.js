import { NextResponse } from 'next/server';
import { SYSTEM_CONFIG, TRAFFIC_TEMPLATES, RECOMMENDATION_RULES } from '@/config/cloudwise';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    systemConfig: SYSTEM_CONFIG,
    templates: TRAFFIC_TEMPLATES,
    rules: RECOMMENDATION_RULES,
  });
}
