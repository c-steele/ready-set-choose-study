// Build the researcher's thumbnail list from the very same images and order as the assigned form.
window.KShareSlideNavigator = (() => {
  const introThumbnails = new URL('preview/', document.currentScript.src);
  const welcome = [
    ['Grown-up welcome', 'welcome'],
    ['Quick checks', 'quick-checks'],
    ['Camera setup', 'camera'],
    ['Grown-up handoff', 'handoff'],
    ['Child welcome', 'child']
  ];

  function screensFor(items) {
    const screens = welcome.map(([caption, file]) => ({
      group: 'Family welcome', caption, image: new URL(file === 'child' ? 'child.jpg?v=child-start-1' : file + '.jpg', introThumbnails).href
    }));
    for (const item of items) {
      const group = 'Story ' + item.number + ' · ' + item.item;
      item.frames.forEach((frame, index) => {
        const isChoice = index === item.frames.length - 1;
        const caption = isChoice ? 'Picture choice · ' + frame.text : frame.narrate || frame.text;
        screens.push({group, caption, image: frame.image, block:item.block, item, frame, index});
      });
    }
    screens.push({group: 'Ending', caption: 'Thank you for playing!', image: new URL('ending.jpg', introThumbnails).href});
    return screens;
  }

  function makeThumbnail(screen, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    const thumb = document.createElement('span');
    thumb.className = 'ks-slide-thumb';
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    // Story test stills have highlighted answers baked into the original image.
    // Show the same unboxed trio used by the player beneath the two test captions.
    image.src = screen.block === 'Story' && screen.frame.stage === 'test'
      ? screen.item.frames.find(frame => frame.stage === 'introduce').image
      : screen.image;
    thumb.append(image);
    if (screen.frame) {
      const captions = KSharePropCaptions.create(screen.frame, screen.item, screen.index);
      if (captions) thumb.append(captions);
    }
    const label = document.createElement('span');
    label.className = 'ks-slide-label';
    label.textContent = (index + 1) + '. ' + screen.caption;
    button.append(thumb, label);
    return button;
  }

  function open(screens, current, jump, trigger) {
    const dialog = document.createElement('dialog');
    dialog.className = 'ks-slide-navigator';
    dialog.setAttribute('aria-labelledby', 'ks-navigator-title');
    dialog.innerHTML = '<header><h2 id="ks-navigator-title">Slide navigator</h2><button type="button" data-jump="start">Start</button><button type="button" data-jump="end">End</button><form method="dialog"><button type="submit">Close</button></form></header><div class="ks-navigator-list"></div>';
    const resume = window.KShareEvelyn.suspend();
    const list = dialog.querySelector('.ks-navigator-list');
    let previousGroup;
    screens.forEach((screen, index) => {
      if (screen.group !== previousGroup) {
        const heading = document.createElement('h3');
        heading.textContent = screen.group;
        list.append(heading);
        previousGroup = screen.group;
      }
      const button = makeThumbnail(screen, index);
      if (index === current) button.setAttribute('aria-current', 'step');
      list.append(button);
    });
    let selected;
    dialog.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !('jump' in button.dataset || 'index' in button.dataset)) return;
      selected = 'index' in button.dataset ? Number(button.dataset.index)
        : button.dataset.jump === 'start' ? 0 : screens.length - 1;
      dialog.close();
    });
    list.addEventListener('keydown', event => {
      const button = event.target.closest('button[data-index]');
      if (!button) return;
      const index = Number(button.dataset.index);
      const targets = {
        ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1,
        Home: 0, End: screens.length - 1
      };
      if (Object.hasOwn(targets, event.key)) {
        event.preventDefault();
        list.querySelector('[data-index="' + targets[event.key] + '"]')?.focus();
      }
    });
    dialog.addEventListener('close', () => {
      trigger.setAttribute('aria-expanded', 'false');
      dialog.remove();
      try {
        if (selected !== undefined && selected !== current) jump(selected);
      } finally {
        resume();
      }
    }, {once: true});
    document.body.append(dialog);
    trigger.setAttribute('aria-expanded', 'true');
    dialog.showModal();
    const active = list.querySelector('[aria-current="step"]');
    active.focus({preventScroll: true});
    active.scrollIntoView({block: 'nearest'});
    return dialog;
  }

  return {screensFor, open, welcomeCount: welcome.length};
})();
