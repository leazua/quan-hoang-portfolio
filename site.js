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
// Cloning an image can start a request even when the original is lazy.
// Prepare complete loops ahead of the viewport, including horizontal neighbours.
function beforeVisible(element,prepare){
  const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return
    observer.disconnect()
    for(const img of element.querySelectorAll('img[loading="lazy"]'))img.loading='eager'
    prepare()
  },{rootMargin:'1500px 0px'})
  observer.observe(element)
}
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
}
beforeVisible(band,()=>repeatAcross(band,50))
beforeVisible(logoWindow,()=>repeatAcross(logoWindow,38))
// Stop both repeating tracks beyond the screen. Leave their phase intact.
const nearby=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle('away',!entry.isIntersecting)
},{rootMargin:'100px 0px'})
nearby.observe(band)
nearby.observe(logoWindow)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let animate=!reduced.matches, visible=true, dialogOpen=false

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
  const timing={id:'heading-entry',duration,delay:90,fill:'backwards'}
  const caret=heading.querySelector('i')
  if(lines.length===1 && caret){
    // Keep the same steps without inheriting four animated properties every frame.
    lines[0].animate(frames.map(f=>({clipPath:f['--type-clip'],easing:f.easing})),timing)
    caret.animate(frames.map(f=>({translate:f['--type-left']+' '+f['--type-top'],easing:f.easing})),timing)
  }else heading.animate(frames,timing)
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
    '.gallery > button','.cert-show > button','.certs li',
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
  let ctx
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
    if(!ctx){
      ctx=canvas.getContext('2d')
      if(!ctx)return
    }
    frame=requestAnimationFrame(draw)
  }
  // A moving tile keeps the difference blend local. Grow in chunks for
  // fast sweeps and simultaneous click rings, preserving the entire path.
  function place(){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
    function include(p,r){
      left=Math.min(left,p.x-r);right=Math.max(right,p.x+r)
      top=Math.min(top,p.y-r);bottom=Math.max(bottom,p.y+r)
    }
    for(const point of points)include(point,4)
    for(const ring of ripples)include(ring,53)
    const ratio=Math.min(devicePixelRatio,2)
    const w=Math.ceil((right-left+2)/256)*256
    const h=Math.ceil((bottom-top+2)/256)*256
    if(canvas.hidden || w*ratio>canvas.width || h*ratio>canvas.height){
      const width=canvas.hidden?w:Math.max(w,canvas.width/ratio)
      const height=canvas.hidden?h:Math.max(h,canvas.height/ratio)
      const cw=Math.round(width*ratio),ch=Math.round(height*ratio)
      if(canvas.width!==cw)canvas.width=cw
      if(canvas.height!==ch)canvas.height=ch
      canvas.style.width=width+'px'
      canvas.style.height=height+'px'
      canvas.hidden=false
      ctx.lineCap=ctx.lineJoin='round'
    }
    const x=Math.floor(left*ratio),y=Math.floor(top*ratio)
    canvas.style.transform='translate3d('+x/ratio+'px,'+y/ratio+'px,0)'
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.setTransform(ratio,0,0,ratio,-x,-y)
  }
  function draw(now){
    frame=0
    const head=points[points.length-1]
    if(head && now-head.time>=trailLife)points.length=0
    while(ripples.length && now-ripples[0].time>=rippleLife)ripples.shift()
    if(points.length<2 && !ripples.length){canvas.hidden=true;return}
    place()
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
    schedule()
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

// Lift the edge nearest the pointer. Only moving cards need a frame.
function setupCardTilt(){
  const fine=matchMedia('(min-width:801px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
  const active=new Map()
  let frame=0, last=0, enabled=false
  let mouseX, mouseY
  function schedule(){
    if(!frame)frame=requestAnimationFrame(draw)
  }
  function draw(now){
    frame=0
    const dt=last?Math.min(50,now-last):16
    last=now
    for(const [card,s] of active){
      const ease=1-Math.exp(-dt/(s.leaving?82:55))
      s.x+=(s.tx-s.x)*ease
      s.y+=(s.ty-s.y)*ease
      const settled=Math.max(Math.abs(s.x-s.tx),Math.abs(s.y-s.ty))<.015
      if(settled && s.leaving){
        card.style.removeProperty('transform')
        active.delete(card)
        continue
      }
      if(!settled)schedule()
      card.style.transform='perspective('+s.depth+'px) rotateX('+s.x.toFixed(3)+'deg) rotateY('+s.y.toFixed(3)+'deg)'
    }
    if(!frame)last=0
  }
  const unit=v=>Math.max(-1,Math.min(1,2*v-1))
  function move(e){
    if(!enabled || e.pointerType!=='mouse' || e.buttons || !fine.matches)return
    // WebKit can emit pointermove as the page scrolls under a stationary mouse.
    if(e.clientX===mouseX && e.clientY===mouseY)return
    mouseX=e.clientX
    mouseY=e.clientY
    const card=e.currentTarget
    let s=active.get(card)
    if(!s){
      // Use the layout box so the entrance animation and tilt cannot shift the center.
      const origin=card.offsetParent.getBoundingClientRect()
      const w=card.offsetWidth, h=card.offsetHeight
      s={left:origin.left+scrollX+card.offsetLeft,top:origin.top+scrollY+card.offsetTop,
        w,h,depth:Math.max(840,w*1.12),x:0,y:0}
      active.set(card,s)
    }
    s.tx=unit((e.pageY-s.top)/s.h)*3.5
    s.ty=-unit((e.pageX-s.left)/s.w)*2.6
    if(s.leaving!==false)window.addEventListener('scroll',settle,{passive:true,once:true})
    s.leaving=false
    schedule()
  }
  function release(card){
    const s=active.get(card)
    if(!s || s.leaving)return
    s.tx=s.ty=0
    s.leaving=true
    schedule()
  }
  function settle(){
    for(const card of active.keys())release(card)
  }
  function clear(){
    cancelAnimationFrame(frame)
    frame=last=0
    mouseX=mouseY=undefined
    window.removeEventListener('scroll',settle)
    for(const card of active.keys())card.style.removeProperty('transform')
    active.clear()
  }
  for(const card of document.querySelectorAll('.stack > .project')){
    card.addEventListener('pointermove',move,{passive:true})
    card.addEventListener('pointerleave',()=>release(card))
    card.addEventListener('pointercancel',()=>release(card))
  }
  for(const type of ['blur','resize','pagehide'])window.addEventListener(type,clear)
  fine.addEventListener('change',clear)
  return on=>{
    enabled=on
    if(!on)clear()
  }
}
const setTiltMotion=setupCardTilt()
const setInkMotion=setupInk($('#contact'))
function setupQuotes(){
  const rail=$('.quotes'), controls=$('.quote-controls'), toggle=$('.quote-motion')
  const quotes=[...rail.children], count=quotes.length
  const wrap=n=>(n%count+count)%count
  let position=0, active=-1, frame=0, last=0, move=null, inView=false, playing=animate

  const dots=quotes.map((quote,i)=>{
    const dot=document.createElement('button')
    dot.type='button'
    dot.setAttribute('aria-label','Show quote from '+quote.querySelector('span').firstChild.textContent)
    dot.onclick=()=>go(i)
    $('.quote-dots').append(dot)
    return dot
  })
  // Reserve the same positions before adding the second set for seamless wrapping.
  const cards=quotes.slice()
  const track=document.createElement('div')
  track.className='quote-track'
  track.append(...quotes)
  rail.append(track)
  beforeVisible(rail,()=>{
    for(const quote of quotes){
      const copy=quote.cloneNode(true)
      copy.setAttribute('aria-hidden','true')
      track.append(copy)
      cards.push(copy)
    }
    draw()
  })
  rail.classList.add('sliding')
  controls.hidden=false
  let lastSlot
  const lastFocus=[]
  function draw(){
    const total=count*2
    // Move one track per frame. Only reposition the individual cards when
    // crossing a slot or adding the clones for the seamless loop.
    const slot=Math.ceil(position)
    if(slot!==lastSlot || cards.length!==lastFocus.length){
      cards.forEach((card,i)=>{
        const offset=(i-slot+total+count)%total-count
        card.style.transform='translateX(calc((100% + var(--card-gap)) * '+offset+'))'
      })
      lastSlot=slot
    }
    track.style.transform='translateX(calc((100% + var(--card-gap)) * '+(slot-position)+'))'
    cards.forEach((card,i)=>{
      const focused=Math.abs((i-position+total+count)%total-count)<=.55
      if(focused!==lastFocus[i])card.classList.toggle('current',focused)
      lastFocus[i]=focused
    })
    const index=wrap(Math.round(position))
    if(index!==active){
      dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===index)))
      active=index
    }
  }
  function tick(now){
    frame=0
    if(last && now-last<8){frame=requestAnimationFrame(tick);return}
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
    if(inView&&!dialogOpen&&!document.hidden&&(playing||move))frame=requestAnimationFrame(tick)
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
  document.addEventListener('visibilitychange',sync)
  document.addEventListener('portfolio-dialog',sync)
  draw()
  sync()
  return on=>{playing=on;move=null;position=active;draw();sync()}
}
const setQuoteMotion=setupQuotes()
// Keep the still visible until the inline video actually advances on iOS.
const water=texture.querySelector('video')
let waterActive=false
const tallScreen=matchMedia('(max-aspect-ratio: 17/20)')
// The portrait stream contains exactly the centre columns visible via object-fit.
// Only load one stream, and keep the same point in the loop on rotation.
function selectWater(){
  if(!water.dataset.wide)return
  const next=tallScreen.matches && !water.dataset.failed?water.dataset.portrait:water.dataset.wide
  if(water.getAttribute('src')===next)return
  const position=water.currentTime
  water.classList.remove('ready')
  water.src=next
  if(position>0)water.currentTime=position
}
tallScreen.addEventListener('change',()=>{if(waterActive)playWater()})
function revealWater(){
  if(water.currentTime<=0 || water.readyState<2)return
  water.classList.add('ready')
  water.removeEventListener('timeupdate',revealWater)
}
water.addEventListener('error',()=>{
  water.classList.remove('ready')
  if(water.dataset.portrait && water.getAttribute('src')===water.dataset.portrait){
    water.dataset.failed='1'
    if(waterActive)playWater()
  }
})
// WebKit can pause while seeking to the start of the next loop.
water.addEventListener('seeked',()=>{
  if(waterActive && water.paused && water.currentTime<.15)playWater()
})
function playWater(){
  selectWater()
  if(!water.classList.contains('ready'))water.addEventListener('timeupdate',revealWater)
  water.play().catch(error=>{
    if(error.name==='NotAllowedError' && waterActive){
      document.addEventListener('click',playWater,{once:true})
    }
  })
}
function setWaterMotion(on){
  waterActive=on
  if(!on){
    document.removeEventListener('click',playWater)
    water.pause()
  }else if(water.paused)playWater()
}
// The strip is decorative. The original text fixes the width and remains accessible.
function metricStrip(amount){
  const text=amount.firstChild, end=Number(text.data)
  const slot=document.createElement('span'), strip=document.createElement('span')
  slot.className='count-window'
  strip.className='count-strip'
  strip.setAttribute('aria-hidden','true')
  strip.textContent=Array.from({length:end+1},(_,n)=>n).join('\n')
  text.replaceWith(slot)
  slot.append(text,strip)
  const seconds=end===1 ? .5 : .82
  // Each step rests briefly on a whole number. The final steps take longer.
  const steps=Array.from({length:end},(_,i)=>{
    const at=n=>seconds*(n/end)*(.72+.28*n/end)
    const start=at(i), span=at(i+1)-start
    return {start:start+span*.22,duration:span*.78,y:-100*(i+1)/(end+1)}
  })
  return {strip,steps,seconds,restore:()=>slot.replaceWith(text)}
}
function metricCounter(amount,index){
  let started=false, running
  return (visible,enabled)=>{
    if(!enabled || !visible){
      if(running){
        running.animation.cancel()
        running.restore()
        running=null
      }
      started=false
      return
    }
    if(started || !amount.animate)return
    started=true
    const {strip,steps,seconds,restore}=metricStrip(amount)
    const frames=[{transform:'translateY(0%)',offset:0}]
    for(const {start,duration,y} of steps){
      frames.push({transform:frames.at(-1).transform,offset:start/seconds,easing:'ease-in-out'})
      frames.push({transform:'translateY('+y+'%)',offset:Math.min(1,(start+duration)/seconds)})
    }
    const animation=strip.animate(frames,{duration:seconds*1000,delay:120+index*55,fill:'both'})
    running={animation,restore}
    animation.onfinish=()=>{
      if(running?.animation!==animation)return
      restore()
      animation.cancel()
      running=null
    }
  }
}
// Keep one native scroll path in both directions, including touch and anchor navigation.
function setupOpening(){
  const root=$('.opening'), frame=$('.opening-frame'), hero=$('header')
  const panel=$('.statement'), lines=panel.querySelectorAll('h2 span')
  const counters=Array.from(panel.querySelectorAll('.metrics .amount'),metricCounter)
  let distance=0, radius=0, pending=0, previous=-1
  function draw(){
    pending=0
    if(!distance)return
    const progress=Math.min(1,Math.max(0,scrollY/distance))
    if(progress===previous)return
    const previousProgress=previous
    previous=progress
    // Only touch a property when its part of the scroll sequence changes.
    function changes(start,end){
      return previousProgress<0 || (Math.max(previousProgress,progress)>start &&
                                  Math.min(previousProgress,progress)<end)
    }
    function phase(start,end){
      const t=Math.min(1,Math.max(0,(progress-start)/(end-start)))
      return t*t*(3-2*t)
    }
    const circle=Math.min(1,progress/.36)
    if(changes(0,.36))panel.style.setProperty('--radius',radius*circle*(1.35-.35*circle)+'px')
    lines.forEach((line,i)=>{
      const from=.23+i*.05,to=.38+i*.05
      if(changes(from,to))line.style.setProperty('--line',phase(from,to))
    })
    // Complete the reveal even when scrolling stops. A lower return threshold
    // keeps small trackpad reversals from restarting the counters.
    const shown=panel.classList.contains('show-metrics')
    const show=progress>=(shown ? .46 : .58)
    if(show!==shown){
      panel.classList.toggle('show-metrics',show)
      counters.forEach(count=>count(show,true))
    }
    const covered=circle===1
    if(hero.inert!==covered){
      hero.inert=covered
      setWaterMotion(animate && !covered && visible && !document.hidden && !dialogOpen)
    }
  }
  function measure(){
    const enabled=animate && !reduced.matches && hero.offsetHeight<=innerHeight+1
    root.classList.toggle('scrub',enabled)
    distance=enabled ? root.offsetHeight-frame.offsetHeight : 0
    previous=-1
    if(!distance){
      panel.classList.remove('show-metrics')
      counters.forEach(count=>count(false,false))
      hero.inert=false
      return
    }
    // Expand from the motion control, ignoring the footer's entrance transform.
    const foot=motion.parentElement
    const x=foot.offsetLeft+motion.offsetLeft+motion.offsetWidth/2
    const y=foot.offsetTop+motion.offsetTop+motion.offsetHeight/2
    radius=Math.hypot(Math.max(x,frame.offsetWidth-x),Math.max(y,frame.offsetHeight-y))+2
    panel.style.setProperty('--cx',x+'px')
    panel.style.setProperty('--cy',y+'px')
    draw()
  }
  const size=new ResizeObserver(measure)
  size.observe(hero)
  size.observe(motion)
  // Short viewports use the normal document flow instead of a pinned opening.
  new IntersectionObserver(([entry])=>{
    if(!distance)counters.forEach(count=>count(entry.isIntersecting,animate && !reduced.matches))
  },{threshold:.25}).observe(panel.querySelector('.metrics'))
  // Once the pinned section has left, don't force a style flush to read scrollY.
  function onScroll(){
    if(distance && !pending)pending=requestAnimationFrame(draw)
  }
  new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting)window.addEventListener('scroll',onScroll,{passive:true})
    else window.removeEventListener('scroll',onScroll)
    onScroll()
  },{rootMargin:'240px 0px'}).observe(root)
  window.addEventListener('pageshow',measure)
  measure()
  return measure
}
const measureOpening=setupOpening()
// Follow the site's global motion, visibility and dialog controls. The browser
// handles all movement. No scroll handlers, per-frame JS or extra WebGL context.
const setMistMotion=(()=>{
  const fields=document.querySelectorAll('.content-mist')
  const nearby=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('near',entry.isIntersecting)
  },{rootMargin:'160px 0px'})
  for(const field of fields)for(const side of field.children)nearby.observe(side)
  // Hand off to the existing live ink as the contact panel takes over.
  const article=document.querySelector('#colleagues .content-mist')
  new IntersectionObserver(([entry])=>{
    article.classList.toggle('resting',entry.intersectionRatio>=.6)
  },{threshold:.6}).observe(document.querySelector('#contact'))
  return enabled=>{
    for(const field of fields)field.classList.toggle('moving',enabled)
  }
})()

