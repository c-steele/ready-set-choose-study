/* Shared, interruptible playback of NaturalReader Evelyn MP3s. */
(() => {
  const tracks = window.KShareEvelynMap || {};
  let current = null;
  let pending = null;
  let generation = 0;

  function available(text) {
    return Array.isArray(tracks[text]) && tracks[text].length > 0;
  }

  function stop() {
    generation += 1;
    if (current) {
      current.onended = null;
      current.onerror = null;
      current.pause();
    }
    if (pending) {
      const resolve = pending;
      pending = null;
      resolve(false);
    }
  }

  function play(text, onComplete) {
    stop();
    if (!available(text)) return Promise.resolve(false);
    const request = generation;
    const files = tracks[text];
    return new Promise(resolve => {
      pending = resolve;
      function finish(success) {
        if (request !== generation || pending !== resolve) return;
        pending = null;
        current.onended = null;
        current.onerror = null;
        resolve(success);
        if (success && typeof onComplete === 'function') onComplete();
      }
      function playAt(index) {
        if (request !== generation) return;
        if (index === files.length) { finish(true); return; }
        // Use the same media element throughout the study so a participant's
        // first audio interaction also unlocks the rest of a multi-clip prompt.
        if (!current) current = new Audio();
        current.onended = () => playAt(index + 1);
        current.onerror = () => finish(false);
        current.src = files[index];
        const playback = current.play();
        if (playback && playback.catch) playback.catch(() => finish(false));
      }
      playAt(0);
    });
  }
  window.KShareEvelyn = { available, play, stop };
})();
