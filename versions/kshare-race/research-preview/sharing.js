// Resolve sharing and third-person stories against their original cast and pictures.
window.KShareSharing = (() => {
  const names = {strangers: 'Strangers', friends: 'Friends', family: 'Family'};
  const choicePrompt = 'The kid at the top or the kid at the bottom?';
  const questions = {
    13: 'Who is this kid’s best friend?',
    14: 'Who is this kid’s friend?',
    15: 'Who is in this kid’s family?',
    16: 'Who does this kid love the most?',
    17: 'Who does this kid like?',
    18: 'Who does this kid think is in charge?',
    19: 'Who does this kid think is nicer?',
    20: 'Who does this kid think shares more?'
  };
  for (const [number, question] of Object.entries(questions)) {
    const file = 'research-preview/audio/neutral-story-' + number + '.mp3';
    window.KShareEvelynMap[question] = [file];
    window.KShareEvelynMap[question + ' ' + choicePrompt] = [file, ...window.KShareEvelynMap[choicePrompt]];
  }

  function fromUrl(url) {
    const name = url.searchParams.get('relationship')?.toLowerCase();
    return Object.hasOwn(names, name) ? name : 'strangers';
  }

  function itemsFor(items, relationship) {
    const text = 'These three kids are all ' + relationship + '.';
    return items.map(item => {
      if (item.block === 'Prop') {
        const frames = item.frames.slice();
        frames[3] = {...frames[3], text, narrate: text};
        return {...item, frames, relationship};
      }
      if (item.block !== 'Story' || !questions[item.number]) return item;
      const line = (source, stage, text) => ({...source, stage, text, narrate: text});
      const frames = [
        line(item.frames[0], 'open', 'Look! Here is a kid.'),
        line(item.frames[1], 'introduce', 'Here are two more kids.')
      ];
      const explicit = item.number !== 15;
      if (explicit) frames.push(line(item.frames[1], 'relationship', text));
      const question = questions[item.number];
      frames.push({...line(item.frames.at(-1), 'test', question + ' ' + choicePrompt), question, choicePrompt});
      return {...item, frames, relationship: explicit ? relationship : 'none'};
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
