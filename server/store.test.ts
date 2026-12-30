/**
 * store.test.ts — Tests for packed values, the memory fallback, Supabase key pagination and the Firestore store.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, FIRESTORE_CHUNK_CHARS, getPacked, pack, setPacked, unpack } from './store.ts';

test('pack and unpack round-trip; plain values pass through', () => {
  const value = { a: [1, 2, 3], b: 'teks', c: null };
  const packed = pack(value);
  assert.equal(typeof packed.gz, 'string');
  assert.deepEqual(unpack(packed), value);
  assert.deepEqual(unpack({ plain: true }), { plain: true });
  assert.equal(unpack(null), null);
});

test('packed values in the memory store', async () => {
  const store = createStore({});
  assert.equal(store.provider, 'memory');
  await setPacked(store, 'k', { x: 1 });
  assert.deepEqual(await getPacked(store, 'k'), { x: 1 });
  await store.set('plain', [1]);
  assert.deepEqual(await getPacked(store, 'plain'), [1]);
  assert.equal(await getPacked(store, 'missing'), null);
});

test('Supabase keys returns all 1005 keys in order across two pages', async (t) => {
  const keys = Array.from({ length: 1005 }, (_, i) => `snap:${String(i).padStart(4, '0')}`);
  const ranges: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://store.example');
    assert.equal(url.searchParams.get('key'), 'like.snap:*');
    assert.equal(url.searchParams.get('select'), 'key');
    assert.equal(url.searchParams.get('order'), 'key.asc');
    const range = new Headers(init.headers).get('Range')!;
    ranges.push(range);
    assert.ok(ranges.length <= 2);
    const [start, end] = range.split('-').map(Number);
    return Response.json(keys.slice(start, end + 1).map((key) => ({ key })));
  });
  const store = createStore({ SUPABASE_URL: 'https://store.example', SUPABASE_SECRET_KEY: 'test-only-placeholder' });
  assert.deepEqual(await store.keys('snap:*%_\\'), keys);
  assert.deepEqual(ranges, ['0-999', '1000-1999']);
});

test('Supabase keys returns an empty list after one request', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (_input: string, init: RequestInit) => {
    requests++;
    assert.equal(requests, 1);
    assert.equal(new Headers(init.headers).get('Range'), '0-999');
    return Response.json([]);
  });
  const store = createStore({ SUPABASE_URL: 'https://store.example', SUPABASE_SECRET_KEY: 'test-only-placeholder' });
  assert.deepEqual(await store.keys('missing:'), []);
  assert.equal(requests, 1);
});

test('Firestore store: round-trip, chunked large values, prefix keys and remove', async (t) => {
  const docs = new Map<string, unknown>();
  let tokenCalls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit = {}) => {
    const url = String(input);
    if (url.includes('metadata.google.internal')) {
      tokenCalls++;
      return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }));
    }
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer tok');
    if (url.endsWith(':runQuery')) {
      const q = JSON.parse(String(init.body)).structuredQuery;
      const [lo, hi] = q.where.compositeFilter.filters.map((f: { fieldFilter: { value: { stringValue: string } } }) => f.fieldFilter.value.stringValue);
      const rows = [...docs.entries()]
        .filter(([p]) => p.startsWith('kv/'))
        .map(([, d]) => (d as { fields: { k: { stringValue: string } } }).fields.k.stringValue)
        .filter((k) => k >= lo && k < hi)
        .sort()
        .map((k) => ({ document: { fields: { k: { stringValue: k } } } }));
      return new Response(JSON.stringify(rows.length ? rows : [{ readTime: 'x' }]));
    }
    const path = decodeURIComponent(url.split('/documents/')[1]);
    if (init.method === 'PATCH') {
      docs.set(path, JSON.parse(String(init.body)));
      return new Response('{}');
    }
    if (init.method === 'DELETE') {
      docs.delete(path);
      return new Response('{}');
    }
    const doc = docs.get(path);
    return doc ? new Response(JSON.stringify(doc)) : new Response('{}', { status: 404 });
  });
  const store = createStore({ FIRESTORE_PROJECT: 'video-studio-516307' });
  assert.equal(store.provider, 'firestore');
  assert.equal(store.persistent, true);
  await store.set('snap:2026-12-30', { a: 1 });
  await store.set('idxtrace:BBCA/x', [1, 2]);
  const big = 'é'.repeat(FIRESTORE_CHUNK_CHARS * 2 + 5);
  await store.set('staples:data', { big });
  assert.deepEqual(await store.get('snap:2026-12-30'), { a: 1 });
  assert.deepEqual(await store.get('idxtrace:BBCA/x'), [1, 2]);
  assert.equal(((await store.get('staples:data')) as { big: string }).big, big);
  assert.equal([...docs.keys()].filter((p) => p.startsWith('kvc/')).length, 2);
  assert.equal(await store.get('missing'), null);
  assert.deepEqual(await store.keys('snap:'), ['snap:2026-12-30']);
  assert.deepEqual(await store.keys('idxtrace:'), ['idxtrace:BBCA/x']);
  await store.remove('staples:data');
  assert.equal(await store.get('staples:data'), null);
  assert.equal(docs.size, 2);
  assert.equal(tokenCalls, 1);
  assert.equal(createStore({ FIRESTORE_PROJECT: 'Bad Id!' }).provider, 'memory');
});
