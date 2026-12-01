/* ==========================================================================
   app.js — page runtime: theme, drawer, search, step controller, inspector.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  var store = {
    get: function (k, fb) {
      try {
        var v = localStorage.getItem(k);
        return v === null ? fb : JSON.parse(v);
      } catch (e) {
        return fb;
      }
    },
    set: function (k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {}
    }
  };

  /* ------------------------------------------------------------- theme */

  function initTheme() {
    var saved = store.get("qdt:theme", null);
    if (saved === "dark" || saved === "light") {
      document.documentElement.dataset.theme = saved;
    }
    var btn = $("#theme-btn");
    function paint() {
      var dark = document.documentElement.dataset.theme === "dark";
      if (btn) {
        btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
        btn.innerHTML = dark
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 14.5A8.2 8.2 0 1 1 9.5 4a6.6 6.6 0 0 0 10.5 10.5Z"/></svg>';
      }
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", dark ? "#211e1a" : "#f4ebe0");
      if (window.__stage) window.__stage.refreshTheme();
      if (window.__hero) window.__hero.refreshTheme();
    }
    if (btn) {
      btn.addEventListener("click", function () {
        var dark = document.documentElement.dataset.theme === "dark";
        document.documentElement.dataset.theme = dark ? "light" : "dark";
        store.set("qdt:theme", dark ? "light" : "dark");
        paint();
      });
    }
    paint();
  }

  /* ------------------------------------------------------------ drawer */

  function initChapters() {
    $$(".chapter__head").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var ch = btn.closest(".chapter");
        if (!ch) return;
        var open = ch.dataset.open === "true";
        ch.dataset.open = open ? "false" : "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
      });
    });
  }

  function initDrawer() {
    var btn = $("#menu-btn");
    var side = $("#sidebar");
    var back = $(".drawer-backdrop");
    if (!btn || !side) return;
    function close() {
      side.classList.remove("is-open");
      if (back) back.classList.remove("is-on");
      btn.setAttribute("aria-expanded", "false");
    }
    btn.addEventListener("click", function () {
      var open = side.classList.toggle("is-open");
      if (back) back.classList.toggle("is-on", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    if (back) back.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
    $$(".lesson-link", side).forEach(function (a) {
      a.addEventListener("click", close);
    });
  }

  /* ------------------------------------------------------------ search */

  function initSearch(curriculum) {
    var openBtn = $("#search-btn");
    var sx = $("#sx");
    if (!openBtn || !sx || !curriculum) return;
    var input = $(".sx__input", sx);
    var list = $(".sx__list", sx);
    var foot = $(".sx__foot", sx);
    var items = [];
    var on = -1;

    curriculum.forEach(function (m) {
      m.lessons.forEach(function (l) {
        items.push({
          title: l.title,
          module: m.title,
          href: l.url,
          meta: m.num + " · " + m.title,
          keys: (l.title + " " + m.title + " " + (l.blurb || "")).toLowerCase()
        });
      });
    });

    function render(q) {
      q = (q || "").trim().toLowerCase();
      var hits = q
        ? items.filter(function (it) {
            return it.keys.indexOf(q) >= 0;
          })
        : items;
      on = -1;
      list.innerHTML = "";
      if (!hits.length) {
        list.innerHTML = '<div class="sx__empty">No lesson matches that. Try “order book”, “backtest”, “Kelly”.</div>';
        return;
      }
      hits.slice(0, 40).forEach(function (it) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "sx__item";
        b.innerHTML =
          '<span>' +
          it.title +
          "</span><small>" +
          it.meta +
          "</small>";
        b.addEventListener("click", function () {
          location.href = it.href;
        });
        list.appendChild(b);
      });
      if (foot) foot.hidden = false;
    }

    function open() {
      sx.hidden = false;
      input.value = "";
      render("");
      input.focus();
    }
    function close() {
      sx.hidden = true;
      openBtn.focus();
    }
    openBtn.addEventListener("click", open);
    sx.addEventListener("click", function (e) {
      if (e.target === sx) close();
    });
    input.addEventListener("input", function () {
      render(input.value);
    });
    document.addEventListener("keydown", function (e) {
      var tag = (e.target.tagName || "").toLowerCase();
      var typing = tag === "input" || tag === "textarea";
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        if (sx.hidden) open();
        else close();
        return;
      }
      if (sx.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      var btns = $$(".sx__item", list);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!btns.length) return;
        on = e.key === "ArrowDown" ? Math.min(btns.length - 1, on + 1) : Math.max(0, on - 1);
        btns.forEach(function (b, i) {
          b.classList.toggle("is-on", i === on);
        });
        btns[on].scrollIntoView({ block: "nearest" });
      }
      if (e.key === "Enter" && on >= 0 && btns[on]) {
        e.preventDefault();
        btns[on].click();
      }
    });
  }

  /* -------------------------------------------------------- copy code */

  function initCopy() {
    $$(".code__copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var code = $(".code pre code", btn.closest(".code"));
        if (!code) return;
        var text = code.innerText;
        var done = function () {
          var old = btn.textContent;
          btn.textContent = "copied";
          setTimeout(function () {
            btn.textContent = old;
          }, 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {
            fallback(text, done);
          });
        } else {
          fallback(text, done);
        }
      });
    });
    function fallback(text, done) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        done();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  /* -------------------------------------------------------- progress */

  function doneSet() {
    return new Set(store.get("qdt:done", []));
  }
  function markDone(slug) {
    var s = doneSet();
    if (s.has(slug)) return;
    s.add(slug);
    store.set("qdt:done", Array.from(s));
    var link = $('.lesson-link[data-slug="' + slug + '"]');
    if (link) link.classList.add("is-done");
  }
  function initProgress() {
    var s = doneSet();
    $$(".lesson-link").forEach(function (a) {
      if (s.has(a.dataset.slug)) a.classList.add("is-done");
    });
  }

  /* ----------------------------------------------------------- steps */

  function initSteps(scene, slug) {
    var stageEl = $("#stage");
    if (!stageEl || !scene || !scene.steps || !scene.steps.length) return;

    var steps = scene.steps;
    var index = 0;
    var revealed = new Set();
    var stage = new Stage3D(stageEl, scene, {
      onSelect: function (node) {
        showInspector(node);
      },
      onHover: function (node, x, y) {
        showTip(node, x, y);
      },
      onReveal: function (node) {
        revealed.add(node.id);
        update();
      }
    });
    window.__stage = stage;

    var capEl = $(".stage__caption", stageEl);
    var countEl = $("#step-count");
    var prevBtn = $("#prev-step");
    var nextBtn = $("#next-step");
    var nextLabel = $("#next-label");
    var timeline = $("#timeline");
    var railSteps = $("#rail-steps");
    var inspector = $("#inspector");
    var inspectorTitle = $(".inspector__title", inspector);
    var inspectorBody = $(".inspector__body", inspector);
    var inspectorDot = $(".inspector__dot", inspector);
    var fill = $(".timeline__fill", timeline);

    steps.forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tstep";
      b.innerHTML =
        '<span class="tstep__dot">' + (i + 1) + "</span>" +
        '<span class="tstep__label">' + s.title + "</span>";
      b.addEventListener("click", function () {
        go(i);
      });
      timeline.appendChild(b);

      var r = document.createElement("button");
      r.type = "button";
      r.className = "rail__step";
      r.innerHTML = "<i>" + String(i + 1).padStart(2, "0") + "</i><span>" + s.title + "</span>";
      r.addEventListener("click", function () {
        go(i);
        stageEl.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      railSteps.appendChild(r);
    });

    function pending() {
      var s = steps[index];
      return (s.reveal || []).filter(function (id) {
        return !revealed.has(id);
      });
    }

    function update() {
      var s = steps[index];
      stage.setStep(s);
      capEl.innerHTML =
        '<span class="cap-step">Step ' + (index + 1) + "/" + steps.length + "</span>" +
        "<b>" + s.title + ".</b> " + s.caption;
      if (countEl) countEl.textContent = index + 1 + " / " + steps.length;
      if (fill) fill.style.width = (steps.length === 1 ? 100 : (index / (steps.length - 1)) * 100) + "%";

      $$(".tstep", timeline).forEach(function (b, i) {
        if (i === index) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
        b.classList.toggle("is-done", i < index);
      });
      $$(".rail__step", railSteps).forEach(function (b, i) {
        if (i === index) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });

      if (prevBtn) prevBtn.disabled = index === 0;
      var pend = pending();
      if (nextLabel) {
        nextLabel.textContent = pend.length
          ? "Reveal " + pend.length + " hidden"
          : index === steps.length - 1
          ? "Finish"
          : "Next step";
      }
      if (nextBtn) nextBtn.classList.toggle("btn--primary", true);
    }

    function go(i) {
      index = Math.max(0, Math.min(steps.length - 1, i));
      if (inspector) inspector.hidden = true;
      update();
      if (index === steps.length - 1) markDone(slug);
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { go(index - 1); });
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        var pend = pending();
        if (pend.length) {
          stage.reveal(pend[0]);
          update();
          return;
        }
        if (index === steps.length - 1) {
          markDone(slug);
          nextLabel.textContent = "Done ✓";
          return;
        }
        go(index + 1);
      });
    }

    document.addEventListener("keydown", function (e) {
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextBtn && nextBtn.click();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      }
    });

    function showInspector(node) {
      if (!node || !inspector) return;
      var info = node.info || {};
      inspectorTitle.textContent = info.title || node.label || node.id;
      var html = (info.body && info.body.length ? info.body : ["No notes yet."])
        .map(function (p) { return "<p>" + p + "</p>"; })
        .join("");
      if (info.detail && info.detail.length) {
        html +=
          '<div class="inspector__detail"><h4>In depth</h4>' +
          info.detail
            .map(function (p) { return "<p>" + p + "</p>"; })
            .join("") +
          "</div>";
      }
      inspectorBody.innerHTML = html;
      inspectorDot.style.background =
        "var(--" + (node.color === "sand" ? "sand-tile" : node.color + "-tile") + ")";
      inspector.hidden = false;
    }
    var closeInspector = $(".inspector__close", inspector);
    if (closeInspector) {
      closeInspector.addEventListener("click", function () {
        inspector.hidden = true;
        stage.select(null);
      });
    }

    var tip = $("#tip");
    function showTip(node, x, y) {
      if (!tip) return;
      if (!node) {
        tip.classList.remove("is-on");
        return;
      }
      tip.textContent = node.label || node.id;
      tip.style.left = x + "px";
      tip.style.top = y + "px";
      tip.classList.add("is-on");
    }

    var fitBtn = $("#tool-fit");
    if (fitBtn) fitBtn.addEventListener("click", function () { stage.resetView(); });
    var rotL = $("#tool-rotl");
    if (rotL) rotL.addEventListener("click", function () { stage.rotate(-1); });
    var rotR = $("#tool-rotr");
    if (rotR) rotR.addEventListener("click", function () { stage.rotate(1); });

    update();
  }

  /* ------------------------------------------------------------- toc */

  function initToc() {
    var links = $$(".rail__toc a");
    if (!links.length) return;
    var map = {};
    links.forEach(function (a) {
      map[a.getAttribute("href").slice(1)] = a;
    });
    var sections = $$(".prose section[id]");
    if (!sections.length || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            links.forEach(function (a) {
              a.classList.remove("is-on");
            });
            var a = map[en.target.id];
            if (a) a.classList.add("is-on");
          }
        });
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ------------------------------------------------------- home hero */

  function initHero() {
    var el = $("#hero-stage");
    if (!el) return;
    var data = $("#hero-scene");
    if (!data) return;
    var scene = JSON.parse(data.textContent);
    var badge = $(".hero__badge");
    var hero = new Stage3D(el, scene, {
      idleSpin: true,
      onSelect: function (node) {
        if (badge && node) badge.textContent = node.label || node.id;
      },
      onHover: function () {}
    });
    window.__hero = hero;
    hero.thetaT = Math.PI * 0.25;
  }

  /* ------------------------------------------------------------- boot */

  function boot() {
    initTheme();
    initDrawer();
    initChapters();
    initCopy();
    initProgress();

    var curEl = $("#curriculum-data");
    var curriculum = curEl ? JSON.parse(curEl.textContent) : null;
    initSearch(curriculum);

    var sceneEl = $("#scene-data");
    if (sceneEl) {
      var scene = JSON.parse(sceneEl.textContent);
      initSteps(scene, document.body.dataset.lesson || "");
    }
    initHero();
    initToc();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();