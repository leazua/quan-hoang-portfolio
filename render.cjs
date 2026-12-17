const fs = require('node:fs')
const path = require('node:path')
const {createHash}=require('node:crypto')
const projects = require('./projects.json')
const {casePath, metadata, publishDiscoveryFiles} = require('./seo.cjs')
// Run directly for the static website, or import for a self-contained offline copy.
const webBuild = require.main === module
const dist = path.join(__dirname, 'dist')
if (webBuild) fs.mkdirSync(path.join(dist, 'media'), {recursive:true})
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
// Pre-encoded display assets keep the public build dependency-free. The
// single-file edition continues to embed the originals for offline use.
const displayFiles = {
  'quan.jpg':'quan-2048.webp',
  'quan-about.jpg':'quan-about-1440.webp',
  'logo-vnpt.png':'logo-vnpt-640.webp',
  'do-tran-tuan-anh.png':'do-tran-tuan-anh-800.webp',
  'truong-minh-dat.png':'truong-minh-dat-800.webp',
  'nguyen-quoc-hung.png':'nguyen-quoc-hung-800.webp',
  'midnight-ink.png':'midnight-ink-1774.webp'
}
const urls=new Map()
const web = name => {
  if (webBuild && displayFiles[name]) name = displayFiles[name]
  if (urls.has(name)) return urls.get(name)
  const file = path.join(__dirname,'media',name)
  const type = {'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.webm':'video/webm','.mp4':'video/mp4','.woff2':'font/woff2','.svg':'image/svg+xml'}[path.extname(name)]
  if (!type) throw Error('Unsupported media')
  const input = fs.readFileSync(file)
  const bytes = type === 'video/webm' ? require('./video.cjs')(input) : input
  let url
  if (webBuild) {
    fs.writeFileSync(path.join(dist, 'media', name), bytes)
    url='media/'+name+'?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12)
  }else url='data:' + type + ';base64,' + bytes.toString('base64')
  urls.set(name,url)
  return url
}
const arrow = '<svg aria-hidden="true" class="icon"><use href="#arrow"/></svg>'
const closeIcon = '<span aria-hidden="true">×</span><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
const out = (url,name,cl='') => '<a class="'+cl+'" href="'+url+'" target="_blank" rel="noopener noreferrer">'+name+arrow+'</a>'
const profile = 'https://www.linkedin.com/in/quan-hoang-936356334/'
const repoLink = p => p.repo ? out(p.repo,'GitHub','ghost') : ''
const caseLinks = p => [
  p.demo ? out(p.demo,'Live demo','ghost') : '',
  p.deck ? out(p.deck,'View deck','ghost') : '',
  p.proposal ? out(p.proposal,'View proposal','ghost') : '',
  repoLink(p)
].join('')
const coverFile=p=>webBuild && ['estagent','sundew','greenflow'].includes(p.slug)
  ? path.parse(p.cover).name+'-1440.webp' : p.cover
