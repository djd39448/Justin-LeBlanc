/**
 * Adds single-byte-range support to the course's MP4/M4A static assets.
 * Dependencies: Workers Web APIs, FixedLengthStream, ASSETS, and generated media sizes.
 * Consumer: the isolated course Worker; route only media paths through it first.
 * Why: Assets currently returns whole files for Range, preventing reliable seeking.
 * Source: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
 * Lengths: https://developers.cloudflare.com/workers/runtime-apis/response/#set-the-content-length-header
 * Streams discard the prefix and cancel after the selected bytes; no whole-file buffer.
 * The bundled size map is generated with the exact deployed assets because their
 * binding responses can omit Content-Length, including on HEAD requests.
 */
import mediaSizes from './media-sizes.json' with { type: 'json' };

/**
 * @param {string} value Range header.
 * @param {number} length Representation size.
 * @returns {{start: number, end: number}|null|false} Range, ignored syntax, or unsatisfiable.
 */
function parseRange(value, length) {
  const match = /^bytes=\s*(\d*)-(\d*)\s*$/i.exec(value);
  // Unsupported units, malformed ranges, and multipart requests fall back to full GET.
  if (!match || (!match[1] && !match[2])) return null;
  const total = BigInt(length);
  if (!match[1]) {
    const suffix = BigInt(match[2]);
    if (suffix === 0n || total === 0n) return false;
    return { start: Number(suffix >= total ? 0n : total - suffix), end: length - 1 };
  }
  const start = BigInt(match[1]);
  const requestedEnd = match[2] ? BigInt(match[2]) : null;
  if (requestedEnd !== null && requestedEnd < start) return null;
  if (start >= total) return false;
  const end = requestedEnd === null || requestedEnd >= total ? total - 1n : requestedEnd;
  return { start: Number(start), end: Number(end) };
}

/**
 * @param {string|null} value If-Range validator.
 * @param {Headers} headers Current representation headers.
 * @returns {boolean} Whether a partial response can safely use this representation.
 */
function matchesIfRange(value, headers) {
  if (value === null) return true;
  if (value.startsWith('"')) return value === headers.get('etag');
  if (value.startsWith('W/')) return false;
  const modified = headers.get('last-modified');
  const modifiedTime = Date.parse(modified);
  const responseTime = Date.parse(headers.get('date'));
  // Require an exact HTTP date and evidence that its one-second resolution is strong.
  return (
    value === modified &&
    Number.isFinite(modifiedTime) &&
    Number.isFinite(responseTime) &&
    responseTime - modifiedTime >= 1000
  );
}

/**
 * @param {ReadableStream<Uint8Array>} body Full asset body.
 * @param {number} start First included byte.
 * @param {number} end Last included byte.
 * @returns {ReadableStream<Uint8Array>} Backpressured slice; cancellation reaches Assets.
 */
function sliceBody(body, start, end) {
  const reader = body.getReader();
  let offset = 0;
  return new ReadableStream({
    async pull(controller) {
      while (offset <= end) {
        const { value, done } = await reader.read();
        if (done)
          throw new Error(
            'Course media ended before its advertised range; check the deployed asset.',
          );
        const chunkStart = offset;
        offset += value.byteLength;
        if (offset <= start) continue;
        controller.enqueue(
          value.subarray(
            Math.max(0, start - chunkStart),
            Math.min(value.byteLength, end + 1 - chunkStart),
          ),
        );
        if (offset > end) {
          controller.close();
          await reader.cancel('Requested media range is complete');
        }
        return;
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

/**
 * @param {Request} request Incoming asset request.
 * @param {{ASSETS: {fetch: (request: Request) => Promise<Response>}}} env Asset binding.
 * @param {Record<string, number>} sizes Build-time byte sizes keyed by absolute URL path.
 * @returns {Promise<Response>} Original asset response, single-range 206, or empty 416.
 * HEAD and non-media requests pass through; other HTTP preconditions remain with Assets.
 */
async function fetch(request, env, sizes) {
  const rangeHeader = request.headers.get('range');
  if (
    request.method !== 'GET' ||
    rangeHeader === null ||
    !/\.(?:mp4|m4a)$/i.test(new URL(request.url).pathname)
  ) {
    return env.ASSETS.fetch(request);
  }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete('range');
  requestHeaders.delete('if-range');
  // Byte offsets refer to the unencoded media, never a compressed representation.
  requestHeaders.set('accept-encoding', 'identity');
  const asset = await env.ASSETS.fetch(new Request(request, { headers: requestHeaders }));
  if (asset.status !== 200) return asset;
  const lengthHeader = asset.headers.get('content-length');
  const length =
    lengthHeader === null ? sizes[new URL(request.url).pathname] : Number(lengthHeader);
  const encoding = asset.headers.get('content-encoding');
  if (
    (lengthHeader !== null && !/^\d+$/.test(lengthHeader)) ||
    !Number.isSafeInteger(length) ||
    length < 0 ||
    (encoding && encoding !== 'identity') ||
    !asset.body
  )
    return asset;

  const headers = new Headers(asset.headers);
  headers.set('accept-ranges', 'bytes');
  const range = matchesIfRange(request.headers.get('if-range'), headers)
    ? parseRange(rangeHeader, length)
    : null;
  if (range === null) return new Response(asset.body, { status: 200, headers });
  if (range === false) {
    await asset.body.cancel('Unsatisfiable media range');
    headers.set('content-range', `bytes */${length}`);
    headers.set('content-length', '0');
    return new Response(null, { status: 416, headers });
  }

  const partialLength = range.end - range.start + 1;
  headers.set('content-range', `bytes ${range.start}-${range.end}/${length}`);
  headers.set('content-length', String(partialLength));
  // Workers derives Content-Length from FixedLengthStream, ignoring a hand-set value
  // on ordinary streams. pipeThrough propagates errors/cancellation without a buffer.
  const body = sliceBody(asset.body, range.start, range.end).pipeThrough(
    new globalThis.FixedLengthStream(partialLength),
  );
  return new Response(body, { status: 206, headers });
}

/**
 * @param {Record<string, number>} sizes Exact media sizes generated for this deployment.
 * @returns {{fetch: (request: Request, env: object) => Promise<Response>}} Worker handler.
 * Injection permits boundary tests without substituting production media or buffering files.
 */
export function createWorker(sizes) {
  return { fetch: (request, env) => fetch(request, env, sizes) };
}

export default createWorker(mediaSizes);
