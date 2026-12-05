// Select the relationship introduction for the twelve sharing stories.
// The later relationship-inference and first-person items keep their own framing.
window.KShareSharing = (() => {
  const names = {strangers: 'Strangers', friends: 'Friends', family: 'Family'};

  function fromUrl(url) {
    const name = url.searchParams.get('relationship')?.toLowerCase();
    return Object.hasOwn(names, name) ? name : 'strangers';
  }

  function itemsFor(items, relationship) {
    if (relationship === 'strangers') return items;
    const text = 'Here are two more kids. These three kids are all ' + relationship + '.';
    return items.map(item => {
      if (item.block !== 'Prop') return item;
      const frames = item.frames.slice();
      frames[2] = {...frames[2], text, narrate: text};
      return {...item, frames};
    });
  }

  function select(current, onChange) {
    const control = document.createElement('select');
    control.setAttribute('aria-label', 'Relationship in sharing stories 1–12');
    Object.entries(names).forEach(([value, name]) => control.add(new Option(name, value)));
    control.value = current;
    control.onchange = () => onChange(control.value);
    return control;
  }

  return {names, itemsFor, fromUrl, select};
})();
