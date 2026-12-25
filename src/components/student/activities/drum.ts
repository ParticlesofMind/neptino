let context: AudioContext | null = null

function hit(audio: AudioContext, isStrong: boolean, at: number) {
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.frequency.setValueAtTime(isStrong ? 170 : 320, at)
  tone.frequency.exponentialRampToValueAtTime(isStrong ? 48 : 200, at + 0.12)
  volume.gain.setValueAtTime(isStrong ? 0.9 : 0.12, at)
  volume.gain.exponentialRampToValueAtTime(0.001, at + (isStrong ? 0.32 : 0.08))
  tone.connect(volume).connect(audio.destination)
  tone.start(at)
  tone.stop(at + 0.35)
}

export const BEAT_MS = 330

/** Plays a row of beats on a drum, one for each syllable. Call it from a tap: phones only allow sound after one. */
export function playBeats(beats: boolean[]) {
  if (typeof AudioContext === "undefined") return
  context ??= new AudioContext()
  const audio = context
  void audio.resume().then(() => beats.forEach((isStrong, index) => hit(audio, isStrong, audio.currentTime + 0.05 + (index * BEAT_MS) / 1000)))
}
