const GameEffects = (() => {
  let audio;
  function enable(event) {
    if (!event.target.closest?.('#games, #games-tab') || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  document.addEventListener('pointerdown', enable, true);
  document.addEventListener('keydown', enable, true);

  function chime() {
    if (audio?.state !== 'running') return;
    [660, 880].forEach((frequency, index) => {
      const start = audio.currentTime + index * .085;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.075, start+.025);
      gain.gain.exponentialRampToValueAtTime(.0001, start+.43);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start+.44);
    });
  }
  return { chime };
})();
