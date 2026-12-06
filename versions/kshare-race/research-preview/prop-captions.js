// Paint the two caption strips in the coordinate system of the original slide.
// The same layer fits the square game stage and the letterboxed navigator thumbnail.
window.KSharePropCaptions = (() => {
  const svgNS = 'http://www.w3.org/2000/svg';
  const font = '"Helvetica Neue", Arial, sans-serif';
  const measure = document.createElement('canvas').getContext('2d');

  function svgElement(tag, attributes) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  function addStrip(layer, line, bottom, centered = false) {
    const y = bottom ? 680 : 0;
    layer.append(svgElement('rect', {
      x: 1, y: y + 1, width: 718, height: 38,
      fill: '#ef5fa7', stroke: '#000', 'stroke-width': 2
    }));

    // Source slides use a single, vertically centered line with a narrower
    // font size for longer sentences. Fit against the same 720px-wide image.
    const maxSize = 26;
    measure.font = maxSize + 'px ' + font;
    const width = measure.measureText(line).width;
    const size = Math.min(maxSize, maxSize * 706 / Math.max(1, width));
    const text = svgElement('text', {
      class: bottom ? 'ks-caption-bottom' : 'ks-caption-top',
      x: centered ? 360 : 5, y: y + 20 + 0.35 * size, fill: '#000',
      'font-size': size, 'font-family': font, 'font-weight': 'normal',
      'text-anchor': centered ? 'middle' : 'start'
    });
    text.textContent = line;
    layer.append(text);
  }

  function create(frame, item, index) {
    const sharing = item.block === 'Prop';
    const relationshipStory = item.block === 'Story' && frame.stage;
    const headshot = item.block === 'Headshot' && frame.stage;
    if (!sharing && !relationshipStory && !headshot) return null;
    const layer = svgElement('svg', {
      class: 'ks-prop-captions', viewBox: '0 0 720 720',
      preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false'
    });
    if (relationshipStory && frame.stage === 'test') {
      addStrip(layer, frame.question, false);
      addStrip(layer, frame.choicePrompt, true);
    } else if (sharing && index >= item.frames.length - 2) {
      addStrip(layer, item.frames.at(-3).text, false);
      addStrip(layer, item.frames.at(-2).narrate, true);
    } else {
      addStrip(layer, frame.text, false, headshot);
    }
    return layer;
  }

  return {create};
})();
