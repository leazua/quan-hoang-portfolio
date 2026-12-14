const $=selector=>document.querySelector(selector)
const mobileLayout=matchMedia('(max-width:800px)')
// Some mobile browsers resize the layout viewport as their toolbars slide.
// Keep the original hero and card heights until the layout width changes.
let measuredWidth
function measureMobileHeight(){
  if(innerWidth===measuredWidth)return
  measuredWidth=innerWidth
  const root=document.documentElement
  root.style.removeProperty('--mobile-height')
  if(!mobileLayout.matches)return
  const height=Math.min(innerHeight,$('header').getBoundingClientRect().height)
  if(height>0)root.style.setProperty('--mobile-height',height+'px')
}
measureMobileHeight()
window.addEventListener('resize',measureMobileHeight)

const fitTitle=()=>{
  const rect=$('.portrait').getBoundingClientRect(),title=$('h1').getBoundingClientRect()
  const start=(rect.left-title.left)*1300/title.width
  const end=(rect.right-title.left)*1300/title.width
  const [left,right]=document.querySelectorAll('#outer rect'),middle=$('#inner rect')
  left.setAttribute('width',start+20)
  right.setAttribute('x',end)
  right.setAttribute('width',1320-end)
  middle.setAttribute('x',start)
  middle.setAttribute('width',end-start)
}
new ResizeObserver(fitTitle).observe($('header'))
fitTitle()
const nav=$('#nav'), menu=$('.menu'), texture=$('#texture'), motion=$('.motion')
function setMenu(on){
  nav.classList.toggle('open',on)
  menu.setAttribute('aria-expanded',String(on))
  menu.querySelector('span').textContent=on?'−':'+'
}
menu.onclick=()=>setMenu(!nav.classList.contains('open'))
document.addEventListener('click',e=>{if(nav.classList.contains('open') && !menu.contains(e.target))setMenu(false)})
document.addEventListener('focusin',e=>{
  if(nav.classList.contains('open') && !menu.contains(e.target) && !nav.contains(e.target))setMenu(false)
})
mobileLayout.addEventListener('change',()=>setMenu(false))
document.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('open')){setMenu(false);menu.focus()}})
const band=$('.band'), logoWindow=$('.logo-window')
function repeatAcross(viewport,pixelsPerSecond){
  const track=viewport.firstElementChild,unit=track.firstElementChild
  function fit(){
    const width=unit.getBoundingClientRect().width
    if(!width)return
    // One extra unit keeps the loop covered even on very wide displays.
    const count=1+Math.ceil(viewport.clientWidth/width)
    while(track.childElementCount<count){
      const copy=unit.cloneNode(true)
      copy.setAttribute('aria-hidden','true')
      track.append(copy)
    }
    while(track.childElementCount>count)track.lastElementChild.remove()
    let shift=width
    if(viewport===logoWindow){
      // Move small lettering by whole device pixels to keep its edges crisp.
      const pixels=Math.round(width*devicePixelRatio)
      track.style.setProperty('--pixels',pixels)
      shift=pixels/devicePixelRatio
    }
    track.style.setProperty('--shift',-shift+'px')
    track.style.setProperty('--lap',width/pixelsPerSecond+'s')
  }
  const size=new ResizeObserver(fit)
  size.observe(viewport)
  size.observe(unit)
  fit()
}
repeatAcross(band,50)
repeatAcross(logoWindow,38)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let animate=!reduced.matches, visible=true

