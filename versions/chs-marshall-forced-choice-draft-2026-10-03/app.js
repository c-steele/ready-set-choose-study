(function () {
  'use strict';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $=id=>document.getElementById(id), stage=$('stage'), jump=$('jump');
  const params=new URLSearchParams(location.search);
  if(params.get('assign')==='random'){
    if(!params.has('assignmentNumber')){
      for(const [key, options] of [
        ['set', ['woman', 'man', 'family']],
        ['care', ['hug', 'food', 'help']],
        ['questionOrder', ['will-first', 'has-to-first']]
      ]){
        if(!params.has(key))params.set(key, randomOption(options));
      }
    }
    params.delete('assign');
  }
  function randomOption(options){
    const limit=2 ** 32 - (2 ** 32 % options.length);
    const draw=new Uint32Array(1);
    do { window.crypto.getRandomValues(draw); } while(draw[0]>=limit);
    return options[draw[0] % options.length];
  }
  const assignmentInput=$('assignment-number');
  let storySeed=null;
  function freshStorySeed(){return window.crypto.getRandomValues(new Uint32Array(1))[0];}
  const chsBridge=window.MarshallCHSBridge;
  const standalone = window.parent === window;
  const revisedEvaluations = window.revisedNarratedEvaluations;
  const choiceBoxPreview = standalone && params.get('choiceBoxes') !== '0';
  const slidePreview = standalone && params.get('slides') !== '0';
  document.body.classList.toggle('choice-box-preview', choiceBoxPreview);
  const launchAtChoice = choiceBoxPreview && params.get('view') === 'child' && params.get('choicePreview') === '1';
  let childView=false,choiceConfirmation=null,correctFeedbackState=null,screenHeard=false;
  let session,steps,index=0,answers={},history=[],recallReplays={},wrong=null,optionReader=null,downloadUrl=null;
  let elapsed=0,started=null,timerUsed=false,incomplete=false,completed=false;
  let narrationRun=null,narrationEnabled=false,narrationPlaying=false,audioStartRequired=false,audioEverStarted=false,autoAdvanceTimer=null,advanceGeneration=0;
  const narration=window.ObligationNarration;
  const introductionSteps = [
    ['welcome','Welcome, grown-ups!'], ['setup','Get ready to play'], ['camera','Check the camera position'],
    ['handoff','Now it’s your child’s turn!'], ['start','Who Has to Help?']
  ].map(([id,phase])=>({id:'intro-'+id,phase,text:phase,previewIntro:true}));
  let previewSteps = [];
  let previewNavigator = null;
  let introPosition = 0;
  let resumeStory = false;
  const roleNames={woman:'Mom / sister set',man:'Dad / brother set',family:'Family set',all:'All three sets · review only'};

  function activeStep(){
    const base=steps[index];
    if(correctFeedbackState)return {...base,id:base.id+':feedback-correct',localId:'practice-feedback',
      virtualType:'correct-feedback',text:base.correctFeedback,displayText:base.correctFeedback,
      displayTitle:'That’s right!',displaySetup:null,displayQuestion:base.correctFeedback.replace(/^That’s right!\s*/, ''),choices:null,expected:null,
      point:null,optionActors:null,reminder:null,confirmChoice:false};
    if(choiceConfirmation){
      const item=base.choiceConfirmations[choiceConfirmation.answer];
      return {...base,id:base.id+':confirm-'+choiceConfirmation.choiceIndex,localId:'choice-confirmation',
        virtualType:'choice-confirmation',text:item.text,displayText:item.text,displayTitle:null,
        choices:item.choices,expected:null,point:null,optionActors:null,reminder:null,
        context:null,preface:null,confirmChoice:false,confirmationActorId:item.actorId,
        nonhelpingScene:/^(compare|evaluation|overall|recall)/.test(base.localId)};
    }
    return base;
  }
  const interactionRules={
    isCorrect:(s,answer)=>!((s.expected&&answer!==s.expected)||(s.point&&answer!==s.point)),
    needsCorrectFeedback:(s,answer)=>!!s.correctFeedback&&answer===s.expected,
    needsConfirmation:(s,answer)=>!!s.confirmChoice&&!!s.choiceConfirmations?.[answer]
  };
  window.ObligationInteractionRules=interactionRules;
  function isAutomaticStoryStep(s){return childView&&!s.choices&&!s.point&&!s.virtualType&&s.localId!=='end';}
  function canPreviewAdvance(s){return !chsBridge?.embedded&&isAutomaticStoryStep(s);}
  function clearAutomaticAdvance(){advanceGeneration++;if(autoAdvanceTimer!==null){clearTimeout(autoAdvanceTimer);autoAdvanceTimer=null;}}
  function scheduleAutomaticAdvance(s){
    clearAutomaticAdvance();
    if(!isAutomaticStoryStep(s))return;
    const screenId=s.id,screenIndex=index,transitionToken=advanceGeneration;
    autoAdvanceTimer=setTimeout(()=>{
      if(advanceGeneration!==transitionToken)return;
      autoAdvanceTimer=null;
      if(childView&&index===screenIndex&&activeStep().id===screenId&&screenHeard&&!narrationPlaying&&!wrong&&!choiceConfirmation&&!correctFeedbackState&&!$('player').hidden)commit('Continue');
    },650);
  }
  function pauseChildPlayback(){stopNarration();optionReader?.reset();$('narration-status').textContent='Paused. Tap Replay to continue.';}
  // A native browser may reject audible autoplay until the first real gesture.
  // Retry that pending recording from a tap anywhere on the story itself.
  function enablePendingAudio(event){
    if(!childView||!audioStartRequired||!event.isTrusted||event.target.closest?.('.child-replay,.child-stop,.child-next'))return;
    if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
    playChildNarration();
  }
  stage.addEventListener('pointerdown',enablePendingAudio);
  stage.addEventListener('keydown',enablePendingAudio);
  function storyAccent(s){
    return s.visual ? '#79549b' : s.pairing?.visualHex||'#f5b236';
  }
  // Bounds include each character, their existing outline and their role label.
  // Measured from the unmodified final intro stimulus, inside the 1920 × 840 crop.
  const introActorBounds={"woman-mom-teacher":{"recipient":[38.49,31.667,23.125,63.452],"helper1":[3.073,4.405,29.688,90.714],"helper2":[67.135,4.405,29.635,90.714]},"woman-sister-friend":{"recipient":[38.281,31.667,23.125,63.452],"helper1":[3.75,31.667,23.125,63.452],"helper2":[72.552,31.667,23.125,63.452]},"woman-bestfriend-friend":{"recipient":[38.281,31.667,23.125,63.452],"helper1":[3.75,31.667,23.125,63.452],"helper2":[72.5,31.667,23.177,63.452]},"woman-teacher-friend":{"recipient":[41.094,31.667,23.125,63.452],"helper1":[4.531,4.405,29.688,90.714],"helper2":[71.25,31.667,23.177,63.452]},"woman-mom-sister":{"recipient":[41.094,31.667,23.125,63.452],"helper1":[4.531,4.405,29.688,90.714],"helper2":[71.25,31.667,23.177,63.452]},"woman-teacher-classmate":{"recipient":[35.26,31.667,23.177,63.452],"helper1":[4.531,31.667,23.177,63.452],"helper2":[65.833,4.405,29.688,90.714]},"man-dad-teacher":{"recipient":[38.49,31.667,23.125,63.452],"helper1":[3.073,4.405,29.688,90.714],"helper2":[67.135,4.405,29.635,90.714]},"man-brother-friend":{"recipient":[38.281,31.667,23.125,63.452],"helper1":[3.75,31.667,23.125,63.452],"helper2":[72.5,31.667,23.177,63.452]},"man-bestfriend-friend":{"recipient":[38.281,31.667,23.125,63.452],"helper1":[3.75,31.667,23.125,63.452],"helper2":[72.5,31.667,23.177,63.452]},"man-teacher-friend":{"recipient":[41.094,31.667,23.125,63.452],"helper1":[4.531,4.405,29.688,90.714],"helper2":[71.25,31.667,23.177,63.452]},"man-dad-brother":{"recipient":[41.094,31.667,23.125,63.452],"helper1":[4.531,4.405,29.688,90.714],"helper2":[71.25,31.667,23.177,63.452]},"man-teacher-classmate":{"recipient":[35.26,31.667,23.177,63.452],"helper1":[4.531,31.667,23.177,63.452],"helper2":[65.833,4.405,29.688,90.714]},"family-mom-dad":{"recipient":[38.49,31.667,23.125,63.452],"helper1":[3.073,4.405,29.688,90.714],"helper2":[67.135,4.405,29.635,90.714]},"family-sister-brother":{"recipient":[38.281,31.667,23.125,63.452],"helper1":[3.75,31.667,23.125,63.452],"helper2":[72.552,31.667,23.125,63.452]},"family-dad-kid":{"recipient":[38.49,4.405,27.031,90.714],"helper1":[4.531,4.405,29.688,90.714],"helper2":[65.521,4.405,28.906,90.714]},"family-mom-kid":{"recipient":[34.479,4.405,26.979,90.714],"helper1":[4.375,4.405,30.104,90.714],"helper2":[65.521,4.405,29.635,90.714]},"family-teacher-kid":{"recipient":[38.49,4.405,27.031,90.714],"helper1":[4.531,4.405,29.688,90.714],"helper2":[65.521,4.405,28.906,90.714]},"family-teacher-classmate":{"recipient":[35.26,31.667,23.177,63.452],"helper1":[4.531,31.667,23.177,63.452],"helper2":[65.833,4.405,29.688,90.714]}};
  function actorTargetStyle(s,actor){
    const bounds=window.ObligationStudyVisuals?.actorBoundsFor(s,actor.id)||introActorBounds[s.pairing.id]?.[actor.id];
    return bounds?` style="left:${bounds[0]}%;top:${bounds[1]}%;width:${bounds[2]}%;height:${bounds[3]}%"`:'';
  }
  function helperChoiceActors(s){
    const ids=s.optionActors || (s.localId==='compare'?s.pairing?.helpers.map(actor=>actor.id):null);
    if(!s.pairing || !ids || ids.length!==s.choices?.length)return [];
    const helpers=ids.map(id=>s.pairing.helpers.find(actor=>actor.id===id));
    return helpers.every(Boolean)?helpers:[];
  }
  // Use the same two side columns as Find the Caregiver.
  function sideBoxStyle(actor){return ` style="left:${actor.side==='left'?4:66}%"`;}
  // The standard targets fit the individual character above its label.
  function characterChoiceStyle(s,actor){
    if(choiceBoxPreview) return sideBoxStyle(actor);
    const bounds=window.ObligationStudyVisuals?.actorBoundsFor(s,actor.id)||introActorBounds[s.pairing.id]?.[actor.id];
    return bounds?` style="left:${bounds[0]}%;top:${bounds[1]}%;width:${bounds[2]}%;height:${bounds[3]-13.5}%"`:'';
  }
  const cueTokens=text=>(String(text).toLowerCase().replace(/[’‘']/g,'').match(/[\p{L}\p{N}]+/gu)||[]);
  function phraseMatches(words,phrase){
    const tokens=cueTokens(phrase),result=[];
    if(!tokens.length)return result;
    for(let at=0;at<=words.length-tokens.length;at++){
      if(tokens.every((token,n)=>words[at+n].token===token))result.push({at,length:tokens.length,start:words[at].start,end:words[at+tokens.length-1].end});
    }
    return result;
  }
  function embeddedChoices(s){
    if(s.choices?.length!==2)return false;
    const words=cueTokens(s.text).map(token=>({token,start:0,end:0}));
    return phraseMatches(words,`${s.choices[0]} or ${s.choices[1]}`).length>0;
  }
  function recordingWords(clipId,allowRecognizedMismatch=false){
    const clip=narration.clipsById[clipId],entry=window.ObligationNarrationCues?.clips?.[clipId];
    if(!clip?.sha256||entry?.sha256!==clip.sha256||entry.alignmentValid===false||!Array.isArray(entry.words))return [];
    if(entry.expectedText&&cueTokens(entry.expectedText).join(' ')!==cueTokens(clip.text).join(' '))return [];
    const duration=clip.durationSeconds||entry.durationSeconds;
    const words=[];
    for(const word of entry.words){
      if(!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.start<0||word.end<word.start||(Number.isFinite(duration)&&word.end>duration+.08))return [];
      for(const token of cueTokens(word.word))words.push({token,start:word.start,end:word.end});
    }
    if(!allowRecognizedMismatch&&entry.exactNormalizedWordMatch===false){
      if(!Array.isArray(entry.glowWordRange))return [];
      const phrase=entry.glowWordRange.join(' ');
      const matches=phraseMatches(words,phrase);
      const recognized=cueTokens(entry.recognizedText).map(token=>({token}));
      if(matches.length!==1||phraseMatches(recognized,phrase).length!==1)return [];
      return words.slice(matches[0].at,matches[0].at+matches[0].length);
    }
    return words;
  }
  function choiceActorId(s,index){return s.optionActors?.[index] || (s.localId==='compare'?s.pairing?.helpers[index]?.id:null);}
  function spokenCueSpans(s,clipId,optionIndex=null){
    const words=recordingWords(clipId,optionIndex!==null),spans=[];
    if(!words.length)return spans;
    // The original alternatives are one complete recording, in left/right order.
    // Split its verified word timings at OR, including adult-recipient variants
    // whose spoken relationship names differ from their internal response labels.
    if(clipId===narration.screenFor(s).choiceQuestion&&helperChoiceActors(s).length===2){
      const at=words.findIndex(word=>word.token==='or');
      if(at>0&&at<words.length-1)return [words.slice(0,at),words.slice(at+1)].map((phrase,i)=>({
        actorId:choiceActorId(s,i),optionIndex:i,start:phrase[0].start,end:phrase[phrase.length-1].end
      }));
      return spans;
    }
    if(optionIndex!==null){
      // Each option is a separate verified recording. A recognizer spelling
      // error (for example Mean/Meen) need not suppress its voiced interval.
      if(cueTokens(narration.clipsById[clipId]?.text).join(' ')!==cueTokens(s.choices[optionIndex]).join(' '))return spans;
      spans.push({start:words[0].start,end:words[words.length-1].end,optionIndex,wordTimes:words.map((word,wordIndex)=>({start:word.start,end:word.end,wordIndex})),...(choiceActorId(s,optionIndex)?{actorId:choiceActorId(s,optionIndex)}:{})});
      return spans;
    }
    // Whole relationship names win over the possessive kid word inside them.
    // The current scene resolves shared clips to its own helper IDs and sides.
    const candidates=[];
    for(const actor of actors(s)){
      const names=[actor.description,actor.reference].filter(Boolean);
      if(actor.role==='KID')names.push('this kid','a kid');
      names.push(actor.description.replace(/^the /,'this '));
      for(const name of new Set(names))candidates.push({actorId:actor.id,tokens:cueTokens(name)});
    }

    if(s.visual==='lie-practice'){
      candidates.length=0;
      candidates.push({actorId:'practice-someone',tokens:cueTokens('someone')},{actorId:'practice-you',tokens:cueTokens('you')});
    }
    candidates.sort((a,b)=>b.tokens.length-a.tokens.length);
    for(let at=0;at<words.length;){
      const match=candidates.find(candidate=>candidate.tokens.length&&candidate.tokens.every((token,n)=>words[at+n]?.token===token));
      if(!match){at++;continue;}
      spans.push({actorId:match.actorId,start:words[at].start,end:words[at+match.tokens.length-1].end});
      at+=match.tokens.length;
    }
    // The no-help badges follow the whole negated helper clause, including NOT.
    if(s.outcomeVisual){
      // “No one helped” cues both side boxes together.
      for(const range of phraseMatches(words,'no one helped')){
        for(const helper of s.pairing.helpers)
          spans.push({actorId:helper.id,start:range.start,end:range.end});
      }
      for(const helper of s.pairing.helpers){
        const fullClause=`${helper.description} did NOT help ${s.pairing.recipient.description}`;
        const ranges=phraseMatches(words,fullClause);
        for(const range of ranges)spans.push({outcomeHelperId:helper.id,start:range.start,end:range.end});
      }
    }
    if(s.witnessVisual){
      for(const range of phraseMatches(words,'both see')) {
        for(const helper of s.pairing.helpers)spans.push({actorId:helper.id,start:range.start,end:range.end});
      }
    }
    if(s.outcomeCaptions){
      for(const sentence of s.outcomeCaptions)for(const range of phraseMatches(words,sentence))
        spans.push({captionText:sentence,start:range.start,end:range.end});
    }
    // Only the adjacent response-label phrase lights embedded binary choices.
    // In particular, "No one helped" is story text, not the No response option.
    if(s.choices?.length===2){
      const pair=phraseMatches(words,`${s.choices[0]} or ${s.choices[1]}`);
      for(const range of pair){
        const firstLength=cueTokens(s.choices[0]).length,secondStart=range.at+firstLength+1;
        spans.push({optionIndex:0,start:words[range.at].start,end:words[range.at+firstLength-1].end,wordTimes:words.slice(range.at,range.at+firstLength).map((word,wordIndex)=>({start:word.start,end:word.end,wordIndex}))});
        spans.push({optionIndex:1,start:words[secondStart].start,end:words[range.at+range.length-1].end,wordTimes:words.slice(secondStart,range.at+range.length).map((word,wordIndex)=>({start:word.start,end:word.end,wordIndex}))});
      }
    }
    return spans;
  }
  function clearSpokenCues(){
    stage.classList.remove('child-speaking');
    stage.querySelectorAll('.narration-actor-current,.option-current,.choice-bounce-a,.choice-bounce-b,.outcome-spoken').forEach(element=>element.classList.remove('narration-actor-current','option-current','choice-bounce-a','choice-bounce-b','outcome-spoken'));
  }
  function showSpokenCues(spans,seconds){
    // Question targets and outcome outlines follow the spoken references.
    // Characters and the no-help badges never move or bounce.
    stage.classList.add('child-speaking');
    stage.querySelectorAll('.character-choice-target,.outcome-role-cue').forEach(button=>{
      const active=spans.some(cue=>cue.actorId===button.dataset.narrationActor&&seconds>=cue.start&&seconds<cue.end);
      button.classList.toggle('narration-actor-current',active);
    });
    stage.querySelectorAll('.yes-no-answer,.evaluation-answer,.rating-answer').forEach(button=>{
      const active=spans.some(cue=>cue.optionIndex===Number(button.dataset.answer)&&seconds>=cue.start&&seconds<cue.end);
      button.classList.toggle('option-current',active);
    });
    const captionCue=spans.find(cue=>cue.captionText&&seconds>=cue.start&&seconds<cue.end);
    const heading=stage.querySelector('.prompt h2');
    if(captionCue&&heading&&heading.textContent!==captionCue.captionText)heading.textContent=captionCue.captionText;
  }
  function childAudioMode(s,fullReady){return fullReady?'full':'unavailable';}
  // Expose pure cue mapping for local regression checks and review diagnostics.
  window.ObligationSpokenCues={recordingWords,spansFor:spokenCueSpans,embeddedChoices,childAudioMode};
  function syncChildControls(){
    const replay=stage.querySelector('.child-replay'),stop=stage.querySelector('.child-stop');
    if(!replay)return;
    stage.classList.toggle('awaiting-audio-start',childView&&audioStartRequired);
    const s=activeStep()||steps[0],mode=childAudioMode(s,!$('play-narration').disabled);
    stage.classList.toggle('story-autoplay',isAutomaticStoryStep(s));
    replay.disabled=mode==='unavailable';
    replay.querySelector('.child-control-label').textContent=mode==='choices'?'Choices':narrationEnabled?'Replay':'Listen';
    replay.setAttribute('aria-label',mode==='choices'?'Listen to the choices':narrationEnabled?'Replay narration':'Listen to the narration');
    replay.title=mode==='choices'?'Hear only the answer choices':'Hear the narration';
    stop.hidden=!(narrationPlaying||autoAdvanceTimer!==null);
    const bubble=stage.querySelector('.child-helper-bubble');
    bubble.textContent=audioStartRequired?'Tap anywhere to hear!':narrationPlaying||stage.querySelector('.rating-answer:disabled')?'Listen and look!':s.point?'Tap '+actors(s).find(a=>a.id===s.point).description+'!':helperChoiceActors(s).length?'Tap a person!':s.choices?'Tap one!':s.localId==='end'?'All done!':'Listen and look!';
    if(s.localId==='end')stage.querySelectorAll('.continue-answer').forEach(button=>{button.textContent='➜';button.setAttribute('aria-label','Finish');});
  }
  function setChildView(value){
    stopNarration();optionReader?.reset();childView=value;document.body.classList.toggle('child-view',value);
    if(value){showBoard(false);$('auto-narration').checked=true;}
    const u=new URL(location.href);if(value)u.searchParams.set('view','child');else u.searchParams.delete('view');
    window.history.replaceState(null,'',u);syncChildControls();window.scrollTo(0,0);
    if(value && index === 0){openIntroduction();return;}
    if(value&&!$('player').hidden)playNarration();
  }
  function childFooter(s){
    const next=!s.choices&&!s.point&&!s.virtualType?`<div class="answers child-continue"><button class="continue-answer child-next" type="button" ${s.localId==='end'?'data-answer="0"':'data-next'} aria-label="Next"><span class="child-control-symbol" aria-hidden="true">➜</span><span class="child-control-label">Next</span></button></div>`:'';
    return `<div class="child-session-footer"><div class="child-helper" aria-hidden="true"><span class="child-helper-face"><i></i></span><span class="child-helper-bubble">Listen and look!</span></div><div class="child-audio-controls"><button class="child-replay" type="button"><span class="child-control-symbol" aria-hidden="true">▶</span><span class="child-control-label">Listen</span></button>${next}<button class="child-stop" type="button" hidden>Pause</button></div></div>`;
  }
  function narrationIds(s){
    const map=narration.screenFor(s);
    if(wrong&&map.reminder)return [map.reminder,...(s.rereadAfterReminder?[map.prompt]:[])].filter(Boolean);
    return [map.prompt].filter(Boolean);
  }
  function gateNarration(locked){
    stage.querySelectorAll('[data-answer],[data-point],[data-read-options],#continue-check').forEach(b=>b.disabled=locked);
    const next=stage.querySelector('[data-next]');
    if(next)next.disabled=locked&&!canPreviewAdvance(activeStep());
  }
  function stopNarration(){clearAutomaticAdvance();narrationRun?.cancel();narrationRun=null;narration.stop();narrationPlaying=false;clearSpokenCues();gateNarration(!screenHeard);$('stop-narration').disabled=true;syncChildControls();}
  function narrationStatus(){
    const s=activeStep(),ids=[...narrationIds(s),...(!wrong&&s.choices&&!embeddedChoices(s)?(narration.screenFor(s).choiceQuestion ? [narration.screenFor(s).choiceQuestion] : narration.screenFor(s).options):[])],ready=ids.length>0&&ids.every(id=>narration.clipsById[id]?.src);
    $('play-narration').textContent='Play narration';$('play-narration').disabled=!ready;$('stop-narration').disabled=!narrationPlaying;
    const slowerReminder=ids.some(id=>narration.clipsById[id]?.audioTreatment?.kind==='slow-neither-reminder');
    $('narration-status').textContent=ready?(slowerReminder?'NaturalReader · Evelyn · Slower reminder':'Narration ready.'):'Narration is not connected for this screen yet.';
    syncChildControls();
    return ready;
  }
  function playChildNarration(){if(!$('play-narration').disabled){$('auto-narration').checked=true;playNarration();}}
  function playNarration(){
    stopNarration();if(!narrationStatus())return;
    const s=activeStep(),screenId=s.id;audioStartRequired=false;screenHeard=false;narrationEnabled=true;narrationPlaying=true;optionReader?.prepare();gateNarration(true);
    if(s.outcomeCaptions)stage.querySelector('.prompt h2').textContent=s.outcomeCaptions[0];
    $('stop-narration').disabled=false;$('play-narration').textContent='Replay narration';$('narration-status').textContent='Listen to the narration…';
    syncChildControls();
    const clipSpans=new Map();
    narrationRun=narration.play(narrationIds(s),{
      onClipStart(){if(activeStep().id!==screenId)return;audioEverStarted=true;audioStartRequired=false;syncChildControls();},
      onClipTime(id,clipIndex,seconds){if(activeStep().id!==screenId)return;if(!clipSpans.has(id))clipSpans.set(id,spokenCueSpans(s,id));showSpokenCues(clipSpans.get(id),seconds);},
      onClipClear:clearSpokenCues,
      onEnd(){if(activeStep().id!==screenId)return;narrationRun=null;clearSpokenCues();if(s.virtualType==='correct-feedback'){const answer=correctFeedbackState.answer;correctFeedbackState=null;commit(answer);return;}if(s.choices&&!embeddedChoices(s)){if(optionReader?.read())return;narrationPlaying=false;gateNarration(true);$('narration-status').textContent='Choice audio is not connected yet. Try Replay.';}else{narrationPlaying=false;screenHeard=true;optionReader?.ready();gateNarration(false);$('narration-status').textContent='Narration finished.';scheduleAutomaticAdvance(s);}$('stop-narration').disabled=true;syncChildControls();},
      onError(error){if(activeStep().id!==screenId)return;audioStartRequired=error?.code==='audio-blocked'&&!audioEverStarted;narrationRun=null;narrationPlaying=false;screenHeard=false;clearSpokenCues();gateNarration(true);$('stop-narration').disabled=true;$('narration-status').textContent=audioStartRequired&&childView?'Your browser needs one tap on the story to allow sound.':'Audio could not play. Tap Replay to try again.';syncChildControls();}
    });
  }
  function actors(s){return s.pairing?[s.pairing.recipient,...s.pairing.helpers]:[];}
  function scene(s,interactive=false){
    if(s.visual==='practice-intro'||s.visual==='practice-transition')return window.ObligationPracticeVisuals.introduction(s);
    if(s.visual==='traffic-practice'||s.visual==='lie-practice'){
      const art=s.visual==='traffic-practice'?window.ObligationPracticeVisuals.traffic():window.ObligationStudyVisuals.liePracticeArtwork(s);
      return `<div class="practice-illustration">${s.displaySetup?`<p class="practice-setup">${esc(s.displaySetup)}</p>`:''}<div class="practice-picture">${art}</div></div>`;
    }
    if(!s.image)return '';
    const shownActors=actors(s);
    const choiceActors=helperChoiceActors(s);
    const choiceBoxes=choiceActors.map((actor,choiceIndex)=>interactive
      ?`<button class="character-choice-target option-visible"${characterChoiceStyle(s,actor)} data-answer="${choiceIndex}" data-narration-actor="${actor.id}" aria-label="${esc(s.choices[choiceIndex])}"></button>`
      :`<span class="character-choice-cue"${characterChoiceStyle(s,actor)} aria-hidden="true"></span>`).join('');
    const ratedHelper = s.pairing.helpers.find(actor => actor.id === s.ratedActor);
    const ratingCue = ratedHelper ? `<span class="rated-helper-cue"${sideBoxStyle(ratedHelper)} aria-hidden="true"></span>` : '';
    // Keep the referent visible while the child chooses a rating.
    const spokenCues=interactive ? shownActors.filter(actor=>actor.id===s.confirmationActorId).map(actor=>`<span class="narration-actor-cue confirmation-selected"${actorTargetStyle(s,actor)} aria-hidden="true"></span>`).join('')
      +(s.outcomeVisual||s.witnessVisual?s.pairing.helpers.map(actor=>`<span class="outcome-role-cue"${sideBoxStyle(actor)} data-narration-actor="${actor.id}" aria-hidden="true"></span>`).join(''):''):'';
    const alt=shownActors.map(a=>a.side==='middle'&&a.description.endsWith('in the middle')?a.description:`${a.description} ${a.side==='middle'?'in the middle':'on the '+a.side}`).join('; ');
    const picture=`<div class="picture"><img ${interactive?'':'loading="lazy"'} src="${esc(s.image)}" alt="${esc(alt)}.${s.image===s.pairing.images.need?' '+esc(s.pairing.needSummary):''}">${window.ObligationStudyVisuals.nonhelpingEyeOverlay(s)}${choiceBoxes}${ratingCue}${spokenCues}</div>`;
    if(!s.outcomeVisual)return picture;
    const badges=s.pairing.helpers.map(helper=>{
      const bounds=introActorBounds[s.pairing.id][helper.id],center=bounds[0]+bounds[2]/2;
      return `<div class="no-help-badge" style="left:${center}%" data-outcome-helper="${helper.id}" aria-label="${esc(helper.description)} did NOT help ${esc(s.pairing.recipient.description)}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/><path d="M9 9 31 31"/></svg><span>did <strong>NOT</strong> help</span></div>`;
    }).join('');
    return `<div class="outcome-scene">${picture}<div class="no-help-strip">${badges}</div></div>`;
  }
  function choiceCaption(s) {
    if(s.visual&&s.displayQuestion)return `<p class="choice-caption practice-question-band">${esc(s.displayQuestion)}</p>`;
    if (!helperChoiceActors(s).length) return '';
    const second = s.choices[1].replace(/^The /, 'the ');
    return `<p class="choice-caption">${esc(s.choiceQuestion || s.choices[0]+' or '+second+'?')}</p>`;
  }
  function caption(s){const text=esc(s.displayTitle||s.displayText||s.text);return s.captionEmphasis==='HAVE TO'?text.replace(/\bHAVE TO\b/g,'<em class="obligation-emphasis">HAVE TO</em>'):text;}
  function prompt(s){
    const careQuestion = Boolean(s.optionActors);
    return `<div class="prompt${careQuestion?' care-question-prompt':''}${s.localId==='recall-all'?' recall-prompt':''}${isRatingScale(s)?' scale-prompt':''}${s.measure==='Individual evaluation'?' evaluation-prompt':''}">${s.context&&!s.displayText?`<p class="referent">${esc(s.context)}</p>`:''}${s.preface?`<p class="preface">${esc(s.preface)}</p>`:''}<h2>${caption(s)}</h2></div>`;}
  function yesNoLabel(label){
    const path=label==='Yes'?'M13 34 L27 48 L53 17':'M17 17 L47 47 M47 17 L17 47';
    return `<svg class="yes-no-symbol" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="${path}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="yes-no-label">${esc(label)}</span>`;
  }
  function branchNote(s){
    const parent=s.when&&steps.find(p=>p.id===s.when[0]);
    return (parent?`Only after “${s.when[1]}” to ${parent.phase.toLowerCase()}. `:'')+
      (s.unless?`Skip after “${s.unless[1]}”. `:'');
  }
  function choiceReaderControls(binary=false){return `<div class="option-reader-controls${binary?' binary-reader-controls':''}"><button data-read-options type="button" aria-label="Replay choices">▶</button></div><p class="reader-status${binary?' binary-reader-status':''}" data-reader-status role="status">Listen to each choice, then tap one.</p>`;}
  function meannessFace(level){
    const brows=level==='neutral'?'M26 30 L38 30 M58 30 L70 30':['M26 30 L38 32 M58 32 L70 30','M25 27 L39 33 M57 33 L71 27','M24 25 L40 35 M56 35 L72 25'][level];
    const mouth=level==='neutral'?'M34 63 L62 63':['M33 65 Q48 59 63 65','M31 68 Q48 50 65 68','M29 71 Q48 43 67 71'][level];
    return `<svg class="meanness-face" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><circle cx="48" cy="48" r="43" fill="#FFD35C" stroke="#E6B648" stroke-width="2.5"/><g fill="#29333D"><circle cx="33" cy="43" r="4.5"/><circle cx="63" cy="43" r="4.5"/></g><path d="${brows} ${mouth}" fill="none" stroke="#29333D" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function isRatingScale(s) { return Boolean(s.ratingBranch) || s.ratingScale === 'meanness-four'; }
  function scaleOptions(s, interactive = false) {
    const fourPoint = s.ratingScale === 'meanness-four';
    const cards = s.choices.map((label, i) => {
      const level = fourPoint ? ['neutral',0,1,2][i] : s.ratingBranch === 'mean' ? i : 'neutral';
      const content = `<span class="degree-icon${fourPoint?'':' degree-'+(i+1)}">${meannessFace(level)}</span><span>${esc(label)}</span>`;
      return interactive
        ? `<button class="rating-answer" data-answer="${i}" disabled>${content}</button>`
        : `<div class="rating-answer option-visible">${content}</div>`;
    }).join('');
    return `<div class="rating-options${fourPoint?' rating-options-four':''}">${cards}</div>${interactive ? choiceReaderControls() : ''}`;
  }
  function render(){
    stopNarration();optionReader?.dispose();optionReader=null;
    screenHeard=false;const s=activeStep();completed=s.localId==='end';chsBridge?.screen(s,session,index);jump.value=steps[index].id;$('back').disabled=history.length===0;
    stage.style.setProperty('--story-accent',storyAccent(s));
    $('story-jump').value=s.pairing?.id||'end';
    const local=steps.filter(x=>x.pairing?.id===s.pairing?.id),position=local.indexOf(steps[index])+1;
    $('story-progress').textContent=s.pairing?`Story ${s.storyIndex+1} of ${session.pairings.length} · ${s.pairing.label} · Screen ${position} of ${local.length} possible`:'Session complete';
    $('child-story-label').textContent=s.pairing?`Story ${s.storyIndex+1} of ${session.pairings.length}`:'All done!';
    $('progress-bar').style.width=`${100*(index+1)/steps.length}%`;
    $('progress-bar').style.backgroundColor=storyAccent(s);
    const yesNo=s.choices?.length===2&&s.choices[0]==='Yes'&&s.choices[1]==='No';
    const meanNotMean=s.choices?.length===2&&s.choices[0]==='Mean'&&s.choices[1]==='Not Mean';
    let options=s.point?`<p class="point-instruction">Tap ${esc(actors(s).find(a=>a.id===s.point).description)}.</p>`:`<div class="answers${yesNo?' yes-no-answers':meanNotMean?' evaluation-answers':''}">${(s.choices||[s.localId==='end'?'Read the full storyboard':'Continue']).map((c,i)=>`<button class="${s.choices?'spoken-choice option-visible'+(yesNo?' yes-no-answer':meanNotMean?' evaluation-answer':''):'continue-answer'}" data-answer="${i}"${yesNo?` data-answer-kind="${c.toLowerCase()}"`:''}${s.choices?'':' aria-label="Next"'}>${s.choices?(yesNo?yesNoLabel(c):meanNotMean?meannessFace(i===0?1:'neutral')+`<span>${esc(c)}</span>`:esc(c)):'<span aria-hidden="true">➜</span>'}</button>`).join('')}</div>${s.choices?choiceReaderControls(true):''}`;
    if(s.virtualType==='correct-feedback')options='';
    if(helperChoiceActors(s).length)options=choiceReaderControls(true);
    if(isRatingScale(s))options=scaleOptions(s,true);
    const feedback=wrong?`<p class="feedback">${esc(s.reminder)}</p>`:'';
    stage.classList.toggle('message-slide',!s.image&&!s.visual);
    stage.dataset.choiceLocation=helperChoiceActors(s).length?'characters':'controls';
    stage.dataset.practiceVisual=s.visual||'';
    stage.dataset.screenKind=s.visual?'illustrated-practice':s.image?'story':'practice';
    stage.dataset.care=s.care||'';
    stage.dataset.responseFormat=s.optionActors?'forced-choice':s.ratedActor?'individual-rating':s.point?'character':s.choices?'check':'continue';
    stage.dataset.responseKind=isRatingScale(s)?'scale':s.point?'character':s.choices?'binary':'continue';
    const art = scene(s, true);
    const visual = s.image ? `<div class="story-art">${art}</div>` : art;
    stage.innerHTML=prompt(s)+visual+choiceCaption(s)+feedback+options+childFooter(s);
    stage.querySelector('.child-replay').addEventListener('click',playChildNarration);
    stage.querySelector('.child-stop').addEventListener('click',pauseChildPlayback);
    stage.querySelector('[data-next]')?.addEventListener('click',()=>{
      if(activeStep().id!==s.id)return;
      if(canPreviewAdvance(s)){
        if(!screenHeard)markBrowse();
        commit('Continue');
      }else if(screenHeard&&!narrationPlaying)respond('Continue');
    });
    $('step-note').innerHTML=`${s.proposed?'<strong>Proposed wording · </strong>':''}${esc(branchNote(s)+(s.note||'Adapted from Marshall Study 1.'))}`;
    stage.querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>respond((s.choices||['Continue'])[Number(b.dataset.answer)])));
    stage.querySelectorAll('[data-point]').forEach(b=>b.addEventListener('click',()=>respond(b.dataset.point)));

    if(s.choices){
      const optionSpans=new Map();
      try{optionReader=window.createOptionReader(stage,s.choices,{
        clipIds:narration.screenFor(s).options, questionClipId:narration.screenFor(s).choiceQuestion,
        onClipTime(id,choiceIndex,seconds){if(activeStep().id!==s.id)return;const key=id+':'+choiceIndex;if(!optionSpans.has(key))optionSpans.set(key,spokenCueSpans(s,id,choiceIndex));showSpokenCues(optionSpans.get(key),seconds);},
        onClipClear:clearSpokenCues,
        onReadStart:()=>{if(activeStep().id!==s.id)return;stopNarration();screenHeard=false;narrationPlaying=true;gateNarration(true);$('stop-narration').disabled=false;$('narration-status').textContent='Listen to the choices…';syncChildControls();},
        onComplete:()=>{if(activeStep().id!==s.id)return;clearSpokenCues();narrationPlaying=false;screenHeard=true;gateNarration(false);$('stop-narration').disabled=true;$('narration-status').textContent='Choose an answer.';syncChildControls();},
        onError:()=>{if(activeStep().id!==s.id)return;clearSpokenCues();narrationPlaying=false;screenHeard=false;gateNarration(true);$('stop-narration').disabled=true;$('narration-status').textContent='Choice audio could not play. Tap Replay to try again.';syncChildControls();}
      });}catch(error){stage.querySelector('[data-reader-status]').textContent='Option reading could not start. Please refresh this draft.';}
    }
    if(completed)pauseTimer();else updateTimer();
    previewNavigator?.refresh();
    const ready=narrationStatus();gateNarration(true);if(ready&&(childView||$('auto-narration').checked)&&!$('player').hidden)playNarration();
  }
  function respond(answer){
    const s=activeStep();
    if(narrationPlaying||!screenHeard)return;
    if(s.localId==='end'){if(chsBridge?.embedded){stopNarration();chsBridge.complete(session,answers);return;}showBoard(true);return;}
    if(choiceConfirmation){
      if(answer==='Yes'){const chosen=choiceConfirmation.answer;choiceConfirmation=null;commit(chosen);}
      else if(answer==='No'){choiceConfirmation=null;wrong=null;render();}
      return;
    }
    if(correctFeedbackState)return;
    if(!interactionRules.isCorrect(s,answer)){
      const retryIndex=session.retryIndex(index);
      if(retryIndex!==index){
        recallReplays[s.id]=(recallReplays[s.id]||0)+1;
        chsBridge?.answer(s,session,answer,{accepted:false,outcomeReplayCount:recallReplays[s.id]});
        history.push(index);index=retryIndex;wrong=null;render();return;
      }
      chsBridge?.answer(s,session,answer,{accepted:false});wrong=answer;render();return;
    }
    if(interactionRules.needsCorrectFeedback(s,answer)){
      correctFeedbackState={answer};wrong=null;render();return;
    }
    if(interactionRules.needsConfirmation(s,answer)){
      choiceConfirmation={answer,choiceIndex:s.choices.indexOf(answer)};wrong=null;render();return;
    }
    commit(answer);
  }
  function commit(answer){chsBridge?.answer(steps[index],session,answer,{accepted:true,continuedAfterReminder:!!wrong,outcomeReplayCount:recallReplays[steps[index].id]||0});if(timerUsed&&started===null)incomplete=true;for(let n=index;n<steps.length;n++)delete answers[steps[n].id];answers[steps[index].id]=answer;history.push(index);wrong=null;choiceConfirmation=null;correctFeedbackState=null;index=Math.min(session.nextIndex(index,answers),steps.length-1);render();}
  function goTo(target){markBrowse();history.push(index);index=target;wrong=null;choiceConfirmation=null;correctFeedbackState=null;showBoard(false);render();stage.scrollIntoView({block:'nearest'});}
  function showBoard(value){
    if(value&&childView)setChildView(false);
    if(value){stopNarration();optionReader?.dispose();optionReader=null;if(!completed)markBrowse();}
    $('player').hidden=value;$('storyboard').hidden=!value;
    for(const [id,active]of[['story-tab',!value],['board-tab',value]]){const e=$(id);e.classList.toggle('selected',active);e.setAttribute('aria-pressed',String(active));}
    if(!value&&!optionReader&&steps[index].choices)render();
  }
  function cardExtraScript(s){
    const feedback=s.correctFeedback?`<p class="card-note"><strong>After a correct answer:</strong> “${esc(s.correctFeedback)}”</p><p class="card-note"><strong>After an incorrect answer:</strong> “${esc(s.incorrectFeedback)}” Then reread the question; the correct answer is required.</p>`:'';
    const confirmations=s.choiceConfirmations?Object.entries(s.choiceConfirmations).map(([choice,item])=>`<p class="card-note"><strong>After choosing ${esc(choice)}:</strong> “${esc(item.text)}” Yes keeps this choice; No returns to the original question.</p>`).join(''):'';
    return feedback||confirmations?`<div class="card-flow-notes">${feedback}${confirmations}</div>`:'';
  }
  function card(s,i){return `<article class="story-card${!s.image&&!s.visual?' message-slide':''}" style="--story-accent:${esc(storyAccent(s))}"><h3 class="card-heading">${String(i+1).padStart(2,'0')} · ${esc(s.phase)}${s.proposed?' · PROPOSED WORDING':''}</h3>${prompt(s)}${scene(s)}${choiceCaption(s)}${isRatingScale(s)?scaleOptions(s):`<p class="card-options">${s.point?'Tap '+esc(actors(s).find(a=>a.id===s.point).description):s.choices?s.choices.map(esc).join(' &nbsp; / &nbsp; '):'Narration'}</p>`}${s.when||s.unless||s.note||s.expected||s.point?`<p class="card-note">${esc(branchNote(s)+(s.note||''))}${s.expected?' Check answer: '+esc(s.expected)+'.':''}${s.replayFrom?' After Yes, replay the nonhelping outcome and ask again until No.':''}${s.reminder?' Reminder if needed: “'+esc(s.reminder)+'”':''}</p>`:''}${cardExtraScript(s)}</article>`;}
  function buildBoard(){
    $('cards').innerHTML=session.pairings.map((p,n)=>`<section class="board-story" id="board-${p.id}"><h2>Story ${n+1} · ${esc(p.label)}</h2><p class="recipient-note">${esc(p.needSummary||steps.find(s=>s.pairing?.id===p.id&&s.localId==='need').text)}</p><div class="story-grid">${steps.filter(s=>s.pairing?.id===p.id).map(card).join('')}</div></section>`).join('')+`<div class="story-grid">${card(steps[steps.length-1],0)}</div>`;
  }
  function updateOverview(){
    const t=session.stats;
    const recordedTiming=window.ObligationNarrationTiming?.get?.(session.setId,session.practiceMode,session.care);
    const usableTiming=!session.revisedEvaluations && recordedTiming?.care===session.care ? recordedTiming : null;
    const automaticAdvanceSeconds=session.steps.filter(s=>!s.choices&&!s.point&&!s.virtualType&&s.localId!=='end').length*0.65;
    const baseMinutes=usableTiming?.estimatedSessionMinutesIncludingResponses||t.minutes;
    const estimatedMinutes={min:baseMinutes.min+automaticAdvanceSeconds/60,max:baseMinutes.max+automaticAdvanceSeconds/60};
    $('session-subtitle').textContent=`${roleNames[session.setId]} · ${t.storyCount} stories · ${session.careLabel} · ${session.questionOrderLabel}`;
    const assignedLink=$('preview-assignment');
    assignedLink.hidden=session.assignmentNumber===null;
    if(!assignedLink.hidden){
      const url=new URL('index.html',location.href);
      url.searchParams.set('view','child');
      url.searchParams.set('set',session.setId);
      url.searchParams.set('assignmentNumber',session.assignmentNumber);
      url.searchParams.set('storySeed',session.storySeed);
      if(choiceBoxPreview) url.searchParams.set('choiceBoxes','1');
      assignedLink.href=url.href;
      assignedLink.textContent=`Preview assignment ${session.assignmentNumber} ↗`;
    }else{
      assignedLink.removeAttribute('href');
    }
    for(const order of ObligationSession.questionOrders){
      const url=new URL('index.html',location.href);
      url.searchParams.set('view','child');url.searchParams.set('set',session.setId);
      url.searchParams.set('care',session.care);url.searchParams.set('questionOrder',order.id);url.searchParams.set('practice','none');url.searchParams.set('v','pairing-shuffle-r59');
      if(session.storySeed!==null)url.searchParams.set('storySeed',session.storySeed);
      if(choiceBoxPreview) url.searchParams.set('choiceBoxes','1');
      $('preview-'+order.id).href=url.href;
    }
    const boxLink = $('preview-choice-boxes');
    boxLink.hidden = window.parent !== window;
    if(!boxLink.hidden){
      const sample = new URL(location.href);
      sample.searchParams.set('view','child');
      sample.searchParams.set('choiceBoxes','1');
      sample.searchParams.set('choicePreview','1');
      boxLink.href = sample.href;
    }
    $('shuffle-pairings').hidden=session.isAllReview;
    $('session-warning').textContent=session.isAllReview?'All 18 pairings appear in catalog order for researcher review.':'Each pairing appears once. Reopening this session link preserves the order shown below.';
    $('session-stats').innerHTML=`<div><strong>${t.storyCount}</strong><span>stories</span></div><div><strong>${t.substantive}</strong><span>main judgments</span></div><div><strong>${t.responses.min}–${t.responses.max}</strong><span>question responses</span></div><div><strong>~${Math.round(estimatedMinutes.min)}–${Math.round(estimatedMinutes.max)} min</strong><span>illustrative estimate</span></div>`;
    const summary=session.revisedEvaluations
      ? 'Both helpers see the need before the WILL and HAS TO questions. After the outcome, children rate each helper on a four-point scale and choose who was meaner.'
      : 'After the WILL and HAS TO questions, children answer a recall check, decide whether each helper was mean, and rate the degree of their judgment.';
    $('judgment-summary').textContent=summary;
    $('storyboard-summary').textContent=summary;
    $('timing-details').textContent=`${t.screens.min}–${t.screens.max} screens on a complete path. ${summary} ${usableTiming?'The recordings and programmed pauses total '+usableTiming.playbackMinutes.min.toFixed(1)+'–'+usableTiming.playbackMinutes.max.toFixed(1)+' minutes. The estimate adds 3–5 seconds per response.':'Timing assumes reading aloud at 110–130 words/minute plus 3–5 seconds per selection.'} The automatic story transitions add about ${Math.round(automaticAdvanceSeconds)} seconds, included in the illustrative session estimate. Breaks and navigation can add time.`;
    $('pairing-list').innerHTML=session.pairings.map((p,i)=>`<button class="pairing-tile" data-story="${p.id}"><span class="tile-number">${i+1}</span><span class="tile-picture"><img src="${esc(p.images.need)}" alt="${esc(p.label)}"></span><strong>${esc(p.label)}</strong><span>${esc(p.needSummary||session.careLabel)}</span></button>`).join('');
    $('pairing-list').querySelectorAll('[data-story]').forEach(b=>b.addEventListener('click',()=>goTo(steps.findIndex(s=>s.pairing?.id===b.dataset.story))));
    jump.innerHTML=session.pairings.map((p,i)=>`<optgroup label="Story ${i+1} · ${esc(p.label)}">${steps.filter(s=>s.pairing?.id===p.id).map((s,n)=>`<option value="${s.id}">${n+1} · ${esc(s.phase)}${s.when||s.unless?' (conditional)':''}</option>`).join('')}</optgroup>`).join('')+'<option value="session-end">Session end</option>';
    $('story-jump').innerHTML=session.pairings.map((p,i)=>`<option value="${p.id}">${i+1} · ${esc(p.label)}</option>`).join('')+'<option value="end">Session end</option>';
    if(downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl=URL.createObjectURL(new Blob([ObligationSession.toMarkdown(session)],{type:'text/markdown'}));
    for(const link of [$('download-script'), $('download-session-narration')]){
      link.href=downloadUrl;
      link.download=`forced-choice-${session.setId}-${session.care}-${session.questionOrder}.md`;
    }
  }
  function resetRun(firstScreen = 0){
    chsBridge?.reset();stopNarration();narrationEnabled=true;choiceConfirmation=null;correctFeedbackState=null;screenHeard=false;optionReader?.dispose();optionReader=null;index=Math.max(0,firstScreen);answers={};history=[];recallReplays={};wrong=null;elapsed=0;started=null;timerUsed=false;incomplete=false;completed=false;showBoard(false);render();updateTimer();}
  function selectedSession(){
    return ObligationSession.build($('set-select').value,$('question-order-select').value,
      assignmentInput.value||null,$('care-select').value,storySeed,{revisedEvaluations});
  }
  function configure({startAt=0, startOn} = {}){
    const setId=$('set-select').value;
    assignmentInput.disabled=setId==='all';
    if(assignmentInput.disabled)assignmentInput.value='';
    assignmentInput.setCustomValidity('');
    try{
      if(!assignmentInput.validity.valid)throw new Error('Enter a whole assignment number of 1 or higher.');
      if(setId!=='all'&&storySeed===null)storySeed=freshStorySeed();
      session=selectedSession();
    }catch(error){
      assignmentInput.setCustomValidity(error.message);
      assignmentInput.reportValidity();
      $('preview-assignment').hidden=true;
      return;
    }
    steps=session.steps;
    if(slidePreview) previewSteps=introductionSteps.concat(steps);
    assignmentInput.value=session.assignmentNumber??'';
    $('question-order-select').value=session.questionOrder;
    $('care-select').value=session.care;
    const url=new URL(location.href);
    url.searchParams.set('set',session.setId);
    url.searchParams.set('practice',session.practiceMode);
    url.searchParams.set('care',session.care);
    url.searchParams.set('questionOrder',session.questionOrder);
    if(session.storySeed===null)url.searchParams.delete('storySeed');
    else url.searchParams.set('storySeed',session.storySeed);
    if(session.assignmentNumber===null)url.searchParams.delete('assignmentNumber');
    else url.searchParams.set('assignmentNumber',session.assignmentNumber);
    window.history.replaceState(null,'',url);
    updateOverview();buildBoard();resetRun(startOn ? Math.max(0,steps.findIndex(startOn)) : startAt);
  }
  function pauseTimer(){if(started!==null){elapsed+=Date.now()-started;started=null;}updateTimer();}
  function markBrowse(){if(timerUsed){incomplete=true;pauseTimer();}}
  function updateTimer(){const total=Math.floor((elapsed+(started===null?0:Date.now()-started))/1000);$('elapsed').textContent=`${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`;$('timer-toggle').textContent=started!==null?'Pause':timerUsed?'Resume timer':'Start timer';$('timer-toggle').disabled=completed;$('timer-note').textContent=incomplete?'Partial walkthrough: navigation or a late start skipped part of the session.':completed&&timerUsed?'Finished walkthrough; this is your preview time.':timerUsed?(started!==null?'Timing this walkthrough.':'Timer paused.'):'Start on the first screen and play the narration to check the pace.';}
  $('timer-toggle').addEventListener('click',()=>{showBoard(false);if(started!==null)pauseTimer();else{if(!timerUsed&&index!==0)incomplete=true;timerUsed=true;started=Date.now();updateTimer();}});
  $('timer-reset').addEventListener('click',()=>{elapsed=0;started=null;timerUsed=false;incomplete=false;completed=false;updateTimer();});
  jump.addEventListener('change',()=>goTo(steps.findIndex(s=>s.id===jump.value)));
  $('story-jump').addEventListener('change',()=>goTo($('story-jump').value==='end'?steps.length-1:steps.findIndex(s=>s.pairing?.id===$('story-jump').value)));
  $('back').addEventListener('click',()=>{if(history.length){markBrowse();index=history.pop();wrong=null;choiceConfirmation=null;correctFeedbackState=null;render();}});
  $('restart').addEventListener('click',()=>resetRun());
  $('child-view').addEventListener('click',()=>setChildView(true));$('researcher-view').addEventListener('click',()=>setChildView(false));
  $('story-tab').addEventListener('click',()=>showBoard(false));$('board-tab').addEventListener('click',()=>showBoard(true));$('print').addEventListener('click',async()=>{const imgs=[...$('cards').querySelectorAll('img')];imgs.forEach(img=>img.loading='eager');await Promise.all(imgs.map(img=>img.decode().catch(()=>{})));window.print();});
  window.addEventListener('beforeprint',()=>{document.querySelectorAll('#cards img').forEach(img=>img.loading='eager');});
  const requestedSet=params.get('set')||'woman';
  try{
    const assignment=ObligationSession.resolveAssignment(requestedSet,params.get('questionOrder')||'will-first',params.get('assignmentNumber'),params.get('care')??'hug');
    if(params.has('storySeed'))storySeed=ObligationSession.parseStorySeed(params.get('storySeed'));
    if(requestedSet==='all')params.delete('storySeed');
    else{
      storySeed??=freshStorySeed();
      params.set('storySeed',storySeed);
    }
    // Resolve the family link before the welcome so refreshing reproduces the session.
    const launchUrl=new URL(location.href);
    launchUrl.search=params.toString();
    window.history.replaceState(null,'',launchUrl);
    $('set-select').value=Object.hasOwn(roleNames,requestedSet)?requestedSet:'woman';
    $('question-order-select').value=assignment.questionOrderId;
    $('care-select').value=assignment.care;
    assignmentInput.value=assignment.assignmentNumber??'';
  }catch(error){
    const message=document.createElement('p');
    message.setAttribute('role','alert');
    message.textContent=`This study link has an invalid assignment. ${error.message}`;
    document.querySelector('main').replaceChildren(message);
    document.querySelector('.toolbar').hidden=true;
    return;
  }
  $('set-select').addEventListener('change',configure);
  $('shuffle-pairings').addEventListener('click',()=>{
    storySeed=freshStorySeed();
    configure();
  });
  for(const selector of ['question-order-select','care-select']){
    $(selector).addEventListener('change',()=>{
      assignmentInput.value='';
      configure();
    });
  }
  assignmentInput.addEventListener('change',configure);
  assignmentInput.addEventListener('keydown',event=>{
    if(event.key==='Enter')assignmentInput.blur();
  });
  window.addEventListener('pagehide',()=>{stopNarration();narrationEnabled=false;optionReader?.dispose();optionReader=null;pauseTimer();});window.addEventListener('pageshow',e=>{if(e.persisted&&$('child-welcome').hidden)render();});
  $('play-narration').addEventListener('click',playNarration);$('stop-narration').addEventListener('click',()=>{stopNarration();optionReader?.reset();$('narration-status').textContent='Audio stopped. Tap Replay to hear this screen.';});
  $('auto-narration').addEventListener('change',()=>{if(!$('auto-narration').checked){stopNarration();optionReader?.reset();$('narration-status').textContent='Audio stopped. Tap Replay to hear this screen.';}});
  const recordingClips=Object.values(narration.clipsById);$('recording-coverage').textContent=`${recordingClips.filter(c=>c.src).length} of ${recordingClips.length} distinct recordings connected across all pairing sets.`;
  const welcome = $('child-welcome');
  function leaveIntroduction(){
    const frame=welcome.querySelector('iframe');
    frame?.dispatchEvent(new Event('preview-intro-stop'));
    welcome.replaceChildren();
    welcome.hidden=true;
    $('player').hidden=false;
  }
  function jumpToPreviewSlide(position){
    if(!Number.isInteger(position)||position<0||position>=previewSteps.length) return;
    resumeStory=false;
    if(position<introductionSteps.length){
      openIntroduction(position);
      return;
    }
    const target=position-introductionSteps.length;
    if(!welcome.hidden) leaveIntroduction();
    if(!session) configure({startAt:target});
    else goTo(target);
    window.scrollTo(0,0);
  }
  function openIntroduction(start = 0){
    if(slidePreview){
      introPosition=start;
      if(!previewSteps.length) previewSteps=introductionSteps.concat(selectedSession().steps);
      const existing=welcome.querySelector('iframe');
      if(existing){
        delete existing.dataset.previewPaused;
        existing.dataset.previewIndex=String(start);
        existing.dispatchEvent(new Event('preview-intro-jump'));
        previewNavigator?.refresh();
        return;
      }
      if(session){ stopNarration(); optionReader?.dispose(); optionReader=null; }
    }
    $('player').hidden = true;
    welcome.hidden = false;
    const frame = document.createElement('iframe');
    frame.title = 'Who Has to Help? Study introduction';
    frame.allow = 'camera; autoplay; fullscreen';
    const introUrl=new URL('../marshall-introduction/index.html?openingMusic=1&immediateStart=1&cameraPreview=local',location.href);
    introUrl.searchParams.set('v','slides-r66');
    if(slidePreview){
      frame.dataset.previewIndex=String(start);
      introUrl.searchParams.set('previewSlides','1');
      frame.addEventListener('intro-position',()=>{
        introPosition=Number(frame.dataset.previewIndex);
        previewNavigator?.refresh();
      });
    }
    frame.src=introUrl.href;
    frame.addEventListener('intro-complete', () => {
      leaveIntroduction();
      configure();
      stage.tabIndex = -1;
      stage.focus({preventScroll:true});
    }, {once:true});
    welcome.replaceChildren(frame);
    previewNavigator?.refresh();
    window.scrollTo(0,0);
  }
  if(slidePreview){
    previewNavigator=window.createStudySlideNavigator({
      getSteps:()=>previewSteps,
      getIndex:()=>welcome.hidden ? introductionSteps.length+index : introPosition,
      jumpTo:jumpToPreviewSlide,
      onOpen(){
        if(!welcome.hidden){
          const frame=welcome.querySelector('iframe');
          if(frame){frame.dataset.previewPaused='1';frame.dispatchEvent(new Event('preview-intro-pause'));}
        }else{
          resumeStory=narrationPlaying||autoAdvanceTimer!==null;
          if(resumeStory) pauseChildPlayback();
        }
      },
      onDismiss(){
        if(!welcome.hidden){
          const frame=welcome.querySelector('iframe');
          if(frame){delete frame.dataset.previewPaused;frame.dispatchEvent(new Event('preview-intro-resume'));}
        }else if(resumeStory){
          resumeStory=false;
          playChildNarration();
        }
      }
    });
  }
  if(params.get('view')==='child'){
    childView=true;
    document.body.classList.add('child-view');
    $('auto-narration').checked=true;
    const target=params.get('previewStep');
    if(slidePreview && revisedEvaluations && ['witness','meaner'].includes(target)) {
      const localId=target==='meaner'?'meaner-compare':'witness';
      configure({startOn:step=>step.localId===localId});
    } else if(slidePreview && target==='outcome-summary') configure({startOn:step=>step.localId==='outcome-summary'});
    else if(slidePreview && target==='individual-rating') configure({startOn:step=>step.measure==='Individual evaluation'});
    else if(launchAtChoice) configure({startOn:step=>step.questionPosition===1});
    else openIntroduction();
  }else{
    configure();
    if(params.get('view')==='storyboard')showBoard(true);
  }
  setInterval(updateTimer,1000);
})();
