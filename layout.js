(() => {
  const get = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  get("f").addEventListener("click", event => {
    if (event.target === get("f")) get("q").focus();
  });
  const scroll = top => get('pages').scrollTo({top, behavior: reduced.matches ? 'instant' : 'smooth'});
  get('more').onclick = () => {
    scroll(get('hero').offsetHeight);
    get('backUp').focus({preventScroll:true});
  };
  get('backUp').onclick = () => {
    scroll(0);
    get('q').focus({preventScroll:true});
  };

  const word = get('word');
  let fade;
  function illuminate(event) {
    if (reduced.matches) return;
    const rect = word.getBoundingClientRect();
    get('light').setAttribute('cx', 1000*(event.clientX-rect.left)/rect.width);
    get('light').setAttribute('cy', 215*(event.clientY-rect.top)/rect.height);
    clearTimeout(fade);
    word.classList.add('lit');
  }
  word.onpointermove = word.onpointerdown = illuminate;
  word.onpointerleave = word.onpointercancel = event => {
    fade = setTimeout(() => word.classList.remove('lit'), event.pointerType === 'touch' ? 450 : 0);
  };
})();
