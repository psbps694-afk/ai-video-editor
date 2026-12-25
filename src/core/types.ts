export type Aspect = '9:16' | '16:9' | '1:1' | '4:5'
export type Lang = 'en' | 'hi'
export interface Media { id: string; kind: 'video' | 'image' | 'audio'; name: string; dur: number; w: number; h: number; hasAudio: boolean; fps: number; size: number; builtin?: string }
export interface Kf { t: number; x: number; y: number; scale: number; rot: number; opacity: number }
export interface Adj { brightness: number; contrast: number; saturation: number; temperature: number; tint: number }
export interface Look extends Adj { lut: string; lutAmt: number; grain: number; glow: number; vignette: number; bars: number }
export type RampId = 'none' | 'montage' | 'hero' | 'bullet' | 'jump' | 'flashin' | 'flashout'
export type BlendId = 'normal' | 'screen' | 'multiply' | 'overlay' | 'soft' | 'lighten' | 'darken' | 'add' | 'difference'
export type MaskShape = 'none' | 'circle' | 'rect' | 'heart' | 'linear' | 'mirror'
export type TransId = 'none' | 'fade' | 'black' | 'white' | 'slide' | 'push' | 'zoom' | 'whip' | 'wipe' | 'glitch' | 'spin'
export type AnimId = 'none' | 'fade' | 'pop' | 'up' | 'down' | 'left' | 'type' | 'zoom' | 'wiggle'
export interface Base { id: string; x: number; y: number; scale: number; rot: number; opacity: number; kf: Kf[]; blend: BlendId }
/** a piece of a video or picture. Used on the main track and for picture-in-picture. */
export interface Clip extends Base {
  media: string; in: number; out: number; speed: number; ramp: RampId; reverse: boolean; freeze: number
  flip: boolean; crop: { l: number; t: number; r: number; b: number }; fit: 'fill' | 'blur' | 'black'
  fix: Adj; adj: Adj; lut?: { id: string; amt: number }
  vol: number; fadeIn: number; fadeOut: number
  bg: { mode: 'none' | 'blur' | 'remove' | 'color' | 'image'; amt: number; color: string; media?: string }
  key: { on: boolean; color: string; sim: number; smooth: number }
  mask: { shape: MaskShape; size: number; feather: number; invert: boolean; x: number; y: number }
  trans: { type: TransId; dur: number }
  /** face path in source time, 0..1 of the picture */
  pan: { t: number; x: number; y: number }[]; panOn: boolean
}
export interface VideoItem extends Clip { kind: 'pip'; start: number }
export interface TextItem extends Base {
  kind: 'text'; start: number; dur: number; text: string; font: string; size: number; color: string
  bg: string; bgAlpha: number; stroke: string; strokeW: number; shadow: number; weight: number; upper: boolean
  align: 'left' | 'center' | 'right'; anim: AnimId; animOut: AnimId; behind: boolean; role: 'text' | 'title' | 'name' | 'intro' | 'outro' | 'watermark'; sub?: string; accent?: string
  card?: string; wrap?: number; fx?: Fx; c2?: string
}
export interface StickerItem extends Base { kind: 'sticker'; start: number; dur: number; sticker: string; color: string; anim: AnimId; animOut: AnimId }
export type Item = VideoItem | TextItem | StickerItem
export interface AudioItem { id: string; kind: 'music' | 'sfx' | 'voice'; media: string; start: number; in: number; dur: number; vol: number; fadeIn: number; fadeOut: number; loop: boolean; duck: boolean }
export interface Word { id: string; s: number; e: number; t: string; r?: string; key?: boolean }
export type Fx = 'neon' | 'hollow' | '3d' | 'grad' | 'sticker' | 'double'
export type CapStyle = 'clean' | 'bold' | 'box' | 'karaoke' | 'serif' | 'bar'
export interface Captions { on: boolean; style: CapStyle; font: string; size: number; color: string; hi: string; y: number; script: 'orig' | 'latin'; words: number; upper: boolean; anim: 'none' | 'pop' | 'fade' | 'up'; fx?: Fx; c2?: string; box?: string }
export interface Analysis {
  v: number; dur: number; hasSpeech: boolean; speech: [number, number][]; noise: number; lufs: number; clip: number
  scenes: number[]; luma: number; contrast: number; sat: number; rgb: [number, number, number]; lumaLow: number; lumaHigh: number
  shots: { s: number; e: number; luma: number; lo: number; hi: number; rgb: [number, number, number]; sat: number; motion: number; sharp: number }[]
  motion: number; shake: number; faces: { t: number; x: number; y: number; w: number }[]; faceRatio: number; textLike: boolean
  fillers: number; wpm: number; asr: 'none' | 'done' | 'failed' | 'skipped'; asrNote?: string; lang?: string; env: number[]; best: number[]
}
export interface Score { total: number; hook: number; light: number; sound: number; pace: number; captions: number; tips: { en: string; hi: string }[] }
export interface Project {
  id: string; v: 1; name: string; created: number; updated: number; aspect: Aspect; styleId: string
  media: Record<string, Media>; clips: Clip[]; items: Item[]; audio: AudioItem[]; words: Record<string, Word[]>
  captions: Captions; look: Look; bgColor: string
  sound: { clean: boolean; voice: boolean; duck: number; master: boolean }
  analysis: Record<string, Analysis>; score?: Score; scoreBefore?: number; brand: { name: string; role: string }
  customLuts: Record<string, { name: string; size: number }>
  thumb?: string
}
