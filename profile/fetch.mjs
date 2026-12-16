// Reads public GitHub data for the profile and saves it to profile/data/github.json.
//
//   GITHUB_TOKEN=... node profile/fetch.mjs
//
// Without a token it prints a message and exits with code 0, and render.mjs
// falls back to labelled sample data.
//
// What is counted (the same whichever token is used):
//   calendar      contribution calendar of the last year, as GitHub shows it on the profile
//   commits       commit contributions to public repositories, all contribution years
//   pullRequests  public pull requests authored (search: author:<login> is:pr is:public)
//   issues        public issues authored (search: author:<login> is:issue is:public)
//   stars         stars on public repositories you own
//   repos         public repositories you own
//   followers     follower count
//   languages     bytes per language across public, non-fork repositories you own
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const login = config.username;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('fetch: GITHUB_TOKEN is not set, skipping. render.mjs will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL HTTP ${res.status} ${res.statusText}`);
  const body = await res.json();
  if (body.errors?.length) throw new Error(`GitHub GraphQL: ${body.errors.map((e) => e.message).join('; ')}`);
  return body.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// 1) Profile, calendar and owned public repositories (paged).
const PROFILE = `
query($login: String!, $after: String) {
  user(login: $login) {
    login
    createdAt
    followers { totalCount }
    contributionsCollection {
      contributionYears
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        isFork
        stargazerCount
        languages(first: 25, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

let after = null;
let user = null;
const repos = [];
do {
  const data = await gql(PROFILE, { login, after });
  if (!data.user) throw new Error(`GitHub user "${login}" not found`);
  user ??= data.user;
  repos.push(...data.user.repositories.nodes);
  const page = data.user.repositories.pageInfo;
  after = page.hasNextPage ? page.endCursor : null;
} while (after);

// 2) Public commit contributions, one request per contribution year.
const YEAR = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
    }
  }
}`;

let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const data = await gql(YEAR, { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  for (const r of data.user.contributionsCollection.commitContributionsByRepository) {
    if (!r.repository.isPrivate) commits += r.contributions.totalCount;
  }
}

// 3) Public pull requests and issues authored, anywhere on GitHub.
const COUNTS = `
query($prs: String!, $issues: String!) {
  prs: search(query: $prs, type: ISSUE, first: 1) { issueCount }
  issues: search(query: $issues, type: ISSUE, first: 1) { issueCount }
}`;
const counts = await gql(COUNTS, {
  prs: `author:${login} is:pr is:public`,
  issues: `author:${login} is:issue is:public`,
});

const languages = new Map();
for (const repo of repos) {
  if (repo.isFork) continue;
  for (const e of repo.languages.edges) {
    const prev = languages.get(e.node.name) ?? { name: e.node.name, size: 0, color: e.node.color };
    prev.size += e.size;
    languages.set(e.node.name, prev);
  }
}

const days = user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }));

const out = {
  fetchedAt: new Date().toISOString(),
  login: user.login,
  calendar: { total: user.contributionsCollection.contributionCalendar.totalContributions, days },
  totals: {
    commits,
    pullRequests: counts.prs.issueCount,
    issues: counts.issues.issueCount,
    stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  languages: [...languages.values()].sort((a, b) => b.size - a.size),
};

const dir = path.join(here, 'data');
await mkdir(dir, { recursive: true });
const file = path.join(dir, 'github.json');
await writeFile(`${file}.tmp`, JSON.stringify(out, null, 2) + '\n');
await rename(`${file}.tmp`, file);
console.log(
  `fetch: saved ${path.relative(process.cwd(), file)} (${days.length} days, ${out.calendar.total} contributions, ${repos.length} public repos)`,
);