// Measure the rendered letters, including kerning. The text itself never changes.
function typeHeading(heading){
  const lines=heading.querySelectorAll('.type-text')
  const end=lines[lines.length-1].getBoundingClientRect()
  const prefix=document.createRange()
  const frames=[]
  for(const [index,line] of lines.entries()){
    const box=line.getBoundingClientRect()
    if(!box.width || box.height>parseFloat(getComputedStyle(line).lineHeight)*1.5)return
    // Position the cursor relative to its resting place, even if both lines fit side by side.
    function step(x){
      const clip='inset(-.2em '+Math.max(0,box.right-x)+'px -.25em 0)'
      frames.push({
        '--type-clip':index===0?clip:'none',
        '--type-next-clip':index===0?'inset(0 100% 0 0)':clip,
        '--type-left':(x-end.right)+'px',
        '--type-top':(box.top-end.top)+'px',
        easing:'steps(1, end)'
      })
    }
    step(box.left)
    // Include styled words and punctuation without breaking their gradient.
    const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT)
    for(let text=walker.nextNode();text;text=walker.nextNode()){
      prefix.setStart(text,0)
      for(let n=1;n<=text.length;n++){
        prefix.setEnd(text,n)
        step(prefix.getBoundingClientRect().right)
      }
    }
  }
  const duration=lines.length>1?1600:Math.min(1050,(frames.length-1)*94)
  heading.animate(frames,{
    id:'heading-entry',duration,delay:90,fill:'backwards'
  })
}

function setupEntrances(){
  if(reduced.matches || !window.IntersectionObserver || !Element.prototype.animate)return ()=>{}
  // Let some of a card enter the viewport before its movement starts.
  const threshold=.16
  const nextStart=new WeakMap()
  function reveal(element){
    observer.unobserve(element)
    element.classList.remove('awaiting','entering')
    element.style.removeProperty('--entry-delay')
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,time,isIntersecting,intersectionRatio,boundingClientRect,rootBounds} of entries){
      if(!isIntersecting || !target.classList.contains('awaiting'))continue
      const heading=target.querySelector('.type-text')
      if(!heading && intersectionRatio<threshold && boundingClientRect.height*threshold<rootBounds?.height)continue
      reveal(target)
      if(!animate || target.matches(':focus-within'))continue
      if(heading){
        typeHeading(target)
        continue
      }
      // Keep the stagger across adjacent frames of a quick swipe, local to each group.
      const parent=target.parentElement
      const gap=parent.matches('.gallery,.cert-show,.certs ol')?70:105
      const delay=Math.min(420,Math.max(0,(nextStart.get(parent) || 0)-time))
      nextStart.set(parent,time+delay+gap)
      target.style.setProperty('--entry-delay',delay+'ms')
      target.classList.add('entering')
    }
  },{threshold:[0,threshold]})
  const targets=[
    '.band','.project','#affiliations-title','.logo-window',
    'main .section h2','.about figure','.about p','.about .under',
    '.section-title > a','.school','.study-title','main details',
    '.gallery > button','.milestones p','.cert-show > button','.certs li',
    '.quotes','.quote-controls','.contact > *','#contact .end'
  ]
  for(const element of document.querySelectorAll(targets.join(','))){
    element.classList.add('awaiting')
    observer.observe(element)
  }
  document.addEventListener('focusin',event=>{
    const item=event.target.closest('.awaiting,.entering')
    if(item)reveal(item)
  })
  document.addEventListener('animationend',event=>{
    if(event.animationName==='rise-in' && event.target.classList.contains('entering'))reveal(event.target)
  })
  function finish(){
    observer.disconnect()
    document.querySelectorAll('.awaiting,.entering').forEach(reveal)
    for(const effect of document.getAnimations()){
      if(effect.id==='heading-entry' || ['arrive','portrait-in'].includes(effect.animationName))effect.finish()
    }
  }
  window.addEventListener('beforeprint',finish,{once:true})
  return finish
}
const finishEntrances=setupEntrances()

