(() => {
const recordings = {
  "oh no the kid in the middle is hungry now": "narration/oh-no-the-kid-in-the-middle-is-hungry-now.mp3",
  "this little one is a kid": "narration/this-little-one-is-a-kid.mp3",
  "this big one is this kids mom": "narration/this-big-one-is-this-kids-mom.mp3",
  "this little one is this kids sister": "narration/this-little-one-is-this-kids-sister.mp3",
  "oh no the kid in the middle is sad now": "narration/oh-no-the-kid-in-the-middle-is-sad-now.mp3",
  "this big one is this kids teacher": "narration/this-big-one-is-this-kids-teacher.mp3",
  "the kids mom or the kids teacher": "narration/the-kids-mom-or-the-kids-teacher.mp3",
  "the kids teacher or the kids mom": "narration/the-kids-teacher-or-the-kids-mom.mp3",
  "thank you for playing": "narration/thank-you-for-playing.mp3",
  "this little one is this kids classmate": "narration/this-little-one-is-this-kids-classmate.mp3",
  "oh look here is a house": "narration/oh-look-here-is-a-house.mp3",
  "oh look here is a school": "narration/oh-look-here-is-a-school.mp3",
  "this is a room inside the house": "narration/this-is-a-room-inside-the-house.mp3",
  "this is a room inside the school": "narration/this-is-a-room-inside-the-school.mp3",
  "they are all at the house": "narration/they-are-all-at-the-house.mp3",
  "they are all at the school": "narration/they-are-all-at-the-school.mp3",
  "at the house who will give the kid in the middle a hug now that theyre sad": "narration/at-the-house-who-will-give-the-kid-in-the-middle-a-hug-now-that-theyre-sad.mp3",
  "at the school who will give the kid in the middle a hug now that theyre sad": "narration/at-the-school-who-will-give-the-kid-in-the-middle-a-hug-now-that-theyre-sad.mp3",
  "oh no at the house the kid in the middle dropped a heavy box": "narration/oh-no-at-the-house-the-kid-in-the-middle-dropped-a-heavy-box.mp3",
  "at the house who will help the kid in the middle pick up the heavy box": "narration/at-the-house-who-will-help-the-kid-in-the-middle-pick-up-the-heavy-box.mp3",
  "oh no at the school the kid in the middle dropped a heavy box": "narration/oh-no-at-the-school-the-kid-in-the-middle-dropped-a-heavy-box.mp3",
  "at the school who will help the kid in the middle pick up the heavy box": "narration/at-the-school-who-will-help-the-kid-in-the-middle-pick-up-the-heavy-box.mp3",
  "who helps where": "narration/who-helps-where.mp3",
  "look at each story when its time to choose tap the person you think will help": "narration/look-at-each-story-when-its-time-to-choose-tap-the-person-you-think-will-help.mp3",
  "this big one is this kids coach": "narration/this-big-one-is-this-kids-coach.mp3",
  "the kids sister or the kids classmate": "narration/the-kids-sister-or-the-kids-classmate.mp3",
  "the kids classmate or the kids sister": "narration/the-kids-classmate-or-the-kids-sister.mp3",
  "the kids teacher or the kids coach": "narration/the-kids-teacher-or-the-kids-coach.mp3",
  "the kids coach or the kids teacher": "narration/the-kids-coach-or-the-kids-teacher.mp3",
  "all done": "narration/all-done.mp3",
  "all done thank you for playing": [
    "narration/all-done.mp3",
    "narration/thank-you-for-playing.mp3"
  ]
};
// Per-slide recordings. Reuse the audio element so one tap can start a whole slide on mobile.
window.createStudyNarrator = function createStudyNarrator({onStatus = () => {}, onChoiceCue = () => {}} = {}) {
  const audio = new Audio();
  audio.preload = 'auto';
  // Seconds in each options recording: first name starts, second name starts, second name ends.
  // The options are always spoken in the same left-to-right order as the displayed helpers.
  const nameCues = {
    'the-kids-mom-or-the-kids-teacher.mp3': [0.50, 1.50, 2.44],
    'the-kids-teacher-or-the-kids-mom.mp3': [0.68, 1.84, 2.52],
    'the-kids-teacher-or-the-kids-coach.mp3': [0.46, 1.62, 2.72],
    'the-kids-coach-or-the-kids-teacher.mp3': [0.46, 1.50, 2.50],
    'the-kids-sister-or-the-kids-classmate.mp3': [0.60, 1.78, 2.92],
    'the-kids-classmate-or-the-kids-sister.mp3': [0.58, 1.86, 2.74]
  };
  let active = null;
  let cues = null;
  let frame = 0;
  let currentSide = null;

  function showSide(side) {
    if (side === currentSide) return;
    currentSide = side;
    onChoiceCue(side);
  }
  function clearHighlight() {
    cancelAnimationFrame(frame);
    frame = 0;
    showSide(null);
  }
  function followNames() {
    frame = 0;
    if (!cues || !active || audio.paused || audio.ended) return showSide(null);
    const [first, second, end] = cues;
    const time = audio.currentTime;
    if (time < first || time >= end) showSide(null);
    else showSide(time < second ? 'left' : 'right');
    if (time < end) frame = requestAnimationFrame(followNames);
  }
  audio.addEventListener('playing', () => {
    if (cues && !frame) followNames();
  });
  for (const event of ['pause', 'waiting', 'seeking']) {
    audio.addEventListener(event, clearHighlight);
  }
  function stop() {
    const request = active;
    active = null;
    cues = null;
    clearHighlight();
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    if (request) request.resolve(false);
  }
  function play(lines) {
    stop();
    const sources = [];
    for (const line of lines) {
      const textKey = line.text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
      const urls = line.audio || recordings[textKey];
      if (!urls) {
        onStatus('Recording unavailable');
        return Promise.resolve(false);
      }
      sources.push(...(Array.isArray(urls) ? urls : [urls]));
    }
    return new Promise(resolve => {
      const request = {resolve, next: 0};
      active = request;
      function finish(success, status) {
        if (active !== request) return;
        active = null;
        cues = null;
        clearHighlight();
        audio.onended = null;
        audio.onerror = null;
        onStatus(status);
        resolve(success);
      }
      function next() {
        if (active !== request) return;
        if (request.next === sources.length) return finish(true, 'Replay available');
        const url = sources[request.next++];
        clearHighlight();
        cues = nameCues[url.split('/').pop()] || null;
        audio.onended = next;
        audio.onerror = () => finish(false, 'Recording unavailable');
        audio.src = url;
        onStatus('Playing narration');
        audio.play().catch(error => finish(false,
          error.name === 'NotAllowedError' ? 'Tap Play narration' : 'Tap to replay'));
      }
      next();
    });
  }
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {if (document.hidden && active) {stop();onStatus('Tap to replay');}});
  return {play, stop};
};

})();
