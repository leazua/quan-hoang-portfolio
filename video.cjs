// Index the bundled Chrome MediaRecorder VP8 clips for duration and seeking offline.
module.exports = function indexVideo(input) {
  const hex = s => Buffer.from(s,'hex')
  const join = Buffer.concat
  const tag = (id,body) => {
    const size=Buffer.alloc(4)
    size.writeUInt32BE(0x10000000+body.length)
    return join([hex(id),size,body])
  }
  const u32 = value => {const b=Buffer.alloc(4);b.writeUInt32BE(value);return b}
  const vint = pos => {
    const n = Math.clz32(input[pos])-23
    if(n<1||n>4)throw Error('Unsupported size in WebM')
    return [input.readUIntBE(pos,n) & (2**(n*7)-1),pos+n]
  }
  const info=input.indexOf(hex('1549a966'))
  const tracks=input.indexOf(hex('1654ae6b'))
  const first=input.indexOf(hex('1f43b675'))
  if (info!==48 || tracks!==78 || first!==145) throw Error('Unexpected video header')
  let pos=first,last=0,time=0
  const chunks=[]
  while(pos<input.length) {
    if(input.readUInt32BE(pos)===0x1f43b675){
      const start=pos
      pos+=12
      if(input[pos]!==0xe7)throw Error('Missing cluster timecode')
      const [n,p]=vint(pos+1)
      time=input.readUIntBE(p,n)
      chunks.push({time,start})
      pos=p+n
    } else {
      const [n,p]=vint(pos+1)
      if(input[pos]===0xa3)last=time+input.readInt16BE(p+1)
      pos=p+n
    }
  }
  const duration=Buffer.alloc(8)
  duration.writeDoubleBE(last+43)
  const metadata=tag('1549a966',join([input.subarray(info+5,tracks),hex('448988'),duration]))
  const seek=offset=>tag('114d9b74',tag('4dbb',join([tag('53ab',hex('1c53bb6b')),tag('53ac',u32(offset))])))
  const entries=[]
  const parts=[metadata,input.subarray(tracks,first)]
  let offset=seek(0).length+parts[0].length+parts[1].length
  for (const [i,chunk] of chunks.entries()) {
    const body=input.subarray(chunk.start+12,chunks[i+1]?.start??input.length)
    const cluster=tag('1f43b675',body)
    entries.push(tag('bb',join([tag('b3',u32(chunk.time)),tag('b7',join([hex('f78101'),tag('f1',u32(offset))]))])))
    parts.push(cluster)
    offset+=cluster.length
  }
  return join([input.subarray(0,info-12),tag('18538067',join([seek(offset),...parts,tag('1c53bb6b',join(entries))]))])
}
