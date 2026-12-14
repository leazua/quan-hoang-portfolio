// One-shot intro. Use the same shader and clock on a worker and on the
// main-thread fallback. The poster animates even if WebGL is unavailable.
;(()=>{
  const screen=document.querySelector('.entry-screen')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  if(motion.matches||location.hash||new URLSearchParams(location.search).has('case')||
     performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
    screen.remove()
    return
  }

  // Self contained so this function can run in either context.
  function renderCloud(canvas,photo,size,start,show){
    const vertex='attribute vec2 corner;varying vec2 uv;void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}'
    const fragment=__CLOUD_FRAGMENT__
    const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'})
    if(!gl)throw Error('WebGL unavailable')
    const program=gl.createProgram()
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind)
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    const noise=new Uint8Array(256*256*4)
    let seed=32145
    for(let i=0;i<noise.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      noise[i]=seed>>>24
    }
    function texture(unit,wrap){
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
    }
    texture(0,gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise)
    texture(1,gl.CLAMP_TO_EDGE)
    const source=(photo.naturalWidth||photo.width)/(photo.naturalHeight||photo.height)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo)
    photo.close?.()
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const corner=gl.getAttribLocation(program,'corner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0)
    const uniform=name=>gl.getUniformLocation(program,name)
    const time=uniform('seconds'),aspect=uniform('aspect'),crop=uniform('crop')
    gl.uniform1i(uniform('paper'),1)
    function resize({width,height,ratio,mobile}){
      if(canvas.width!==width)canvas.width=width
      if(canvas.height!==height)canvas.height=height
      gl.viewport(0,0,width,height)
      gl.uniform1f(aspect,ratio)
      gl.uniform3f(crop,Math.min(1,ratio/source),Math.min(1,source/ratio),mobile ? .78 : .5)
    }
    resize(size)
    let frame,last=-100
    function tick(){
      const elapsed=performance.timeOrigin+performance.now()-start
      if(elapsed>=2700)return
      // Keep the same wall-clock motion on high-refresh displays.
      if(elapsed-last>=15){
        gl.uniform1f(time,elapsed*.001)
        gl.drawArrays(gl.TRIANGLES,0,3)
        if(last<0)show()
        last=elapsed
      }
      frame=requestAnimationFrame(tick)
    }
    tick()
    return {resize,stop(){
      cancelAnimationFrame(frame)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }}
  }
  function workerMain(){
    let renderer
    self.onmessage=({data})=>{
      if(data.canvas)renderer=renderCloud(data.canvas,data.photo,data.size,data.start,()=>self.postMessage('ready'))
      else renderer.resize(data.size)
    }
  }
  const events=new AbortController()
  const options={passive:true,signal:events.signal}
  const photo=screen.querySelector('img')
  let canvas=screen.querySelector('canvas')
  let worker,renderer,start,coverTimer,exitTimer
  function release(){
    screen.removeAttribute('data-cover')
  }
  function finish(){
    clearTimeout(coverTimer)
    clearTimeout(exitTimer)
    events.abort()
    worker?.terminate()
    renderer?.stop()
    screen.remove()
  }
  function size(){
    const w=screen.clientWidth,h=screen.clientHeight
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt((w<720?440000:1200000)/(w*h)))
    return {width:Math.round(w*scale),height:Math.round(h*scale),ratio:w/h,mobile:w<=700}
  }
  function show(){
    if(!screen.isConnected)return
    screen.classList.add('painted')
  }
  function main(){
    if(!screen.isConnected||!screen.hasAttribute('data-cover'))return
    worker?.terminate()
    worker=null
    const next=document.createElement('canvas')
    canvas.replaceWith(next)
    canvas=next
    canvas.addEventListener('webglcontextlost',()=>screen.classList.remove('painted'),options)
    try{renderer=renderCloud(canvas,photo,size(),start,show)}catch{/* Keep the moving poster. */}
  }
  async function prepare(){
    try{await photo.decode()}catch{return}
    if(!screen.isConnected||!screen.hasAttribute('data-cover'))return
    if(!canvas.transferControlToOffscreen||!window.Worker||!window.createImageBitmap)return main()
    try{
      const bitmap=await createImageBitmap(photo)
      if(!screen.isConnected){bitmap.close();return}
      const code=renderCloud.toString()+';('+workerMain.toString()+')()'
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
      try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      worker.onmessage=show
      worker.onerror=e=>{e.preventDefault();main()}
      const offscreen=canvas.transferControlToOffscreen()
      worker.postMessage({canvas:offscreen,photo:bitmap,start,size:size()},[offscreen,bitmap])
    }catch{main()}
  }
  for(const type of ['pointerdown','touchstart','keydown','wheel','hashchange','pagehide']){
    window.addEventListener(type,finish,options)
  }
  motion.addEventListener('change',finish,options)
  window.addEventListener('resize',()=>{
    if(renderer)renderer.resize(size())
    else if(worker)worker.postMessage({size:size()})
  },options)
  screen.hidden=false
  screen.setAttribute('data-cover','')
  photo.src=photo.dataset.src
  exitTimer=setTimeout(finish,4000)
  requestAnimationFrame(()=>{
    if(!screen.isConnected)return
    start=performance.timeOrigin+performance.now()
    clearTimeout(exitTimer)
    coverTimer=setTimeout(release,1400)
    exitTimer=setTimeout(finish,2700)
    prepare()
  })
})()
