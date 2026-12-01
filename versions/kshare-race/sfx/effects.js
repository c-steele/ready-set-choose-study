'use strict';
window.KShareEffects = (() => {
  const clips = new Map([
    ['Ice cream', 'lick'], ['Lollipop', 'lick'], ['Applesauce with a spoon', 'spoon'],
    ['Juice with a straw', 'juice'], ['Cookies', 'cookies'], ['Chips', 'chips'],
    ['Blueberries', 'fruit-candy'], ['Candies', 'fruit-candy'], ['Scooter', 'scooter'],
    ['Jump rope', 'jump-rope'], ['Legos', 'legos'], ['Blocks', 'blocks']
  ]);

  function pathFor(item, index) {
    if (item.block !== 'Prop' || index !== 3) return null;
    const clip = clips.get(item.item);
    return clip ? 'sfx/' + clip + '.mp3' : null;
  }

  return {pathFor};
})();