function setupCursorTrail(canvas){
  const ctx=canvas.getContext('2d')
  if(!ctx)return ()=>{}
  const points=[], ripples=[]
  const trailSamples=12, trailLife=180, rippleLife=280
  let frame=0
  function clear(){
    cancelAnimationFrame(frame)
    frame=0
    points.length=ripples.length=0
    canvas.hidden=true
  }
  function schedule(){
    if(frame)return
    if(canvas.hidden){
      canvas.hidden=false
      const ratio=Math.min(devicePixelRatio,2)
      const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
      if(canvas.width!==w || canvas.height!==h){
        canvas.width=w
        canvas.height=h
      }
      ctx.setTransform(ratio,0,0,ratio,0,0)
      ctx.lineCap=ctx.lineJoin='round'
    }
    frame=requestAnimationFrame(draw)
  }
  function draw(now){
    frame=0
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const head=points[points.length-1]
    if(head && now-head.time>=trailLife)points.length=0
    while(ripples.length && now-ripples[0].time>=rippleLife)ripples.shift()
    if(points.length>1){
      // Preserve the full path so faster sweeps leave a longer streak.
      const tail=points[0]
      const ink=ctx.createLinearGradient(tail.x,tail.y,head.x,head.y)
      ink.addColorStop(0,'black')
      ink.addColorStop(1,'white')
      ctx.beginPath()
      ctx.moveTo(tail.x,tail.y)
      for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y)
      ctx.globalAlpha=Math.min(1,(trailLife-(now-head.time))/120)
      ctx.strokeStyle=ink
      ctx.lineWidth=3
      ctx.stroke()
    }
    for(const ring of ripples){
      const remaining=1-Math.max(0,now-ring.time)/rippleLife
      ctx.beginPath()
      ctx.arc(ring.x,ring.y,50-47*remaining**2,0,Math.PI*2)
      ctx.globalAlpha=remaining
      ctx.strokeStyle='white'
      ctx.lineWidth=2
      ctx.stroke()
    }
    if(points.length>1 || ripples.length)schedule()
    else canvas.hidden=true
  }
  function enabled(e){
    return animate && !e.target.closest?.('dialog') &&
      (!e.pointerType || e.pointerType==='mouse') && !e.sourceCapabilities?.firesTouchEvents
  }
  window.addEventListener('pointermove',e=>{
    if(!enabled(e))return
    const time=performance.now()
    if(points.length && time-points[points.length-1].time>trailLife)points.length=0
    points.push({x:e.clientX,y:e.clientY,time})
    if(points.length>trailSamples)points.shift()
    if(points.length>1)schedule()
  },{passive:true})
  window.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !enabled(e) || e.target.closest?.('#contact'))return
    ripples.push({x:e.clientX,y:e.clientY,time:performance.now()})
    schedule()
  },{passive:true})
  document.documentElement.addEventListener('pointerleave',clear)
  window.addEventListener('resize',clear)
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  return clear
}
const clearCursorTrail=setupCursorTrail($('#cursor-trail'))
const setInkMotion=setupInk($('#contact'))
function setupQuotes(){
  const rail=$('.quotes'), controls=$('.quote-controls'), toggle=$('.quote-motion')
  const quotes=[...rail.children], count=quotes.length
  const wrap=n=>(n%count+count)%count
  let position=0, active=-1, frame=0, last=0, move=null, inView=false, playing=animate

  // A second set lets each card wrap only when it is fully off screen.
  const dots=quotes.map((quote,i)=>{
    const copy=quote.cloneNode(true)
    copy.setAttribute('aria-hidden','true')
    rail.append(copy)
    const dot=document.createElement('button')
    dot.type='button'
    dot.setAttribute('aria-label','Show quote from '+quote.querySelector('span').firstChild.textContent)
    dot.onclick=()=>go(i)
    $('.quote-dots').append(dot)
    return dot
  })
  const cards=[...rail.children]
  rail.classList.add('sliding')
  controls.hidden=false
  function draw(){
    const total=cards.length
    cards.forEach((card,i)=>{
      const offset=(i-position+total+count)%total-count
      card.style.transform='translateX(calc((100% + var(--card-gap)) * '+offset+'))'
      card.classList.toggle('current',Math.abs(offset)<=.55)
    })
    const index=wrap(Math.round(position))
    if(index!==active){
      dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===index)))
      active=index
    }
  }
  function tick(now){
    frame=0
    const elapsed=last?Math.min(now-last,64):0
    last=now
    if(move){
      const t=Math.max(0,Math.min(1,(now-move.start)/550))
      position=move.from+(move.to-move.from)*(1-(1-t)**3)
      if(t===1)move=null
    }else{
      // Slow over the centre for reading, then glide to the next colleague.
      position+=elapsed*(1-.78*Math.cos(position*2*Math.PI))/12000
    }
    position=(position+cards.length)%cards.length
    draw()
    if(playing||move)frame=requestAnimationFrame(tick)
  }
  function sync(){
    cancelAnimationFrame(frame)
    last=0
    toggle.classList.toggle('paused',!playing)
    toggle.setAttribute('aria-label',playing?'Pause quotes':'Play quotes')
    if(inView&&(playing||move))frame=requestAnimationFrame(tick)
  }
  function go(index){
    const delta=wrap(index-position+count/2)-count/2
    if(reduced.matches){
      position=wrap(index)
      draw()
    }else{
      move={from:position,to:position+delta,start:performance.now()}
    }
    sync()
  }
  for(const button of controls.querySelectorAll('[data-step]')){
    button.onclick=()=>go(active+Number(button.dataset.step))
  }
  toggle.onclick=()=>{
    playing=!playing
    if(playing)sync()
    else go(active)
  }
  let start
  rail.addEventListener('touchstart',e=>{start=e.touches[0]},{passive:true})
  rail.addEventListener('touchend',e=>{
    if(!start)return
    const dx=e.changedTouches[0].clientX-start.clientX
    if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.clientY))go(active-Math.sign(dx))
    start=null
  },{passive:true})
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()}).observe(rail)
  draw()
  sync()
  return on=>{playing=on;move=null;position=active;draw();sync()}
}
const setQuoteMotion=setupQuotes()
// Only the canvas is on the page. Browser video overlays stay off the artwork.
function setupWater(canvas){
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx)return ()=>{}
  // flow.webm starts with two black frames and recording gaps up to 1.38s.
  const start=1.5, fade=1.4
  let running=false, blending=false, frame=0
  const ready=v=>v.readyState>=2 && !v.seeking && v.currentTime>=start
  function play(v){
    v.play().catch(()=>{}) // Leave the last frame visible if autoplay is blocked.
  }
  function draw(){
    if(!ready(current))return
    // Defer the second decoder until the first one is moving.
    if(running && !next && current.currentTime>start+.5)next=createClip()
    if(running && !blending && current.duration-current.currentTime<=fade+.2 && next && ready(next)){
      blending=true
      play(next)
    }
    // Follow the incoming clip's media clock so pausing also freezes the mix.
    const t=blending ? Math.min(1,Math.max(0,(next.currentTime-start)/fade)) : 0
    if(t===1){
      const previous=current
      current=next
      next=previous
      blending=false
      next.pause()
      next.currentTime=start
    }
    ctx.drawImage(current,0,0)
    if(blending && t>0){
      ctx.globalAlpha=t*t*(3-2*t)
      ctx.drawImage(next,0,0)
      ctx.globalAlpha=1
    }
  }
  function createClip(){
    const v=document.createElement('video')
    v.muted=true
    v.playsInline=true
    v.disablePictureInPicture=true
    v.disableRemotePlayback=true
    v.preload='auto'
    v.onloadedmetadata=()=>{v.currentTime=start}
    v.onseeked=()=>{
      draw()
      // Let the first still reach the screen before advancing its clock.
      if(v===current && running && v.paused)requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(running && v===current && v.paused)play(v)
      }))
    }
    v.onended=()=>{
      // Some devices only allow one video to play at a time.
      if(running && v===current && blending && next.paused)play(next)
    }
    if(v.requestVideoFrameCallback){
      const present=()=>{
        if(running && v===(blending ? next : current))draw()
        v.requestVideoFrameCallback(present)
      }
      v.requestVideoFrameCallback(present)
    }
    v.src=canvas.dataset.src
    return v
  }
  let current=createClip(),next=null
  let lastDraw=0
  function tick(now){
    if(now-lastDraw>=1000/30){
      draw()
      lastDraw=now
    }
    frame=requestAnimationFrame(tick)
  }
  return on=>{
    if(on===running)return
    running=on
    if(on){
      if(ready(current) && !current.ended)play(current)
      if(blending)play(next)
      if(!current.requestVideoFrameCallback)frame=requestAnimationFrame(tick)
    }else{
      cancelAnimationFrame(frame)
      current.pause()
      next?.pause()
    }
  }
}
const setWaterMotion=setupWater(texture)
function updateMotion(){
  const label=animate?'Pause animations':'Play animations'
  if(!animate){
    clearCursorTrail()
    finishEntrances()
  }
  setInkMotion(animate)
  band.classList.toggle('paused',!animate)
  logoWindow.classList.toggle('paused',!animate)
  motion.title=label
  motion.setAttribute('aria-label',label)
  motion.classList.toggle('paused',!animate)
  setWaterMotion(animate && visible && !document.hidden)
}
motion.onclick=()=>{animate=!animate;setQuoteMotion(animate);updateMotion()}
reduced.addEventListener('change',()=>{animate=!reduced.matches;setQuoteMotion(animate);updateMotion()})
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;updateMotion()}).observe(texture)
document.addEventListener('visibilitychange',updateMotion)
updateMotion()

