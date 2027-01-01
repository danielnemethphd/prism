import { NextRequest, NextResponse } from 'next/server';
import { logError } from '@/lib/utils/logError';
import { mayWatchCameras } from '@/custom/cameras/access';
import { CameraError, SignInNeededError } from '@/custom/cameras/errors';
import { prepareVideo, watchingNanit } from '@/custom/cameras/server';
import { isCameraId } from '@/custom/cameras/types';
import { openVideo, withoutTokens } from '@/custom/cameras/videoService';

/**
 * Live video (custom, see src/custom/cameras/README.md).
 *
 * - `stream.mp4`: one endless MP4, for Chrome, Edge and Firefox.
 * - `stream.m3u8`, then `hls/...`: the same in small pieces, for iPhones, iPads
 *   and Safari. The playlist names those pieces relative to itself, which is
 *   why the paths here mirror the video service's own.
 *
 * Nothing else of the service can be reached through here.
 */
const HLS_PARTS = new Set(['hls/playlist.m3u8', 'hls/init.mp4', 'hls/segment.m4s']);
const OPEN_MS = 30_000;

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ camera: string; path: string[] }> }) {
  if (!(await mayWatchCameras())) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { camera, path } = await params;
  const file = path.join('/');
  const starts = file === 'stream.mp4' || file === 'stream.m3u8';
  if (!isCameraId(camera) || !(starts || HLS_PARTS.has(file))) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Ends the service's side when the browser goes away, or nothing comes.
  const ended = new AbortController();
  const end = () => ended.abort();
  request.signal.addEventListener('abort', end);
  const late = setTimeout(end, OPEN_MS);
  try {
    if (!starts) return await hlsPart(camera, file, request, ended.signal);

    const { touch } = await prepareVideo(camera);
    const hls = file === 'stream.m3u8';
    // Safari's playlist takes AAC sound only, and Ring sends Opus.
    const src = hls && camera === 'ring' ? 'ring-aac' : camera;
    const upstream = await openVideo(`/api/${file}`, { src, mp4: hls ? '' : 'all' }, ended.signal);
    if (!upstream.ok || !upstream.body) {
      console.error('[cameras] %s: video service answered %d: %s', camera, upstream.status, withoutTokens(await upstream.text()));
      return NextResponse.json({ error: 'The camera did not answer.' }, { status: 502 });
    }
    if (hls) {
      const playlist = await upstream.text();
      // It answers 200 with nothing in it when the camera did not start.
      if (!playlist.startsWith('#EXTM3U')) return NextResponse.json({ error: 'The camera did not answer.' }, { status: 502 });
      return video(playlist, upstream);
    }
    const watched = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) { touch(); controller.enqueue(chunk); },
    });
    return video(upstream.body.pipeThrough(watched), upstream);
  } catch (error) {
    if (error instanceof SignInNeededError) return NextResponse.json({ error: error.message, needsSignIn: true }, { status: 409 });
    if (ended.signal.aborted) return NextResponse.json({ error: 'The camera did not answer.' }, { status: 504 });
    if (!(error instanceof CameraError)) logError('[cameras] stream failed', error);
    return NextResponse.json({ error: error instanceof CameraError ? error.message : 'The camera did not answer.' }, { status: 502 });
  } finally {
    clearTimeout(late);
  }
}

async function hlsPart(camera: 'nanit' | 'ring', file: string, request: NextRequest, signal: AbortSignal) {
  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!/^\w{1,32}$/.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const upstream = await openVideo(`/api/${file}`, { id }, signal);
  if (!upstream.ok) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (camera === 'nanit') watchingNanit();
  return video(await upstream.arrayBuffer(), upstream);
}

function video(body: BodyInit, upstream: Response): Response {
  return new Response(body, {
    headers: {
      'Content-Type': upstream.headers.get('content-type') ?? 'video/mp4',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no', // nginx: pass it on as it comes
    },
  });
}
