// Local scratch surfaces are reused for every frame and released with the output.
const buffers = new WeakMap()
const clamp=(v,max=1)=>Math.min(max,Math.max(0,v))
const pct=(v,fallback=0)=>clamp((v??fallback)/100)
const tau=Math.PI*2
const blendModes=new Set(['normal','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'])
function surface(bank,id,w,h){
  let s=bank[id]
  if(!s){
    const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas')
    s=bank[id]=canvas.getContext('2d')
  }
  if(s.canvas.width!==w)s.canvas.width=w
  if(s.canvas.height!==h)s.canvas.height=h
  s.resetTransform()
  s.globalAlpha=1
  s.globalCompositeOperation='source-over'
  s.filter='none'
  s.imageSmoothingEnabled=true
  s.clearRect(0,0,w,h)
  return s
}
function randomFor(frame){
  let seed=(frame*997+17)>>>0
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
function tile(bank,dots){
  const key=dots?'dots':'grain'
  if(bank[key])return bank[key].canvas
  const size=dots?6:128
  const s=surface(bank,key,size,size)
  if(dots){
    s.fillStyle='#000'
    s.beginPath()
    s.arc(3,3,1.85,0,tau)
    s.fill()
  }else{
    const noise=s.createImageData(size,size)
    const rand=randomFor(1)
    for(let i=0;i<noise.data.length;i+=4){
      const value=rand()*255
      noise.data[i]=noise.data[i+1]=noise.data[i+2]=value
      noise.data[i+3]=255
    }
    s.putImageData(noise,0,0)
  }
  return s.canvas
}

export function finish(ctx,sourceCanvas,options={},timeSeconds=0,maskImage){
  const o=options
  const canvas=ctx.canvas
  const {width:w,height:h}=canvas
  if(!w||!h)return
  if(!buffers.has(canvas))buffers.set(canvas,{})
  const bank=buffers.get(canvas)
  const scratch=(id='a',width=w,height=h)=>surface(bank,id,width,height)
  const snapshot=()=>{
    const s=scratch()
    s.drawImage(canvas,0,0)
    return s.canvas
  }
  const fx=key=>o.pfx?.[key]?.enabled?pct(o.pfx[key].intensity):0
  const rand=randomFor(Math.floor(timeSeconds*24))
  const scale=Math.min(w,h)
  const cover=(style,opacity)=>{
    ctx.save()
    ctx.globalCompositeOperation='source-atop'
    ctx.globalAlpha=opacity
    ctx.fillStyle=style
    ctx.fillRect(0,0,w,h)
    ctx.restore()
  }
  // Blend premultiplied images without doubling alpha on partially covered glyphs.
  const mix=(oldImage,newImage,factor)=>{
    ctx.save()
    ctx.clearRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    if(factor<1){
      ctx.globalAlpha=1-factor
      ctx.drawImage(oldImage,0,0)
    }
    ctx.globalAlpha=factor
    ctx.drawImage(newImage,0,0)
    ctx.restore()
  }
  ctx.save()
  try{
    ctx.resetTransform()
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='source-over'
    ctx.filter='none'
    const filters=[]
    if(o.brightness)filters.push('brightness('+Math.max(0,100+o.brightness)+'%)')
    if((o.contrast??100)!==100)filters.push('contrast('+Math.max(0,o.contrast)+'%)')
    if((o.saturation??100)!==100)filters.push('saturate('+Math.max(0,o.saturation)+'%)')
    if(o.grayscale)filters.push('grayscale('+pct(o.grayscale)+')')
    if(filters.length){
      const src=snapshot()
      ctx.clearRect(0,0,w,h)
      ctx.filter=filters.join(' ')
      ctx.drawImage(src,0,0)
      ctx.filter='none'
    }
    if(o.tint&&o.tintOpacity>0){
      const old=snapshot()
      const s=scratch('b')
      s.drawImage(old,0,0)
      const mode=o.overlayBlend
      s.globalCompositeOperation=blendModes.has(mode)&&mode!=='normal'?mode:'source-over'
      s.fillStyle=o.tint
      s.fillRect(0,0,w,h)
      s.globalCompositeOperation='destination-in'
      s.drawImage(old,0,0)
      mix(old,s.canvas,pct(o.tintOpacity))
    }
    const type=o.blurType
    const amount=pct(o.blurAmount)
    if(type && type!=='off' && amount>0){
      const src=snapshot()
      const b=scratch('b')
      const angle=(o.blurAngle||0)*tau/360
      const dx=Math.cos(angle),dy=Math.sin(angle)
      const cx=pct(o.blurCenterX,50)*w,cy=pct(o.blurCenterY,50)*h
      if(type==='directional'){
        const reach=scale*.1*amount
        const count=Math.min(32,Math.max(3,Math.ceil(reach)+1))
        b.globalCompositeOperation='lighter'
        b.globalAlpha=1/count
        for(let i=0;i<count;i++){
          const distance=reach*(i/(count-1)-(o.directionalBothSides ? .5 : 0))
          b.drawImage(src,dx*distance,dy*distance)
        }
      }else{
        b.filter='blur('+Math.max(.4,scale*.035*amount)+'px)'
        b.drawImage(src,0,0)
        b.filter='none'
      }
      let gradient
      if(type==='lens'){
        const r=Math.hypot(w,h)/2
        const focus=pct(o.lensFocus,35)*.94
        gradient=b.createRadialGradient(cx,cy,0,cx,cy,r)
        gradient.addColorStop(focus,'transparent')
        gradient.addColorStop(1,'#000')
      }
      if(type==='tilt'||type==='progressive'){
        const span=Math.abs(dy*w)+Math.abs(dx*h)
        const x=-dy*span/2,y=dx*span/2
        gradient=b.createLinearGradient(w/2-x,h/2-y,w/2+x,h/2+y)
        if(type==='tilt'){
          const pos=pct(o.tiltPosition,50),focus=pct(o.tiltFocus,20)/2
          const feather=Math.max(.001,pct(o.tiltFeather,30)/2)
          gradient.addColorStop(clamp(pos-focus-feather),'#000')
          gradient.addColorStop(clamp(pos-focus),'transparent')
          gradient.addColorStop(clamp(pos+focus),'transparent')
          gradient.addColorStop(clamp(pos+focus+feather),'#000')
        }else{
          const pos=pct(o.progressivePosition,50)
          gradient.addColorStop(o.progressiveReverse?0:pos,o.progressiveReverse?'#000':'transparent')
          gradient.addColorStop(o.progressiveReverse?pos:1,o.progressiveReverse?'transparent':'#000')
        }
      }
      if(gradient){
        b.globalCompositeOperation='destination-in'
        b.fillStyle=gradient
        b.fillRect(0,0,w,h)
        ctx.save()
        ctx.globalCompositeOperation='destination-out'
        ctx.fillStyle=gradient
        ctx.fillRect(0,0,w,h)
        ctx.globalCompositeOperation='lighter'
        ctx.drawImage(b.canvas,0,0)
        ctx.restore()
      }else mix(src,b.canvas,1)
    }
    if(fx('pixelate')){
      const step=1+Math.ceil(fx('pixelate')*Math.max(4,scale*.045))
      const tiny=scratch('tiny',Math.ceil(w/step),Math.ceil(h/step))
      tiny.drawImage(canvas,0,0,tiny.canvas.width,tiny.canvas.height)
      ctx.save()
      ctx.clearRect(0,0,w,h)
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(tiny.canvas,0,0,w,h)
      ctx.restore()
    }
    if(fx('chromatic')){
      const src=snapshot()
      const b=scratch('b')
      const offset=Math.max(1,Math.round(fx('chromatic')*scale*.018))
      ctx.save()
      ctx.clearRect(0,0,w,h)
      ctx.globalCompositeOperation='screen'
      for(const [color,shift] of [['red',offset],['cyan',-offset]]){
        b.globalCompositeOperation='source-over'
        b.fillStyle='#000'
        b.fillRect(0,0,w,h)
        b.drawImage(src,shift,0)
        b.globalCompositeOperation='multiply'
        b.fillStyle=color
        b.fillRect(0,0,w,h)
        ctx.drawImage(b.canvas,0,0)
      }
      ctx.globalCompositeOperation='destination-in'
      ctx.drawImage(src,0,0)
      ctx.restore()
    }
    if(fx('bloom')){
      const src=snapshot()
      ctx.save()
      ctx.globalCompositeOperation='screen'
      ctx.globalAlpha=fx('bloom')
      ctx.filter='contrast(165%) blur('+Math.max(1,.015*scale)+'px)'
      ctx.drawImage(src,0,0)
      ctx.restore()
    }
    if(fx('glitch')){
      const src=snapshot()
      for(let i=0;i<Math.ceil(fx('glitch')*12);i++){
        const top=Math.floor(rand()*h)
        const height=Math.max(1,Math.floor(rand()*h*.05))
        const shift=Math.round((rand()-.5)*w*fx('glitch')*.3)
        ctx.drawImage(src,0,top,w,height,shift,top,w,height)
      }
    }
    if(fx('halftone'))cover(ctx.createPattern(tile(bank,true),'repeat'),fx('halftone')*.92)
    if(fx('scanLines')){
      ctx.save()
      ctx.globalCompositeOperation='source-atop'
      ctx.globalAlpha=fx('scanLines')*.85
      ctx.fillStyle='#000'
      const gap=Math.max(3,Math.round(scale/200))
      for(let y=0;y<h;y+=gap)ctx.fillRect(0,y,w,Math.ceil(gap*.32))
      ctx.restore()
    }
    if(fx('vignette')){
      const v=ctx.createRadialGradient(w/2,h/2,scale*.18,w/2,h/2,Math.hypot(w,h)/2)
      v.addColorStop(0,'transparent')
      v.addColorStop(1,'#000')
      cover(v,fx('vignette'))
    }
    if(fx('filmGrain')){
      const pattern=ctx.createPattern(tile(bank,false),'repeat')
      pattern.setTransform(new DOMMatrix().translate(Math.floor(rand()*128),Math.floor(rand()*128)))
      cover(pattern,fx('filmGrain')*.48)
    }
    if(fx('filmDust')){
      ctx.save()
      ctx.globalCompositeOperation='source-atop'
      for(let i=0;i<Math.ceil(fx('filmDust')*120);i++){
        ctx.fillStyle=rand()<.6?'#fff':'#171414'
        ctx.globalAlpha=.3+rand()*.6
        ctx.beginPath()
        ctx.arc(rand()*w,rand()*h,.5+rand()*scale*.002,0,tau)
        ctx.fill()
      }
      ctx.restore()
    }
    if(o.lights?.enabled){
      for(const point of o.lights.points||[]){
        if(point.enabled===false||point.radius===0)continue
        const x=clamp(point.x??.5)*w,y=clamp(point.y??.5)*h
        const glow=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,pct(point.radius,50)*scale))
        glow.addColorStop(0,point.color||'#fff')
        glow.addColorStop(1,'transparent')
        cover(glow,pct(point.intensity,60))
      }
    }
    if(o.mask?.enabled&&maskImage&&sourceCanvas){
      const reveal=scratch('a')
      reveal.drawImage(sourceCanvas,0,0,w,h)
      const mask=scratch('b')
      mask.drawImage(maskImage,0,0,w,h)
      reveal.globalCompositeOperation=o.mask.invert?'destination-out':'destination-in'
      reveal.drawImage(mask.canvas,0,0)
      ctx.globalCompositeOperation=o.mask.invert?'destination-in':'destination-out'
      ctx.drawImage(mask.canvas,0,0)
      ctx.globalCompositeOperation='lighter'
      ctx.drawImage(reveal.canvas,0,0)
    }
  }finally{ctx.restore()}
}

