export const host = "https://d2fx6o52qv8n2b.cloudfront.net/v1/";
export const sleep = (n: number) => new Promise((r) => setTimeout(r, n));
export async function request(
  db: D1Database,
  tenant: string,
  key: string,
  path: string,
  body?: unknown,
  id?: string,
  bg = false,
  trace?: (event: string) => void,
  drop = false,
) {
  if (body && !id) throw Error("missing key");
  for (let i = 0; i < 4; i++) {
    const now = Date.now();
    const [, quota] = await db.batch([
      db
        .prepare("DELETE FROM limits WHERE tenant=? AND stamp<=?")
        .bind(tenant, now - 60000),
      db
        .prepare(
          "INSERT INTO limits SELECT ?,? WHERE (SELECT COUNT(*) FROM limits WHERE tenant=?) < ?",
        )
        .bind(tenant, now, tenant, bg ? 20 : 30),
    ]);
    if (!quota.meta.changes) throw Error("quota");
    let response: Response | undefined;
    try {
      response = await fetch(host + path, {
        method: body ? "POST" : "GET",
        redirect: "manual",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          ...(id ? { "Idempotency-Key": id } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) {
        const data: any = await response.json();
        if (drop && i === 0 && body) {
          trace?.("Test · successful response discarded");
          response = undefined;
        } else return data;
      }
    } catch (err) {
      trace?.(err instanceof Error ? err.name : "Network");
      response = undefined;
    }
    if (response && response.status < 500 && response.status !== 429)
      throw Error("rejected " + response.status);
    trace?.(
      "Retry · " +
        (response?.status || "lost response") +
        (id ? " · same key" : ""),
    );
    const delay =
      response?.status === 429
        ? 1000 * Number(response.headers.get("Retry-After") || 60)
        : 250 * 2 ** i + Math.random() * 150;
    if (delay > 5000 || i === 3) break;
    await sleep(delay);
  }
  throw Error("unavailable");
}
