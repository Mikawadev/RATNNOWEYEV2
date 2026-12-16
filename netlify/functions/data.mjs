import { getStore } from "@netlify/blobs";

const STATES = ["normal", "perturbe", "retard", "devie", "aucune"];
const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v ?? "").trim().slice(0, n);

export default async (req) => {
  const store = getStore("ratn");
  const cur = (await store.get("data", { type: "json" })) || {};
  if (req.method === "GET") return json(cur);
  if (req.method !== "POST") return new Response("", { status: 405 });

  let b;
  try { b = await req.json(); } catch { return json({ error: "bad" }, 400); }
  const code = (typeof Netlify !== "undefined" && Netlify.env.get("RATN_CODE")) || "2830";
  if (b.code !== code) return json({ error: "forbidden" }, 403);
  if (b.check) return json({ ok: true });

  const v = b.value || {};
  if (b.part === "status") {
    const lines = {};
    for (const [n, s] of Object.entries(v.lines || {}).slice(0, 20)) lines[str(n, 6)] = STATES.includes(s) ? s : "normal";
    // La date et l'heure sont fixées par le serveur au moment de la publication
    cur.status = { lines, message: str(v.message, 300), updatedAt: new Date().toISOString() };
  } else if (b.part === "lines") {
    if (!Array.isArray(b.value)) return json({ error: "bad" }, 400);
    cur.lines = b.value.slice(0, 20).map((l) => ({
      n: str(l.n, 6),
      color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : "#888888",
      title: str(l.title, 80),
      stops: (Array.isArray(l.stops) ? l.stops : []).slice(0, 60).map((s) => str(s, 60)).filter(Boolean),
    })).filter((l) => l.n);
  } else if (b.part === "tariffs") {
    cur.tariffs = {
      validity: str(v.validity, 80),
      sections: (Array.isArray(v.sections) ? v.sections : []).slice(0, 10).map((s) => ({
        title: str(s.title, 60),
        rows: (Array.isArray(s.rows) ? s.rows : []).slice(0, 40).map((r) => ({
          label: str(r.label, 80), sub: str(r.sub, 80), price: str(r.price, 30),
        })),
      })),
    };
  } else return json({ error: "bad" }, 400);

  await store.setJSON("data", cur);
  return json({ ok: true, data: cur });
};

export const config = { path: "/api/data" };
