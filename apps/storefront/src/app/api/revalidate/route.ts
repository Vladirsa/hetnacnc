import { appendFile } from 'node:fs/promises';
import path from 'node:path';

import { revalidateTag } from 'next/cache';
import { secretoIgual } from '@/lib/seguridad/secreto-igual';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Lista de avisos recibidos (hora y etiquetas). En un despliegue la tienda nueva se
// ensaya aparte mientras ésta atiende: scripts/desplegar.sh le repite los avisos que
// llegaron en ese rato, para que no se quede con un precio viejo.
const AVISOS = path.join(process.cwd(), '.avisos-cache');

type RevalidatePayload = {
  tags?: string[];
};

export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;

  if (!secret) {
    return NextResponse.json(
      { revalidated: false, error: 'REVALIDATE_SECRET not configured' },
      { status: 500 }
    );
  }

  if (!secretoIgual(request.headers.get('x-revalidate-secret'), secret)) {
    return NextResponse.json(
      { revalidated: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  let body: RevalidatePayload;
  try {
    body = (await request.json()) as RevalidatePayload;
  } catch {
    return NextResponse.json(
      { revalidated: false, error: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const tags = Array.isArray(body.tags)
    ? body.tags.filter((tag): tag is string => typeof tag === 'string' && !!tag)
    : [];

  if (tags.length === 0) {
    return NextResponse.json(
      { revalidated: false, error: 'No tags provided' },
      { status: 400 }
    );
  }

  for (const tag of tags) {
    revalidateTag(tag);
  }

  // Un renglón por aviso; si no se puede escribir, el aviso ya se atendió igual
  await appendFile(AVISOS, `${JSON.stringify({ t: Date.now(), tags })}\n`).catch(() => {});

  return NextResponse.json({ revalidated: true, tags });
}
