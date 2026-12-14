const fs = require('node:fs')
const path = require('node:path')
const projects = require('./projects.json')
// Run directly for the static website, or import for a self-contained offline copy.
const webBuild = require.main === module
const dist = path.join(__dirname, 'dist')
if (webBuild) fs.mkdirSync(path.join(dist, 'media'), {recursive:true})
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
const web = name => {
  const file = path.join(__dirname,'media',name)
  const type = {'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.webm':'video/webm'}[path.extname(name)]
  if (!type) throw Error('Unsupported media')
  const input = fs.readFileSync(file)
  const bytes = type === 'video/webm' ? require('./video.cjs')(input) : input
  if (webBuild) {
    fs.writeFileSync(path.join(dist, 'media', name), bytes)
    return 'media/' + name
  }
  return 'data:' + type + ';base64,' + bytes.toString('base64')
}
const arrow = '<svg aria-hidden="true" class="icon"><use href="#arrow"/></svg>'
const out = (url,name,cl='') => '<a class="'+cl+'" href="'+url+'" target="_blank" rel="noopener noreferrer">'+name+arrow+'</a>'
const profile = 'https://www.linkedin.com/in/quan-hoang-936356334/'
const cta = (p,inside=false) => [
  p.recording && !inside ? '<button class="pill" data-open="'+p.slug+'" data-play>Watch demo<span class="play">▶</span></button>' : '',
  p.parts ? '<button class="pill" '+(inside?'data-watch':'data-open="'+p.slug+'" data-play')+'>Watch videos<span class="play">▶</span></button>' : '',
  !p.recording ? out(p.demo,'Live demo',p.parts?'ghost':'pill') : (inside ? out(p.demo,'Live site','ghost') : ''),
  p.repo ? out(p.repo,'GitHub','ghost') : '',
  p.video && inside ? out(p.video,'Video','ghost') : ''
].join('')
const works = projects.map((p,i)=>[
  '<article class="project '+p.slug+'" aria-labelledby="p-'+p.slug+'">',
  '<img src="'+web(p.cover)+'" alt="'+(p.cover===p.photo?p.alt:p.coverAlt || '')+'" class="scene" loading="lazy">',
  '<div class="case-label micro"><span>0'+(i+1)+' / 04</span><span>'+p.type+'</span></div>',
  '<div class="project-info"><div class="micro role">Product Owner &nbsp; / &nbsp; '+p.when+'</div>',
  '<h3 id="p-'+p.slug+'">'+p.name+'</h3><p>'+p.one+'</p>',
  '<div class="actions">'+cta(p)+'<button data-open="'+p.slug+'" class="read">Case study '+arrow+'</button></div></div>',
  '<div class="prize"><strong>'+p.award+'</strong><span>'+p.event+'</span></div></article>'
].join('')).join('\n')
const stage = (number, title, body, extra='') =>
  '<section class="stage"><h4><span aria-hidden="true">'+number+'</span>'+title+'</h4><p>'+body+'</p>'+extra+'</section>'
const interviewSource = p => p.evidence
  ? '<button class="interview-source" data-evidence="'+p.slug+'" aria-label="View '+p.name+' interview slide">View interview slide '+arrow+'</button>'+
    '<template class="evidence"><img src="'+web(p.evidence)+'" alt="'+p.evidenceText+'"></template>'
  : ''
const series = p => [
  '<section class="recording series" aria-label="'+p.name+' videos">',
  '<div class="parts" role="group" aria-label="Select a video">',
  ...p.parts.map(({url,duration},i)=>'<button type="button" data-part="'+(i+1)+'" data-src="'+url.replace(/\/view$/, '/preview')+'" aria-pressed="false">Part '+(i+1)+' <span>'+duration+'</span></button>'),
  '</div>',
  '<div class="player"><button type="button" class="poster" data-watch aria-label="Watch '+p.name+' part 1"><img src="'+web(p.poster)+'" alt=""><span>▶ &nbsp; Watch part 1</span></button></div>',
  '<div class="drive-links"><span>Open in Google Drive</span>',
  ...p.parts.map(({url},i)=>out(url,'Part '+(i+1))),
  '</div></section>'
].join('')
const detail = projects.map((p,i)=>[
  '<template id="case-'+p.slug+'"><article class="story">',
  '<div class="micro role">0'+(i+1)+' / 04 &nbsp; · &nbsp; '+p.when+'</div>',
  '<h2 id="story-title">'+p.name+'<i>_</i></h2>',
  '<div class="meta"><span>Product Owner</span><span>'+p.team+'</span><span>'+p.event+'</span></div>',
  '<div class="actions">'+cta(p,true)+'</div><h3>'+p.title+'</h3>',
  stage('01','Desk research',p.research),
  stage('02',p.method,p.discovery,interviewSource(p)),
  stage('03','What I prioritised',p.choice),
  p.parts ? series(p) : '',
  p.recording?'<figure class="recording"><video controls muted playsinline preload="metadata" aria-label="Estagent room tour, silent demo excerpt" src="'+web(p.recording)+'"></video><figcaption>30-second excerpt from our team demo. The viewer moves from a room panorama to the connected floor plan. The live site may be unavailable.</figcaption></figure>':'',
  p.figure?'<figure><img src="'+web(p.figure)+'" alt="'+p.caption+'"><figcaption>'+p.caption+'</figcaption></figure>':'',
  stage('04','What I’d test next',p.next),
  '<button class="proof" data-photo="'+p.slug+'"><img '+(p.cover===p.photo?'data-cover':'src="'+web(p.photo)+'"')+' alt="'+p.alt+'"><span>'+p.award+' '+arrow+'</span></button>',
  '<button class="next" data-open="'+projects[(i+1)%projects.length].slug+'">Next project <span>'+projects[(i+1)%projects.length].name+' '+arrow+'</span></button>',
  '</article></template>'
].join('')).join('\n')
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
  certButton(file,'<img src="'+web(file)+'" loading="lazy" alt="'+name+' · '+issuer+' · '+date+'"><small>'+label+' '+arrow+'</small>')
).join('\n')
const badges=certs.map(([name,issuer,date,file])=>{
  const text='<span>'+name+(file?' '+arrow:'')+'<small>'+issuer+'</small></span>'
  return '<li>'+(file?certButton(file,text):text)+'<time>'+date+'</time></li>'
}).join('')
const mark = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname,'media','quan-mark.svg')).toString('base64')
const data={mark,works,detail,thumbnails,badges,arrow,profile,css:read('style.css'),js:read('site.js')}
const output=read('layout.html').replace(/\{\{([\w.-]+)\}\}/g,(_,key)=> data[key] ?? web(key))

if (webBuild) {
  fs.writeFileSync(path.join(dist, 'index.html'), output)
} else {
  module.exports = {output, certs}
}
