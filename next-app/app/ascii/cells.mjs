// Grid sampling uses every source pixel, including partial cells along the edges.
const cache = new WeakMap()
const clamp = x => Math.max(0,Math.min(1,x))
const percent = (value,fallback) => clamp((value ?? fallback)/100)
const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
const TAU = Math.PI*2
function noise(i){
  i=Math.imul(i^(i>>>16),0x7feb352d)
  i=Math.imul(i^(i>>>15),0x846ca68b)
  return ((i^(i>>>16))>>>0)/4294967296
}
function sample(src,size,width,height,opt){
  const w=src.width,h=src.height
  const key=[size,width,height,w,h,opt.sourceVersion,!!opt.useSourceColor,opt.colorMode].join('/')
  const old=cache.get(src)
  const reuse=opt.staticSource===true
  if(reuse&&old?.key===key)return old
  const pixels=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data
  const nx=Math.ceil(width/size),ny=Math.ceil(height/size)
  const count=nx*ny
  const pool=old?.key===key?old:{key,nx,ny,lum:new Float32Array(count),alpha:new Float32Array(count),rgb:new Array(count)}
  const {lum,alpha,rgb}=pool
  for(let y=0,index=0;y<ny;y++){
    const y0=Math.floor(y*size*h/height),y1=Math.min(h,Math.max(y0+1,Math.floor((y+1)*size*h/height)))
    for(let x=0;x<nx;x++,index++){
      const x0=Math.floor(x*size*w/width),x1=Math.min(w,Math.max(x0+1,Math.floor((x+1)*size*w/width)))
      let r=0,g=0,b=0,a=0
      for(let j=y0;j<y1;j++){
        for(let i=(j*w+x0)*4,end=(j*w+x1)*4;i<end;i+=4){
          const opacity=pixels[i+3]
          r+=pixels[i]*opacity
          g+=pixels[i+1]*opacity
          b+=pixels[i+2]*opacity
          a+=opacity
        }
      }
      const total=a||1
      alpha[index]=a/(255*(x1-x0)*(y1-y0))
      lum[index]=(0.2126*r+0.7152*g+0.0722*b)/(total*255)
      if(opt.useSourceColor||opt.colorMode==='source')rgb[index]='rgb('+Math.round(r/total)+','+Math.round(g/total)+','+Math.round(b/total)+')'
      else rgb[index]=null
    }
  }
  if(reuse)cache.set(src,pool);else cache.delete(src)
  return pool
}
function curve(points){
  if(!Array.isArray(points)||points.length<2)return x=>x
  const scale=points.some(p=>p.x>1||p.y>1)?100:1
  const sorted=points.map(({x,y})=>[x/scale,y/scale]).sort((a,b)=>a[0]-b[0])
  return value=>{
    if(value<=sorted[0][0])return sorted[0][1]
    for(let j=1;j<sorted.length;j++){
      const [x,y]=sorted[j]
      if(value<=x){
        const [px,py]=sorted[j-1]
        return py+(y-py)*(value-px)/(x-px)
      }
    }
    return sorted.at(-1)[1]
  }
}
const modes=['characters','dots','pixel','cross','lines','diamond','rings','triangles']
const hex=Array.from({length:256},(_,i)=>i.toString(16).toUpperCase().padStart(2,'0'))
const brailleBits=[1,8,2,16,4,32,64,128]
function shape(c,n,x,y,r,offset=-Math.PI/2,star=false){
  c.beginPath()
  for(let j=0;j<n;j++){
    const ang=offset+j*TAU/n,d=star&&j%2?r*0.44:r
    c.lineTo(x+Math.cos(ang)*d,y+Math.sin(ang)*d)
  }
  c.closePath()
  c.fill()
}
function circle(c,x,y,r,line=false){
  c.beginPath()
  c.arc(x,y,r,0,TAU)
  if(line)c.stroke();else c.fill()
}
function value(v,fallback){
  if(v&&typeof v==='object')return v.enabled===false?0:Number(v.intensity??fallback)
  return Number(v??fallback)
}
export function drawCells(ctx,sourceCanvas,options={},timeSeconds=0){
  const o=options
  const width=ctx.canvas.width,height=ctx.canvas.height
  if(!width||!height||!sourceCanvas?.width||!sourceCanvas.height)return
  const s=Math.max(1,Math.round(o.cellSize||8))
  const {nx,ny,lum,alpha,rgb}=sample(sourceCanvas,s,width,height,o)
  const render=String(o.renderMode||'characters').toLowerCase()
  const gradient=curve(o.toneCurve)
  const edge=percent(o.edgeEmphasis,0)
  const coverage=percent(o.coverage,100),density=percent(o.density,50)
  const blend=percent(value(o.styleBlend,0),0)
  const base=o.foreground||o.foregroundColor||o.color||'#fff'
  const chars=Array.from(o.customChars|| (o.charSet==='binary'?'01':' .:-=+*#%@'))
  const speed=value(o.animSpeed,50)/50
  const motion=o.animated&&speed?percent(value(o.animIntensity,40),40):0
  const t=timeSeconds*speed
  const step=Math.floor(t*10)
  const sourceColor=o.useSourceColor||o.colorMode==='source'
  ctx.save()
  const originalAlpha=ctx.globalAlpha
  ctx.fillStyle=base
  ctx.strokeStyle=base
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font=(render==='hexdump'?0.77:1)*s+'px '+(o.fontFamily||'monospace')
  ctx.lineWidth=Math.max(0.55,s*0.1)
  const exponent=Math.pow(2,1-density*2)
  for(let y=0,k=0;y<ny;y++){
    for(let x=0;x<nx;x++,k++){
      if(!alpha[k]||coverage<=0||(coverage<1&&noise(k+327)>coverage))continue
      const raw=lum[k]
      const dx=lum[x+1<nx?k+1:k]-lum[x?k-1:k]
      const dy=lum[y+1<ny?k+nx:k]-lum[y?k-nx:k]
      let z=gradient(o.invert?1-raw:raw)
      if(edge)z+=edge*Math.sqrt(dx*dx+dy*dy)
      let v=Math.pow(clamp(z),exponent)
      if(motion){
        let delta
        switch(o.animStyle){
          case 'pulse': delta=Math.sin(t*3); break
          case 'ripple': delta=Math.sin(Math.hypot(x-nx/2,y-ny/2)*0.31-t*4); break
          case 'shimmer': delta=Math.sin(x*0.18+y*0.1-t*3+noise(k)*2); break
          case 'flicker': delta=noise(k+step*1259)*2-1; break
          default: delta=Math.sin(x*0.22+t*3+y*0.1)
        }
        v=clamp(v*(1+delta*motion*0.65))
      }
      if(render==='dither'&&sourceColor&&v>0)v=Math.sqrt(v)
      if(v<=0.001)continue
      const mode=render==='mixed'||(blend&&noise(k+173)<blend)?modes[Math.floor(noise(k+51)*modes.length)]:render
      const left=x*s,top=y*s,X=left+s/2,Y=top+s/2
      const a=alpha[k]*originalAlpha
      const r=s*0.48*Math.sqrt(v)
      if(sourceColor)ctx.fillStyle=ctx.strokeStyle=rgb[k]||base
      ctx.globalAlpha=a
      switch(mode){
        case 'dither': {
          // Ordered thresholds retain silk gradients and stay stable between frames.
          const threshold=(bayer[(y%4)*4+x%4]+0.5)/16
          if(v>=threshold)ctx.fillRect(left,top,s,s)
          break
        }
        case 'hexdump':
          ctx.globalAlpha=a*v
          ctx.fillText(hex[Math.round(raw*255)],X,Y,s*0.97)
          break
        case 'mosaic':
          ctx.globalAlpha=a*Math.round(v*7)/7
          ctx.fillRect(left+s*0.04,top+s*0.04,s*0.92,s*0.92)
          break
        case 'pixel':ctx.globalAlpha=a*v;ctx.fillRect(left,top,s,s);break
        case 'dots':circle(ctx,X,Y,r);break
        case 'cross':{
          const d=r*0.5
          ctx.fillRect(X-r,Y-d/2,2*r,d)
          ctx.fillRect(X-d/2,Y-r,d,2*r)
          break
        }
        case 'diamond':shape(ctx,4,X,Y,r);break
        case 'hexagons':shape(ctx,6,X,Y,r);break
        case 'triangles':shape(ctx,3,X,Y,r,(x+y)%2?Math.PI/2:-Math.PI/2);break
        case 'stars':shape(ctx,10,X,Y,r,-Math.PI/2,true);break
        case 'hearts':
          ctx.beginPath()
          ctx.moveTo(X,Y+r)
          ctx.bezierCurveTo(X-2*r,Y-r*0.4,X-r*0.5,Y-r*1.5,X,Y-r*0.5)
          ctx.bezierCurveTo(X+r*0.5,Y-r*1.5,X+2*r,Y-r*0.4,X,Y+r)
          ctx.fill()
          break
        case 'voxel':
          shape(ctx,6,X,Y,r)
          ctx.globalAlpha=a*0.4
          ctx.fillStyle='#000'
          ctx.beginPath();ctx.moveTo(X,Y)
          ctx.lineTo(X+r*0.866,Y-r*0.5);ctx.lineTo(X+r*0.866,Y+r*0.5)
          ctx.lineTo(X,Y+r);ctx.fill()
          ctx.fillStyle=base
          break
        case 'lego':
          ctx.globalAlpha=a*v
          ctx.fillRect(left+s*0.03,top+s*0.03,s*0.94,s*0.94)
          ctx.globalAlpha=a*v*0.7
          ctx.strokeStyle='#000';circle(ctx,X,Y+s*0.04,s*0.26,true)
          ctx.strokeStyle='#fff';circle(ctx,X,Y-s*0.05,s*0.26,true)
          ctx.strokeStyle=base
          break
        case 'lines':ctx.fillRect(left,Y-r*v,s,2*r*v);break
        case 'diagonal':
        case 'hatch':
        case 'contour':{
          const angle=mode==='contour'?Math.atan2(dy,dx)+Math.PI/2:-Math.PI/4
          const u=Math.cos(angle)*r,w=Math.sin(angle)*r
          ctx.beginPath();ctx.moveTo(X-u,Y-w);ctx.lineTo(X+u,Y+w)
          if(mode==='hatch'&&v>0.43){ctx.moveTo(X-u,Y+w);ctx.lineTo(X+u,Y-w)}
          ctx.stroke()
          break
        }
        case 'braille':{
          let code=0
          for(let bit=0;bit<8;bit++)
            if(v>(bayer[((y*4+(bit>>1))%4)*4+((x*2+(bit%2))%4)]+0.5)/16)code|=brailleBits[bit]
          if(code)ctx.fillText(String.fromCharCode(0x2800+code),X,Y,s)
          break
        }
        case 'disco':{
          ctx.globalAlpha=a*v
          if(!sourceColor)ctx.fillStyle='hsl('+((noise(k)*360+(motion?t*90:0))%360)+' 90% 65%)'
          ctx.fillRect(left+s*0.07,top+s*0.07,s*0.86,s*0.86)
          ctx.fillStyle=base
          break
        }
        case 'matrix':{
          const line=((y+noise(x)*ny-(motion?t*8:0))%16+16)%16
          ctx.globalAlpha=a*v*(0.25+0.75*line/16)
          ctx.fillText(String.fromCharCode(0x30a1+Math.floor(noise(k+(motion?step:0))*85)),X,Y,s)
          break
        }
        case 'rings':case 'bubbles':
          circle(ctx,X,Y,r*0.88,true)
          if(mode==='bubbles')circle(ctx,X-r*0.25,Y-r*0.25,r*0.2)
          break
        case 'halfblocks':
          ctx.globalAlpha=a*Math.min(1,v*2)
          ctx.fillRect(left,top+s/2,s,s/2)
          if(v>0.5){ctx.globalAlpha=a*(v-0.5)*2;ctx.fillRect(left,top,s,s/2)}
          break
        default:
          ctx.globalAlpha=a*Math.sqrt(v)
          ctx.fillText(chars[Math.round(v*(chars.length-1))],X,Y,s)
      }
    }
  }
  ctx.restore()
}

