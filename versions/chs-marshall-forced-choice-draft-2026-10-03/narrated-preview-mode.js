(() => {
  'use strict';
  const manifest = window.ObligationNarrationManifest;
  window.revisedNarratedEvaluations = window.parent === window &&
    manifest?.revisedEvaluationsReady === true && manifest.revisedEvaluationVoice === 'Evelyn';
})();
