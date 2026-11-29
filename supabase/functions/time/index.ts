// Edge Function `time`: returns the server's current UTC time in milliseconds.
// Apps call it on start / when back online and store offsetMs = serverNowMs - deviceNowMs (CONTRACTS: Rotating code).
// Public on purpose (verify_jwt = false): it reads no data and needs to work before sign-in.
//
// GET  /functions/v1/time  ->  200 {"now": 1764400000000}
// Header `Cache-Control: no-store` so no proxy serves a stale time.

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Max-Age': '86400',
};

Deno.serve((req: Request): Response => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', Allow: 'GET, POST, OPTIONS' },
    });
  }
  return new Response(JSON.stringify({ now: Date.now() }), {
    status: 200,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
});
