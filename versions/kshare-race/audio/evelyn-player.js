/* Keep one unlocked media element for narration, cues, and each action's sound. */
(() => {
  const tracks = window.KShareEvelynMap || {};
  let media;
  let pending;
  let animation = 0;
  let generation = 0;
  let holdCount = 0;
  let playCurrent = null;
  const delays = new Set();

  function delay(milliseconds, signal) {
    return new Promise(resolve => {
      let remaining = milliseconds;
      let startedAt = 0;
      let timer = null;
      function settle(completed) {
        clearTimeout(timer);
        delays.delete(clock);
        signal?.removeEventListener('abort', cancel);
        resolve(completed);
      }
      function cancel() { settle(false); }
      const clock = {
        start() {
          startedAt = performance.now();
          timer = setTimeout(() => settle(true), remaining);
        },
        pause() {
          if (timer === null) return;
          clearTimeout(timer);
          remaining = Math.max(0, remaining - (performance.now() - startedAt));
          timer = null;
        }
      };
      if (signal?.aborted) { resolve(false); return; }
      delays.add(clock);
      signal?.addEventListener('abort', cancel, {once:true});
      if (!holdCount) clock.start();
    });
  }

  function suspend() {
    if (++holdCount === 1) {
      delays.forEach(clock => clock.pause());
      media?.pause();
    }
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      if (--holdCount !== 0) return;
      delays.forEach(clock => clock.start());
      playCurrent?.();
    };
  }

  function available(text) {
    return Array.isArray(tracks[text]) && tracks[text].length > 0;
  }

  function detach() {
    cancelAnimationFrame(animation);
    if (media) {
      media.onended = null;
      media.onerror = null;
    }
    playCurrent = null;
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
        let playbackAttempt = 0;
        const startCurrent = () => {
          if (holdCount || request !== generation || pending !== resolve) return;
          const attempt = ++playbackAttempt;
          const playback = media.play();
          playback?.catch(() => {
            if (playCurrent !== startCurrent || holdCount || attempt !== playbackAttempt) return;
            finish(false);
          });
        };
        playCurrent = startCurrent;
        if (!holdCount) startCurrent();
      }
      playAt(0);
    });
  }
  window.KShareEvelyn = { available, play, stop, suspend, delay };
})();
