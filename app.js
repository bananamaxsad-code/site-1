(() => {
  const $ = selector => document.querySelector(selector);
  const grid = $('#projects');
  const dialog = $('#case-modal');
  const content = $('#modal-body');
  const close = $('.modal-top button');
  const modes = [...document.querySelectorAll('[data-mode]')];
  const number = i => String(i+1).padStart(2,'0');
  let current = 0;
  const mode = () => grid.dataset.view;

  const menu = $('#menu');
  const navigation = $('#navigation');
  const header = $('.header');
  function setMenu(open) {
    if (navigation.classList.contains('open') === open) return;
    menu.setAttribute('aria-expanded',String(open));
    navigation.classList.toggle('open',open);
    if (open) navigation.querySelector('a:not([hidden])').focus({preventScroll:true});
  }
  menu.onclick = () => setMenu(!navigation.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navigation.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!header.contains(e.target)) setMenu(false);
  });
  matchMedia('(max-width: 720px)').addEventListener('change', () => setMenu(false));

  if (projects.length) {
    $('#cases').hidden = false;
    $('nav a[href="#cases"]').hidden = false;
    for (const link of document.querySelectorAll('.skip, .actions .cta, .scroll')) link.href = '#cases';
    $('.skip').textContent = 'К проектам';
    $('.actions .cta span').textContent = 'Смотреть кейсы';
  }

  function metrics(item) {
    return '<ul>' + item.metrics.map(value => `<li>${value}</li>`).join('') + '</ul>';
  }
  $('#case-title sup').textContent = '(' + String(projects.length).padStart(2,'0') + ')';
  const previews = projects.map((item,i) => {
    const card = document.createElement('article');
    card.className = 'project';
    card.dataset.reveal = '';
    card.innerHTML = `
      <div class="preview" aria-hidden="true">
        <img loading="lazy" src="${item.cover}" alt="">
        <canvas></canvas>
        <div class="telemetry micro"><span>ASCII / <b class="resolution"></b></span><span>${item.year}</span></div>
      </div>
      <div class="card-info">
        <div class="micro"><span class="index">[${number(i)}]</span> ${item.category}</div>
        <h3>${item.title}</h3>
        <div class="preview-copy"><p>${item.role}</p></div>
        <div class="raw-copy"><p>${item.pipeline}</p><small>${item.stack.join(' / ')}</small></div>
        ${metrics(item)}
        <button class="open-case ripple" aria-haspopup="dialog" aria-label="Открыть разбор — ${item.title}">
          <span>Разбор кейса</span><svg><use href="#external"/></svg>
        </button>
      </div>`;
    grid.append(card);
    const ascii = new AsciiImage(card.querySelector('.preview'));
    card.addEventListener('click',() => openCase(i));
    const sync = () => {
      ascii.hidden = mode() === 'case' || (mode() === 'auto' && card.matches(':hover,:focus-within'));
      ascii.sync();
    };
    for (const ev of ['pointerenter','pointerleave','focusin','focusout']) card.addEventListener(ev,sync);
    return sync;
  });

  // In automatic view, both buttons are released. Press a selected mode again
  // to go back to revealing a single image on hover or keyboard focus.
  function setView(view) {
    grid.dataset.view = view;
    for (const button of modes) button.setAttribute('aria-pressed',String(button.dataset.mode === view));
    previews.forEach(sync => sync());
  }
  setView('auto');
  modes.forEach(button => {
    button.onclick = () => setView(mode() === button.dataset.mode ? 'auto' : button.dataset.mode);
  });

  function bloom() {
    const parts = Array.from({length:17}, (_,i) => {
      const y = -75 - (i*23)%57;
      const x = 6+i%5*4;
      return `<g style="--angle:${(i-8)*8}deg">
        <path d="M0 0 Q-20 -58 ${x} ${y}" />
        <ellipse cx="${x}" cy="${y}" rx="1.8" ry="3.6"/>
        <path class="curl" d="M0 0 Q-3 -65 27 -45 T40 -22 Q21 -49 0 0"/>
      </g>`;
    });
    return `<svg class="bud" aria-hidden="true" viewBox="-156 -150 312 190">${parts.join('')}</svg>`;
  }

  function openCase(i) {
    current = i;
    const item = projects[i];
    $('.modal-top span').textContent = '[' + number(i) + ']   ' + item.category + ' / ' + item.year;
    content.innerHTML = `
      <h2 id="modal-title">${item.title}</h2>
      <p>${item.role}</p>
      <div class="modal-art"><img src="${item.cover}" alt="${item.alt}">${bloom()}</div>
      ${metrics(item)}
      <h3>Задача</h3><p>${item.task}</p>
      <h3>Моя работа</h3><p>${item.work}</p>
      <h3>Результат</h3><p>${item.result}</p>
      <small>${item.stack.join(' / ')}</small>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  close.onclick = () => dialog.close();
  dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); });
  $('#next-case').onclick = () => openCase((current+1)%projects.length);
  $('#next-case').hidden = projects.length < 2;

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        reveal.unobserve(entry.target);
      }
    }
  },{rootMargin:'0px 0px -4% 0px'});
  document.querySelectorAll('[data-reveal]').forEach(el => reveal.observe(el));
  document.body.classList.add('animate');


  let noticeTimer;
  $('#copy').onclick = async () => {
    const email = $('.email a');
    const status = $('.email [role=status]');
    try {
      await navigator.clipboard.writeText(email.textContent);
      status.textContent = 'Почта скопирована';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Выделено для копирования';
    }
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {status.textContent = '';},3000);
  };

  // A quiet, slowly beating chord. Never create an audio context on load.
  let audio, volume, suspendTimer;
  const sound = $('#sound');
  if (!window.AudioContext) sound.remove();
  sound.onclick = async () => {
    if (!audio) {
      audio = new AudioContext();
      volume = audio.createGain();
      volume.gain.value = 0;
      volume.connect(audio.destination);
      [73.42,110,146.83,147.2,220.3,293.66,349.23].forEach((hz,i) => {
        const osc = audio.createOscillator();
        const level = audio.createGain();
        level.gain.value = .12/(i+1);
        osc.frequency.value = hz;
        osc.connect(level).connect(volume);
        const lfo = audio.createOscillator();
        lfo.frequency.value = .05+i*.013;
        const depth = audio.createGain();
        depth.gain.value = level.gain.value*.82;
        lfo.connect(depth).connect(level.gain);
        lfo.start();
        osc.start();
      });
    }
    clearTimeout(suspendTimer);
    const on = sound.getAttribute('aria-pressed') !== 'true';
    if (on) await audio.resume();
    else suspendTimer = setTimeout(() => audio.suspend(),700);
    volume.gain.setTargetAtTime(on ? .45 : 0,audio.currentTime,on ? .6 : .1);
    sound.setAttribute('aria-pressed',String(on));
    sound.querySelector('b').textContent = on ? 'вкл' : 'выкл';
  };
})();
