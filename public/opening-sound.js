// The sounds of the opening animation: the wallet lands, two paws tap it and the cat pops up. The browser makes them, so there is no
// file to load. It is a script of its own, like theme.js, because the wallet lands before the app's code is there.
// The times are those of src/opening.css. src/ui/sound.ts keeps the choice to turn it off.
(function () {
  try {
    if (localStorage.getItem("yuki-sound") === "off") return;
  } catch (e) {}
  const splash = document.getElementById("opening");
  // None with reduced motion, where nothing moves.
  const land = splash
    ?.getAnimations({ subtree: true })
    .find((a) => a.animationName === "opening-land");
  if (!land) return;

  let ctx, out;
  try {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.connect(ctx.destination);
  } catch (e) {
    return; // no sound here
  }

  /** Fades in and out, so that nothing clicks. */
  function envelope(at, length, loud) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    gain.connect(out);
    return gain;
  }
  function tone(at, type, from, to, length, loud) {
    const wave = ctx.createOscillator();
    wave.type = type;
    wave.frequency.setValueAtTime(from, at);
    wave.frequency.exponentialRampToValueAtTime(to, at + length * 0.7);
    wave.connect(envelope(at, length, loud));
    wave.start(at);
    wave.stop(at + length);
  }
  function thump(at, length, loud) {
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * length),
      ctx.sampleRate,
    );
    const noise = buffer.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 900;
    source.connect(soft).connect(envelope(at, length, loud));
    source.start(at);
  }

  /** In milliseconds after the wallet starts to fall. A phone's speaker hardly plays low tones, so the thud starts higher. */
  const SOUNDS = [
    [
      390,
      (at) => {
        tone(at, "triangle", 320, 95, 0.24, 0.5);
        thump(at, 0.09, 0.35);
      },
    ],
    [650, (at) => tone(at, "triangle", 760, 430, 0.08, 0.22)],
    [820, (at) => tone(at, "triangle", 880, 500, 0.08, 0.22)],
    [1000, (at) => tone(at, "sine", 260, 800, 0.42, 0.32)],
  ];
  const OVER = 1500;

  const passed = () => document.timeline.currentTime - land.startTime;
  let started = false;
  let over = false;
  // Only while the audio runs: its clock stands still when the phone blocks it, so what is planned then would play late.
  function play() {
    if (started || over || ctx.state !== "running") return;
    started = true;
    const now = passed();
    for (const [moment, sound] of SOUNDS)
      if (moment >= now) sound(ctx.currentTime + (moment - now) / 1000);
  }
  function stop() {
    if (over) return;
    over = true;
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => ctx.close().catch(() => {}), 150);
  }

  splash.addEventListener("click", stop); // skipped
  ctx.resume().catch(() => {});
  land.ready.then(() => {
    ctx.onstatechange = play;
    play();
    setTimeout(stop, OVER - passed());
  }, stop);
})();