// Keep the selected title visible as a longer panel above it folds away.
// Follow the actual layout so reversing a transition never leaves a pending scroll.
for(const group of document.querySelectorAll('#experience, #education')){
  const rows=[...group.querySelectorAll('details')]
  rows.forEach((row,index)=>{
    const title=row.querySelector('summary')
    title.addEventListener('click',()=>{
      if(row.open || !index)return
      const above=rows.slice(0,index).filter(el=>el.open || el.offsetHeight>el.firstElementChild.offsetHeight+2)
      if(!above.length)return
      // Native scroll anchoring can shift scrollY as the panels resize.
      // Stop tracking on actual user input instead of those layout shifts.
      const tracking=new AbortController()
      const stop=()=>tracking.abort()
      for(const type of ['wheel','touchmove','pointerdown','keydown','hashchange']){
        window.addEventListener(type,stop,{passive:true,capture:true,signal:tracking.signal})
      }
      function followTitle(){
        if(!row.open || tracking.signal.aborted)return stop()
        const top=title.getBoundingClientRect().top
        if(top<16)window.scrollBy({top:top-16,behavior:'instant'})
        if(above.some(el=>!el.open && el.offsetHeight>el.firstElementChild.offsetHeight+2)){
          requestAnimationFrame(followTitle)
        }else stop()
      }
      requestAnimationFrame(followTitle)
    })
  })
}

