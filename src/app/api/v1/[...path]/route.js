import { NextResponse } from 'next/server';
import { getToken } from '@/app/lib/auth';
import { badPath, safePath } from '@/app/lib/backend-path';

const API_BASE_URL = (process.env.BACKEND_URL || 'http://127.0.0.1:8000/api').replace(/\/+$/, '');

export async function GET(request, context) { return proxy(request, context); }
export async function POST(request, context) { return proxy(request, context); }
export async function PUT(request, context) { return proxy(request, context); }
export async function PATCH(request, context) { return proxy(request, context); }
export async function DELETE(request, context) { return proxy(request, context); }

async function proxy(request, context) {
  const token = await getToken();
  const { path } = await context.params;
  const safe = safePath(path);
  if (!safe) return badPath();
  const target = `${API_BASE_URL}/v1/${safe}${new URL(request.url).search}`;
  const idempotencyKey = request.headers.get('idempotency-key');
  // Image uploads (logo, gym and event photos) are multipart: pass the bytes and the
  // boundary through untouched. Everything else is JSON.
  const incomingType = request.headers.get('content-type') || '';
  const isMultipart = incomingType.startsWith('multipart/form-data');
  const headers = {
    'Content-Type': isMultipart ? incomingType : 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
  };
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const body = !hasBody ? undefined : isMultipart ? Buffer.from(await request.arrayBuffer()) : await request.text();
  const response = await fetch(target, {
    method: request.method,
    headers,
    cache: 'no-store',
    ...(body ? { body } : {}),
  });
  const text = await response.text();
  return new NextResponse(response.status === 204 ? null : text, {
    status: response.status,
    headers: {
      'Content-Type': response.headers.get('content-type') || 'application/json',
      ...(response.headers.get('idempotent-replayed') ? { 'Idempotent-Replayed': 'true' } : {}),
    },
  });
}
