// True only when the request carries `Authorization: Bearer <token>` matching the configured token.
// No token configured → always false (fail closed).
export async function isAuthorized(req: Request, token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const given = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? "";
  // compare fixed-length digests byte by byte so the time taken doesn't reveal how much of the token matched
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, token].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
