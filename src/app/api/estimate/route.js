import { NextResponse } from 'next/server';
import { evaluateWorkload } from '@/lib/advisor';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const output = evaluateWorkload(body);
  if (!output.valid) {
    return NextResponse.json(
      { error: 'Validation failed', details: output.errors },
      { status: 400 }
    );
  }

  return NextResponse.json(output);
}
