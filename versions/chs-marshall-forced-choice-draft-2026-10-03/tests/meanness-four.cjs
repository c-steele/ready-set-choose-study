const assert = require('node:assert/strict');
const {build} = require('../session-data.js');

const scale = ['Not at all mean', 'A little mean', 'Mean', 'Very mean'];
for (const care of ['hug', 'food', 'help']) {
  for (const order of ['will-first', 'has-to-first']) {
    const session = build('all', order, null, care, 0, {revisedEvaluations:true});
    for (const pairing of session.pairings) {
      const story = session.steps.filter(step => step.pairing?.id === pairing.id);
      const witnessIndex = story.findIndex(step => step.witnessVisual);
      assert.ok(witnessIndex > story.findIndex(step => step.localId === 'need'));
      const first = story[witnessIndex + 1], second = story[witnessIndex + 2];
      assert.deepEqual([first.localId, second.localId], order === 'will-first'
        ? ['predict-compare', 'obligation-compare'] : ['obligation-compare', 'predict-compare']);
      for (const helper of pairing.helpers) assert.ok(story[witnessIndex].text.toLowerCase().includes(helper.description));
      const [outcome, rating1, rating2, comparison] = story.slice(-4);
      assert.equal(story.filter(step => /^No one helped/i.test(step.text)).length, 1);
      assert.equal(outcome.localId, 'outcome-summary');
      assert.deepEqual([rating1.ratedActor, rating2.ratedActor].sort(), pairing.helpers.map(actor => actor.id).sort());
      for (const step of [rating1, rating2]) {
        assert.deepEqual(step.choices, scale);
        assert.equal(step.ratingScale, 'meanness-four');
        assert.equal(step.when, undefined);
        assert.match(step.text, /^How mean or not mean was /);
        assert.equal(step.text.split(' for not ')[1], comparison.text.split(' for not ')[1]);
      }
      assert.match(comparison.text, /^Who was meaner for not /);
      assert.deepEqual(comparison.choices, first.choices);
      assert.deepEqual(comparison.optionActors, pairing.helpers.map(actor => actor.id));
    }
  }
}
console.log('Verified witnesses, outcome, four-point ratings and comparative choice for both orders and all care contexts.');
