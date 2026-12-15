import fs from 'node:fs/promises';

const config = JSON.parse(await fs.readFile(new URL('./config.json', import.meta.url), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is missing. The renderer will use clearly labelled sample data.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    pullRequests(first: 1) { totalCount }
    issues(first: 1) { totalCount }
    followers { totalCount }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({query, variables:{login:config.username}})
});
if (!response.ok) throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
const result = await response.json();
if (result.errors?.length) throw new Error(result.errors.map(e=>e.message).join('; '));
const user = result.data?.user;
if (!user) throw new Error(`GitHub user not found: ${config.username}`);

const repos = user.repositories.nodes;
const langMap = new Map();
for (const repo of repos) for (const edge of repo.languages.edges) {
  const old = langMap.get(edge.node.name) || {name:edge.node.name,color:edge.node.color,size:0};
  old.size += edge.size; langMap.set(edge.node.name,old);
}
const languages = [...langMap.values()].sort((a,b)=>b.size-a.size);
const totalBytes = languages.reduce((n,l)=>n+l.size,0);
languages.forEach(l=>l.percent=totalBytes?+(l.size/totalBytes*100).toFixed(1):0);

const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap(w=>w.contributionDays);
let currentStreak=0;
for(let i=days.length-1;i>=0 && days[i].contributionCount>0;i--) currentStreak++;
let longestStreak=0, run=0, runStart=null, longestStart=null, longestEnd=null;
for(const day of days){
  if(day.contributionCount>0){
    if(run===0) runStart=day.date;
    run++;
    if(run>longestStreak){longestStreak=run;longestStart=runStart;longestEnd=day.date;}
  } else run=0;
}
const data={
  sample:false,fetchedAt:new Date().toISOString(),
  contributions:calendar.totalContributions,calendar:days,
  currentStreak,longestStreak,longestStart,longestEnd,
  pullRequests:user.pullRequests.totalCount,issues:user.issues.totalCount,
  stars:repos.reduce((n,r)=>n+r.stargazerCount,0),
  repos:user.repositories.totalCount,followers:user.followers.totalCount,languages
};
await fs.mkdir(new URL('./data/',import.meta.url),{recursive:true});
await fs.writeFile(new URL('./data/github.json',import.meta.url),JSON.stringify(data,null,2));
console.log('Fetched live public GitHub profile data.');
