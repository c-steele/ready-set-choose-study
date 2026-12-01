'use strict';
(() => {
  const forms = Object.keys(KSHARE_RACE_CONTENT);
  const panel = document.getElementById('panel');
  const task = document.getElementById('task');
  const stop = document.getElementById('stop');
  const embedded = window.parent !== window;
  const options = new URLSearchParams(location.hash.slice(1));
  const parentOrigin = options.get('parentOrigin');
  const response = options.get('response');
  const nonce = options.get('nonce');
  const rows = [];
  let form = options.get('form');
  let authenticated = false;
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
  async function assignedForm(key){
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kshare-race:'+key)));
    return forms[digest[0] % forms.length];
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
      if(msg.type==='KSHARE_ACK' && terminal){
        clearInterval(resendTimer);
        panelText('Thank you!','You can continue in the study window.');
      }
    });
    readyTimer=setInterval(notify,1500); notify();
  }
  function invite(){
    if(embedded){
      beginIntro();
      return;
    }else{
      panelText('K-SHARE staff preview','For lab staff review. Choose a form to walk through the stories and picture choices.');
      const field=document.createElement('div');field.className='field';
      const label=document.createElement('label');label.textContent='Review form ';
      const select=document.createElement('select');select.setAttribute('aria-label','Review form');
      for(const name of forms){const op=document.createElement('option');op.value=name;op.textContent=name;select.add(op);}
      select.value=form;select.onchange=()=>{form=select.value;};label.append(select);field.append(label);panel.append(field);
    }
    action('Start staff preview',beginIntro,true);
  }
  function beginIntro(){
    panel.hidden = true;
    const intro = document.getElementById('intro');
    KShareIntro.mount(intro, start, () => {
      stopping = true;
      conclude();
    });
  }
  function collect(data){
    if(data.row_type!=='child_choice'||typeof data.selected_id!=='string'||stopping)return;
    const keys=['trial_number','selected_id','selected_position','main_id','top_id','bottom_id','construct','block','rt'];
    const row=Object.fromEntries(keys.map(k=>[k,data[k]]));
    if(row.trial_number!==rows.length+1)throw Error('The choice sequence is incomplete');
    rows.push(row);
    if(embedded)send('KSHARE_TRIAL',{row});
  }
  function conclude(){
    if(terminal)return;
    stop.hidden=true;task.hidden=true;panel.hidden=false;
    window.KShareEvelyn?.stop();
    const complete=!stopping && rows.length===28;
    terminal=complete?'KSHARE_COMPLETE':'KSHARE_EXIT';
    if(embedded){
      const report=()=>send(terminal,{rows:rows.slice(),completedCount:rows.length});
      panelText(complete?'All done!':'The game has stopped.','Returning to Children Helping Science…');
      resendTimer=setInterval(report,1500);report();
    }else{
      panelText(complete?'Form complete':'Preview ended',form+' · '+rows.length+' of 28 choices.');
      action('Review another form',()=>location.reload(),true);
    }
  }
  function start(){
    panel.hidden=true;task.hidden=false;stop.hidden=false;
    engine=initJsPsych({display_element:'task',on_trial_finish:collect,on_finish:conclude});
    const timeline=kshareRaceTrials(form,engine,embedded?response:'local-staff');
    engine.run(timeline);
  }
  stop.onclick=()=>{
    if(!engine||terminal)return;
    stopping=true;engine.endExperiment();conclude();
  };
  (async()=>{
    if(!forms.includes(form)) form=await assignedForm(embedded ? String(response||'') : crypto.randomUUID());
    if(embedded)waitForHost();else invite();
  })().catch(()=>panelText('Unable to open the picture game','Please reload the page or return to the study window.'));
})();
