/* Keep one unlocked media element for narration, cues, and each action's sound. */
(() => {
  const tracks = window.KShareEvelynMap || {};
  let media;
  let pending;
  let animation = 0;
  let generation = 0;

  function available(text) {
    return Array.isArray(tracks[text]) && tracks[text].length > 0;
  }

  function detach() {
    cancelAnimationFrame(animation);
    if (media) {
      media.onended = null;
      media.onerror = null;
    }
  }

  function stop() {
    generation++;
    detach();
    if (media) media.pause();
    if (pending) {
      const resolve = pending;
      pending = null;
      resolve(false);
    }
  }

  function play(text, onComplete, {onTime, effect} = {}) {
    stop();
    if (!available(text)) return Promise.resolve(false);
    if (!media) media = new Audio();
    const request = generation;
    const recordings = tracks[text];
    const files = effect ? [...recordings, effect] : recordings;
    return new Promise(resolve => {
      pending = resolve;
      function finish(success) {
        if (request !== generation || pending !== resolve) return;
        detach();
        pending = null;
        if (onTime) onTime(null, 0);
        resolve(success);
        if (success && typeof onComplete === 'function') onComplete();
      }

      function playAt(index) {
        if (request !== generation) return;
        cancelAnimationFrame(animation);
        if (index === files.length) { finish(true); return; }
        const file = files[index];
        const isVoice = index < recordings.length;
        function tick() {
          if (request !== generation || pending !== resolve) return;
          onTime(file, media.currentTime * 1000);
          animation = requestAnimationFrame(tick);
        }
        if (onTime) onTime(null, 0);
        media.onended = () => playAt(index + 1);
        media.onerror = () => finish(false);
        media.src = file;
        if (onTime && isVoice) animation = requestAnimationFrame(tick);
        const playback = media.play();
        if (playback && playback.catch) playback.catch(() => finish(false));
      }
      playAt(0);
    });
  }
  window.KShareEvelyn = { available, play, stop };
})();
