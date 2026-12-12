'use client'

import {useEffect,useRef,useState} from 'react'
import {drawCells} from './cells.mjs'
import {finish} from './postfx.mjs'
import {recipes,modes} from './recipes'
import {renderSilk} from './silk'
import ui from './ascii.module.css'

export default function AsciiPage(){
  const ref=useRef<HTMLCanvasElement>(null)
  const clock=useRef(0)
  const [selected,setSelected]=useState(0)
  const [mode,setMode]=useState(recipes[0].renderMode)
  const [size,setSize]=useState(recipes[0].cellSize)
  const [playing,setPlaying]=useState(true)
  const [file,setFile]=useState<File|null>(null)
  const [error,setError]=useState('')
  const recipe=recipes[selected]
  const photo=selected===1

  function choose(index:number){
    clock.current=0
    setSelected(index)
    setMode(recipes[index].renderMode)
    setSize(recipes[index].cellSize)
  }

  useEffect(()=>{
    const ctx=ref.current?.getContext('2d')
    if(!ctx)return
    const {width,height}=ctx.canvas
    const texture=document.createElement('canvas')
    texture.width=photo?width:360
    texture.height=photo?height:240
    const src=texture.getContext('2d',{willReadFrequently:true})!
    const imageData=src.createImageData(texture.width,texture.height)
    const opts={...recipe,renderMode:mode,cellSize:size,staticSource:photo}
    let raf=0,previous=-1,cancelled=false
    setError('')
    function draw(now:number){
      if(!ctx||cancelled)return
      if(playing)raf=requestAnimationFrame(draw)
      if(previous>=0&&now-previous<1000/30-1)return
      if(previous>=0)clock.current+=Math.min(.15,(now-previous)/1000)
      previous=now
      const t=clock.current
      if(!photo)renderSilk(src,imageData,t)
      ctx.clearRect(0,0,width,height)
      if(recipe.bgMode==='solid'&&'background' in recipe){
        ctx.fillStyle=recipe.background||'#000'
        ctx.fillRect(0,0,width,height)
      }
      drawCells(ctx,texture,opts,t)
      finish(ctx,texture,opts,t,undefined)
    }
    const url=photo&&file?URL.createObjectURL(file):''
    if(photo){
      const img=new Image()
      img.onload=()=>{
        if(cancelled)return
        const scale=Math.max(width/img.naturalWidth,height/img.naturalHeight)
        const w=img.naturalWidth*scale,h=img.naturalHeight*scale
        src.drawImage(img,(width-w)/2,(height-h)/2,w,h)
        draw(performance.now())
      }
      img.onerror=()=>{if(!cancelled)setError('This image could not be opened. Try a PNG, JPEG or WebP.')}
      img.src=url||'/chelsea.png'
    }else draw(performance.now())
    return ()=>{
      cancelled=true
      cancelAnimationFrame(raf)
      if(url)URL.revokeObjectURL(url)
    }
  },[file,photo,mode,playing,recipe,size])

  return <main className={ui.studio}>
    <div className={ui.wrap}>
      <div className={ui.title}><h1>ASCII studio</h1><a href="/">IntentDesk ↗</a></div>
      <div className={ui.workspace}>
        <div className={ui.preview}>
          <canvas ref={ref} width={1080} height={720} aria-label={recipe.name+' in '+mode+' mode'}/>
          <div className={ui.bar}>
            <button type="button" onClick={()=>setPlaying(p=>!p)}>{playing?'Pause':'Play'}</button>
            <span>{Math.ceil(1080/size)} × {Math.ceil(720/size)} cells</span>
            <button type="button" onClick={()=>{
              const a=document.createElement('a')
              a.download=recipe.name+'-'+mode+'.png'
              a.href=ref.current!.toDataURL('image/png')
              a.click()
            }}>Save PNG ↓</button>
          </div>
        </div>
        <aside className={ui.controls}>
          <h2>Recipe</h2>
          <div className={ui.tabs}>{recipes.map((r,i)=>
            <button type="button" key={r.name} aria-pressed={selected===i} onClick={()=>choose(i)}>{r.name}</button>
          )}</div>
          <p>{photo?(file?.name||'Chelsea · sample photo'):'Procedural silk · transparent background'}</p>
          <label>Render mode<select value={mode} onChange={e=>setMode(e.target.value)}>
            {modes.map(m=><option key={m} value={m}>{m}</option>)}
          </select></label>
          <label>Cell size · {size} px<input type="range" min="4" max="36" value={size} onChange={e=>setSize(+e.target.value)}/></label>
          <label>Use a photo in HandArt<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
            const next=e.target.files?.[0]
            if(next){setFile(next);choose(1)}
            e.target.value=''
          }}/></label>
          {error&&<p role="alert">{error}</p>}
          {file&&<button type="button" onClick={()=>setFile(null)}>Restore sample photo</button>}
          <button type="button" onClick={()=>choose(selected)}>Reset recipe</button>
          <p>Images stay on this device.</p>
        </aside>
      </div>
    </div>
  </main>
}


