import { NextResponse } from 'next/server';
import { getToken } from '@/app/lib/auth';
import { badPath, safePath } from '@/app/lib/backend-path';

const BASE = (process.env.BACKEND_URL || 'http://127.0.0.1:8000/api').replace(/\/+$/, '');

async function proxy(request, { params }) {
  const token = await getToken();
  if (!token) return NextResponse.json({ detail: 'Authentication required' }, { status: 401 });
  const { path } = await params;
  const safe = safePath(path);
  if (!safe) return badPath();
  const idempotencyKey = request.headers.get('idempotency-key');
  const body = request.method === 'POST' ? await request.text() : undefined;
  const response = await fetch(`${BASE}/platform/premium/${safe}${new URL(request.url).search}`, {
    method: request.method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    cache: 'no-store',
    ...(body ? { body } : {}),
  });
  return NextResponse.json(await response.json().catch(() => ({})), { status: response.status });
}

export async function GET(request, context) { return proxy(request, context); }
export async function POST(request, context) { return proxy(request, context); }
