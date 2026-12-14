// A small, screen-space velocity field. Each stroke creates two opposing
// curls so wet pigment flows around the pointer and drifts back into place.
function createWake(){
  let w,h,rx,ry,radius,prev,state,next,bytes,life=0
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  function reset(){
    prev=null
    life=0
    state.fill(0)
    bytes.fill(0)
    for(let i=0;i<bytes.length;i+=4)bytes[i]=bytes[i+1]=128
  }
  function size(width,height){
    const step=Math.max(6,Math.sqrt(width*height/18000))
    w=Math.ceil(width/step)
    h=Math.ceil(height/step)
    rx=w/width
    ry=h/height
    radius=clamp(Math.min(width,height)*.13,46,114)/step
    state=new Float32Array(w*h*5)
    next=new Float32Array(state.length)
    bytes=new Uint8Array(w*h*4)
    reset()
    return {w,h,bytes}
  }
  function stir({left,bottom,time}){
    if(!state)return
    const x=left*rx, y=bottom*ry
    const start=prev
    prev={x,y,time}
    if(!start || time-start.time>170)return
    const dx=x-start.x,dy=y-start.y,length=Math.hypot(dx,dy)
    if(length<.01)return
    const steps=Math.ceil(length/(radius*.35))
    const u=dx*5.2/steps,v=dy*5.2/steps
    for(let k=1;k<=steps;k++){
      const cx=start.x+dx*(k-.5)/steps,cy=start.y+dy*(k-.5)/steps
      const xmin=Math.max(0,Math.floor(cx-2*radius)),xmax=Math.min(w-1,Math.ceil(cx+2*radius))
      const ymin=Math.max(0,Math.floor(cy-2*radius)),ymax=Math.min(h-1,Math.ceil(cy+2*radius))
      for(let j=ymin;j<=ymax;j++){
        for(let i=xmin;i<=xmax;i++){
          const a=(i+.5-cx)/radius,b=(j+.5-cy)/radius
          const weight=Math.exp(-1.65*(a*a+b*b)),spin=3.3*(b*u-a*v)
          const n=(j*w+i)*5
          state[n]+=weight*(u-spin*b)
          state[n+1]+=weight*(v+spin*a)
          state[n+4]=Math.min(1,state[n+4]+weight*length/(steps*radius))
        }
      }
    }
    life=4.5
  }
  // Follow the flow backwards, then interpolate velocity, offset and pigment.
  function advance(dt){
    if(life<=0)return false
    life-=dt
    if(life<=0){reset();return true}
    const drag=Math.exp(-3.7*dt),relax=Math.exp(-2.3*dt),fade=Math.exp(-1.45*dt)
    const limit=radius*7,blend=1-Math.exp(-dt*18)
    for(let j=0,n=0,m=0;j<h;j++){
      for(let i=0;i<w;i++,n+=5,m+=4){
        const x=clamp(i-clamp(state[n],-limit,limit)*dt,0,w-1.001)
        const y=clamp(j-clamp(state[n+1],-limit,limit)*dt,0,h-1.001)
        const a=x|0,b=y|0,fx=x-a,fy=y-b
        const p=(b*w+a)*5,q=p+w*5
        for(let k=0;k<5;k++){
          const top=state[p+k]+fx*(state[p+k+5]-state[p+k])
          const bottom=state[q+k]+fx*(state[q+k+5]-state[q+k])
          next[n+k]=top+fy*(bottom-top)
        }
        next[n]=clamp(next[n]*drag,-limit,limit)
        next[n+1]=clamp(next[n+1]*drag,-limit,limit)
        const dx=next[n+2]=next[n+2]*relax+next[n]*dt
        const dy=next[n+3]=next[n+3]*relax+next[n+1]*dt
        next[n+4]*=fade
        bytes[m]=128+Math.round(127*clamp(dx/(radius*1.4),-1,1))
        bytes[m+1]=128+Math.round(127*clamp(dy/(radius*1.4),-1,1))
        bytes[m+2]=Math.round(bytes[m+2]+blend*(next[n+4]*255-bytes[m+2]))
      }
    }
    const swap=state
    state=next
    next=swap
    return true
  }
  return {size,stir,advance,leave:()=>{prev=null}}
}

