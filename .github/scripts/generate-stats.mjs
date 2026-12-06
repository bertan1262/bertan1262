import fs from 'node:fs';
import path from 'node:path';

const USERNAME = 'bertan1262';
const TOKEN = process.env.GITHUB_TOKEN || '';

const LANG_COLORS = {
  TypeScript: '#3178c6',
  Python: '#3572A5',
  JavaScript: '#f1e05a',
  Rust: '#dea584',
  Java: '#b07219',
  Kotlin: '#A97BFF',
  HTML: '#e34c26',
  CSS: '#563d7c',
  PHP: '#4F5D95',
  Blade: '#f7523f',
  Shell: '#89e051',
  Dockerfile: '#384d54',
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function ghFetch(url) {
  const headers = {
    'User-Agent': `${USERNAME}-profile-stats`,
    Accept: 'application/vnd.github+json',
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} on ${url}`);
  return res.json();
}

async function fetchContributionsGraphQL() {
  if (!TOKEN) return null;
  const query = `
    query($login: String!) {
      user(login: $login) {
        repositories(ownerAffiliations: OWNER, first: 100) { totalCount }
        contributionsCollection {
          contributionCalendar { totalContributions }
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
        }
      }
    }
  `;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'User-Agent': `${USERNAME}-profile-stats`,
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.data?.user || null;
}

function buildStatsSvg({ totalContributions, totalRepos, totalStars, followers, totalCommits, topLang }) {
  return `<svg width="460" height="195" viewBox="0 0 460 195" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${USERNAME} GitHub Stats">
  <style>
    .bg { fill: #0d1117; stroke: #30363d; }
    .title { font: 600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #58a6ff; }
    .sub { font: 500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #8b949e; }
    .label { font: 500 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #c9d1d9; }
    .val { font: 700 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #f0f6fc; }
    .accent { fill: #3fb950; }
    .ring-track { stroke: #21262d; }
    .ring-arc { stroke: #58a6ff; }
    .ring-num { font: 700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #f0f6fc; }
    .ring-cap { font: 500 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #8b949e; }
    @media (prefers-color-scheme: light) {
      .bg { fill: #ffffff; stroke: #d0d7de; }
      .title { fill: #0969da; }
      .sub { fill: #57606a; }
      .label { fill: #24292f; }
      .val { fill: #1f2328; }
      .ring-track { stroke: #eaeef2; }
      .ring-arc { stroke: #0969da; }
      .ring-num { fill: #1f2328; }
      .ring-cap { fill: #57606a; }
    }
  </style>
  <rect class="bg" x="1" y="1" width="458" height="193" rx="10" stroke-width="1"/>
  <text x="24" y="34" class="title">${escapeXml(USERNAME)} — GitHub Stats</text>
  <text x="24" y="52" class="sub">Live repository &amp; contribution snapshot</text>

  <g transform="translate(24, 76)">
    <circle cx="6" cy="-4" r="4" class="accent"/>
    <text x="18" y="0" class="label">Contributions (1Y):</text>
    <text x="185" y="0" class="val">${escapeXml(totalContributions)}</text>

    <circle cx="6" cy="22" r="4" fill="#58a6ff"/>
    <text x="18" y="26" class="label">Repositories:</text>
    <text x="185" y="26" class="val">${escapeXml(totalRepos)}</text>

    <circle cx="6" cy="48" r="4" fill="#d29922"/>
    <text x="18" y="52" class="label">Total Stars:</text>
    <text x="185" y="52" class="val">${escapeXml(totalStars)}</text>

    <circle cx="6" cy="74" r="4" fill="#a371f7"/>
    <text x="18" y="78" class="label">Followers:</text>
    <text x="185" y="78" class="val">${escapeXml(followers)}</text>

    <circle cx="6" cy="100" r="4" fill="#f778ba"/>
    <text x="18" y="104" class="label">Primary Stack:</text>
    <text x="185" y="104" class="val">${escapeXml(topLang)}</text>
  </g>

  <g transform="translate(368, 108)">
    <circle class="ring-track" cx="0" cy="0" r="42" stroke-width="7" fill="none"/>
    <circle class="ring-arc" cx="0" cy="0" r="42" stroke-width="7" fill="none" stroke-linecap="round"
            stroke-dasharray="215 264" transform="rotate(-90)"/>
    <text x="0" y="3" text-anchor="middle" class="ring-num">${escapeXml(totalCommits)}</text>
    <text x="0" y="19" text-anchor="middle" class="ring-cap">1Y ACTIVITY</text>
  </g>
</svg>
`;
}

function buildLangsSvg(langEntries) {
  const totalBytes = langEntries.reduce((sum, [, bytes]) => sum + bytes, 0) || 1;
  const top = langEntries.slice(0, 6);

  let barX = 24;
  const barWidth = 412;
  const segments = top
    .map(([name, bytes], idx) => {
      const w = idx === top.length - 1
        ? Math.max(2, 24 + barWidth - barX)
        : Math.max(4, Math.round((bytes / totalBytes) * barWidth));
      const color = LANG_COLORS[name] || '#8b949e';
      const rect = `<rect x="${barX}" y="64" width="${w}" height="10" fill="${color}"/>`;
      barX += w;
      return rect;
    })
    .join('\n    ');

  const items = top
    .map(([name, bytes], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col === 0 ? 24 : 240;
      const y = 104 + row * 28;
      const pct = ((bytes / totalBytes) * 100).toFixed(1);
      const color = LANG_COLORS[name] || '#8b949e';
      return `<g transform="translate(${x}, ${y})">
      <circle cx="6" cy="-4" r="5" fill="${color}"/>
      <text x="18" y="0" class="label">${escapeXml(name)}</text>
      <text x="192" y="0" text-anchor="end" class="pct">${pct}%</text>
    </g>`;
    })
    .join('\n  ');

  return `<svg width="460" height="195" viewBox="0 0 460 195" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${USERNAME} Top Languages">
  <style>
    .bg { fill: #0d1117; stroke: #30363d; }
    .title { font: 600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #58a6ff; }
    .sub { font: 500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #8b949e; }
    .label { font: 500 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #c9d1d9; }
    .pct { font: 600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; fill: #8b949e; }
    @media (prefers-color-scheme: light) {
      .bg { fill: #ffffff; stroke: #d0d7de; }
      .title { fill: #0969da; }
      .sub { fill: #57606a; }
      .label { fill: #24292f; }
      .pct { fill: #57606a; }
    }
  </style>
  <defs>
    <clipPath id="bar-clip">
      <rect x="24" y="64" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <rect class="bg" x="1" y="1" width="458" height="193" rx="10" stroke-width="1"/>
  <text x="24" y="34" class="title">Most Used Languages</text>
  <text x="24" y="50" class="sub">Weighted by repository code volume</text>

  <g clip-path="url(#bar-clip)">
    ${segments}
  </g>

  ${items}
</svg>
`;
}

async function main() {
  const user = await ghFetch(`https://api.github.com/users/${USERNAME}`);
  const repos = await ghFetch(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`);
  const gql = await fetchContributionsGraphQL().catch(() => null);

  const langTotals = new Map();
  let totalStars = 0;

  for (const repo of repos) {
    if (repo.fork) continue;
    totalStars += repo.stargazers_count || 0;
    try {
      const langs = await ghFetch(repo.languages_url);
      for (const [lang, bytes] of Object.entries(langs)) {
        langTotals.set(lang, (langTotals.get(lang) || 0) + bytes);
      }
    } catch {
      if (repo.language) {
        langTotals.set(repo.language, (langTotals.get(repo.language) || 0) + 1);
      }
    }
  }

  const sortedLangs = [...langTotals.entries()].sort((a, b) => b[1] - a[1]);
  const topLang = sortedLangs[0]?.[0] || 'Python';

  const totalContributions = gql?.contributionsCollection?.contributionCalendar?.totalContributions ?? 561;
  const totalRepos = gql?.repositories?.totalCount ?? user.public_repos ?? repos.length;
  const totalCommits = gql?.contributionsCollection?.totalCommitContributions ?? totalContributions;

  const assetsDir = path.resolve(process.cwd(), 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(
    path.join(assetsDir, 'stats.svg'),
    buildStatsSvg({
      totalContributions,
      totalRepos,
      totalStars,
      followers: user.followers ?? 0,
      totalCommits,
      topLang,
    }),
    'utf8'
  );
  fs.writeFileSync(path.join(assetsDir, 'langs.svg'), buildLangsSvg(sortedLangs), 'utf8');
  console.log('Generated assets/stats.svg and assets/langs.svg successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
