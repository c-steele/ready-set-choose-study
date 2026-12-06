'use strict';
(() => {
  const forms = Object.keys(KSHARE_RACE_CONTENT);
  const panel = document.getElementById('panel');
  const task = document.getElementById('task');
  const embedded = window.parent !== window;
  const options = new URLSearchParams(location.hash.slice(1));
  const search = new URLSearchParams(location.search);
  const researcher = !embedded || search.get('staffReview') === '1';
  const nav = document.getElementById('research-nav');
  const slideButton = document.getElementById('nav-slides');
  const backButton = document.getElementById('nav-back');
  const skipButton = document.getElementById('nav-skip');
  const intro = document.getElementById('intro');
  const parentOrigin = options.get('parentOrigin');
  const response = options.get('response');
  const nonce = options.get('nonce');
  const rows = [];
  let relationship = KShareSharing.fromUrl(new URL(location.href));
  let items;
  const sound = document.getElementById('nav-sound');
  const compare = document.getElementById('nav-compare');
  const propSelector = document.getElementById('nav-prop');
  const actionTools = document.getElementById('action-tools');
  const requestedSound = researcher ? search.get('sound') : null;
  sound.value = requestedSound === 'candidate' ? 'candidate'
    : ['none', 'evelyn'].includes(requestedSound) ? 'none' : 'current';
  const requestedProp = Number(search.get('action'));
  const requestedTrial = !embedded ? Number(search.get('trial')) : 0;
  const reviewTrial = Number.isInteger(requestedTrial) && requestedTrial >= 1 && requestedTrial <= 29 ? requestedTrial : 0;
  let auditionProp = researcher && Number.isInteger(requestedProp) && requestedProp >= 1 && requestedProp <= 12
    ? requestedProp : 0;
  const relationshipControl = KShareSharing.select(relationship, changeRelationship);
  relationshipControl.title = 'Relationship in sharing stories 1–12';
  nav.insertBefore(relationshipControl, sound);
  let form = embedded ? options.get('form') : search.get('form') || options.get('form');
  if (!embedded && (auditionProp || reviewTrial) && !forms.includes(form)) form = 'Girls B';
  let authenticated = false;
  let inspection = false;
  let runSequence = 0;
  let introControl, screens, lastScreen, cursor = 0;
  let navigatorDialog;
  const firstStory = KShareSlideNavigator.welcomeCount;
  let readyTimer, resendTimer, engine, terminal, stopping = false;
  function panelText(title, text) {
    panel.replaceChildren();
    const heading = document.createElement('h1'); heading.textContent = title;
    const body = document.createElement('p'); body.textContent = text;
    panel.append(heading, body);
    task.hidden = true; panel.hidden = false;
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
  new ResizeObserver(() => {
    if (!nav.hidden) document.body.style.setProperty('--ks-nav-height', nav.offsetHeight + 'px');
  }).observe(nav);

  function reviewUrl() {
    const url = new URL(location.href);
    if (auditionProp) url.searchParams.set('action', auditionProp);
    else url.searchParams.delete('action');
    url.searchParams.set('sound', sound.value);
    history.replaceState(null, '', url);
  }

  function setAudition(number) {
    auditionProp = number;
    actionTools.hidden = !number;
    compare.textContent = number ? 'Return to story' : 'Compare sounds';
    if (number) propSelector.value = String(number);
    reviewUrl();
  }

  function openAction(number) {
    const index = screens.findIndex(screen => screen.block === 'Prop'
      && screen.item.number === number && screen.frame.slide - screen.item.frames[0].slide === 3);
    if (index < firstStory) return;
    enterInspection();
    setAudition(number);
    disposeRun();
    start(index - firstStory);
  }

  compare.onclick = () => {
    if (auditionProp) {
      setAudition(0);
      disposeRun();
      start(cursor - firstStory);
    } else {
      const current = screens[cursor];
      openAction(current?.block === 'Prop' ? current.item.number : 1);
    }
  };
  propSelector.onchange = () => openAction(Number(propSelector.value));
  sound.onchange = () => {
    reviewUrl();
    if (auditionProp) window.KShareTrialPlayback?.replayAction?.();
  };

  function updatePosition(index) {
    cursor = index;
    if (!researcher) return;
    nav.hidden = false;
    backButton.disabled = index === 0;
    skipButton.disabled = index === lastScreen;
  }

  function refreshContent() {
    items = KShareSharing.itemsFor(KSHARE_RACE_CONTENT[form], relationship);
    if (researcher) {
      screens = KShareSlideNavigator.screensFor(items);
      lastScreen = screens.length - 1;
    }
  }

  function changeRelationship(selected) {
    relationship = selected;
    relationshipControl.value = selected;
    const url = new URL(location.href);
    url.searchParams.set('relationship', selected);
    history.replaceState(null, '', url);
    if (!items) return;
    const previous = screens[cursor];
    refreshContent();
    if (!previous?.item) {
      if (previous?.group === 'Ending') updatePosition(lastScreen);
      return;
    }
    const sameItem = screen => screen.item?.number === previous.item.number;
    const sameStage = screen => previous.frame.stage
      ? screen.frame.stage === previous.frame.stage : screen.index === previous.index;
    let next = screens.findIndex(screen => sameItem(screen) && sameStage(screen));
    if (next < 0) next = screens.findIndex(screen => sameItem(screen) && screen.frame.stage === 'test');
    if (engine && next >= firstStory) {
      enterInspection();
      disposeRun();
      start(next - firstStory, true);
    }
  }

  function prepareForm(selected) {
    form = selected;
    refreshContent();
    if (researcher) {
      for (const item of items.filter(item => item.block === 'Prop')) {
        propSelector.add(new Option(item.number + ' · ' + item.item, item.number));
      }
      document.body.classList.add('ks-staff-preview');
    }
    panel.hidden = true;
    window.scrollTo(0, 0);
    if (auditionProp) openAction(auditionProp);
    else if (reviewTrial) jump(screens.findIndex(screen => screen.item?.number === reviewTrial));
    else beginIntro(0);
  }

  function invite() {
    if (embedded || forms.includes(form)) {
      prepareForm(form);
      return;
    }
    panel.hidden = false;
    KShareReview.mount(panel, KSHARE_RACE_CONTENT, relationship, changeRelationship, selected => {
      KShareReview.close(panel);
      prepareForm(selected);
    });
  }

  function beginIntro(initialPage) {
    task.hidden = true;
    panel.hidden = true;
    introControl = KShareIntro.mount(intro, () => {
      introControl = null;
      start(0);
    }, {initialPage, onPage:updatePosition});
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

  function enterInspection() {
    if (inspection) return;
    inspection = true;
    document.getElementById('nav-status').textContent = 'Researcher review only. Further choices are not recorded.';
    if (embedded) send('KSHARE_INSPECTION');
  }

  function showReviewEnd() {
    panelText('Thank you for playing!', 'You have reached the end of the picture game.');
    action('Finish preview', stopRun, true);
    updatePosition(lastScreen);
  }

  function jump(index) {
    if (!researcher || terminal || index === cursor || index < 0 || index > lastScreen) return;
    enterInspection();
    if (auditionProp) setAudition(0);
    if (index < firstStory && introControl) {
      introControl.show(index);
      return;
    }
    disposeRun();
    if (index === lastScreen) showReviewEnd();
    else if (index < firstStory) beginIntro(index);
    else start(index - firstStory, true);
  }

  function stopRun() {
    if (terminal) return;
    stopping = true;
    disposeRun();
    conclude();
  }

  slideButton.onclick = () => {
    if (!researcher || terminal || navigatorDialog?.open) return;
    navigatorDialog = KShareSlideNavigator.open(screens, cursor, jump, slideButton);
  };
  backButton.onclick = () => jump(cursor - 1);
  skipButton.onclick = () => jump(cursor + 1);

  function collect(data){
    if(data.row_type!=='child_choice'||typeof data.selected_id!=='string'||stopping||inspection)return;
    const keys=['trial_number','selected_id','selected_position','main_id','top_id','bottom_id','construct','block','relationship','rt'];
    const row=Object.fromEntries(keys.map(k=>[k,data[k]]));
    if(row.trial_number!==rows.length+1)throw Error('The choice sequence is incomplete');
    rows.push(row);
    if(embedded)send('KSHARE_TRIAL',{row});
  }
  function conclude(){
    if(terminal)return;
    navigatorDialog?.close();
    document.body.classList.remove('ks-staff-preview');
    nav.hidden=true;intro.hidden=true;task.hidden=true;panel.hidden=false;
    window.KShareEvelyn?.stop();
    const complete=!stopping && !inspection && rows.length===items.length;
    terminal=complete?'KSHARE_COMPLETE':'KSHARE_EXIT';
    if(embedded){
      const report=()=>send(terminal,{rows:rows.slice(),completedCount:rows.length,inspection});
      panelText(complete?'All done!':'The game has stopped.','Returning to Children Helping Science…');
      resendTimer=setInterval(report,1500);report();
    }else{
      panelText(inspection?'Researcher review ended':complete?'Form complete':'Preview ended',form+' · '+rows.length+' of '+items.length+' choices.');
      action('Review all 8 forms',() => {
        const url = new URL(location.href);
        url.hash = '';
        url.searchParams.delete('form');
        url.searchParams.delete('action');
        url.searchParams.delete('trial');
        location.assign(url.href);
      },true);
    }
  }
  function start(index = 0, fromJump = false) {
    panel.hidden = true;
    intro.hidden = true;
    task.hidden = false;
    const run = ++runSequence;
    engine = initJsPsych({
      display_element: 'task',
      on_trial_finish(data) { if (run === runSequence) collect(data); },
      on_finish() {
        if (run !== runSequence) return;
        if (inspection) showReviewEnd();
        else conclude();
      }
    });
    let firstFrame = index;
    let replayFrom = null;
    const playbackOptions = {
      items, relationship,
      audition: Boolean(auditionProp),
      soundMode: () => sound.value,
      onFrame(frame) { if (run === runSequence) updatePosition(firstStory + frame.index); },
      onReplayStory(storyStart) {
        if (run !== runSequence || terminal || stopping) return;
        replayFrom = storyStart;
        playbackOptions.readChoiceOnEntry = false;
        window.KShareTrialPlayback.stop();
        engine.finishTrial({response: null});
      },
      entryIndex: index,
      readChoiceOnEntry: fromJump
    };
    const frames = kshareRaceTrials(form, engine, embedded ? response : 'local-staff', playbackOptions);
    // Rewind inside the same session so earlier answers and the audio player survive a replay.
    engine.run([{
      timeline: frames.map((frame, position) => ({
        timeline: [frame],
        conditional_function: () => replayFrom === null && position >= firstFrame
      })),
      loop_function() {
        if (replayFrom === null) return false;
        firstFrame = replayFrom;
        replayFrom = null;
        return true;
      }
    }]);
  }
  if (!embedded) window.addEventListener('popstate', () => location.reload());
  (async () => {
    if (embedded) waitForHost();
    else invite();
  })().catch(()=>panelText('Unable to open the picture game','Please reload the page or return to the study window.'));
})();
