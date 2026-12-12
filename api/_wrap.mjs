// Adapt Netlify-style handlers to Vercel Node functions.
export function wrap(handler) {
  return async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const event = {
      httpMethod: req.method,
      headers: req.headers,
      body: Buffer.concat(chunks).toString('utf8'),
      isBase64Encoded: false,
    };
    const out = await handler(event);
    res.statusCode = out.statusCode;
    for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v);
    res.end(out.body ?? '');
  };
}
