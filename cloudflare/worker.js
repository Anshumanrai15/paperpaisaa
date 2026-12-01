// PaperPaisaa update timer: a free Cloudflare Worker with Cron Triggers.
// GitHub often delays or skips its own scheduled runs, so this Worker starts the
// "Update data and publish site" workflow every hour after market close. The workflow
// checks NSE first and only rebuilds when the site is missing the latest prices.
//
// Settings (Cloudflare dashboard -> Worker -> Settings -> Variables and Secrets):
//   GITHUB_TOKEN  (Secret)  fine-grained token: this repo only, Actions = Read and write
//   REPO          (Text)    Anshumanrai15/paperpaisaa
// Cron Triggers are in UTC (see wrangler.toml):
//   50 12-23 * * MON-FRI   -> 18:20 to 05:20 IST
//   50 0-4 * * TUE-SAT     -> 06:20 to 10:20 IST the next morning

const WORKFLOW = 'publish.yml';

async function startUpdate(env) {
  const repo = env.REPO || 'Anshumanrai15/paperpaisaa';
  if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN secret is not set');
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'paperpaisaa-update-timer',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ref: env.REF || 'main', inputs: { only_if_stale: 'true' } }),
  });
  // 204 = GitHub accepted the request. Anything else is thrown so it shows as an error in the Worker's logs.
  if (res.status !== 204) throw new Error(`GitHub answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.status;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(startUpdate(env).then(() => console.log('Update check started', event.cron)));
  },
  // Visiting the Worker's URL only shows that it is alive; it never starts anything,
  // so nobody can use the public URL to trigger runs.
  async fetch() {
    return new Response('PaperPaisaa update timer is running. It starts the price update every hour after market close.\n', { headers: { 'content-type': 'text/plain' } });
  },
};
