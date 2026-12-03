// The score stays close to D major and its relative minor. Adjacent voicings
// usually share two or three pitches, which continue sounding across the cut.
const voicings = {
  home: [50, 57, 62, 66],        // D
  horizon: [50, 57, 66, 76],     // Dadd9
  below: [47, 57, 62, 66],       // Bm7
  held: [43, 59, 62, 66],        // Gmaj7
  suspended: [45, 57, 62, 66],   // D/A
  ascending: [54, 57, 62, 76],   // Dadd9/F#
  air: [50, 57, 66, 73],         // Dmaj7
  distant: [47, 57, 66, 74],     // Bm7
  reflection: [54, 57, 62, 69],  // D/F#
} as const;

type Passage = {
  harmony: keyof typeof voicings;
  level: number;
  color: number;
  pulse: number;
};

const passages = {
  journal:       { harmony: "home",       level: .57, color: 2600, pulse: .24 },
  intro:         { harmony: "horizon",    level: .76, color: 2850, pulse: .33 },
  fold:          { harmony: "below",      level: .87, color: 2600, pulse: .62 },
  surface:       { harmony: "home",       level: .83, color: 2400, pulse: .41 },
  descending:    { harmony: "below",      level: .83, color: 1770, pulse: .35 },
  anchored:      { harmony: "held",       level: .71, color: 1580, pulse: .28 },
  releasing:     { harmony: "suspended",  level: .98, color: 2430, pulse: 2.05 },
  resurface:     { harmony: "home",       level: .82, color: 3000, pulse: .26 },
  drift:         { harmony: "horizon",    level: .66, color: 3200, pulse: .22 },
  transform:     { harmony: "ascending",  level: .86, color: 3500, pulse: .49 },
  sheet:         { harmony: "reflection", level: .62, color: 3200, pulse: .24 },
  folding:       { harmony: "below",      level: .81, color: 3280, pulse: .61 },
  flight:        { harmony: "air",        level: .87, color: 3900, pulse: .46 },
  'last-light':  { harmony: "distant",    level: .64, color: 2150, pulse: .31 },
  blackout:      { harmony: "distant",    level: .13, color: 1370, pulse: .22 },
  space:         { harmony: "reflection", level: .67, color: 2450, pulse: .34 },
  'tv-float':    { harmony: "held",       level: .56, color: 2210, pulse: .25 },
  'tv-fall':     { harmony: "below",      level: .74, color: 2720, pulse: .68 },
  'camera-dive': { harmony: "suspended",  level: .84, color: 2550, pulse: .84 },
  end:           { harmony: "reflection", level: .27, color: 1900, pulse: .23 },
  crane:         { harmony: "home",       level: .61, color: 3500, pulse: .23 },
  rain:          { harmony: "held",       level: .55, color: 2320, pulse: .23 },
  unfolding:     { harmony: "home",       level: .62, color: 2750, pulse: .31 },
} satisfies Record<string, Passage>;

// The little felt-key figure has room to breathe and keeps its place in the
// phrase when the scene advances. The last note of alternate phrases changes.
const phrase = [
  { note: 69, gap: .85 },
  { note: 76, gap: 1.50 },
  { note: 78, gap: 1.04 },
  { note: 74, gap: 4.61 },
] as const;

