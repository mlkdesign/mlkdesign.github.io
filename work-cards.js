// Shared EN/UA labels for homepage and related-project cards.
(() => {
  const apply = () => {
    const uk = document.documentElement.lang === 'uk';
    document.querySelectorAll('[data-work-en]').forEach((element) => {
      element.textContent = uk ? element.dataset.workUk : element.dataset.workEn;
    });
    document.querySelectorAll('[data-work-name]').forEach((link) => {
      link.setAttribute('aria-label', uk ? `Переглянути кейс ${link.dataset.workName}` : `View ${link.dataset.workName} case study`);
    });
  };
  apply();
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
