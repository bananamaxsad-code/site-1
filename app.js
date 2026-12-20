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
    $('.actions .cta span').textContent = 'Мои проекты';
  }

  function metrics(item) {
    return '<ul class="metrics">' + item.metrics.map(value => `<li>${value}</li>`).join('') + '</ul>';
  }
  function website(item) {
    return item.url ? `<a href="${item.url}" class="visit ripple" target="_blank" rel="noopener noreferrer"
      aria-label="Открыть сайт «${item.title}» в новой вкладке">На сайт <svg aria-hidden="true"><use href="#external"/></svg></a>` : '';
  }
  $('#case-title sup').textContent = '(' + String(projects.length).padStart(2,'0') + ')';
  const previews = projects.map((item,i) => {
    const card = document.createElement('article');
    card.className = 'project';
    card.dataset.reveal = '';
    card.setAttribute('aria-labelledby','project-'+i);
    card.innerHTML = `
      <div class="preview${item.screens ? ' screen-frame' : ''}" aria-hidden="true">
        <div class="artwork">
          <img loading="lazy" decoding="async" fetchpriority="low" src="${item.cover}" alt="">
          <canvas></canvas>
        </div>
        <div class="telemetry micro"><span>ASCII / <b class="resolution"></b></span><span>${item.stack[0]}</span></div>
      </div>
      <div class="card-info">
        <div class="project-heading">
          <h3 id="project-${i}">${item.title}</h3>
          <span class="index micro">[${number(i)}]</span>
        </div>
        <div class="project-kind micro">${item.category} · ${item.role}</div>
        <div class="preview-copy"><p>${item.summary || item.role}</p></div>
        <div class="raw-copy"><p>${item.pipeline}</p><small>${item.stack.join(' / ')}</small></div>
        ${metrics(item)}
        <div class="case-actions">
          <button class="open-case ripple" aria-haspopup="dialog" aria-controls="case-modal" aria-label="Разбор проекта «${item.title}»">
            Разбор проекта <svg aria-hidden="true"><use href="#arrow"/></svg>
          </button>
          ${website(item)}
        </div>
      </div>`;
    grid.append(card);
    const ascii = new AsciiImage(card.querySelector('.preview'));
    card.addEventListener('click', e => {
      if (e.target.closest('a') || (!e.target.closest('button') && getSelection()?.isCollapsed === false)) return;
      openCase(i);
    });
    function sync() {
      ascii.hidden = dialog.open || mode() === 'case' || (mode() === 'auto' && card.matches(':hover,:focus-within'));
      ascii.sync();
    }
    for (const ev of ['pointerenter','pointerleave','focusin','focusout']) {
      card.addEventListener(ev, () => requestAnimationFrame(sync));
    }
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

  function exchange(coins) {
    if (!coins?.length) return '';
    const values = coins.map(label => `<span><svg aria-hidden="true"><use href="#coin"/></svg>${label}</span>`);
    return `<figure class="exchange">
      <figcaption>Курс монет в игре</figcaption>
      <div>${values.join('<b>=</b>')}</div>
    </figure>`;
  }

  function gallery(item) {
    const screens = [{label:'Главная',src:item.cover,alt:item.alt},...item.screens];
    const picker = document.createElement('div');
    picker.className = 'shot-tabs';
    picker.setAttribute('role','group');
    picker.setAttribute('aria-label','Экраны сайта');
    const image = content.querySelector('.modal-art img');
    const buttons = screens.map((screen,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ripple';
      button.textContent = screen.label;
      button.setAttribute('aria-pressed',String(i === 0));
      button.onclick = () => {
        buttons.forEach(b => b.setAttribute('aria-pressed',String(b===button)));
        image.parentNode.href = screen.src;
        image.src = screen.src;
        image.alt = screen.alt;
      };
      picker.append(button);
      return button;
    });
    image.closest('figure').before(picker);
  }

  let opener;
  function openCase(i) {
    current = i;
    const item = projects[i];
    $('.modal-top span').textContent = `[${number(i)}]  ${item.category} / ${item.role}`;
    content.innerHTML = `
      <div class="modal-heading">
        <h2 id="modal-title">${item.title}</h2>
        ${website(item)}
      </div>
      <p>${item.summary || item.role}</p>
      <figure class="modal-art">
        <a href="${item.cover}" target="_blank" rel="noopener" title="Открыть в полном размере">
          <img src="${item.cover}" alt="${item.alt}">
        </a>
        ${item.caption ? `<figcaption>${item.caption}</figcaption>` : ''}
        ${bloom()}
      </figure>
      ${metrics(item)}
      <h3>Задача</h3><p>${item.task}</p>
      <h3>Как это устроено</h3><p>${item.work}</p>
      <h3>${item.example || 'Результат'}</h3><p>${item.result}</p>
      ${exchange(item.exchange)}
      <small>${item.stack.join(' / ')}</small>`;
    if (item.screens?.length) gallery(item);
    if (!dialog.open) {
      opener = grid.children[i].querySelector('.open-case');
      dialog.showModal();
      previews.forEach(sync => sync());
    }
    dialog.scrollTop = 0;
    close.focus({preventScroll:true});
  }
  close.onclick = () => dialog.close();
  dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    opener?.focus({preventScroll:true});
    previews.forEach(sync => sync());
  });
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
