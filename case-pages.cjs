// These pages and the interactive dialogs use the same project records and research sections.
const fs = require('node:fs')
const path = require('node:path')
const {home, casePath, caseURL} = require('./seo.cjs')
const summaries = {
  estagent: {
    topic: 'AI property tours for renters',
    text: 'Estagent connects a floor plan, panoramic photos and an AI guide so renters can check how rooms fit together before booking a visit.'
  },
  sundew: {
    topic: 'AI fraud investigation',
    text: 'Sundew uses an AI decoy to capture payment requests during suspected scam calls. Investigators can check the original request before acting on a lead.'
  },
  greenflow: {
    topic: 'AI building energy management',
    text: 'GreenFlow lets building operators simulate cooling changes in a digital twin and check the effect on occupied rooms before approving a new schedule.'
  },
  meetmate: {
    topic: 'AI meeting assistant',
    text: 'MeetMate helps meeting organisers distinguish suggestions from commitments and confirm who owns each task before sharing the meeting notes.'
  }
}
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;')

function publishCasePages({dist, projects, cover, stage, profile}) {
  const css = fs.readFileSync(path.join(__dirname,'case-page.css'),'utf8')
  projects.forEach((p,i) => {
    const summary = summaries[p.slug]
    if (!summary) throw Error('Add a case introduction for ' + p.slug)
    const next = projects[(i+1) % projects.length]
    const url = caseURL(p.slug)
    const image = new URL(cover(p), home).href
    const headline = p.name + ' — ' + summary.topic
    const title = headline + ' | Quan Hoang'
    const awards = (p.awards || [p]).map(a => a.award)
    const graph = {
      '@context':'https://schema.org', '@type':'Article', '@id':url+'#article',
      url, mainEntityOfPage:url, headline, description:summary.text, image,
      genre:'Product case study', inLanguage:'en',
      author:{
        '@type':'Person', '@id':home+'#person', name:'Hoàng Minh Quân',
        alternateName:['Quan Hoang','Hoang Minh Quan'], url:home,
        sameAs:[profile,'https://github.com/leazua']
      },
      isPartOf:{'@type':'WebSite', '@id':home+'#website', name:'Quan Hoang', url:home},
      about:{'@type':'CreativeWork', name:p.name, award:awards.map(a=>a+' · '+p.event+' '+p.when.slice(-4))},
      citation:p.sections.flatMap(s=>(s.sources || []).map(([,url])=>url))
    }
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#080808">
<title>${escape(title)}</title>
<meta name="description" content="${escape(summary.text)}">
<meta name="author" content="Quan Hoang">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.png" type="image/png" sizes="192x192">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Quan Hoang">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(summary.text)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${escape(image)}">
<meta property="og:image:alt" content="${escape(p.coverAlt)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(graph).replace(/</g,'\\u003c')}</script>
<style>${css}</style>
</head>
<body>
<svg width="0" height="0" aria-hidden="true" style="position:absolute"><symbol id="arrow" viewBox="0 0 24 24"><path d="M4 20 20 4M4 4h16v16" stroke-width="1.9" fill="none"/></symbol></svg>
<header><a href="/" class="brand"><img src="/favicon.png" alt="" width="34" height="34">Quan Hoang</a><a href="/#work">All projects <span aria-hidden="true">↗</span></a></header>
<main>
<article>
<div class="opening">
  <div>
    <p class="micro">Product case study · ${escape(p.when)}</p>
    <h1>${escape(p.name)}</h1>
    <p class="summary">${escape(summary.text)}</p>
    <p class="byline"><a href="/#about" rel="author">Quan Hoang (Hoàng Minh Quân)</a><br>Product Owner · ${escape(p.team)}</p>
    <a class="action" href="/?case=${p.slug}">View project &amp; demo <span aria-hidden="true">↗</span></a>
  </div>
  <figure>
    <img src="/${escape(cover(p))}" alt="${escape(p.coverAlt)}" fetchpriority="high">
    <figcaption><strong>${awards.map(escape).join(' · ')}</strong>${escape(p.event)} ${escape(p.when.slice(-4))}</figcaption>
  </figure>
</div>
<div class="lead"><h2>${escape(p.title)}</h2><p>${escape(p.lead)}</p></div>
<nav aria-label="Case study sections">${p.sections.map((s,j)=>'<a href="#chapter-'+j+'"><span>0'+(j+1)+'</span> '+escape(s.label)+'</a>').join('')}</nav>
${p.sections.map((s,j)=>stage(p,s,j,true)).join('\n')}
</article>
</main>
<footer class="end"><a href="/#work">All projects</a><a href="${casePath(next.slug)}">Next project <strong>${escape(next.name)} →</strong></a></footer>
</body>
</html>\n`
    const dir = path.join(dist,'projects',p.slug)
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,'index.html'),html)
  })
}

module.exports = {publishCasePages}
