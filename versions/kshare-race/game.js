'use strict';
(() => {
  const forms = Object.keys(KSHARE_RACE_CONTENT);
  const panel = document.getElementById('panel');
  const task = document.getElementById('task');
  const stop = document.getElementById('stop');
  const embedded = window.parent !== window;
  const options = new URLSearchParams(location.hash.slice(1));
  const search = new URLSearchParams(location.search);
  const researcher = !embedded || search.get('staffReview') === '1';
  const introTitles = ['Grown-up welcome', 'Quick checks', 'Camera setup', 'Grown-up handoff', 'Child welcome'];
  const nav = document.getElementById('research-nav');
  const navTools = document.getElementById('nav-tools');
  const destination = document.getElementById('nav-destination');
  const intro = document.getElementById('intro');
  const parentOrigin = options.get('parentOrigin');
  const response = options.get('response');
  const nonce = options.get('nonce');
  const rows = [];
  let form = embedded ? options.get('form') : search.get('form') || options.get('form');
  let authenticated = false;
  let inspection = false;
  let choosingDestination = false;
  let runSequence = 0;
  let introControl, frameIndex = [], cursor = 0;
  const firstStory = introTitles.length;
  let readyTimer, resendTimer, engine, terminal, stopping = false;
  function panelText(title, text) {
    panel.replaceChildren();
    const heading = document.createElement('h1'); heading.textContent = title;
    const body = document.createElement('p'); body.textContent = text;
    panel.append(heading, body);
    task.hidden = true; stop.hidden = true; panel.hidden = false;
  }
  function action(text, fn, primary) {
    const btn=document.createElement('button');
    btn.textContent=text;btn.type='button';if(primary)btn.classList.add('primary');btn.onclick=fn;
    panel.append(btn);return btn;
  }
  function isValidParent(origin) {
    const trusted = ['https://childrenhelpingscience.com','https://www.childrenhelpingscience.com','https://lookit.mit.edu'];
    if (trusted.includes(origin)) return true;
    try {
      const url = new URL(origin);
      return url.origin===origin && ['localhost','127.0.0.1'].includes(location.hostname) && ['localhost','127.0.0.1'].includes(url.hostname);
    } catch { return false; }
  }
  function send(type, extra={}) {
    if (embedded) window.parent.postMessage({type,version:1,response,nonce,form,...extra},parentOrigin);
  }
  function waitForHost(){
    const safeToken = /^[A-Za-z0-9._:-]{1,150}$/;
    if(!isValidParent(parentOrigin) || !safeToken.test(response||'') || !safeToken.test(nonce||'') || nonce.length<16 || !forms.includes(form)){
      panelText('Open the game from Children Helping Science','Return to the study window to continue.');return;
    }
    const notify=()=>send('KSHARE_READY');
    addEventListener('message', event=>{
      const msg=event.data;
      if(event.source!==parent||event.origin!==parentOrigin||!msg||msg.version!==1||msg.response!==response||msg.nonce!==nonce||msg.form!==form)return;
      if(msg.type==='KSHARE_INIT' && !authenticated){
        authenticated=true;clearInterval(readyTimer);invite();
      }
      if(msg.type==='KSHARE_STOP' && !terminal) stopRun();
      if(msg.type==='KSHARE_ACK' && terminal){
        clearInterval(resendTimer);
        panelText('Thank you!','You can continue in the study window.');
      }
    });
    readyTimer=setInterval(notify,1500); notify();
  }
  function updatePosition(index) {
    cursor = index;
    if (!researcher) return;
    nav.hidden = false;
    document.getElementById('nav-back').disabled = index === 0;
    document.getElementById('nav-skip').disabled = index >= firstStory + frameIndex.length - 1;
    const frame = frameIndex[index - firstStory];
    document.getElementById('nav-position').textContent = form + ' · ' + (frame
      ? frame.title + ' · Slide ' + frame.slide
      : introTitles[index]);
    if (!choosingDestination) destination.value = String(frame ? firstStory + frame.start : index);
  }

  function prepareForm(selected) {
    form = selected;
    frameIndex = [];
    destination.replaceChildren();
    function addOption(value, title) {
      const option = document.createElement('option');
      option.value = String(value);
      option.textContent = title;
      destination.append(option);
    }
    introTitles.forEach((title, index) => addOption(index, title));
    for (const item of KSHARE_RACE_CONTENT[form]) {
      const start = frameIndex.length;
      const title = item.number + '. ' + item.item;
      addOption(firstStory + start, title);
      for (const frame of item.frames) frameIndex.push({title, start, slide:frame.slide});
    }
    panel.hidden = true;
    window.scrollTo(0, 0);
    beginIntro(0);
  }

  function invite() {
    if (embedded || forms.includes(form)) {
      prepareForm(form);
      return;
    }
    panel.hidden = false;
    KShareReview.mount(panel, KSHARE_RACE_CONTENT, selected => {
      KShareReview.close(panel);
      prepareForm(selected);
    });
  }

  function beginIntro(initialPage) {
    task.hidden = true;
    stop.hidden = true;
    panel.hidden = true;
    introControl = KShareIntro.mount(intro, () => {
      introControl = null;
      start(0);
    }, stopRun, {initialPage, onPage:updatePosition});
  }

  function disposeRun() {
    ++runSequence;
    if (introControl) {
      introControl.stop();
      introControl = null;
    }
    intro.hidden = true;
    window.KShareTrialPlayback?.stop();
    window.KShareEvelyn?.stop();
    if (engine) {
      const previous = engine;
      engine = null;
      previous.endExperiment();
    }
  }

  function jump(index) {
    choosingDestination = false;
    if (!researcher || terminal || index === cursor || index < 0 || index >= firstStory + frameIndex.length) return;
    if (!inspection) {
      inspection = true;
      document.getElementById('nav-inspection').textContent = 'Review only · Choices are no longer recorded.';
      if (embedded) send('KSHARE_INSPECTION');
    }
    if (index < firstStory && introControl) {
      introControl.show(index);
      return;
    }
    disposeRun();
    if (index < firstStory) beginIntro(index);
    else start(index - firstStory, true);
  }

  function stopRun() {
    if (terminal) return;
    stopping = true;
    disposeRun();
    conclude();
  }

  const toggle = document.getElementById('nav-toggle');
  toggle.onclick = () => {
    choosingDestination = false;
    updatePosition(cursor);
    navTools.hidden = !navTools.hidden;
    toggle.setAttribute('aria-expanded', String(!navTools.hidden));
  };
  document.getElementById('nav-back').onclick = () => jump(cursor - 1);
  document.getElementById('nav-skip').onclick = () => jump(cursor + 1);
  destination.onchange = () => { choosingDestination = true; };
  document.getElementById('nav-go').onclick = () => {
    const target = Number(destination.value);
    navTools.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    jump(target);
  };
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !navTools.hidden) {
      toggle.click();
      toggle.focus();
    }
  });

  function collect(data){
    if(data.row_type!=='child_choice'||typeof data.selected_id!=='string'||stopping||inspection)return;
    const keys=['trial_number','selected_id','selected_position','main_id','top_id','bottom_id','construct','block','rt'];
    const row=Object.fromEntries(keys.map(k=>[k,data[k]]));
    if(row.trial_number!==rows.length+1)throw Error('The choice sequence is incomplete');
    rows.push(row);
    if(embedded)send('KSHARE_TRIAL',{row});
  }
  function conclude(){
    if(terminal)return;
    nav.hidden=true;intro.hidden=true;stop.hidden=true;task.hidden=true;panel.hidden=false;
    window.KShareEvelyn?.stop();
    const complete=!stopping && !inspection && rows.length===28;
    terminal=complete?'KSHARE_COMPLETE':'KSHARE_EXIT';
    if(embedded){
      const report=()=>send(terminal,{rows:rows.slice(),completedCount:rows.length,inspection});
      panelText(complete?'All done!':'The game has stopped.','Returning to Children Helping Science…');
      resendTimer=setInterval(report,1500);report();
    }else{
      panelText(inspection?'Researcher review ended':complete?'Form complete':'Preview ended',form+' · '+rows.length+' of 28 choices.');
      action('Review all 8 forms',() => {
        const url = new URL(location.href);
        url.hash = '';
        url.searchParams.delete('form');
        location.assign(url.href);
      },true);
    }
  }
  function start(index = 0, fromJump = false) {
    panel.hidden = true;
    intro.hidden = true;
    task.hidden = false;
    stop.hidden = false;
    const run = ++runSequence;
    engine = initJsPsych({
      display_element: 'task',
      on_trial_finish(data) { if (run === runSequence) collect(data); },
      on_finish() { if (run === runSequence) conclude(); }
    });
    const timeline = kshareRaceTrials(form, engine, embedded ? response : 'local-staff', {
      onFrame(frame) { if (run === runSequence) updatePosition(firstStory + frame.index); },
      entryIndex: index,
      readChoiceOnEntry: fromJump
    });
    engine.run(timeline.slice(index));
  }
  stop.onclick = stopRun;
  if (!embedded) window.addEventListener('popstate', () => location.reload());
  (async () => {
    if (embedded) waitForHost();
    else invite();
  })().catch(()=>panelText('Unable to open the picture game','Please reload the page or return to the study window.'));
})();
