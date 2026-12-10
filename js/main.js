(function () {
  'use strict';
  var root = document.documentElement;
  var hasIO = 'IntersectionObserver' in window;
  var reduceMq = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = function () { return !!(reduceMq && reduceMq.matches); };

  // Fecha o menu mobile ao clicar em uma âncora.
  var menu = document.querySelector('.menu');
  if (menu) {
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) menu.removeAttribute('open');
    });
  }

  // Pausa animações contínuas fora da viewport.
  if (hasIO) {
    var po = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('is-offscreen', !en.isIntersecting); });
    });
    document.querySelectorAll('[data-pause], .hero').forEach(function (el) { po.observe(el); });
  }

  // Fallback de revelação por scroll, só sem animation-timeline.
  var supportsTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  if (!supportsTimeline && !reduce() && hasIO) {
    root.classList.add('js');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal, [data-draw]').forEach(function (el) { io.observe(el); });
  }

  // Estado de pausa do usuário (botão "Pausar animações", WCAG 2.2.2). Lembrado em sessionStorage.
  var STORE = 'allsphere-motion-paused';
  var paused = false;
  var storeGet = function () { try { return sessionStorage.getItem(STORE) === '1'; } catch (e) { return false; } };
  var storeSet = function (v) { try { if (v) sessionStorage.setItem(STORE, '1'); else sessionStorage.removeItem(STORE); } catch (e) { /* armazenamento bloqueado: segue sem lembrar */ } };

  var running = []; // contagens em andamento: { el, end, raf }
  var finishCounts = function () {
    running.forEach(function (c) { cancelAnimationFrame(c.raf); c.el.textContent = String(c.end); });
    running = [];
  };

  // Contagem animada (3, 10 e 15). O valor final já está no HTML: sem JS, sem IntersectionObserver ou com movimento reduzido, nada muda.
  if (hasIO && !reduce()) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, end = parseInt(el.getAttribute('data-count'), 10), t0 = null;
        if (isNaN(end) || paused) return;
        var job = { el: el, end: end, raf: 0 };
        running.push(job);
        (function step(t) {
          if (t0 === null) t0 = t;
          var p = Math.min((t - t0) / 1200, 1), e = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(end * e));
          if (p < 1) { job.raf = requestAnimationFrame(step); return; }
          el.textContent = String(end);
          running = running.filter(function (j) { return j !== job; });
        })(performance.now());
      });
    }, { threshold: 0.6 });
    document.querySelectorAll('[data-count]').forEach(function (el) { co.observe(el); });
  }

  // Tilt e spotlight nos cards do bento (ponteiro fino, sem movimento reduzido).
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    document.querySelectorAll('.bento .card').forEach(function (card) {
      var raf = 0;
      card.addEventListener('pointermove', function (e) {
        if (reduce() || paused || raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var r = card.getBoundingClientRect();
          var x = e.clientX - r.left, y = e.clientY - r.top;
          card.style.setProperty('--mx', x + 'px');
          card.style.setProperty('--my', y + 'px');
          card.style.setProperty('--rx', ((0.5 - y / r.height) * 8).toFixed(2) + 'deg');
          card.style.setProperty('--ry', ((x / r.width - 0.5) * 8).toFixed(2) + 'deg');
        });
      });
      card.addEventListener('pointerleave', function () {
        ['--mx', '--my', '--rx', '--ry'].forEach(function (p) { card.style.removeProperty(p); });
      });
    });
  }

  // Botão "Pausar animações" no cabeçalho (criado por JS; não aparece com movimento reduzido nem sem JS).
  // Dois botões com o mesmo estado: com texto no .nav (desktop, antes de "Contato") e compacto ao lado de "Menu" (mobile).
  // O CSS mostra só um por largura de tela.
  var headerRow = document.querySelector('.header-row');
  if (!reduce() && headerRow) {
    var btns = [];
    var make = function (compact) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = compact ? 'motion-toggle motion-toggle--compact' : 'motion-toggle';
      b.addEventListener('click', function () { apply(!paused, true); });
      btns.push(b);
      return b;
    };
    var contato = document.querySelector('.nav a[href="#contato"]');
    if (contato && contato.parentNode) {
      var li = document.createElement('li');
      li.appendChild(make(false));
      contato.parentNode.parentNode.insertBefore(li, contato.parentNode);
    }
    var menuEl = headerRow.querySelector('.menu');
    headerRow.insertBefore(make(true), menuEl);
    var apply = function (v, save) {
      paused = v;
      root.classList.toggle('motion-paused', v);
      var label = v ? 'Retomar animações' : 'Pausar animações';
      btns.forEach(function (b) {
        b.setAttribute('aria-pressed', v ? 'true' : 'false');
        if (b.classList.contains('motion-toggle--compact')) {
          b.setAttribute('aria-label', label);
          b.innerHTML = '<span class="sr-only">' + label + '</span>';
        } else {
          b.textContent = label;
        }
      });
      if (v) {
        finishCounts();
        document.querySelectorAll('.bento .card').forEach(function (card) {
          ['--mx', '--my', '--rx', '--ry'].forEach(function (p) { card.style.removeProperty(p); });
        });
      }
      if (save) storeSet(v);
    };
    apply(storeGet(), false);
    // Se o usuário ligar "reduzir movimento" no sistema depois, o botão some e a pausa deixa de ser necessária.
    var onMq = function () {
      if (!reduce()) return;
      finishCounts();
      paused = true;
      root.classList.remove('motion-paused');
      btns.forEach(function (b) {
        var host = b.parentNode && b.parentNode.tagName === 'LI' ? b.parentNode : b;
        if (host.parentNode) host.parentNode.removeChild(host);
      });
    };
    if (reduceMq) { if (reduceMq.addEventListener) reduceMq.addEventListener('change', onMq); else if (reduceMq.addListener) reduceMq.addListener(onMq); }
  }
})();
(function () {
  'use strict';
  // Abre o relatório de exemplo em janela flutuante; sem JS, o link abre em nova aba.
  var dlg = document.querySelector('.modal-relatorio');
  var gatilho = document.querySelector('[data-abrir-relatorio]');
  if (!dlg || !gatilho || typeof dlg.showModal !== 'function') return;
  var frame = dlg.querySelector('iframe');

  gatilho.addEventListener('click', function (e) {
    e.preventDefault();
    if (!frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-src'));
    document.documentElement.style.overflow = 'hidden';
    dlg.showModal();
  });
  dlg.querySelector('.modal-fechar').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', function () {
    document.documentElement.style.overflow = '';
    gatilho.focus();
  });
})();