// Display-sized previews keep high-resolution originals available on demand.
function imageSource(display,original=display){
  const full=display===original?'':' data-full="'+web(original)+'"'
  return 'src="'+web(display)+'"'+full
}
function proofImage(p){
  if(p.thumbnail)return imageSource(p.thumbnail,p.photo)
  if(p.cover!==p.photo)return imageSource(p.photo)
  return 'data-cover'+(coverFile(p)===p.photo?'':' data-full="'+web(p.photo)+'"')
}
function projectHeading(p){
  const name = webBuild
    ? '<a href="'+casePath(p.slug)+'" aria-label="Read '+p.name+' case study">'+p.name+'</a>'
    : p.name
  const title = '<h3 id="p-'+p.slug+'">'+name+'</h3>'
  if(!p.deck || p.deckInCaseOnly)return title
  return '<div class="project-heading">'+title+out(p.deck,'View deck','micro deck-link')+'</div>'
}
// Keep the year with the competition name when it wraps.
const competition = p => '<span class="competition">'+p.event+'&nbsp;'+p.when.slice(-4)+'</span>'
const works = projects.map(p=>[
  '<article class="project '+p.slug+'" aria-labelledby="p-'+p.slug+'">',
  '<img loading="lazy" decoding="async" src="'+web(coverFile(p))+'" alt="'+(p.cover===p.photo?p.alt:p.coverAlt || '')+'" class="scene">',
  '<div class="project-info">',
  projectHeading(p),
  '<p>'+p.one+'</p>',
  '<div class="actions"><button type="button" class="pill" data-open="'+p.slug+'" aria-haspopup="dialog" aria-controls="viewer" aria-label="View Project: '+p.name+'">View Project '+arrow+'</button>'+repoLink(p)+'</div></div>',
  '<div class="prize"><strong>'+p.ranking+'</strong>'+competition(p)+'</div></article>'
].join('')).join('\n')
// The iframe stays inert in the project template until the dialog opens.
function driveDemo(p){
  const clips = p.parts || [{url:p.video}]
  const multiple = clips.length>1
  const preview = url => url.replace(/\/view(?:\?.*)?$/, '/preview')
  const title = p.name+' demo'+(multiple?' · Part 1':'')
  return [
    '<section class="recording drive" aria-label="'+p.name+' demo">',
    multiple ? '<div class="parts" role="group" aria-label="Select a video">'+clips.map(({url,duration},i)=>
      '<button type="button" data-part="'+(i+1)+'" data-src="'+preview(url)+'" aria-pressed="'+(i===0)+'">Part '+(i+1)+' <span>'+duration+'</span></button>'
    ).join('')+'</div>' : '',
    '<div class="player"><iframe title="'+title+'" src="'+preview(clips[0].url)+'" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="no-referrer"></iframe></div>',
    '<div class="drive-links">',
    multiple ? '<span>Open in Google Drive</span>'+clips.map(({url},i)=>out(url,'Part '+(i+1))).join('') : out(p.video,'Open in Google Drive'),
    '</div></section>'
  ].join('')
}
function demo(p){
  if(p.parts || p.video)return driveDemo(p)
  if(!p.recording)return ''
  const walkthrough=typeof p.recording==='object'
  const {file,poster,label,caption,muted}=walkthrough ? p.recording : {
    file:p.recording,poster:'estagent-preview-800.webp',muted:true,
    label:'Estagent room tour, silent demo excerpt',
    caption:'30-second excerpt from our team demo. The viewer moves from a room panorama to the connected floor plan.'
  }
  return '<figure class="recording"><video controls'+(muted?' muted':'')+' playsinline preload="none" aria-label="'+label+'" poster="'+web(poster)+'" src="'+web(file)+'"></video>'+
    '<figcaption>'+caption+'</figcaption></figure>'
}
const pairs = (type,items) => items ? '<dl class="'+type+'">'+items.map(([term,description])=>
  '<div><dt>'+term+'</dt><dd>'+description+'</dd></div>').join('')+'</dl>' : ''