// The worker and the main-thread fallback share the simulation and its clock.
function inkLayer(canvas,paper,ready){
  const wake=createWake()
  let frame=0,elapsed=0,last=0
  const source=(paper.naturalWidth||paper.width)/(paper.naturalHeight||paper.height)
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner*0.5+0.5;
      gl_Position=vec4(corner,0.0,1.0);
    }`
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D grain,paper,wake;
    uniform vec3 crop;
    uniform float aspect,seconds;

    // Smooth, stationary pigment noise sampled at different physical scales.
    vec2 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(grain,(floor(p)+f*f*(3.0-2.0*f)+.5)/256.0).rg-.5;
    }
    vec2 wash(vec2 p){
      mat2 oct=mat2(1.79,1.03,-1.03,1.79);
      vec2 v=n(p)*.60;
      p=oct*p; v+=n(p)*.30;
      p=oct*p; v+=n(p)*.15;
      p=oct*p; v+=n(p)*.075;
      p=oct*p; v+=n(p)*.037;
      return v;
    }
    // Local rotation decays with radius so neighbouring currents slide past.
    vec2 eddy(vec2 p,vec2 c,float a){
      vec2 r=p-c;
      float theta=a*exp(-dot(r,r)*3.8);
      return c+mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*r;
    }
    float edge(float v,float w){
      return 1.0-smoothstep(.0,w,abs(v));
    }
    void main(){
      float t=seconds*.108;
      vec2 p=(uv-.5)*vec2(aspect,1.0);
      vec3 field=texture2D(wake,uv).rgb;
      vec2 drift=(255.0*field.rg-128.0)/127.0;
      float swirl=smoothstep(.0,.95,field.b+.65*length(drift));
      p-=drift*.17*smoothstep(.0,.12,length(drift)+field.b);
      // Only the disturbed region needs a second current. The background
      // pigment still flows on touch screens and when the pointer is idle.
      vec2 wisps=vec2(0.);
      if(swirl>0.){
        wisps=wash(7.5*p+vec2(-.43*t,.29*t));
        p+=.12*swirl*vec2(wisps.y,-wisps.x);
      }
      float spread=clamp(aspect*.31,.25,.74);
      p=eddy(p,vec2(-spread,-.14+.12*sin(t)),.52+.36*sin(t*.83));
      p=eddy(p,vec2(spread,.06+.15*cos(t*.72)),-.64+.42*cos(t*.91));
      // Advect two independent pigment layers with slightly different velocities.
      vec2 a=wash(p*vec2(1.75,2.95)-vec2(.67*t,.18*t));
      vec2 q=p+vec2(.26,.33)*a;
      vec2 b=wash(q*vec2(3.1,4.8)+1.35*a-vec2(.98*t,.37*t)+12.5);
      vec2 fine=wash((q+b*.064)*vec2(7.0,12.0)-vec2(1.12*t,.42*t));
      float y=q.y-.21*q.x+.09*sin(4.1*q.x-.81*t)+.105*b.y+.019*fine.y;
      float ridge=y+.11*sin(t+.4)+.047*b.x;
      float rim=y+.16+.07*cos(2.9*q.x-1.28*t)+.065*b.y;
      vec3 deep=vec3(.006,.050,.134);
      vec3 marine=vec3(.010,.280,.565);
      vec3 teal=vec3(.035,.525,.575);
      float pool=smoothstep(-.22,.28,q.x*.42+.38*b.x+.23*sin(t*.6));
      vec3 blue=mix(marine,teal,pool);
      float mass=exp(-ridge*ridge*10.0);
      float water=mass*(.47+.50*b.x+.33*a.y+.18*fine.x);
      water+=.21*edge(ridge,.12)+.23*edge(rim,.075);
      water+=.088*edge(ridge+.046,.021)+.065*edge(rim-.036,.018);
      water-=.115*edge(rim+.014,.024)+.12*edge(ridge-.12,.036);
      vec3 color=mix(deep,blue,clamp(water,.0,1.0));
      // Curl darker and bluer layers into one another, without a light source.
      if(swirl>0.){
        float fold=wisps.x+.7*wisps.y+.42*fine.x+.15*sin(19.0*q.y+4.*b.y);
        vec3 ribbon=mix(deep,mix(marine,teal,.42+.33*a.y),
                        smoothstep(-.23,.29,fold)*.8+.15*edge(fold+.13,.07));
        color=mix(color,ribbon,.86*swirl);
      }
      float amount=clamp(.16+.60*mass+.13*b.x+.14*edge(rim,.15)+.55*swirl,.05,.9);
      vec2 st=uv*crop.xy+(1.0-crop.xy)*vec2(crop.z,.5);
      vec3 base=texture2D(paper,vec2(st.x,1.0-st.y)).rgb;
      gl_FragColor=vec4(mix(base,color,amount),1.0);
    }`
  function makeRenderer(){
    const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:false,depth:false,powerPreference:'low-power'})
    if(!gl)return null
    const program=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    // Prepare the noise texture while the GPU links the shaders.
    const random=new Uint8Array(256*256*4)
    let seed=32145
    for(let i=0;i<random.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      random[i]=seed>>>24
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,random)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const location=gl.getAttribLocation(program,'corner')
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0)
    const seconds=gl.getUniformLocation(program,'seconds')
    const crop=gl.getUniformLocation(program,'crop')
    const aspect=gl.getUniformLocation(program,'aspect')
    function layer(unit,name){
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.uniform1i(gl.getUniformLocation(program,name),unit)
    }
    layer(1,'paper')
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paper)
    layer(2,'wake')
    let field
    function fit(w,h,narrow){
      const ratio=w/h
      gl.uniform3f(crop,Math.min(1,ratio/source),Math.min(1,source/ratio),narrow ? .78 : .5)
      gl.uniform1f(aspect,ratio)
      gl.viewport(0,0,canvas.width,canvas.height)
      field=wake.size(w,h)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,field.w,field.h,0,gl.RGBA,gl.UNSIGNED_BYTE,field.bytes)
    }
    function paint(time,dt){
      if(wake.advance(dt)){
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,field.w,field.h,gl.RGBA,gl.UNSIGNED_BYTE,field.bytes)
      }
      gl.uniform1f(seconds,time)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
    return {fit,paint}
  }
  const render=makeRenderer()
  if(!render)throw Error('WebGL unavailable')
  function resize({w,h,dpr,narrow}){
    const scale=Math.min(dpr,1.5,Math.sqrt((w<720?440000:1200000)/(w*h)))
    const cw=Math.round(w*scale),ch=Math.round(h*scale)
    if(canvas.width!==cw)canvas.width=cw
    if(canvas.height!==ch)canvas.height=ch
    render.fit(w,h,narrow)
    render.paint(elapsed,0)
    ready(true)
  }
  function draw(now){
    if(!last||now-last>=15){
      const dt=last?Math.min(1/30,(now-last)/1000):0
      elapsed+=dt
      last=now
      render.paint(elapsed,dt)
    }
    frame=requestAnimationFrame(draw)
  }
  function stop(){
    cancelAnimationFrame(frame)
    frame=last=0
    wake.leave()
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    stop()
    ready(false)
  })
  return ({size,active,point,leave})=>{
    if(size)resize(size)
    if(active===false)stop()
    if(active&&!frame)frame=requestAnimationFrame(draw)
    if(point&&frame)wake.stir(point)
    if(leave)wake.leave()
  }
}

