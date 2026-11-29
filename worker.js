// CRICVOICE ESPN bridge — Cloudflare Worker
// No API key is required for ESPN's public, undocumented endpoints.
// ESPN may change or restrict these endpoints without notice.
const ESPN_HEADER = "https://site.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=in&tz=Asia/Calcutta";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "public, max-age=15"
  };
}
function json(data, status=200, origin="*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8" }
  });
}
async function fetchJson(url) {
  const r = await fetch(url, {
    headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0 CRICVOICE/1.0" }
  });
  if (!r.ok) throw new Error(`ESPN returned HTTP ${r.status}`);
  return await r.json();
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "*";
    if (request.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
    if (request.method !== "GET") return json({ error: "GET only" }, 405, origin);

    try {
      if (url.pathname === "/" || url.pathname === "/health") {
        return json({ ok: true, service: "CRICVOICE ESPN bridge", source: "ESPN public cricket feed" }, 200, origin);
      }
      if (url.pathname === "/matches") {
        const data = await fetchJson(ESPN_HEADER);
        return json(data, 200, origin);
      }
      if (url.pathname === "/summary") {
        const league = url.searchParams.get("league");
        const event = url.searchParams.get("event");
        if (!league || !event || !/^\d+$/.test(league) || !/^\d+$/.test(event))
          return json({ error: "Valid numeric league and event are required" }, 400, origin);
        const endpoint = `https://site.web.api.espn.com/apis/site/v2/sports/cricket/${league}/summary?contentorigin=espn&event=${event}&lang=en&region=in`;
        return json(await fetchJson(endpoint), 200, origin);
      }
      if (url.pathname === "/standings") {
        const league = url.searchParams.get("league");
        if (!league || !/^\d+$/.test(league))
          return json({ error: "Valid numeric league is required" }, 400, origin);
        const endpoint = `https://site.api.espn.com/apis/site/v2/sports/cricket/${league}/scoreboard`;
        return json(await fetchJson(endpoint), 200, origin);
      }
      return json({ error: "Not found" }, 404, origin);
    } catch (e) {
      return json({ error: "Upstream ESPN feed unavailable", detail: String(e.message || e) }, 502, origin);
    }
  }
};
