const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
if (!base || !key) {
  console.error("FAIL: Supabase URL or publishable key is missing.");
  process.exit(1);
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };
async function request(table, select = "*") {
  return fetch(`${base}/rest/v1/${table}?select=${encodeURIComponent(select)}&limit=1`, { headers });
}
const published = await request("published_works", "work_id,title,category,author,summary,body,cover,published_at");
if (!published.ok) {
  console.error(`FAIL: anon cannot read published_works (HTTP ${published.status}).`);
  console.error((await published.text()).slice(0, 500));
  process.exit(1);
}
const catalogueRows = await published.json();
if (!Array.isArray(catalogueRows) || catalogueRows.length === 0 ||
    !catalogueRows[0].work_id || !catalogueRows[0].title ||
    typeof catalogueRows[0].body !== "string") {
  console.error("FAIL: published_works is reachable but did not return a valid published catalogue record.");
  process.exit(1);
}
console.log("PASS: publishable-key/anon retrieved a valid published work: " + catalogueRows[0].title + ".");
const drafts = await request("works");
if (drafts.ok) {
  console.error("FAIL: publishable-key/anon unexpectedly read public.works (draft manuscripts).");
  process.exit(1);
}
if (![401, 403].includes(drafts.status)) {
  console.error(`FAIL: unexpected response for works: HTTP ${drafts.status}.`);
  console.error((await drafts.text()).slice(0, 500));
  process.exit(1);
}
console.log(`PASS: publishable-key/anon cannot SELECT works (HTTP ${drafts.status}).`);
