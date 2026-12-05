'use strict';
(() => {
  const introStyles = new URL('intro.css?v=pause-pair-6', document.currentScript.src).href;
  const narration = [
  "Welcome, grown-ups! Thank you for helping your child take part. First, we’ll get the sound and screen ready. Then your child will listen to stories about sharing and choose pictures on the screen. You can help with the device, but please let your child choose the answers.",
  "Before you begin, use one screen and place it in front of your child. Turn the sound to a comfortable volume. Your child can point or click to choose. There are no right or wrong answers, and you and your child can stop at any time.",
  "Let's check the camera. Put the screen directly in front of your child. Keep their full face and shoulders in view, and avoid a bright window behind them. Use one screen, and keep the webcam centered above the screen your child is watching.",
  "Grown-up setup is finished. Now it's your child's turn. Please invite your child to sit in front of the screen. Grown-ups, you may help with the device, but please let your child choose. There are no right or wrong answers. The pages are read aloud. When your child is ready, press the green button to continue.",
  "Hi there! Welcome to Sharing Stories! We are going to look at pictures and play a choosing game. Listen to each page. When you see two kids, choose the one you pick. When you are ready, hit the green button to start."
];

  function progress(activeStep) {
    const labels = ['Welcome', 'Quick check', 'Camera', 'Child’s turn'];
    const steps = labels.map((label, index) => {
      const step = index + 1;
      const state = step < activeStep ? 'complete' : step === activeStep ? 'active' : '';
      const current = step === activeStep ? ' aria-current="step"' : '';
      return `<span class="ksize-parent-progress-step ${state}"${current}><i>${step < activeStep ? '✓' : step}</i><b>${label}</b></span>`;
    });
    return `<nav class="ksize-parent-progress" aria-label="Grown-up setup progress">${steps.join('')}</nav>`;
  }

  function narrationControls() {
    return `<aside class="ksize-parent-narration-controls">
      <button class="ksize-parent-narration-toggle" type="button" aria-pressed="false">Read instructions without narration</button>
      <p>This setting applies to the grown-up pages. Your child’s stories will still be read aloud.</p>
      <details class="ksize-parent-transcript"><summary>Read the instructions</summary><p></p></details>
    </aside>`;
  }

  const pages = [
    `
      <main class="ksize-shell ksize-setup-shell">
        <section class="ksize-screen ksize-setup-screen ksize-parent-welcome-screen">
          ${progress(1)}
          <header class="ksize-parent-welcome-header">
            <span class="ksize-setup-eyebrow">Sharing Stories</span>
            <h1 class="ksize-setup-title">Welcome, grown-ups!</h1>
            <p class="ksize-parent-welcome-lead">Thank you for helping your child take part. We’ll get set up together.</p>
          </header>
          <div class="ksize-parent-welcome-grid">
            <article class="ksize-parent-welcome-card">
              <span class="ksize-parent-welcome-icon ksize-icon-bob" aria-hidden="true">◉</span>
              <h2>Quick setup</h2>
              <p>Check the sound, screen, and camera.</p>
            </article>
            <article class="ksize-parent-welcome-card">
              <span class="ksize-parent-welcome-icon ksize-icon-pulse" aria-hidden="true">▶</span>
              <h2>Your child plays</h2>
              <p>Listen to stories and choose pictures.</p>
            </article>
            <article class="ksize-parent-welcome-card">
              <span class="ksize-parent-welcome-icon ksize-icon-heart" aria-hidden="true">♡</span>
              <h2>Stay close by</h2>
              <p>Help with the device and let your child choose.</p>
            </article>
          </div>
          <div class="ksize-parent-flow-note">
            <strong>How the game moves</strong>
            <span>Story pages move on after the sound finishes. On a choice page, tap the picture your child picks.</span>
          </div>
          <button class="ksize-parent-listen ksize-parent-welcome-audio" type="button"><span aria-hidden="true">▶</span><span>Listen</span></button>
          <footer class="ksize-setup-footer">
            <p>The next pages are for the grown-up.</p>
            <button class="ksize-setup-next ksize-parent-welcome-next" type="button"><span>Let’s get set up</span><span aria-hidden="true">➜</span></button>
          </footer>
          ${narrationControls()}
        </section>
      </main>
    `,
    `
      <main class="ksize-shell ksize-setup-shell">
        <section class="ksize-screen ksize-setup-screen">
          ${progress(2)}
          <header class="ksize-setup-heading">
            <span class="ksize-setup-eyebrow">A quick note for the grown-up</span>
            <h1 class="ksize-setup-title">Get ready to play</h1>
            <p class="ksize-setup-intro">A few important details, then three quick checks.</p>
          </header>
          <div class="ksize-before-begin-card">
            <strong>Before you begin</strong>
            <span>Your child will hear stories about kids sharing snacks and toys.</span>
            <span>You and your child may stop at any time</span>
            <span>There are no right or wrong answers in this game</span>
            <span>The pages are read aloud, so your child does not need to read</span>
            <span>Story pages move on after the sound finishes. On a choice page, tap the picture your child picks.</span>
          </div>
          <h2 class="ksize-quick-checks-heading">Three quick checks</h2>
          <div class="ksize-setup-list">
            <article class="ksize-setup-card">
              <span class="ksize-setup-number">1</span>
              <div class="ksize-setup-copy">
                <h2>Make the game easy to see</h2>
                <p>Use one screen and place it in front of your child.</p>
              </div>
              <div class="ksize-setup-picture ksize-screen-picture" aria-hidden="true">
                <span class="ksize-monitor">
                  <span class="ksize-monitor-scene"><i></i><i></i><i></i></span>
                  <span class="ksize-monitor-stand"></span>
                </span>
                <span class="ksize-setup-check">✓</span>
                <span class="ksize-setup-spark ksize-setup-spark-1">✦</span>
              </div>
            </article>
            <article class="ksize-setup-card">
              <span class="ksize-setup-number">2</span>
              <div class="ksize-setup-copy">
                <h2>Check the sound</h2>
                <p>Turn the sound to a comfortable volume.</p>
              </div>
              <div class="ksize-setup-picture ksize-sound-picture" aria-hidden="true">
                <span class="ksize-speaker">▶</span>
                <span class="ksize-sound-wave ksize-sound-wave-1"></span>
                <span class="ksize-sound-wave ksize-sound-wave-2"></span>
                <span class="ksize-sound-wave ksize-sound-wave-3"></span>
              </div>
            </article>
            <article class="ksize-setup-card">
              <span class="ksize-setup-number">3</span>
              <div class="ksize-setup-copy">
                <h2>Let your child choose</h2>
                <p>Your child can point or click to choose.</p>
                <p class="ksize-no-right-wrong-reminder">There are no right or wrong answers in this game.</p>
              </div>
              <div class="ksize-setup-picture ksize-choice-picture" aria-hidden="true">
                <span class="ksize-choice-dot ksize-choice-dot-left">A</span>
                <span class="ksize-choice-hand">☝</span>
                <span class="ksize-choice-dot ksize-choice-dot-right">B</span>
              </div>
            </article>
          </div>
          <button class="ksize-parent-listen ksize-quick-checks-audio" type="button"><span aria-hidden="true">▶</span><span>Listen</span></button>
          <footer class="ksize-setup-footer">
            <button class="ksize-setup-next" type="button"><span>Ready</span><span aria-hidden="true">➜</span></button>
          </footer>
          ${narrationControls()}
        </section>
      </main>
    `,
    `
      <main class="ksize-shell ksize-setup-shell">
        <section class="ksize-screen ksize-setup-screen ksize-camera-screen">
          ${progress(3)}
          <header class="ksize-setup-heading">
            <span class="ksize-setup-eyebrow">Camera check</span>
            <h1 class="ksize-setup-title">Set up the camera</h1>
            <p class="ksize-setup-intro">Check the screen position using the examples below.</p>
          </header>
          <div class="ksize-camera-layout">
            <div class="ksize-camera-instructions">
              <article class="ksize-camera-tip">
                <span class="ksize-camera-tip-number">1</span>
                <span class="ksize-camera-tip-icon ksize-camera-center-icon" aria-hidden="true"><i></i></span>
                <div>
                  <h2>Center the camera</h2>
                  <p>Put the screen directly in front of your child.</p>
                </div>
              </article>
              <article class="ksize-camera-tip">
                <span class="ksize-camera-tip-number">2</span>
                <span class="ksize-camera-tip-icon ksize-camera-frame-icon" aria-hidden="true"><i></i></span>
                <div>
                  <h2>Frame head and shoulders</h2>
                  <p>Keep their full face and shoulders in view.</p>
                </div>
              </article>
              <article class="ksize-camera-tip">
                <span class="ksize-camera-tip-number">3</span>
                <span class="ksize-camera-tip-icon ksize-camera-light-icon" aria-hidden="true">☀</span>
                <div>
                  <h2>Check the light</h2>
                  <p>Avoid a bright window behind your child.</p>
                </div>
              </article>
            </div>
            <section class="ksize-camera-examples-panel" aria-labelledby="camera-examples-title">
              <h2 class="ksize-camera-examples-title" id="camera-examples-title">Use these examples to check your setup</h2>
              <div class="ksize-camera-example-grid">
                <figure class="ksize-lookit-example ksize-camera-combined-example">
                  <img src="intro/lookit-camera-centering.png" alt="Three original setup photos: a correct centered external webcam, an incorrect off-center external webcam, and a correct laptop with a built-in camera.">
                  <figcaption>
                    <span><strong>External webcam</strong> — center it above the screen.</span>
                    <span><strong>Laptop</strong> — use the built-in camera.</span>
                  </figcaption>
                </figure>
                <figure class="ksize-lookit-example">
                  <img src="intro/lookit-monitor-setup-correct-first.png" alt="Two correct one-screen setups appear first, with the large monitor setup first; an incorrect two-screen setup appears last.">
                  <figcaption><strong>Use one study screen.</strong> Turn off or close other screens that might distract your child.</figcaption>
                </figure>
              </div>
              <p class="kshare-camera-status">The camera stays off in this staff preview.</p>
            </section>
          </div>
          <button class="ksize-parent-listen ksize-camera-audio" type="button"><span aria-hidden="true">▶</span><span>Listen</span></button>
          <footer class="ksize-setup-footer ksize-camera-footer">
            <p>Keep this position during the game.</p>
            <button class="ksize-setup-next ksize-camera-next" type="button"><span>Finish grown-up setup</span><span aria-hidden="true">➜</span></button>
          </footer>
          ${narrationControls()}
        </section>
      </main>
    `,
    `
      <main class="ksize-shell ksize-setup-shell">
        <section class="ksize-screen ksize-setup-screen ksize-handoff-screen">
          ${progress(4)}
          <div class="ksize-handoff-complete"><span aria-hidden="true">✓</span> Grown-up setup complete</div>
          <div class="ksize-handoff-visual" aria-hidden="true">
            <div class="ksize-handoff-person ksize-handoff-grownup"><span></span><b></b></div>
            <div class="ksize-handoff-arrow">➜</div>
            <div class="ksize-handoff-person ksize-handoff-child"><span></span><b></b><i>★</i></div>
          </div>
          <header class="ksize-handoff-heading">
            <span class="ksize-setup-eyebrow">Time to switch players</span>
            <h1 class="ksize-setup-title">Now it’s your child’s turn!</h1>
            <p>Please invite your child to sit in front of the screen.</p>
          </header>
          <div class="ksize-handoff-reminder">
            <span aria-hidden="true">♡</span>
            <p>
              <strong>Grown-ups,</strong> you may help with the device, but please let your child choose.
              <span class="ksize-handoff-reassurance">There are no right or wrong answers.</span>
              <span class="ksize-handoff-reassurance">The pages are read aloud.</span>
              <span class="ksize-handoff-flow">Tap a picture to choose.</span>
            </p>
          </div>
          <button class="ksize-parent-listen ksize-handoff-audio" type="button"><span aria-hidden="true">▶</span><span>Listen</span></button>
          <footer class="ksize-setup-footer ksize-handoff-footer">
            <button class="ksize-setup-next ksize-handoff-next" type="button"><span>My child is ready</span><span aria-hidden="true">➜</span></button>
          </footer>
          ${narrationControls()}
        </section>
      </main>
    `,
    `
      <main class="ksize-shell">
        <section class="ksize-screen ksize-start-screen ksize-welcome-screen ksize-sharing-welcome">
          <div class="ksize-welcome-sky" aria-hidden="true">
            <span class="ksize-welcome-floater ksize-welcome-star ksize-welcome-floater-1">★</span>
            <span class="ksize-welcome-floater ksize-welcome-circle ksize-welcome-floater-2"></span>
            <span class="ksize-welcome-floater ksize-welcome-diamond ksize-welcome-floater-3"></span>
            <span class="ksize-welcome-floater ksize-welcome-star ksize-welcome-floater-4">✦</span>
            <span class="ksize-welcome-floater ksize-welcome-star ksize-welcome-floater-5">✦</span>
            <span class="ksize-welcome-floater ksize-welcome-triangle ksize-welcome-floater-6"></span>
            <span class="ksize-welcome-floater ksize-welcome-circle ksize-welcome-floater-7"></span>
            <span class="ksize-welcome-floater ksize-welcome-diamond ksize-welcome-floater-8"></span>
            <span class="ksize-welcome-floater ksize-welcome-star ksize-welcome-floater-9">★</span>
            <span class="ksize-welcome-floater ksize-welcome-diamond ksize-welcome-floater-10"></span>
          </div>
          <div class="ksize-child-turn-badge">Child’s turn</div>
          <div class="ksize-helper ksize-helper-start" aria-hidden="true">
            <div class="ksize-helper-face">
              <svg class="ksize-smile" viewBox="0 0 72 72" width="100%" height="100%" fill="#203040" aria-hidden="true" focusable="false">
                <circle cx="24" cy="29" r="4"/>
                <circle cx="48" cy="29" r="4"/>
                <path d="M22 45h28a14 13 0 0 1-28 0z"/>
              </svg>
            </div>
            <div class="ksize-helper-bubble">Ready?</div>
        </div>
        <h1 class="ksize-title">Sharing Stories</h1>
        <p class="ksize-text">Listen to each story and choose a kid.</p>
          <p class="ksize-start-cue">When you are ready, hit the green button to start.</p>
          <div class="ksize-controls">
            <button class="ksize-audio-btn ksize-icon-btn ksize-start-audio ksize-prompt-glow" type="button" aria-label="Replay">
              <span class="ksize-icon-symbol" aria-hidden="true">▶</span>
              <span class="ksize-icon-label">Replay</span>
            </button>
            <button class="ksize-pause-btn ksize-icon-btn" type="button">
              <span class="ksize-icon-symbol" aria-hidden="true">Ⅱ</span>
              <span class="ksize-icon-label">Pause</span>
            </button>
            <button class="ksize-next-btn ksize-icon-btn" type="button" aria-label="Start">
              <span class="ksize-icon-symbol" aria-hidden="true">➜</span>
              <span class="ksize-icon-label">Start</span>
            </button>
          </div>
        <button class="kshare-decline" type="button">No, thank you</button>
        </section>
      </main>
    `
  ];

  function mount(host, onStart, onDecline, {initialPage = 0, onPage} = {}) {
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = introStyles;
    const screen = document.createElement('div');
    root.replaceChildren(stylesheet, screen);

    const audio = window.KShareEvelyn;
    let parentAudio = true;
    let playRequest = 0;
    let page = 0;
    let resumeWelcome;

    function stopNarration() {
      ++playRequest;
      audio?.stop();
      resumeWelcome?.();
      resumeWelcome = null;
    }
    function finish(callback) {
      stopNarration();
      host.hidden = true;
      callback();
    }
    function showPage(index) {
      stopNarration();
      page = index;
      screen.innerHTML = pages[index];
      if (onPage) onPage(index);
      const childPage = index === pages.length - 1;
      const text = narration[index];
      const listen = screen.querySelector('.ksize-parent-listen, .ksize-start-audio');
      const forward = screen.querySelector('.ksize-setup-next, .ksize-next-btn');
      const pause = screen.querySelector('.ksize-pause-btn');
      function updatePauseLabel() {
        if (!pause) return;
        pause.querySelector('.ksize-icon-symbol').textContent = resumeWelcome ? '▶' : 'Ⅱ';
        pause.querySelector('.ksize-icon-label').textContent = resumeWelcome ? 'Resume' : 'Pause';
      }
      if (pause) {
        pause.onclick = () => {
          if (resumeWelcome) {
            resumeWelcome();
            resumeWelcome = null;
          } else {
            resumeWelcome = audio.suspend();
          }
          updatePauseLabel();
        };
      }
      function setStartReady(ready) {
        if (!childPage) return;
        forward.disabled = !ready;
        forward.classList.toggle('ksize-prompt-glow', ready);
      }
      setStartReady(false);
      const heading = screen.querySelector('h1');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);

      const status = document.createElement('p');
      status.className = 'kshare-audio-message';
      status.setAttribute('role', 'status');
      if (childPage) listen.parentElement.after(status);
      else listen.after(status);
      function play() {
        if (resumeWelcome) {
          stopNarration();
          updatePauseLabel();
        }
        const request = ++playRequest;
        setStartReady(false);
        if (pause) pause.disabled = !audio?.available(text);
        status.textContent = '';
        if (!audio?.available(text)) {
          status.textContent = 'Narration for this page is pending in the staff preview.';
          return;
        }
        audio.play(text).then(played => {
          if (request !== playRequest || page !== index || host.hidden) return;
          if (pause) pause.disabled = true;
          setStartReady(played);
          if (played && parentAudio && index < 2 && !screen.querySelector('details[open]')) {
            showPage(index + 1);
          } else if (!played) {
            status.textContent = childPage ? 'Tap Replay to hear the instructions.' : 'Tap Listen to hear the instructions.';
          }
        });
      }
      listen.addEventListener('click', play);
      forward.addEventListener('click', () => {
        if (childPage) finish(onStart);
        else showPage(index + 1);
      });
      if (childPage) {
        screen.querySelector('.kshare-decline').addEventListener('click', () => finish(onDecline));
      } else {
        const toggle = screen.querySelector('.ksize-parent-narration-toggle');
        const transcript = screen.querySelector('.ksize-parent-transcript');
        transcript.querySelector('p').textContent = text;
        transcript.open = !parentAudio;
        function updateToggle() {
          toggle.setAttribute('aria-pressed', String(!parentAudio));
          toggle.textContent = parentAudio ? 'Read instructions without narration' : 'Turn grown-up narration on';
        }
        updateToggle();
        toggle.addEventListener('click', () => {
          parentAudio = !parentAudio;
          transcript.open = !parentAudio;
          updateToggle();
          if (parentAudio) play();
          else {
            stopNarration();
            status.textContent = '';
          }
        });
      }
      if (childPage || parentAudio) play();
    }
    host.hidden = false;
    showPage(initialPage);
    return {show: showPage, stop: stopNarration};
  }

  window.KShareIntro = { mount };
})();