const viewer=$('#viewer'),box=$('#lightbox'),content=$('#content')
const sources={}
for(const item of document.querySelectorAll('.gallery button, .cert-show button, .study button[data-photo]')){
  const img=item.querySelector('img'),slug=item.dataset.photo
  const proof=$('#case-'+slug)?.content.querySelector('.proof img') || (slug==='vnpt'?$('.meetmate .scene'):null)
  if(proof)img.src=proof.hasAttribute('data-cover')?$('.project.'+slug+' .scene').src:proof.src
  const caption=item.closest('figure')?.querySelector('figcaption') || item.querySelector('small')
  sources[slug]={src:img.src,alt:img.alt,caption:item.closest('.cert-show')?img.alt:caption.textContent}
}
function selectPart(btn){
  if(!btn || btn.getAttribute('aria-pressed')==='true')return
  const series=btn.closest('.series')
  for(const part of series.querySelectorAll('[data-part]')){
    part.setAttribute('aria-pressed',String(part===btn))
  }
  const player=document.createElement('iframe')
  player.title=content.querySelector('h2').textContent.replace('_','')+' · Part '+btn.dataset.part
  player.allow='fullscreen; autoplay; encrypted-media; picture-in-picture'
  player.allowFullscreen=true
  player.referrerPolicy='no-referrer'
  player.src=btn.dataset.src
  series.querySelector('.player').replaceChildren(player)
}
function showDialog(dialog){
  if(dialog.open)return
  // Cancel any native anchor scroll before locking the page behind the dialog.
  window.scrollTo({top:window.scrollY,behavior:'instant'})
  dialog.showModal()
}
// Deep links open the same dialog as the project cards. Only change the
// address when the reader arrived on a case link, leaving the home page alone.
function updateCaseLink(slug){
  const url=new URL(location.href)
  if(!url.searchParams.has('case') || url.protocol==='file:')return
  if(slug)url.searchParams.set('case',slug)
  else url.searchParams.delete('case')
  history.replaceState(history.state,'',url)
}
function markChapter(){
  const index=content.querySelector('.case-index')
  if(!index || !viewer.open)return
  const bounds=index.getBoundingClientRect()
  viewer.classList.toggle('index-pinned',bounds.top<=viewer.getBoundingClientRect().top+viewer.clientTop+1)
  const edge=bounds.bottom+36
  let active=0
  content.querySelectorAll('.stage').forEach((section,i)=>{
    if(section.getBoundingClientRect().top<=edge)active=i
  })
  index.querySelectorAll('button').forEach((button,i)=>{
    if(i===active && !button.hasAttribute('aria-current'))button.setAttribute('aria-current','location')
    if(i!==active && button.hasAttribute('aria-current'))button.removeAttribute('aria-current')
  })
}
viewer.addEventListener('scroll',markChapter,{passive:true})
window.addEventListener('resize',markChapter)
function goToChapter(button){
  const stage=document.getElementById(button.getAttribute('aria-controls'))
  if(!stage || !content.contains(stage))return
  const offset=stage.getBoundingClientRect().top-viewer.getBoundingClientRect().top
  const top=viewer.scrollTop+offset-button.closest('.case-index').offsetHeight-viewer.clientTop
  stage.focus({preventScroll:true})
  viewer.scrollTo({top,behavior:reduced.matches || !animate?'instant':'smooth'})
}
function openCase(slug,autoplay){
  const template=document.getElementById('case-'+slug)
  if(!(template instanceof HTMLTemplateElement))return
  updateCaseLink(slug)
  content.querySelector('video')?.pause()
  content.replaceChildren(template.content.cloneNode(true))
  const cover=content.querySelector('img[data-cover]')
  if(cover)cover.src=sources[slug].src
  if(autoplay && content.querySelector('.recording')){
    content.querySelector('.byline').after(content.querySelector('.recording'))
    content.querySelector('.actions [data-watch]')?.remove()
  }
  showDialog(viewer)
  viewer.scrollTo({top:0,behavior:'instant'})
  markChapter()
  viewer.querySelector('.close').focus({preventScroll:true})
  if(autoplay){
    content.querySelector('video')?.play().catch(()=>{})
    selectPart(content.querySelector('[data-part]'))
  }
}
const zoom=box.querySelector('.zoom'),pan=box.querySelector('.pan')
function zoomImage(on){
  box.classList.toggle('enlarged',on)
  zoom.setAttribute('aria-pressed',String(on))
  zoom.textContent=on?'Fit image −':'Zoom in +'
  pan.scrollTo(0,0)
}
zoom.onclick=()=>zoomImage(!box.classList.contains('enlarged'))
function showPhoto({src,alt,caption}){
  zoomImage(false)
  const img=box.querySelector('img')
  img.src=src;img.alt=alt
  box.querySelector('figcaption').textContent=caption
  content.querySelector('video')?.pause()
  showDialog(box)
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('button')
  if(!btn)return
  if(btn.dataset.open){
    viewer.classList.toggle('pointer-open',mobileLayout.matches && event.detail>0)
    openCase(btn.dataset.open,btn.hasAttribute('data-play'))
  }
  else if(btn.hasAttribute('data-chapter'))goToChapter(btn)
  else if(btn.dataset.part)selectPart(btn)
  else if(btn.hasAttribute('data-watch')){
    const video=content.querySelector('.recording video')
    const target=video || content.querySelector('[data-part][aria-pressed="true"]') || content.querySelector('[data-part]')
    if(!target)return
    if(video)video.play().catch(()=>{})
    else selectPart(target)
    target.focus({preventScroll:true})
    target.closest('.recording').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})
  }
  else if(btn.dataset.photo)showPhoto(sources[btn.dataset.photo])
  else if(btn.dataset.evidence){
    const img=btn.querySelector('img') || btn.nextElementSibling.content.querySelector('img')
    showPhoto({src:img.src,alt:img.alt,caption:img.alt})
  }
  else if(btn.classList.contains('close'))btn.closest('dialog').close()
})
for(const el of [box,viewer]){
  el.addEventListener('click',event=>{
    if(event.target!==el)return
    const {top,left,right,bottom}=el.getBoundingClientRect()
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)el.close()
  })
}
// Restore the focus ring as soon as a keyboard user navigates the dialog.
viewer.addEventListener('keydown',()=>viewer.classList.remove('pointer-open'))
viewer.addEventListener('close',()=>{
  content.querySelector('video')?.pause()
  content.replaceChildren()
  updateCaseLink(null)
})
const requestedCase=new URLSearchParams(location.search).get('case')
if(requestedCase)openCase(requestedCase,false)

