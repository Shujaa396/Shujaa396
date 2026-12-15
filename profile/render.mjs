import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const dir=path.dirname(new URL(import.meta.url).pathname);
const cfg=JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8'));
const out=path.join(dir,'cards');
await fs.mkdir(out,{recursive:true});

let d;
try { d=JSON.parse(await fs.readFile(path.join(dir,'data/github.json'),'utf8')); }
catch {
  d={sample:true,contributions:428,currentStreak:4,longestStreak:18,longestStart:'2026-03-01',longestEnd:'2026-03-18',pullRequests:12,issues:7,stars:24,repos:22,
    calendar:Array.from({length:364},(_,i)=>({date:new Date(Date.now()-(363-i)*86400000).toISOString().slice(0,10),contributionCount:i%9===0?0:(i*7)%5})),
    languages:[{name:'TypeScript',percent:38},{name:'JavaScript',percent:29},{name:'Python',percent:18},{name:'CSS',percent:9},{name:'Other',percent:6}]};
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const txt=(x,y,s,cls='body',extra='')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" '+extra+'>'+esc(s)+'</text>';
const base=c=>'<style>.bg{fill:'+c.bg+'}.bd{fill:none;stroke:'+c.border+';stroke-width:2}.title{font:700 34px ui-monospace,monospace;fill:'+c.text+'}.body{font:500 18px ui-monospace,monospace;fill:'+c.text+'}.small{font:500 13px ui-monospace,monospace;fill:'+c.muted+'}.sq{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite}@keyframes pop{0%,7%{opacity:.15;transform:scale(.7)}18%,80%{opacity:1;transform:scale(1)}94%,100%{opacity:.15;transform:scale(.7)}}@media(prefers-reduced-motion:reduce){.sq{animation:none;opacity:1;transform:none}}</style>';
const wrap=(w,h,body,c)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+base(c)+'<rect class="bg" width="100%" height="100%" rx="22"/><rect class="bd" x="1" y="1" width="'+(w-2)+'" height="'+(h-2)+'" rx="22"/>'+body+'</svg>';
const shade=(n,c)=>n===0?c.empty:n<2?c.low:n<4?c.mid:n<6?c.high:c.max;

let avatarRects='';
try {
  const r=await fetch(cfg.avatarUrl);
  if(!r.ok) throw new Error('avatar fetch failed');
  const buf=Buffer.from(await r.arrayBuffer());
  const {data:px,info}=await sharp(buf).resize(40,40,{fit:'cover',position:'attention'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const shades=['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10','#65070B','#300306'];
  for(let y=0;y<40;y++) for(let x=0;x<40;x++){
    const i=(y*40+x)*info.channels, lum=px[i]*.299+px[i+1]*.587+px[i+2]*.114;
    const color=shades[Math.min(6,Math.floor((255-lum)/37))];
    avatarRects+='<rect x="'+(x*5.5)+'" y="'+(y*5.5)+'" width="4.7" height="4.7" rx="1" fill="'+color+'"/>';
  }
} catch { avatarRects='<text x="0" y="24" fill="#E1141A">Avatar unavailable</text>'; }

const modes=['light','dark'];
for(const mode of modes){
 const c=cfg.colors[mode], sample=d.sample?txt(1170,35,'SAMPLE DATA','small','text-anchor="end"'):'';
 const header=wrap(1280,400,txt(80,160,cfg.name,'title')+txt(80,215,cfg.role,'body')+txt(80,254,cfg.location,'small')+txt(80,325,'FULL-STACK  /  WEB  /  PRODUCT ENGINEERING','small')+sample,c);
 const about=wrap(1280,330,txt(52,65,'$ git log --graph --oneline','title')+cfg.about.map((s,i)=>txt(70,125+i*48,(i===0?'●':i===1?'│':'├─')+'  '+s,'body')).join(''),c);
 const tiles=cfg.stack.map((s,i)=>{const x=48+(i%8)*150,y=95+Math.floor(i/8)*105;return '<rect class="sq" style="animation-delay:'+(i*70)+'ms" x="'+x+'" y="'+y+'" width="132" height="70" rx="12" fill="'+(i%3===0?c.high:c.low)+'"/>'+txt(x+66,y+42,s,'small','text-anchor="middle"');}).join('');
 const stack=wrap(1280,305,txt(48,55,'TOOLCHAIN / STACK','title')+tiles,c);
 const metrics=[['CONTRIBUTIONS',d.contributions],['PULL REQUESTS',d.pullRequests],['ISSUES',d.issues],['STARS',d.stars],['PUBLIC REPOS',d.repos]];
 const stats=wrap(630,370,txt(32,52,'GITHUB SIGNALS','title')+metrics.map(([label,val],i)=>{const y=95+i*53,w=35+Math.min(430,Math.log10(Number(val||0)+1)*145);return txt(32,y,label,'small')+txt(595,y,String(val),'body','text-anchor="end"')+'<rect class="sq" style="animation-delay:'+(i*130)+'ms" x="32" y="'+(y+10)+'" width="'+w+'" height="11" rx="5" fill="'+c.high+'"/>';}).join('')+(d.sample?txt(32,350,'Sample data','small'):''),c);
 let grid='';for(let i=0;i<100;i++){const x=32+(i%10)*26,y=85+Math.floor(i/10)*25;const sum=d.languages.slice(0,5).reduce((a,b)=>a+b.percent,0);grid+='<rect class="sq" style="animation-delay:'+(i*9)+'ms" x="'+x+'" y="'+y+'" width="20" height="19" rx="4" fill="'+(i<Math.round(sum)?c.high:c.empty)+'"/>';}
 const langLabels=d.languages.slice(0,5).map((l,i)=>txt(320,104+i*47,l.name+'  '+l.percent+'%','body')).join('');
 const langs=wrap(630,370,txt(32,52,'LANGUAGE MIX','title')+grid+langLabels+(d.sample?txt(320,335,'Sample data','small'):''),c);
 const days=d.calendar.slice(-364);let cells='';days.forEach((day,i)=>{const x=35+(i%52)*10.1,y=90+Math.floor(i/52)*29;cells+='<rect x="'+x+'" y="'+y+'" width="8" height="22" rx="2" fill="'+shade(day.contributionCount,c)+'"/>';});
 const streak=wrap(1280,260,txt(42,55,'CONTRIBUTION YEAR','title')+cells+txt(630,125,'Total contributions: '+d.contributions,'body')+txt(630,170,'Current streak: '+d.currentStreak+' days','body')+txt(630,215,'Longest streak: '+d.longestStreak+' days','body'),c);
 const projectHead=txt(42,53,'SELECTED PROJECTS','title');
 const projects=cfg.projects.map((p,i)=>{const x=40+(i%2)*610,y=78+Math.floor(i/2)*155;return '<rect x="'+x+'" y="'+y+'" width="570" height="130" rx="15" fill="'+c.bg+'" stroke="'+c.border+'" stroke-width="2"/>'+txt(x+20,y+37,p.name,'body')+txt(x+20,y+72,p.description,'small')+txt(x+20,y+105,p.language+'  /  '+p.tags.join(' · '),'small');}).join('');
 const proj=wrap(1280,405,projectHead+projects,c);
 const linkItems=[['GitHub',cfg.github],['Portfolio',cfg.portfolio],['LinkedIn',cfg.linkedin],['Instagram',cfg.instagram]];
 const linkSvg=wrap(1280,145,linkItems.map((it,i)=>{const x=38+i*305;return '<rect x="'+x+'" y="28" width="275" height="88" rx="15" fill="'+c.bg+'" stroke="'+c.border+'" stroke-width="2"/>'+txt(x+137,80,it[0],'body','text-anchor="middle"');}).join(''),c);
 const footer=wrap(1280,155,txt(42,52,'$ git push origin main','body')+Array.from({length:36},(_,i)=>'<rect x="'+(42+i*32)+'" y="77" width="24" height="18" rx="4" fill="'+(i<34?c.high:c.empty)+'"/>').join('')+txt(42,128,'Everything up-to-date','small'),c);
 const cards={header,about,stack,stats,languages:langs,streak,projects:proj,links:linkSvg,footer};
 for(const [name,content] of Object.entries(cards)) await fs.writeFile(path.join(out,name+'-'+mode+'.svg'),content);
}
const pic=n=>'<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/'+n+'-dark.svg"><img alt="'+n+' card" src="profile/cards/'+n+'-light.svg" width="100%"></picture>';
const half=n=>'<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/'+n+'-dark.svg"><img alt="'+n+' card" src="profile/cards/'+n+'-light.svg" width="49%"></picture>';
const readme='<!-- Generated by profile/render.mjs. Edit profile/config.json to customize. -->\n\n'+
'<div align="center">\\n<img src="https://github.com/'+cfg.username+'.png" width="170" alt="Shujaa profile photo" />\\n<h1>Syed Shujaa Hussain</h1>\\n<p><strong>Full-stack Developer | React • Node.js • Python • Firebase</strong></p>\\n<p><a href="'+cfg.portfolio+'">🌐 Visit My Portfolio</a> &nbsp;·&nbsp; <a href="'+cfg.github+'">GitHub</a> &nbsp;·&nbsp; <a href="'+cfg.linkedin+'">LinkedIn</a> &nbsp;·&nbsp; <a href="mailto:'+cfg.email+'">Email Me</a></p>\\n</div>\n\n'+pic('header')+'\n\n'+pic('about')+'\n\n'+
'## Skills & Technologies\\n\\n'+cfg.stack.map(s=>'`'+esc(s)+'`').join('  ')+'\n\n'+pic('stack')+'\n\n'+half('stats')+' '+half('languages')+'\n\n'+pic('streak')+'\n\n'+pic('projects')+'\n\n'+
cfg.projects.map(p=>'[ '+esc(p.name)+' ](https://github.com/'+cfg.username+'/'+p.repo+')').join('  ·  ')+'\n\n## Connect With Me\\n\\n- [Portfolio]('+cfg.portfolio+')\\n- [GitHub]('+cfg.github+')\\n- [LinkedIn]('+cfg.linkedin+')\\n- [Email](mailto:'+cfg.email+')\n\n'+pic('footer')+'\n';
await fs.writeFile(path.join(dir,'..','README.md'),readme);
console.log('Generated light/dark SVG cards and README.md');