function inkWorker(){
  let update
  self.onmessage=({data})=>{
    if(data.canvas){
      update=inkLayer(data.canvas,data.photo,ok=>self.postMessage(ok))
      data.photo.close()
    }
    update(data)
  }
}

function setupInk(footer){
  const paper=footer.querySelector('.ink-paper')
  const contrast=matchMedia('(forced-colors: active)')
  let canvas,worker,update,playing=false,onScreen=false,near=false,loading=false,failed=false
  let width=0,height=0,painted=false
  function replaceCanvas(){
    painted=false
    const next=document.createElement('canvas')
    next.className='ink-current'
    next.setAttribute('aria-hidden','true')
    if(canvas)canvas.replaceWith(next)
    else footer.prepend(next)
    canvas=next
  }
  replaceCanvas()
  let background=!!(canvas.transferControlToOffscreen&&window.Worker&&window.createImageBitmap)
  // On desktop, link the program while the intro already has this texture.
  // Don't allocate a full drawing buffer or start the loop until needed.
  const early=background&&matchMedia('(min-width:801px) and (pointer:fine)').matches&&
    !!document.querySelector('.entry-screen[data-cover]')
  if(early)paper.loading='eager'
  const enabled=()=>playing&&!document.hidden&&!contrast.matches
  function resize(){
    if(!update||(!near&&!onScreen))return
    const w=footer.clientWidth,h=footer.clientHeight
    if(!w||!h||(w===width&&h===height))return
    width=w
    height=h
    update({size:{w,h,dpr:devicePixelRatio,narrow:matchMedia('(max-width:700px)').matches}})
  }
  function fallback(){
    background=false
    if(worker){
      worker.onerror=worker.onmessage=null
      worker.terminate()
    }
    worker=update=null
    width=height=0
    replaceCanvas()
    failed=false
    if(!onScreen||!enabled())return
    try{
      update=inkLayer(canvas,paper,ok=>{
        canvas.classList.toggle('ready',ok)
        if(!ok){
          update=null
          failed=true
          canvas.addEventListener('webglcontextrestored',fallback,{once:true})
        }
      })
      resize()
      sync()
    }catch{failed=true;update=null}
  }
  async function prepare(){
    loading=true
    let photo
    try{
      photo=await createImageBitmap(paper)
      if(!enabled()||!(early||near||onScreen))return
      const code=[createWake.toString(),inkLayer.toString(),'('+inkWorker.toString()+')()'].join(';')
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
      try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      worker.onerror=e=>{e.preventDefault();fallback()}
      worker.onmessage=({data})=>{
        if(!data)return fallback()
        painted=true
        if(onScreen)canvas.classList.add('ready')
      }
      const target=canvas.transferControlToOffscreen()
      worker.postMessage({canvas:target,photo},[target,photo])
      update=data=>worker.postMessage(data)
      resize()
      sync()
    }catch{fallback()}
    finally{loading=false;photo?.close()}
  }
  function sync(){
    const active=enabled()&&onScreen
    if(active&&painted)canvas.classList.add('ready')
    if(update)return update({active})
    if(loading||failed||!enabled()||!(early||near||onScreen)||!paper.complete||!paper.naturalWidth)return
    if(background)prepare()
    else if(onScreen)fallback()
  }
  footer.addEventListener('pointermove',e=>{
    if(!update||!onScreen||!enabled()||!e.isPrimary||e.pointerType==='touch')return
    const rect=footer.getBoundingClientRect()
    update({point:{left:e.clientX-rect.left,bottom:rect.bottom-e.clientY,time:e.timeStamp}})
  },{passive:true})
  for(const event of ['pointerleave','pointercancel'])footer.addEventListener(event,()=>update?.({leave:true}))
  // Prepare the surface ahead of the footer. Playback still requires visibility.
  new IntersectionObserver(([entry])=>{near=entry.isIntersecting;resize();sync()},{rootMargin:'1050px 0px'}).observe(footer)
  new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;resize();sync()}).observe(footer)
  new ResizeObserver(resize).observe(footer)
  contrast.addEventListener('change',sync)
  paper.addEventListener('load',sync,{once:true})
  return active=>{playing=active;sync()}
}
