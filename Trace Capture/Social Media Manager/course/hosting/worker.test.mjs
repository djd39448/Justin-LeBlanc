/**
 * Boundary checks for the hosted course media worker using small, chunked byte data.
 * Dependencies: Node test/assert and Web APIs; no media files, provider calls, or libraries.
 * Consumer: node --test course/hosting/worker.test.mjs before deploying the course Worker.
 * The test-only FixedLengthStream substitute enforces Workers' byte-count contract.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import mediaSizes from './media-sizes.json' with { type: 'json' };
import { createWorker } from './worker.mjs';

const worker = createWorker({ '/pilot/lesson-01.mp4': 10, '/productions/02/narration.m4a': 10 });

globalThis.FixedLengthStream = class extends TransformStream {
  constructor(length) {
    let count = 0;
    super({
      transform(chunk, controller) {
        count += chunk.byteLength;
        if (count > length) throw new Error('FixedLengthStream overflow');
        controller.enqueue(chunk);
      },
      flush() {
        if (count !== length) throw new Error('FixedLengthStream underflow');
      },
    });
  }
};

/** @returns {object} An Assets substitute with observable requests and stream cancellation. */
function fixture({
  bytes = Uint8Array.from({ length: 10 }, (_, index) => index),
  status = 200,
  headers = {},
  omitLength = false,
} = {}) {
  const state = { requests: [], pulls: 0, canceled: false };
  const env = {
    ASSETS: {
      async fetch(request) {
        state.requests.push(request);
        const responseHeaders = new Headers({
          'content-type': 'video/mp4',
          'content-length': String(bytes.length),
          etag: '"approved-v1"',
          'last-modified': 'Tue, 01 Dec 2026 12:00:00 GMT',
          date: 'Tue, 01 Dec 2026 12:01:00 GMT',
          ...headers,
        });
        if (omitLength) responseHeaders.delete('content-length');
        let offset = 0;
        const body =
          request.method === 'HEAD' || status === 304
            ? null
            : new ReadableStream({
                pull(controller) {
                  state.pulls++;
                  if (offset >= bytes.length) {
                    controller.close();
                    return;
                  }
                  controller.enqueue(bytes.slice(offset, offset + 3));
                  offset += 3;
                },
                cancel() {
                  state.canceled = true;
                },
              });
        return new Response(body, { status, headers: responseHeaders });
      },
    },
  };
  return { env, state, bytes };
}

/** @returns {Request} An isolated media request with optional HTTP headers and method. */
function request(range, { path = '/pilot/lesson-01.mp4', method = 'GET', headers = {} } = {}) {
  return new Request(`https://course.example${path}`, {
    method,
    headers: { ...(range === null ? {} : { range }), ...headers },
  });
}

for (const [range, start, end] of [
  ['bytes=0-1', 0, 1],
  ['bytes=3-7', 3, 7],
  ['bytes=9-9', 9, 9],
  ['bytes=7-', 7, 9],
  ['bytes=-4', 6, 9],
  ['bytes=-50', 0, 9],
  ['bytes=0-999', 0, 9],
  ['bytes=0-999999999999999999999', 0, 9],
  ['bytes=-999999999999999999999', 0, 9],
]) {
  test(`${range} returns the exact binary slice and 206 headers`, async () => {
    const { env, bytes, state } = fixture();
    const response = await worker.fetch(request(range), env);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), `bytes ${start}-${end}/10`);
    assert.equal(response.headers.get('content-length'), String(end - start + 1));
    assert.equal(response.headers.get('accept-ranges'), 'bytes');
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    assert.equal(response.headers.get('etag'), '"approved-v1"');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(start, end + 1));
    assert.equal(state.requests[0].headers.has('range'), false);
    assert.equal(state.requests[0].headers.get('accept-encoding'), 'identity');
  });
}

for (const range of ['bytes=10-', 'bytes=500-700', 'bytes=-0', 'bytes=999999999999999999999-']) {
  test(`${range} returns an empty 416 with the full asset size`, async () => {
    const { env, state } = fixture();
    const response = await worker.fetch(request(range), env);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('content-range'), 'bytes */10');
    assert.equal(response.headers.get('content-length'), '0');
    assert.equal(response.headers.get('accept-ranges'), 'bytes');
    assert.equal(await response.text(), '');
    assert.equal(state.canceled, true);
  });
}