function setupSmoothScroll(){
  const steps=[], duration=600
  let frame=0, origin=0, precisionUntil=0
  // The template's pulse reaches maximum speed a quarter of the way through.
  function pulse(t){
    const x=4*t
    return x<1 ? x+Math.expm1(-x) : 1-(Math.E-1)*Math.exp(-x)
  }
  const full=pulse(1)
  function stop(){
    cancelAnimationFrame(frame)
    frame=0
    steps.length=0
  }
  function enabled(){
    return !mobileLayout.matches && animate && !reduced.matches && !viewer.open && !box.open
  }
  function draw(now){
    if(!enabled())return stop()
    while(steps.length && now-steps[0].start>=duration)origin+=steps.shift().distance
    let top=origin
    for(const step of steps)top+=step.distance*pulse(Math.max(0,now-step.start)/duration)/full
    // Move the real page so anchors, the scrollbar and keyboard focus stay aligned.
    window.scrollTo({top,behavior:'instant'})
    // scrollY can be fractional while scrollHeight is rounded. Only the edge
    // we're moving towards can stop a step, especially on its first frame.
    if(!steps.length)return stop()
    const root=document.documentElement
    if(steps[0].distance>0 ? top>=root.scrollHeight-root.clientHeight : top<=0)return stop()
    frame=requestAnimationFrame(draw)
  }
  function enqueue(event,distance){
    const now=performance.now(), last=steps[steps.length-1]
    if(last && distance*last.distance<0)stop()
    if(!steps.length)origin=scrollY
    else if(event.type==='wheel' && now-last.start<50){
      distance*=Math.min(3,(1+50/Math.max(1,now-last.start))/2)
    }
    event.preventDefault()
    steps.push({start:now,distance})
    if(!frame)frame=requestAnimationFrame(draw)
  }
  window.addEventListener('wheel',event=>{
    if(!enabled() || !event.cancelable || event.defaultPrevented || event.ctrlKey ||
       event.metaKey || event.altKey || event.shiftKey || event.deltaX || !event.deltaY)return stop()
    const {deltaMode,deltaY}=event
    if(deltaMode===0){
      // Leave high-resolution trackpad gestures and their native inertia alone.
      const now=performance.now()
      if(Math.abs(deltaY)<50 || !Number.isInteger(deltaY))precisionUntil=now+150
      if(now<precisionUntil)return stop()
    }
    const distance=deltaMode===1 ? deltaY*100/3 : deltaMode===2 ? deltaY*innerHeight : deltaY
    enqueue(event,distance)
  },{passive:false})
  window.addEventListener('keydown',event=>{
    if(!enabled() || event.target!==document.body || event.defaultPrevented ||
       event.ctrlKey || event.metaKey || event.altKey || (event.shiftKey && event.key!==' '))return stop()
    const page=innerHeight*.9
    const distance={ArrowDown:50,ArrowUp:-50,PageDown:page,PageUp:-page,' ':event.shiftKey?-page:page}[event.key]
    if(distance)enqueue(event,distance)
    else stop()
  })
  window.addEventListener('pointerdown',stop,{passive:true,capture:true})
  for(const type of ['blur','resize','hashchange','pagehide'])window.addEventListener(type,stop)
}
setupSmoothScroll()
