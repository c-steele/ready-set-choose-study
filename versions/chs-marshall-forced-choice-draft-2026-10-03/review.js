'use strict';

const sets = [
  ['woman', 'Mom and sister'],
  ['man', 'Dad and brother'],
  ['family', 'Family and teacher']
];
const careTypes = [
  ['hug', 'Giving a hug'],
  ['food', 'Sharing strawberries'],
  ['help', 'Helping with a heavy box']
];
const board = document.getElementById('versions');
const cardTemplate = document.getElementById('card-template');
const setFilter = document.getElementById('set-filter');
const careFilter = document.getElementById('care-filter');
const visitsPerCell = 24;

function updateLinks(card, number) {
  const url = new URL('index.html', location.href);
  url.search = new URLSearchParams({
    view:'child', assignment:String(number), set:card.dataset.set, care:card.dataset.care,
    choiceBoxes:'1', slides:'1'
  });
  for (const link of card.querySelectorAll('a')) {
    const destination = new URL(url);
    const step = link.dataset.step;
    if (step === 'choice') destination.searchParams.set('choicePreview','1');
    else if (step) destination.searchParams.set('previewStep',step);
    link.href = destination.href;
    link.setAttribute('aria-label', link.textContent + ', assignment ' + number);
  }
}

for (const [set, setName] of sets) {
  const section = document.createElement('section');
  section.className = 'set-section';
  section.dataset.set = set;
  const heading = document.createElement('h2');
  heading.textContent = setName + ' set';
  section.append(heading);
  const grid = document.createElement('div');
  grid.className = 'review-grid';
  section.append(grid);
  for (const [care, careName] of careTypes) {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.set = set;
    card.dataset.care = care;
    card.querySelector('h3').textContent = careName;
    const select = card.querySelector('select');
    select.setAttribute('aria-label', 'Assignment for ' + setName + ', ' + careName);
    for (let visit=1; visit<=visitsPerCell; visit++) {
      const assignment = ZoomAssignment.forCell(set,care,visit);
      const label = 'Assignment ' + assignment.number + ' · Plan ' + assignment.visualPlan +
        ' · Story order ' + assignment.orderRow;
      select.add(new Option(label,String(assignment.number)));
    }
    const update = () => updateLinks(card, select.value);
    select.addEventListener('change',update);
    update();
    grid.append(card);
  }
  board.append(section);
}

function filterVersions() {
  let visible = 0;
  for (const section of board.children) {
    section.hidden = Boolean(setFilter.value && setFilter.value !== section.dataset.set);
    for (const card of section.querySelectorAll('.review-card')) {
      card.hidden = Boolean(careFilter.value && careFilter.value !== card.dataset.care);
      if (!section.hidden && !card.hidden) visible++;
    }
  }
  const label = visible === 1 ? ' combination' : ' combinations';
  document.getElementById('count').textContent = visible + label + ' · ' +
    (visible * visitsPerCell) + ' assignments';
}
for (const [select, values] of [[setFilter, sets], [careFilter, careTypes]]) {
  for (const [value, label] of values) select.add(new Option(label, value));
  select.addEventListener('change', filterVersions);
}
filterVersions();