export type MusicCue = keyof typeof passages | "silent";
const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function createSoundtrack(context: AudioContext, output: AudioNode, initialVolume: number) {
  const volume = context.createGain();
  volume.gain.value = initialVolume;
  const scene = context.createGain();
  scene.gain.value = 0;
  const dip = context.createGain();
  const color = context.createBiquadFilter();
  color.frequency.value = 2600;
  color.Q.value = .45;
  const water = context.createBiquadFilter();
  water.frequency.value = 12000;
  water.Q.value = .55;
  color.connect(water).connect(scene).connect(dip).connect(volume).connect(output);

  const pad = context.createGain();
  const breath = context.createGain();
  breath.gain.value = .13;
  const pulse = context.createOscillator();
  pulse.frequency.value = .24;
  pulse.connect(breath).connect(pad.gain);
  pad.connect(color);
  pulse.start();

  const warmWave = context.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, .19, .075, .027]));
  const feltWave = context.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, .30, .11, .047, .019]));
  const voices = new Map<number, AudioParam>();
  let chord: readonly number[] = [];
  let cue: MusicCue = "silent";
  let depth = 0;
  let phraseTimer: number | undefined;
  let nextNote = 0;
  let phraseStep = 0;

  function sustain(note: number, time: number) {
    const source = context.createOscillator();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    source.setPeriodicWave(warmWave);
    source.frequency.value = hertz(note);
    gain.gain.value = 0;
    pan.pan.value = note < 54 ? 0 : (note % 2 ? -.32 : .32);
    source.connect(gain).connect(pan).connect(pad);
    source.start(time);
    voices.set(note, gain.gain);
    return gain.gain;
  }

  function voiceChord(next: readonly number[], time: number, blend: number) {
    for (const note of chord) {
      if (!next.includes(note)) voices.get(note)?.setTargetAtTime(0, time, blend);
    }
    for (const note of next) {
      if (chord.includes(note)) continue;
      const gain = voices.get(note) ?? sustain(note, time);
      gain.setTargetAtTime(note <= 54 ? .041 : .032, time, blend);
    }
    chord = next;
  }

  function playKey(note: number, time: number, level: number, panValue: number) {
    const source = context.createOscillator();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    source.setPeriodicWave(feltWave);
    source.frequency.value = hertz(note);
    pan.pan.value = panValue;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + .035);
    gain.gain.setTargetAtTime(0, time + .045, .49);
    source.connect(gain).connect(pan).connect(color);
    source.onended = () => { source.disconnect(); gain.disconnect(); pan.disconnect(); };
    source.start(time);
    source.stop(time + 2.8);
  }

  function schedulePhrase() {
    if (context.state !== "running" || document.hidden) return;
    const now = context.currentTime;
    nextNote = Math.max(nextNote, now + .025);
    if (nextNote > now + .13) return;
    const index = phraseStep % phrase.length;
    const { note, gap } = phrase[index];
    const variation = index === 3 && Math.floor(phraseStep / phrase.length) % 2;
    const pitch = variation ? 73 : note;
    const level = index === 0 ? .035 : .026;
    playKey(pitch, nextNote, level, -.18);
    playKey(pitch, nextNote + .29, level * .26, .40);
    phraseStep++;
    nextNote += gap;
  }

  return {
    play(next: MusicCue, duration = 2.8) {
      if (next === cue) return;
      const now = context.currentTime;
      cue = next;
      if (next === "silent") {
        window.clearInterval(phraseTimer);
        phraseTimer = undefined;
        scene.gain.setTargetAtTime(0, now, .27);
        voiceChord([], now, .45);
        return;
      }
      if (phraseTimer === undefined) {
        nextNote = now + .55;
        phraseTimer = window.setInterval(schedulePhrase, 75);
      }

      const passage = passages[next];
      // Let the shared notes carry on, with enough overlap for the changed
      // voices to resolve across the image transition.
      const blend = next === "releasing" ? Math.max(.22, duration * .29) : .81;
      voiceChord(voicings[passage.harmony], now, blend);
      scene.gain.setTargetAtTime(passage.level, now, next === "blackout" ? .29 : blend);
      pulse.frequency.setTargetAtTime(passage.pulse, now, blend);
      color.frequency.setTargetAtTime(passage.color, now, blend);

      if (next === "resurface") {
        // Make space for the snap while leaving the harmony and phrase intact.
        dip.gain.cancelScheduledValues(now);
        dip.gain.setTargetAtTime(.35, now, .025);
        dip.gain.setTargetAtTime(1, now + .15, .55);
      }
    },
    setDepth(amount: number) {
      if (amount === depth || (Math.abs(depth - amount) < .02 && amount > 0 && amount < 1)) return;
      depth = amount;
      water.frequency.setTargetAtTime(12000 * (.21 ** depth), context.currentTime, .18);
    },
    setVolume(level: number) {
      volume.gain.setTargetAtTime(level, context.currentTime, .025);
    },
  };
}
