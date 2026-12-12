// A folded interference field rendered on a smaller texture, then sampled by the cell grid.
export const silk = {
  colors: ['#0B1026','#3D46E8','#B18CFF','#FFD6E7'],
  speed:40, zoom:50, intensity:55, paramA:50, warp:0, detail:50, contrast:45,
  brightness:50, saturation:50, grain:12, seed:1, animated:true,
}
const palette=silk.colors.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
export function renderSilk(ctx:CanvasRenderingContext2D,frame:ImageData,seconds:number){
  const p=silk
  const t=p.animated?seconds*p.speed/100:0
  const {width:w,height:h,data}=frame
  const scale=2*(p.zoom/50)/h
  let seed=p.seed
  let k=0
  for(let y=0;y<h;y++){
    const v=(y-h/2)*scale
    for(let x=0;x<w;x++){
      const u=(x-w/2)*scale
      const twist=Math.sin(v*2.2+t+Math.sin(u*2.1-t*.53))*p.intensity/100
      const fold=u*.43+v+twist+Math.cos(u*1.9+v*1.25+t*.63)*p.paramA/100
      const warp=Math.sin(fold*3.6-t*.48)*(.22+p.warp/100)
      const phase=(fold+warp)*4.1+u*1.7+Math.sin(v*3.2-t)*.7
      const broad=.5+.5*Math.sin(phase)
      const fine=.5+.5*Math.sin(phase*3.2+u*2.3-t*.23)
      const light=broad*.85+fine*p.detail*.003
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const value=clamp((light-.5)*p.contrast/45+p.brightness/100+(seed/4294967296-.5)*p.grain/100)
      const idx=Math.min(2,Math.floor(value*3)),mix=value*3-idx
      for(let c=0;c<3;c++){
        const channel=palette[idx][c]*(1-mix)+palette[idx+1][c]*mix
        data[k++]=value*255+(channel-value*255)*p.saturation/50
      }
      data[k++]=255
    }
  }
  ctx.putImageData(frame,0,0)
}
