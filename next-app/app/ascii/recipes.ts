import {silk} from './silk'
const fx=(intensity:number)=>({enabled:true,intensity})
const shared={
  animated:true, animSpeed:fx(100), animIntensity:fx(60), brightness:0,
  saturation:100, invert:false, blurType:'off', useSourceColor:true,
  toneCurve:[{x:0,y:0},{x:1,y:1}], styleBlend:0, customChars:'',
}
export const recipes=[
  {...shared,name:'Silk صث',shaderSource:'silk',shader:silk,renderMode:'dither',
    bgMode:'none',cellSize:9,coverage:100,contrast:158,density:20,tintOpacity:0,
    edgeEmphasis:0,animStyle:'pulse',charSet:'standard',pfx:{}},
  // Neutral glyphs so the green overlay tint colors them; source colors are too dark here.
  {...shared,name:'HandArt',useSourceColor:false,foreground:'#e8ffe8',shaderSource:'',renderMode:'hexdump',bgMode:'solid',
    background:'#000000',bgOpacity:100,cellSize:12,coverage:93,contrast:115,density:0,
    charSet:'binary',edgeEmphasis:40,tint:'#00ff66',tintOpacity:45,overlayBlend:'overlay',
    animStyle:'flicker',pfx:{vignette:fx(38),scanLines:fx(28),chromatic:fx(40),bloom:fx(60),
      filmGrain:fx(40),glitch:fx(20)}}
]
export const modes='characters dither mosaic pixel dots cross diamond voxel lego mixed lines diagonal braille disco hexdump matrix rings hearts stars hexagons triangles bubbles hatch contour halfblocks'.split(' ')