function updateMotion(){
  const label=animate?'Pause animations':'Play animations'
  if(!animate){
    clearCursorTrail()
    finishEntrances()
  }
  const running=animate && !dialogOpen && !document.hidden
  setTiltMotion(running)
  setInkMotion(running)
  setMistMotion(running)
  band.classList.toggle('paused',!running)
  logoWindow.classList.toggle('paused',!running)
  motion.title=label
  motion.setAttribute('aria-label',label)
  motion.classList.toggle('paused',!animate)
  setWaterMotion(running && !texture.closest('header').inert && visible)
}
function changeMotion(on){
  animate=on
  measureOpening()
  setQuoteMotion(on)
  updateMotion()
}
motion.onclick=()=>changeMotion(!animate)
reduced.addEventListener('change',()=>changeMotion(!reduced.matches))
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
// A tap that stops momentum scrolling can deliver touchend without a click.
const closeProject=viewer.querySelector('.close')
let closeTouch
closeProject.addEventListener('touchstart',event=>{
  closeTouch=event.touches.length===1 ? event.touches[0] : null
},{passive:true})
closeProject.addEventListener('touchcancel',()=>{closeTouch=null})
closeProject.addEventListener('touchend',event=>{
  const start=closeTouch,end=event.changedTouches[0]
  closeTouch=null
  if(!start || event.touches.length || start.identifier!==end.identifier)return
  if(Math.hypot(end.clientX-start.clientX,end.clientY-start.clientY)>10)return
  if(document.elementFromPoint(end.clientX,end.clientY)!==closeProject)return
  event.preventDefault() // Suppress the delayed click through to the project card.
  closeProject.click()
},{passive:false})
const sources={}
for(const item of document.querySelectorAll('.gallery button, .cert-show button, .study button[data-photo]')){
  const img=item.querySelector('img'),slug=item.dataset.photo
  const project=$('#case-'+(item.dataset.project || slug))
  const proof=project?.content.querySelector('.proof[data-photo="'+slug+'"] img')
  if(proof)img.src=proof.hasAttribute('data-cover')?$('.project.'+slug+' .scene').src:proof.src
  const caption=item.closest('figure')?.querySelector('figcaption') || item.querySelector('small')
  const full=img.dataset.full || proof?.dataset.full || img.src
  sources[slug]={src:full,thumb:img.src,alt:img.alt,caption:item.dataset.caption || (item.closest('.cert-show')?img.alt:caption.textContent)}
}
function selectPart(btn){
  if(!btn || btn.getAttribute('aria-pressed')==='true')return
  const series=btn.closest('.drive')
  for(const part of series.querySelectorAll('[data-part]')){
    part.setAttribute('aria-pressed',String(part===btn))
  }
  const previous=series.querySelector('iframe')
  const player=previous.cloneNode(false)
  player.title=series.getAttribute('aria-label')+' · Part '+btn.dataset.part
  player.src=btn.dataset.src
  previous.replaceWith(player)
}
function showDialog(dialog){
  if(dialog.open)return
  // Cancel any native anchor scroll before locking the page behind the dialog.
  window.scrollTo({top:window.scrollY,behavior:'instant'})
  dialog.showModal()
  syncDialogs()
}
function syncDialogs(){
  const open=viewer.open || box.open
  if(open===dialogOpen)return
  dialogOpen=open
  if(open)clearCursorTrail()
  updateMotion()
  document.dispatchEvent(new Event('portfolio-dialog'))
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
  const pinned=bounds.top<=content.getBoundingClientRect().top+1
  const top=content.scrollTop
  const edge=bounds.bottom+36
  let active=0
  content.querySelectorAll('.stage').forEach((section,i)=>{
    if(section.getBoundingClientRect().top<=edge)active=i
  })
  viewer.classList.toggle('index-pinned',pinned)
  if(!pinned)closeProject.style.setProperty('--intro-scroll',Math.max(0,top)+'px')
  index.querySelectorAll('button').forEach((button,i)=>{
    if(i===active && !button.hasAttribute('aria-current'))button.setAttribute('aria-current','location')
    if(i!==active && button.hasAttribute('aria-current'))button.removeAttribute('aria-current')
  })
}
let chapterFrame=0
content.addEventListener('scroll',()=>{
  if(!chapterFrame)chapterFrame=requestAnimationFrame(()=>{chapterFrame=0;markChapter()})
},{passive:true})
window.addEventListener('resize',markChapter)
function goToChapter(button){
  const stage=document.getElementById(button.getAttribute('aria-controls'))
  if(!stage || !content.contains(stage))return
  const offset=stage.getBoundingClientRect().top-content.getBoundingClientRect().top
  const top=content.scrollTop+offset-button.closest('.case-index').offsetHeight
  stage.focus({preventScroll:true})
  content.scrollTo({top,behavior:reduced.matches || !animate?'instant':'smooth'})
}
function openCase(slug){
  const template=document.getElementById('case-'+slug)
  if(!(template instanceof HTMLTemplateElement))return
  updateCaseLink(slug)
  content.querySelector('video')?.pause()
  content.replaceChildren(template.content.cloneNode(true))
  const cover=content.querySelector('img[data-cover]')
  if(cover)cover.src=sources[slug].thumb
  showDialog(viewer)
  content.scrollTo({top:0,behavior:'instant'})
  markChapter()
  closeProject.focus({preventScroll:true})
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
    openCase(btn.dataset.open)
  }
  else if(btn.hasAttribute('data-chapter'))goToChapter(btn)
  else if(btn.dataset.part)selectPart(btn)
  else if(btn.dataset.photo)showPhoto(sources[btn.dataset.photo])
  else if(btn.dataset.evidence){
    const img=btn.querySelector('img') || btn.nextElementSibling.content.querySelector('img')
    showPhoto({src:img.dataset.full || img.src,alt:img.alt,caption:img.alt})
  }
  else if(btn.classList.contains('close'))btn.closest('dialog').close()
})
for(const el of [box,viewer]){
  el.addEventListener('close',syncDialogs)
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
if(requestedCase)openCase(requestedCase)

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
