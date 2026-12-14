const scores: Record<string, number[]> = {
  greeting:[493.88,659.25], happy:[523.25,659.25,783.99], curious:[622.25,554.37],
  celebrate:[523.25,659.25,783.99,1046.5], timer:[440,659.25], wake:[329.63,493.88,659.25],
  sleep:[493.88,392,329.63], touch:[523.25], alert:[587.33,783.99,659.25],
}
let context: AudioContext | undefined
export function unlockAudio() {
  try { context ??= new AudioContext(); void context.resume().catch(() => {}) } catch {}
}
export function playTone(name:string, volume:number) {
  if (!volume) return
  try {
    context ??= new AudioContext()
    const audio=context
    if (audio.state !== 'running') void audio.resume().catch(() => {})
    const start=audio.currentTime+.006
    for (const [index,note] of (scores[name] ?? scores.touch).entries()) {
      const oscillator=audio.createOscillator(), gain=audio.createGain()
      const offset=start+index*.089
      oscillator.type=index%2 ? 'sine' : 'triangle'
      oscillator.frequency.value=note
      gain.gain.setValueAtTime(.0001,offset)
      gain.gain.exponentialRampToValueAtTime(volume/100*.095+.0001,offset+.027)
      gain.gain.exponentialRampToValueAtTime(.0001,offset+.21)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start(offset);oscillator.stop(offset+.22)
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
    }
  } catch {}
}
