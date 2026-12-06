// Apply the approved preview wording to each form's original cast and pictures.
window.KShareSharing = (() => {
  const names = {strangers: 'Strangers', friends: 'Friends', family: 'Family'};
  const choicePrompt = 'The kid at the top or the kid at the bottom?';
  const headshotOpening = 'Oh look! Here’s a kid.';
  const storyQuestions = {
    13: 'Who is this kid’s best friend?',
    14: 'Who is this kid’s friend?',
    16: 'Who does this kid love the most?',
    17: 'Who does this kid like?',
    18: 'Who does this kid think is in charge?',
    19: 'Who does this kid think is nicer?',
    20: 'Who does this kid think shares more?'
  };
  const firstPersonQuestions = {
    21: 'Who would you want to be your best friend?',
    22: 'Who would you want to be your friend?',
    29: 'Who would you want to be a part of your family?'
  };
  function register(text, clip, withPosition) {
    const files = ['research-preview/audio/neutral-' + clip + '.mp3'];
    window.KShareEvelynMap[text] = files;
    if (withPosition) {
      window.KShareEvelynMap[text + ' ' + choicePrompt] = [...files, ...window.KShareEvelynMap[choicePrompt]];
    }
  }
  register(headshotOpening, 'headshot-open');
  for (const [number, question] of Object.entries(storyQuestions)) register(question, 'story-' + number, true);
  for (const [number, question] of Object.entries(firstPersonQuestions)) register(question, 'headshot-' + number);
  const siblingQuestion = sibling => 'Who is this kid’s ' + sibling + '?';
  const siblingPreference = sibling => 'Who would you want to be your ' + sibling + '?';
  for (const sibling of ['sister', 'brother']) {
    register(siblingQuestion(sibling), sibling + '-15', true);
    register(siblingPreference(sibling), sibling + '-23');
  }

  function fromUrl(url) {
    const name = url.searchParams.get('relationship')?.toLowerCase();
    return Object.hasOwn(names, name) ? name : 'strangers';
  }

  function line(source, stage, text) {
    return {...source, stage, text, narrate: text};
  }

  function itemsFor(items, relationship) {
    // All of the race forms use same-gender choices, including their headshots.
    const sibling = items[0].top.startsWith('Girl ') ? 'sister' : 'brother';
    return items.map(item => {
      if (item.block === 'Prop') {
        const frames = item.frames.slice();
        frames[3] = line(frames[3], 'relationship', 'These three kids are all ' + relationship + '.');
        return {...item, frames, relationship};
      }
      const source = item.frames;
      if (item.block === 'Story') {
        const question = item.number === 15 ? siblingQuestion(sibling) : storyQuestions[item.number];
        const frames = [
          line(source[0], 'open', 'Look! Here is a kid.'),
          line(source[1], 'introduce', 'Here are two more kids.'),
          {...line(source.at(-1), 'test', question + ' ' + choicePrompt), question, choicePrompt}
        ];
        return {...item, item:item.number === 15 ? 'Story - Sibling' : item.item, frames, relationship:'none'};
      }
      if (item.block === 'Headshot') {
        const question = item.number === 23 ? siblingPreference(sibling) : firstPersonQuestions[item.number] || source.at(-1).text;
        const frames = [
          line(source[0], 'top', headshotOpening),
          line(source[1], 'bottom', headshotOpening),
          line(source.at(-1), 'test', question)
        ];
        return {...item, item:item.number === 23 ? 'Headshot - Sibling' : item.item, frames, relationship:'none'};
      }
      return item;
    });
  }

  function select(current, onChange) {
    const control = document.createElement('select');
    control.setAttribute('aria-label', 'Story relationship');
    Object.entries(names).forEach(([value, name]) => control.add(new Option(name, value)));
    control.value = current;
    control.onchange = () => onChange(control.value);
    return control;
  }

  return {names, itemsFor, fromUrl, select};
})();