for (const range of ['bytes=4-2', 'bytes=0-1,8-9', 'items=0-1', 'bytes=-', 'bytes=cat-dog']) {
  test(`${range} safely falls back to the complete representation`, async () => {
    const { env, bytes } = fixture();
    const response = await worker.fetch(request(range), env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-range'), null);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  });
}

for (const [validator, status] of [
  ['"approved-v1"', 206],
  ['"old-version"', 200],
  ['W/"approved-v1"', 200],
  ['Tue, 01 Dec 2026 12:00:00 GMT', 206],
  ['Tue, 01 Dec 2026 13:00:00 GMT', 200],
  ['not-a-date', 200],
]) {
  test(`If-Range ${validator} produces ${status}`, async () => {
    const { env, bytes, state } = fixture();
    const response = await worker.fetch(
      request('bytes=0-1', { headers: { 'if-range': validator } }),
      env,
    );
    assert.equal(response.status, status);
    assert.deepEqual(
      new Uint8Array(await response.arrayBuffer()),
      status === 206 ? bytes.slice(0, 2) : bytes,
    );
    assert.equal(state.requests[0].headers.has('if-range'), false);
  });
}

test('a weak date validator falls back to full bytes, even when text matches', async () => {
  const date = 'Tue, 01 Dec 2026 12:00:00 GMT';
  const { env } = fixture({ headers: { date } });
  const response = await worker.fetch(request('bytes=0-1', { headers: { 'if-range': date } }), env);
  assert.equal(response.status, 200);
  await response.arrayBuffer();
});

test('If-Range mismatch takes precedence over an unsatisfiable range', async () => {
  const { env, bytes } = fixture();
  const response = await worker.fetch(
    request('bytes=99-', { headers: { 'if-range': '"old"' } }),
    env,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test('HEAD passes through unchanged and includes full-file metadata with no body', async () => {
  const { env, state } = fixture();
  const incoming = request('bytes=0-1', { method: 'HEAD' });
  const response = await worker.fetch(incoming, env);
  assert.equal(state.requests[0], incoming);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-length'), '10');
  assert.equal(response.headers.get('content-range'), null);
  assert.equal(await response.text(), '');
  assert.equal(state.pulls, 0);
});

test('ordinary GET and caption requests pass through unchanged', async () => {
  for (const incoming of [request(null), request('bytes=0-1', { path: '/pilot/captions.vtt' })]) {
    const { env, state, bytes } = fixture({ headers: { 'content-type': 'text/vtt' } });
    const response = await worker.fetch(incoming, env);
    assert.equal(state.requests[0], incoming);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/vtt');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  }
});

test('M4A ranges keep the original audio MIME type', async () => {
  const { env } = fixture({ headers: { 'content-type': 'audio/mp4' } });
  const response = await worker.fetch(
    request('bytes=0-1', { path: '/productions/02/narration.m4a' }),
    env,
  );
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-type'), 'audio/mp4');
  assert.equal((await response.arrayBuffer()).byteLength, 2);
});

test('Assets status and cache preconditions take precedence over ranges', async () => {
  for (const status of [304, 404]) {
    const { env, state } = fixture({ status });
    const response = await worker.fetch(
      request('bytes=0-1', { headers: { 'if-none-match': '"approved-v1"' } }),
      env,
    );
    assert.equal(response.status, status);
    assert.equal(response.headers.get('content-range'), null);
    assert.equal(state.requests[0].headers.get('if-none-match'), '"approved-v1"');
    await response.arrayBuffer();
  }
});

test('unknown asset lengths or unexpectedly encoded assets are returned whole', async () => {
  for (const options of [{ omitLength: true }, { headers: { 'content-encoding': 'gzip' } }]) {
    const { env, bytes } = fixture(options);
    const response = await worker.fetch(request('bytes=0-1', { path: '/unknown.mp4' }), env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-range'), null);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  }
});

test('the bundled production manifest contains all 20 media sizes', () => {
  assert.equal(Object.keys(mediaSizes).length, 20);
  for (let number = 1; number <= 10; number++) {
    const id = String(number).padStart(2, '0');
    const directory = id === '01' ? '/pilot' : `/productions/${id}`;
    for (const name of [`lesson-${id}.mp4`, 'narration.m4a']) {
      const size = mediaSizes[`${directory}/${name}`];
      assert.ok(Number.isSafeInteger(size) && size > 0);
    }
  }
});

test('missing binding Content-Length uses bundled sizes for video and audio ranges', async () => {
  for (const path of ['/pilot/lesson-01.mp4', '/productions/02/narration.m4a']) {
    const { env, bytes, state } = fixture({ omitLength: true });
    const response = await worker.fetch(request('bytes=0-1', { path }), env);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), 'bytes 0-1/10');
    assert.equal(response.headers.get('content-length'), '2');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(0, 2));
    assert.equal(state.requests.length, 1);
  }
});

test('unsafe or missing manifest sizes cannot generate incorrect partial responses', async () => {
  for (const size of [undefined, -1, NaN, Number.MAX_SAFE_INTEGER + 1, '10']) {
    const { env, bytes } = fixture({ omitLength: true });
    const candidate = createWorker({ '/pilot/lesson-01.mp4': size });
    const response = await candidate.fetch(request('bytes=0-1'), env);
    assert.equal(response.status, 200);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  }
});

test('a short range cancels its source without reading the entire asset', async () => {
  const { env, state } = fixture({ bytes: new Uint8Array(3000) });
  const response = await worker.fetch(request('bytes=0-1'), env);
  await response.arrayBuffer();
  assert.equal(state.canceled, true);
  assert.ok(state.pulls < 5);
});

test('an unexpectedly truncated asset errors rather than silently returning short bytes', async () => {
  const { env } = fixture({ headers: { 'content-length': '50' } });
  const response = await worker.fetch(request('bytes=5-30'), env);
  await assert.rejects(response.arrayBuffer(), /ended before its advertised range/);
});
