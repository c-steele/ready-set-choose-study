'use strict';
window.KShareReview = (() => {
  const storageKey = relationship => 'kshare-race.neutral.' + relationship + '.reviewed.v2';

  function mount(host, content, relationship, onRelationship, onOpen) {
    const forms = Object.keys(content);
    function reviewedForms() {
      try {
        const stored = JSON.parse(localStorage.getItem(storageKey(relationship)));
        if (Array.isArray(stored)) return new Set(stored.filter(form => forms.includes(form)));
      } catch { /* Review checks also work when storage is unavailable. */ }
      return new Set();
    }
    let reviewed = reviewedForms();

    document.body.classList.add('review-mode');
    host.className = 'review-shell';
    host.innerHTML = `
      <header class="review-hero"><div><p class="review-eyebrow">K-SHARE race study · Researcher preview</p>
        <h1>Review all 8 forms</h1><p class="review-subtitle">Open a form to hear the family welcome. At the top, choose <strong>Slide navigator</strong> to jump to a thumbnail, or use <strong>Back</strong> and <strong>Skip</strong> to move one slide at a time.</p></div>
        <div class="review-progress-card" aria-live="polite"><strong data-total></strong><span>forms reviewed</span><div class="review-progress-track" aria-hidden="true"><i></i></div></div>
      </header>
      <section class="review-breakdown" aria-label="Questions in each form"><div><strong>12</strong><span>Sharing stories</span><small>Snacks, toys, and turns</small></div>
        <div><strong>8</strong><span>Questions about the kids</span><small>Friendship, family, and more</small></div>
        <div><strong>9</strong><span>First-person questions</span><small>Includes exploratory family question</small></div></section>
      <section class="review-controls" aria-label="Filter forms"><label><span>Character set</span><select aria-label="Character set" data-set><option>All sets</option><option>Girls</option><option>Boys</option></select></label>
        <label><span>Version</span><select aria-label="Version" data-plan><option>All versions</option><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
        <label data-relationship><span>Sharing-story relationship</span></label>
        <label class="review-check-filter"><input type="checkbox" data-unchecked><span>Only show unchecked</span></label></section>
      <p class="review-summary" aria-live="polite"></p><section class="review-grid" aria-label="Available forms"></section>`;

    const grid = host.querySelector('.review-grid');
    const setFilter = host.querySelector('[data-set]');
    const versionFilter = host.querySelector('[data-plan]');
    const unchecked = host.querySelector('[data-unchecked]');
    host.querySelector('[data-relationship]').append(KShareSharing.select(relationship, value => {
      relationship = value;
      onRelationship(value);
      reviewed = reviewedForms();
      render();
    }));

    function render() {
      host.querySelector('[data-total]').textContent = reviewed.size + ' / ' + forms.length;
      host.querySelector('.review-progress-track i').style.width = (100 * reviewed.size / forms.length) + '%';
      const visible = forms.filter(form => {
        const [set, version] = form.split(' ');
        return (setFilter.value === 'All sets' || setFilter.value === set)
          && (versionFilter.value === 'All versions' || versionFilter.value === version)
          && (!unchecked.checked || !reviewed.has(form));
      });
      host.querySelector('.review-summary').textContent = (visible.length === 1 ? '1 form' : visible.length + ' forms') + ' shown · Story relationship: ' + KShareSharing.names[relationship];
      for (const card of grid.querySelectorAll('article')) {
        card.hidden = !visible.includes(card.dataset.form);
        card.classList.toggle('is-reviewed', reviewed.has(card.dataset.form));
        card.querySelector('input').checked = reviewed.has(card.dataset.form);
        const url = new URL(location.href);
        url.hash = '';
        url.searchParams.set('form', card.dataset.form);
        url.searchParams.set('relationship', relationship);
        url.searchParams.delete('action');
        card.querySelector('.review-open').href = url.href;
        url.searchParams.set('action', '1');
        if (!url.searchParams.has('sound')) url.searchParams.set('sound', 'candidate');
        card.querySelector('.review-sounds').href = url.href;
      }
      grid.querySelector('.review-empty').hidden = !!visible.length;
    }

    for (const form of forms) {
      const first = content[form][0];
      const card = document.createElement('article');
      card.className = 'review-card';
      card.dataset.form = form;
      card.innerHTML = `<div class="review-card-topline"><h2></h2><label class="review-done"><input type="checkbox"><span>Reviewed</span></label></div>
        <p class="review-card-context">First trio · Ice cream</p>
        <dl><div><dt>Main character</dt><dd></dd></div><div><dt>Upper choice</dt><dd></dd></div><div><dt>Lower choice</dt><dd></dd></div></dl>
        <a class="review-open"><span>Open audio preview</span><span aria-hidden="true">↗</span></a>
        <a class="review-sounds">Compare action sounds</a>`;
      card.querySelector('h2').textContent = form;
      const ids = [first.main, first.top, first.bottom];
      card.querySelectorAll('dd').forEach((el, index) => el.textContent = ids[index]);
      const check = card.querySelector('input');
      check.checked = reviewed.has(form);
      check.setAttribute('aria-label', 'Mark ' + form + ' reviewed');
      check.onchange = () => {
        if (check.checked) reviewed.add(form);
        else reviewed.delete(form);
        try { localStorage.setItem(storageKey(relationship), JSON.stringify([...reviewed])); } catch {}
        render();
      };
      card.querySelector('.review-sounds').setAttribute('aria-label', 'Compare action sounds for ' + form);
      const link = card.querySelector('.review-open');
      link.setAttribute('aria-label', 'Open ' + form + ' audio preview');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState(null, '', link.href);
        onOpen(form);
      });
      grid.append(card);
    }
    const empty = document.createElement('p');
    empty.className = 'review-empty';
    empty.textContent = 'No forms match these filters.';
    grid.append(empty);
    host.querySelector('.review-controls').addEventListener('change', render);
    render();
  }

  function close(host) {
    document.body.classList.remove('review-mode');
    host.classList.remove('review-shell');
    host.replaceChildren();
  }
  return {mount, close};
})();
