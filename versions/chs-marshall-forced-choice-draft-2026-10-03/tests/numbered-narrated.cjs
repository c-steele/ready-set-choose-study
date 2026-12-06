const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assignments = require('../zoom-assignment.js');
const {buildNumbered} = require('../session-data.js');
const manifest = require('../narration-manifest.json');

const directory = path.resolve(__dirname, '..');
const page = {window:{ObligationNarrationManifest:manifest}};
vm.runInNewContext(fs.readFileSync(path.join(directory, 'narration-player.js'), 'utf8'), page);
const audio = page.window.ObligationNarration;
const files = new Set();
const words = s => s.toLowerCase().replace(/[‘’]/g,"'").match(/[a-z']+/g);
function verifyClip(id, text, step) {
  const clip = audio.clipsById[id];
  assert.ok(clip?.src, step.id + ' needs “' + text + '”');
  assert.deepEqual(words(clip.text), words(text), step.id);
  files.add(clip.src);
}

for (let n = 1; n <= 216; n++) {
  const plan = assignments.forNumber(n), session = buildNumbered(plan, assignments);
  assert.equal(session.questionOrder, 'has-to-only');
  assert.equal(session.outcomeVersion, 'both-left-right-both');
  assert.equal(session.stats.substantive, 24);
  assert.equal(session.stats.individualEvaluationResponses, 12);
  for (const [i, layout] of plan.stories.entries()) {
    const story = session.steps.filter(step => step.storyIndex === i);
    const [witness, obligation, outcome, first, second, comparison] = story.slice(-6);
    assert.equal(witness.localId, 'witness');
    assert.equal(obligation.localId, 'obligation-compare');
    assert.equal(obligation.questionPosition, 1);
    assert.equal(outcome.localId, 'outcome-summary');
    assert.equal(story.filter(step => step.outcomeVisual).length, 1);
    const left = outcome.pairing.helpers.find(helper => helper.side === 'left');
    const right = outcome.pairing.helpers.find(helper => helper.side === 'right');
    const recipient = outcome.pairing.recipient.description;
    const helperLine = helper => helper.description[0].toUpperCase() + helper.description.slice(1) +
      ' did NOT help ' + recipient + '.';
    assert.deepEqual(outcome.outcomeCaptions, [
      'No one helped ' + recipient + '.', helperLine(left), helperLine(right), 'No one helped ' + recipient + '.'
    ]);
    assert.deepEqual(outcome.outcomeCueActors, [[left.id, right.id], [left.id], [right.id], [left.id, right.id]]);
    assert.equal(outcome.displayText, outcome.outcomeCaptions[0]);
    assert.equal(outcome.text, outcome.outcomeCaptions.join(' '));
    assert.equal(comparison.localId, 'meaner-compare');
    assert.equal(story.filter(s => s.localId === 'predict-compare' || s.localId === 'recall-all').length, 0);
    const helpers = obligation.pairing.helpers;
    assert.deepEqual(obligation.optionActors, helpers.map(h => h.id));
    assert.deepEqual(comparison.optionActors, obligation.optionActors);
    assert.equal(first.ratedActor, helpers.find(h => h.side === layout.firstRatingSide).id);
    assert.notEqual(first.ratedActor, second.ratedActor);
    for (const rating of [first, second]) {
      assert.equal(rating.ratingScale, 'meanness-three');
      assert.deepEqual(rating.choices, ['Not mean', 'A little mean', 'Very mean']);
    }
  }
  for (const step of session.steps) {
    const mapped = audio.screenFor(step);
    if (step.outcomeCaptions) {
      assert.equal(mapped.promptSequence.length, step.outcomeCaptions.length, step.id);
      step.outcomeCaptions.forEach((line, i) => verifyClip(mapped.promptSequence[i], line, step));
    } else {
      verifyClip(mapped.prompt, step.text, step);
    }
    if (step.image) files.add(step.image);
    if (step.choiceQuestion) verifyClip(mapped.choiceQuestion,step.choiceQuestion,step);
    else (step.choices || []).forEach((label,i) => verifyClip(mapped.options[i],label,step));
  }
}
// A saved Zoom pilot may resume between sentences of the outcome.
const previousPlan = assignments.forNumber(6);
const openingOnlySession = buildNumbered(previousPlan, assignments, {repeatSummary:false});
const openingOnly = openingOnlySession.steps.find(step => step.localId === 'outcome-summary');
assert.equal(openingOnlySession.outcomeVersion, 'both-left-right');
assert.deepEqual(openingOnly.outcomeCueActors.map(actors => actors.length), [2, 1, 1]);
const previousSession = buildNumbered(previousPlan, assignments, {helperOutcomes:true, summaryFirst:false});
const previousOutcome = previousSession.steps.find(step => step.localId === 'outcome-summary');
assert.equal(previousSession.outcomeVersion, 'left-right-both');
assert.equal(previousOutcome.outcomeCaptions[2], 'No one helped the kid in the middle.');
assert.deepEqual(previousOutcome.outcomeCueActors.map(actors => actors.length), [1, 1, 2]);
const olderSession = buildNumbered(previousPlan, assignments, {helperOutcomes:false});
const olderOutcome = olderSession.steps.find(step => step.localId === 'outcome-summary');
assert.equal(olderOutcome.text, 'No one helped the kid in the middle.');
assert.equal(olderOutcome.outcomeCaptions, undefined);

for (const file of files) assert.ok(fs.statSync(path.resolve(directory,file)).size > 0, file);
console.log('Verified 216 numbered narrated assignments, screen wording, media, left-to-right outcome captions and recordings, physical choice order and three-point ratings.');