const chapters = ['Desk Research','Interview','Problem Statement','Product']
const paragraphs = lines => lines.map(line=>'<p>'+line+'</p>').join('')
const chapterNo = i => String(i+1).padStart(2,'0')
const chapterIndex = p => {
  if(p.sections.length!==chapters.length || chapters.some((label,i)=>p.sections[i].label!==label))
    throw Error('Check case study structure for '+p.slug)
  return '<nav class="case-index" aria-label="Case study sections">'+chapters.map((label,i)=>
    '<button type="button" aria-controls="chapter-'+i+'" data-chapter="'+i+'"><span aria-hidden="true">'+chapterNo(i)+'</span>'+label+'</button>'
  ).join('')+'</nav>'
}
const stage = (p,s,i,standalone=false) => {
  const heading = standalone ? 'h2' : 'h4'
  const sub = standalone ? 'h3' : 'h5'
  return [
  '<section class="stage" id="chapter-'+i+'" aria-label="'+s.label+'" tabindex="-1">',
  '<'+heading+'><span class="micro">'+s.label+'</span>'+s.heading+'</'+heading+'>',
  '<div class="narrative">',
  paragraphs(s.body),
  s.sources ? '<div class="research-links">'+s.sources.map(([name,url])=>out(url,name,'research-source')).join('')+'</div>' : '',
  s.quote ? '<blockquote>'+(s.paraphrased ? s.quote[0] : '“'+s.quote[0]+'”')+'<footer>'+s.quote[1]+'</footer></blockquote>' : '',
  pairs('findings',s.facts),
  s.note ? '<p>'+s.note+'</p>' : '',
  s.question ? '<p class="design-question">'+s.question+'</p>' : '',
  s.steps ? '<ol class="workflow">'+s.steps.map(([name,line])=>
    '<li><'+sub+'>'+name+'</'+sub+'><p>'+line+'</p></li>').join('')+'</ol>' : '',
  !standalone && s.media==='evidence' ? '<button class="interview-source" data-evidence="'+p.slug+'" aria-haspopup="dialog">'+p.evidenceLabel+' '+arrow+'</button>'+
    '<template class="evidence"><img src="'+web(p.evidence)+'" alt="'+p.evidenceText+'"></template>' : '',
  '</div>',
  standalone && s.media==='figure' ? '<figure><img loading="lazy" decoding="async" src="/'+web(p.figure==='meetmate-live.png'?'meetmate-live-1152.webp':p.figure)+'" alt="'+p.caption+'"><figcaption>'+p.caption+'</figcaption></figure>' :
  s.media==='figure' ? '<figure><button data-evidence="'+p.slug+'" aria-haspopup="dialog" aria-label="Enlarge '+p.name+' image"><img decoding="async" '+imageSource(webBuild&&p.figure==='meetmate-live.png'?'meetmate-live-1152.webp':p.figure,p.figure)+' alt="'+p.caption+'"></button>'+
    '<figcaption>'+p.caption+' '+arrow+'</figcaption></figure>' : '',
  s.evaluation ? [
    '<'+sub+' class="subhead">'+s.evaluation.heading+'</'+sub+'>',
    '<div class="narrative">'+paragraphs(s.evaluation.body),
    pairs('findings',s.evaluation.facts),
    pairs('examples',s.evaluation.examples),
    s.evaluation.note ? '<p>'+s.evaluation.note+'</p>' : '',
    '</div>'
  ].join('') : '',
  s.next ? '<'+sub+' class="subhead">What I’d test next</'+sub+'><div class="narrative">'+paragraphs(s.next)+'</div>' : '',
  '</section>'
  ].join('')
}
const detail = projects.map((p,i)=>[
  '<template id="case-'+p.slug+'"><article class="story">',
  '<h2 id="story-title">'+p.name+'<i aria-hidden="true">_</i></h2>',
  '<div class="byline"><div class="meta"><span>Product Owner</span><span>'+p.team+'</span>'+competition(p)+'</div>',
  '<div class="actions">'+caseLinks(p)+'</div></div>',
  demo(p),
  '<h3>'+p.title+'</h3><p class="lead">'+p.lead+'</p>',
  chapterIndex(p),
  ...p.sections.map((s,j)=>stage(p,s,j)),
  ...(p.awards || [p]).map(a=>
    '<button type="button" class="proof" aria-haspopup="dialog" data-photo="'+a.slug+'"><img '+proofImage(a)+' alt="'+a.alt+'"><span>'+a.award+' '+arrow+'</span></button>'),
  '<button class="next" data-open="'+projects[(i+1)%projects.length].slug+'">Next project <span>'+projects[(i+1)%projects.length].name+' '+arrow+'</span></button>',
  '</article></template>'
].join('')).join('\n')
// Widths in em balance the different wordmarks. The last field accounts for whitespace in the source artwork.
const logos = [
  ['Gradion','logo-gradion.png',8.75,'gradion'],
  ['Manulife','logo-manulife.svg',9.35],
  ['RMIT University','logo-rmit.svg',6.5],
  ['Dibee','logo-dibee.png',6.3,'negative',105],
  ['Sea','logo-sea.svg',2.7,'sea'],
  ['OpenAI','logo-openai.svg',6.7],
  ['Amazon Web Services (AWS)','logo-aws.svg',4.25],
  ['MoMo','logo-momo.svg',2.55,'positive',134],
  ['VNPT AI','logo-vnpt.png',7.5,'vnpt'],
  ['VinUniversity','logo-vinuni.png',5.7,'negative',155],
  ['University of Economics Ho Chi Minh City','logo-ueh.png',4.35],
  ['Kühne Logistics University','logo-klu.svg',8.25,'negative'],
  ['InnoEx','logo-innoex.png',8.4,'negative innoex',117],
  ['For Green Future Foundation','logo-green-future.png',4.3,'',232],
  ['Business Startup Support Centre','logo-bssc.png',7.55,'negative bssc',120]
].map(([name,file,width,classes='',scale=100])=>
  '<li style="width:'+width+'em"><img class="logo '+classes+'" loading="lazy" decoding="async" src="'+web(file)+'" alt="'+name+'" style="width:'+scale+'%"></li>'
).join('')
const certs = [
  ['Breaking into Product Management','Breaking into Product Management · Batch 16','2026','bpm.webp','Product'],
  ['PMP® Certification Training Course','Atoha Institute · 24 contact hours','2026','atoha.webp','PMP training'],
  ['Advanced Excel for Professionals','UniTrain','2026','excel.webp','Excel'],
  ['Foundations of Project Management','Google · Coursera','2026','project-management.jpg','Project mgmt'],
  ['Microsoft Power BI Data Analyst','Microsoft · Datapot','2025','power-bi.jpg','Power BI'],
  ['Querying Data with Microsoft T-SQL','Microsoft · Datapot','2025','tsql.jpg','T-SQL'],
  ['IELTS Academic · Band 7.5','IDP Education','2022']
]
const certButton = (file,body) => '<button type="button" data-photo="'+path.parse(file).name+'" aria-haspopup="dialog">'+body+'</button>'
const thumbnails = certs.filter(c=>c[3]).map(([name,issuer,date,file,label]) =>
  certButton(file,'<img loading="lazy" decoding="async" '+imageSource(webBuild?path.parse(file).name+'-504.webp':file,file)+
   ' alt="'+name+' · '+issuer+' · '+date+'"><small>'+label+' '+arrow+'</small>')
).join('\n')
const badges=certs.map(([name,issuer,date,file])=>{
  const text='<span>'+name+(file?' '+arrow:'')+'<small>'+issuer+'</small></span>'
  return '<li>'+(file?certButton(file,text):text)+'<time>'+date+'</time></li>'
}).join('')
const mark = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname,'media','quan-mark.svg')).toString('base64')
const figtreeLicense=read('media/figtree-OFL.txt').trim()
const js=read('ink.js')+'\n'+read('site.js')
// Total across the CV, including projects outside Selected Work.
const projectCount=10
const preloadFont=webBuild ? '<link rel="preload" as="font" type="font/woff2" href="'+web('figtree-latin-400-normal.woff2')+'" crossorigin>' : ''
const cloud=read('cloud.js').replace('__CLOUD_FRAGMENT__',()=>JSON.stringify(read('cloud.frag')))
const flow=webBuild ? 'data-wide="'+web('flow.mp4')+'" data-portrait="'+web('flow-portrait.mp4')+'"' : 'src="'+web('flow.mp4')+'"'
const mist='<div class="content-mist" aria-hidden="true"><span class="mist-left"></span><span class="mist-right"></span></div>'
const data={...metadata(projects, profile, webBuild, mark),
  mark,mist,works,logos,detail,thumbnails,badges,arrow,closeIcon,profile,figtreeLicense,preloadFont,cloud,flow,css:read('style.css'),js,
  projectCount,certificateCount:certs.length}
const output=read('layout.html').replace(/\{\{([\w.-]+)\}\}/g,(_,key)=> data[key] ?? web(key))

if (webBuild) {
  const {publishCasePages} = require('./case-pages.cjs')
  publishCasePages({dist, projects, cover: p => web(coverFile(p)), stage, profile})
  publishDiscoveryFiles(dist, projects)
  fs.writeFileSync(path.join(dist, 'index.html'), output)
} else {
  module.exports = {output, certs}
}
