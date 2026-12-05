/* Numbered, reproducible assignments for the six-story live Zoom study. */
(function (root, factory) {
  'use strict';
  const api = factory(typeof module !== 'undefined' && module.exports
    ? require('./pairing-catalog.js') : root.ObligationPairings);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ZoomAssignment = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (catalog) {
  'use strict';
  const version = 'zoom-numbered-v2';
  const sets = ['woman', 'man', 'family'];
  const cares = ['hug', 'food', 'help'];
  const roleSets = new Map(catalog.roleSets.map(set => [set.id,set]));
  const pairings = new Map(catalog.pairings.map(pair => [pair.id,pair]));

  // Columns are the four original Find the Caregiver SESSION_VISUAL_PLANS.
  // Each letter identifies native artwork, including the characters' side,
  // labels and colors. All four Teacher–Classmate variants use deep purple.
  const visualVariants = {
    'MOM-TEACHER':'abdc', 'DAD-TEACHER':'abdc', 'MOM-DAD':'abdc',
    'SISTER-FRIEND':'dcab', 'BROTHER-FRIEND':'dcab', 'SISTER-BROTHER':'dcab',
    'BESTFRIEND-FRIEND':'acbd', 'MOM-KID':'acbd',
    'TEACHER-FRIEND':'cadb', 'DAD-KID':'cadb',
    'MOM-SISTER':'bdca', 'DAD-BROTHER':'bdca', 'TEACHER-KID':'bdca',
    'TEACHER-CLASSMATE':'cbad'
  };
  const williamsBase = [0,1,5,2,4,3];
  const rowSequence = [0,3,4,1,2,5];
  const side = right => right ? 'right' : 'left';

  function positiveInteger(value) {
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new RangeError('Enter a positive whole assignment number.');
    }
    return value;
  }

  // In each group of three slots, each set and each care context occurs once.
  // In nine slots, every set is paired with every care context. Rotating the
  // offsets also avoids reserving one serial position for the same cell.
  function cellForSlot(block, slot) {
    const group = Math.floor(slot / 3), position = slot % 3;
    return {
      set:sets[(position + group + Math.floor(block / 3) % 3) % 3],
      care:cares[(2 * position + group + block % 3) % 3]
    };
  }

  function forNumber(value) {
    const number = positiveInteger(value);
    const visit = Math.floor((number - 1) / 9);
    const {set,care} = cellForSlot(visit,(number - 1) % 9);
    const cell = sets.indexOf(set) * 3 + cares.indexOf(care);
    const ids = roleSets.get(set).pairingIds;
    const orderRow = (rowSequence[visit % 6] + sets.indexOf(set) * 2 + cares.indexOf(care)) % 6;
    // A normal 4-by-6 rotation repeats after only twelve visits. Shift one
    // visual plan in the second twelve to pair every plan with every row.
    const plan = (visit % 4 + Math.floor((visit % 24) / 12) + cell) % 4;
    const cycle = Math.floor(visit / 24) % 4;
    const rightFirst = (orderRow % 3 === 1) ^ (plan % 2) ^ (cell % 2) ^ (cycle % 2);

    const stories = williamsBase.map((offset,index) => {
      const pairingId = ids[(orderRow + offset) % 6];
      const pair = pairings.get(pairingId);
      const variant = visualVariants[pair.condition][plan];
      const nativeLeft = letter => letter === 'a' || letter === 'b';
      const mirrored = nativeLeft(variant) !== nativeLeft(pair.variant);

      return {
        pairingId, variant, trialId:pair.trialId.replace(/[a-d]$/,variant), mirrored,
        firstRatingSide:side(rightFirst ^ (index % 2)),
        firstMentionSide:'left'
      };
    });
    return {
      version,number,set,care,cellVisit:visit+1,orderRow:orderRow+1,visualPlan:plan+1,
      firstRatingSide:side(rightFirst),pairingOrder:stories.map(story=>story.pairingId),stories
    };
  }

  function forCell(set,care,value) {
    if (!roleSets.has(set) || !cares.includes(care)) throw new RangeError('Unknown role set or care context.');
    const visit = positiveInteger(value) - 1;
    for (let slot=0; slot<9; slot++) {
      const cell = cellForSlot(visit,slot);
      if (cell.set === set && cell.care === care) return forNumber(visit * 9 + slot + 1);
    }
    throw new Error('Assignment schedule is incomplete.');
  }

  // Native slides have two physical layouts (a/b versus c/d) and two color
  // plans (a/c versus b/d). Accent values are sampled from the original art.
  const trialPalettes = {
    1:['ORANGE','#f2b13d','RED','#ed6e57'], 2:['ORANGE','#f2b13d','RED','#ed6e57'],
    3:['PURPLE','#7b80f7','BLUE','#64d4ce'], 4:['PURPLE','#7b80f7','BLUE','#64d4ce'],
    5:['GREEN','#81d653','YELLOW','#ffd100'], 6:['GREEN','#81d653','YELLOW','#ffd100'],
    7:['PURPLE','#893df6','GREEN','#4ca98f'], 8:['RED','#a62b17','BLUE','#22528e'],
    9:['GRAY','#a9a9a9','GREEN','#92902c'], 10:['GRAY','#a9a9a9','GREEN','#92902c'],
    11:['BLUE','#8dd3fb','PINK','#f19ac8'], 12:['BLUE','#8dd3fb','PINK','#f19ac8'],
    13:['BLUE','#1432f5','PINK','#eb52f7'], 14:['DEEP_PURPLE','#8e2d94','DEEP_PURPLE','#8e2d94']
  };

  function numberedPairing(source, trialId) {
    const number = Number(trialId.slice(0,-1)), variant = trialId.slice(-1);
    if (String(number)!==source.trialId.slice(0,-1) || !['a','b','c','d'].includes(variant)) {
      throw new Error('Unrecognized rendition for ' + source.label + ': ' + trialId);
    }
    const colors = trialPalettes[number], colorIndex = ['a','c'].includes(variant) ? 0 : 2;
    const reversed = 'ab'.includes(variant) !== 'ab'.includes(source.variant);
    const pairing = {...source, trialId, variant, color:colors[colorIndex], visualHex:colors[colorIndex+1]};
    const helpers = (reversed ? [...source.helpers].reverse() : source.helpers).map((actor,i)=>{
      const side = i===0 ? 'left' : 'right';
      return {...actor,side,description:actor.description.replace(/on the (left|right)/,'on the '+side)};
    });
    pairing.helpers = helpers;
    const root = number===14 ? '../../assets/teacher_classmate/generated/trials/' :
      '../chs-home-school-evelyn-v1/assets/home_school/foregrounds/';
    const image = name => root+trialId+'/'+name+(number===14 ? '.svg' : '.png');
    const images = {group:image('intro_01')};
    // Each source introduces the kid first and then the other two characters
    // in their physical left-to-right order, including stories with an adult recipient.
    const actors = [helpers[0],pairing.recipient,helpers[1]];
    const kid = actors.find(actor=>actor.role==='KID');
    pairing.intros = [kid,...actors.filter(actor=>actor!==kid)].map((actor,i)=>{
      const original = source.intros.find(intro=>intro.actorId===actor.id);
      images[actor.id] = image('intro_0'+(i+2));
      const text = number===4 && i>0 ? "This big one is this kid's teacher"+(i===2?' too.':'.') : original.sourceText;
      return {...original,sourceText:text,description:actor.description,image:images[actor.id]};
    });
    pairing.careEvents = Object.fromEntries(Object.entries(source.careEvents).map(([care,event])=>[
      care,{...event,image:image(care+(number===14?'_story':'_01'))}
    ]));
    images.need = pairing.careEvents.hug.image;
    pairing.images = images;
    pairing.sourceIntroOrder = pairing.intros.map(intro=>intro.actorId);
    pairing.originalHelperOrder = helpers.map(actor=>actor.role);
    const first = helpers[0].description;
    const question = first.charAt(0).toUpperCase()+first.slice(1)+' or '+helpers[1].description+'?';
    pairing.sourceHugQuestion = source.sourceHugQuestion.replace(/[^\n]+$/,question);
    // Select the measured geometry for this arrangement of character sizes.
    // Helpers keep their original identity when they change screen side.
    if (pairing.recipient.isAdult) pairing.geometryLayout = helpers[0].isAdult ? 'family-dad-kid' : 'family-mom-kid';
    else if (helpers[0].isAdult) pairing.geometryLayout = helpers[1].isAdult ? 'woman-mom-teacher' : 'woman-teacher-friend';
    else pairing.geometryLayout = helpers[1].isAdult ? 'woman-teacher-classmate' : 'woman-sister-friend';
    return pairing;
  }

  return {version,forNumber,forCell,numberedPairing};
});
