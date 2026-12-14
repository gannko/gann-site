/* gann.co.jp — small, progressive. The page is complete without it. */
(function () {
  "use strict";

  /* round 42: the reduced-motion flag, hoisted so every motion below
     (fades, marks, and the library's soft arrivals) reads the same one */
  var reduce = window.matchMedia
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var header = document.querySelector(".site-header");
  var brand = document.querySelector(".header-brand");
  var opening = document.querySelector(".stop-opening");
  var langLink = document.querySelector(".lang-link");
  var toc = document.querySelector(".toc");
  var sections = [].slice.call(document.querySelectorAll("main .stop[id]"));

  /* round 21: the contents panel bookmarks the stop being read */
  var tocLinks = toc
    ? [].slice.call(toc.querySelectorAll(".toc-panel a[href^='#']"))
    : [];
  var curId = null;

  /* feedback 24 F1: the scroll cue leaves once the reader has scrolled
     40px past the top, and returns at the very top. */
  var cue = document.querySelector(".scroll-cue");

  function onScroll() {
    if (brand && opening) {
      var r = opening.getBoundingClientRect();
      brand.classList.toggle("is-hidden", r.bottom > 80);
    }
    if (cue) cue.classList.toggle("is-gone", window.scrollY >= 40);
    /* round 203: the reading line under the header takes the lit red
       while a sumi ground is under it (the ink red sits at ~2.9:1 on
       the dark acts). Geometry, not a hit-test: the stops land 72px
       down, so the header's line often sits over an act boundary, and
       a boundary is not a section. The line switches at the section
       edge, where the ground is already fully dark (or fully paper). */
    if (header) {
      var ly = header.getBoundingClientRect().bottom + 3;
      var onSumi = false;
      for (var s = 0; s < sections.length; s++) {
        var sr = sections[s].getBoundingClientRect();
        if (sr.top <= ly && ly < sr.bottom) {
          onSumi = sections[s].classList.contains("sumi");
          break;
        }
      }
      header.classList.toggle("on-sumi", onSumi);
    }
    var cur = null;
    if (sections.length) {
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= 120) cur = sections[i];
      }
    }
    if (langLink) {
      var base = langLink.getAttribute("data-alt") || "/";
      langLink.setAttribute("href", cur ? base + "#" + cur.id : base);
    }
    if (tocLinks.length) {
      var id = cur ? cur.id : "";
      if (id !== curId) {
        curId = id;
        tocLinks.forEach(function (a) {
          var on = a.getAttribute("href") === "#" + id;
          if (on) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
          if (a.parentNode.classList) a.parentNode.classList.toggle("is-here", on);
        });
      }
    }
  }

  document.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* close the contents panel after choosing a stop */
  if (toc) {
    var tocSummary = toc.querySelector("summary");
    /* round 67: closing the panel from the keyboard dropped focus on
       <body>, so the next Tab started again at the top of the page and
       the reader lost their place. The panel goes away; the hand that
       opened it stays on the control that opened it. Focus only moves
       when it was inside the panel — Escape is on the document, and
       pressing it somewhere else must not pull focus to the header. */
    function closeToc(fromKeyboard) {
      if (!toc.hasAttribute("open")) return;
      var wasInside = toc.contains(document.activeElement);
      toc.removeAttribute("open");
      if (fromKeyboard && wasInside && tocSummary) tocSummary.focus();
    }
    toc.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeToc(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeToc(true);
    });
  }

  /* round 144: content-visibility skips the sections far from the
     viewport, and the document grows as each one renders on the way
     past — so the browser's own fragment scroll, aimed at an estimated
     position, lands short: a deep link to #contact settled 15000px
     above the stop, a 目次 jump to ライブラリー landed 12504px short
     after a 1.8s flight. Two guards:
     1. a jump whose target is far away is made at once (instant, exact)
        — the reader asked to arrive, and the flight would land short
        anyway; a near jump keeps its native smoothness;
     2. after any hash navigation, once the scroll and the document's
        growth have settled, the arrival is verified and corrected if
        the target is not at the top (the last stop, which cannot reach
        the top because the page ends, is left where the page ends).
     Without the script the native scroll stands and may land short on
     far stops; every word is there either way.
     feedback 70 took content-visibility off the stops (the skip threw a
     reader down the page when they scrolled up from a fragment), but the
     guards stay: they are exact and harmless on a document that does not
     grow, and the gated ink masks (F2) will need them again. */
  function arriveAt(target) {
    var r = target.getBoundingClientRect();
    var maxed = window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 4;
    if ((r.top >= -8 && r.top <= 168) || maxed) return;
    target.scrollIntoView({ behavior: "instant", block: "start" });
  }
  function fixHash() {
    var target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    var r = target.getBoundingClientRect();
    if (r.top > window.innerHeight * 2 || r.bottom < -window.innerHeight * 2) {
      target.scrollIntoView({ behavior: "instant", block: "start" });
    }
    var lastY = -1, stable = 0;
    var iv = setInterval(function () {
      var y = window.scrollY;
      if (y === lastY) stable++; else { stable = 0; lastY = y; }
      if (stable < 3) return; /* still moving: the native scroll or a correction */
      clearInterval(iv);
      /* round 201: a second hash jump inside the settle window (two 目次
         links in under a second) used to be pulled back here — this
         closure's target is stale by then. Correct only while this jump
         is still the one in the address bar. */
      if (location.hash.slice(1) !== target.id) return;
      arriveAt(target);
      setTimeout(function () {
        if (location.hash.slice(1) === target.id) arriveAt(target);
      }, 350);
    }, 100);
    setTimeout(function () { clearInterval(iv); }, 6000);
  }
  if (location.hash) fixHash();
  window.addEventListener("hashchange", fixHash);

  /* feedback 30 F2: the header's 相談する steps aside at the contact stop —
     when the reader is already there, a signpost pointing at the same
     place only adds noise. The IntersectionObserver on #contact adds
     .is-away (a 0.3s fade, then visibility:hidden, which also takes the
     link out of the tab order); leaving the stop brings it back. Without
     the script the link is always there. */
  var consult = document.querySelector(".consult-link");
  var contactStop = document.getElementById("contact");
  if (consult && contactStop && "IntersectionObserver" in window) {
    var ioContact = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var away = e.isIntersecting && e.intersectionRatio >= 0.25;
        if (away && consult.contains(document.activeElement)) {
          /* the reader arrived by way of the link itself (click or Enter);
             focus would die with the hidden link and the next Tab would
             start over at the top, so hand it to the first thing in the
             stop — the email link — and the next Tab carries on from
             there (the round-67 trap, one stop later) */
          var land = contactStop.querySelector(".contact-link");
          if (land) land.focus({ preventScroll: true });
        }
        consult.classList.toggle("is-away", away);
      });
    }, { threshold: [0, 0.25] });
    ioContact.observe(contactStop);
  }

  /* print: unfold everything the screen folds (closed FAQ, 目次),
     and put it back after the page prints (round 23) */
  var printOpened = [];
  window.addEventListener("beforeprint", function () {
    printOpened = [];
    [].slice.call(document.querySelectorAll("details:not([open])")).forEach(function (d) {
      d.setAttribute("open", "");
      printOpened.push(d);
    });
  });
  window.addEventListener("afterprint", function () {
    printOpened.forEach(function (d) { d.removeAttribute("open"); });
    printOpened = [];
  });

  /* two-chat-js:begin — input/two-chat/two-chat-painted.js, spliced into dist by build.py */
  /* the cloud / offline figure, painted: loops forever while on screen
     (David, 14 Dec), pauses off screen, and shows its finished frame,
     still, to readers who ask for reduced motion. The svg keeps the clock;
     this keeps the chat in each monitor in step with it: empty, then your
     question typed into the line at the foot and sent up, then the AI's three dots, then its answer typed out. */
  var tcFig = document.querySelector(".two-chat-painted");
  if (tcFig) {
    var tcSvgs = Array.prototype.slice.call(tcFig.querySelectorAll(".tc-svg"));
    var tcScreens = Array.prototype.slice.call(tcFig.querySelectorAll(".tc-screen"));
    var tcLoop = (parseFloat(tcFig.getAttribute("data-loop")) || 10) * 1000;
    var tcStill = window.matchMedia
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var tcOn = true;
    var tcState = function (s, st) {
      s.classList.remove("s-empty", "s-typing", "s-sent", "s-wait", "s-done",
                         "is-complete");
      s.classList.add(st);
    };
    var tcTick = function () {
      var now = tcSvgs[0] && tcSvgs[0].getCurrentTime
        ? (tcSvgs[0].getCurrentTime() * 1000) % tcLoop : 0;
      var f = now / tcLoop;
      tcScreens.forEach(function (s) {
        var type = parseFloat(s.getAttribute("data-type"));
        var send = parseFloat(s.getAttribute("data-send"));
        var q = s.querySelector(".tc-typed");
        var qfull = q.getAttribute("data-text");
        var ans = parseFloat(s.getAttribute("data-answer"));
        var a = s.querySelector(".tc-answer");
        var full = a.getAttribute("data-text");
        /* your question types into the line at the foot, then is sent up */
        var qn = f < type ? 0 : f < send
          ? Math.min(qfull.length, Math.ceil((f - type) / (send - 0.02 - type) * qfull.length)) : 0;
        if (q.textContent.length !== qn) q.textContent = qfull.slice(0, qn);
        var go = parseFloat(s.getAttribute("data-go"));
        var end = parseFloat(s.getAttribute("data-end"));
        if (f < type) tcState(s, "s-empty");
        else if (f < send) tcState(s, "s-typing");
        /* sent up, and held there so the question can be read before it leaves */
        else if (f < go) tcState(s, "s-sent");
        else if (f < ans) tcState(s, "s-wait");
        else {
          tcState(s, "s-done");
          /* the answer streams in, the chat rolling up under it, and is
             complete by data-end; the rest of the loop holds it */
          var n = Math.min(full.length, Math.ceil((f - ans) / (end - ans) * full.length));
          if (a.textContent.length !== n) a.textContent = full.slice(0, n);
          /* the caret lifts once the answer is complete (round 131) */
          if (n >= full.length) s.classList.add("is-complete");
        }
        if (f < ans && a.textContent) a.textContent = "";
      });
      if (tcOn) window.requestAnimationFrame(tcTick);
    };
    if (tcStill) {
      tcFig.classList.add("still");
      tcSvgs.forEach(function (s) {
        if (s.pauseAnimations) { s.pauseAnimations(); s.setCurrentTime(tcLoop / 1000 * 0.93); }
      });
      /* the full answer shows: the html already holds it */
    } else {
      /* §10 (round 133): the figure is live — the ✓ waits for is-complete
         instead of showing with the finished state (no script / reduced
         motion never get this class, so the tick shows there) */
      tcFig.classList.add("tc-live");
      tcSvgs.forEach(function (s) { if (s.setCurrentTime) s.setCurrentTime(0); });
      window.requestAnimationFrame(tcTick);
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            var was = tcOn;
            tcOn = e.isIntersecting;
            tcFig.classList.toggle("paused", !tcOn);
            tcSvgs.forEach(function (s) {
              if (!s.pauseAnimations) return;
              if (tcOn) s.unpauseAnimations(); else s.pauseAnimations();
            });
            if (tcOn && !was) window.requestAnimationFrame(tcTick);
          });
        }).observe(tcFig);
      }
    }
  }
/* two-chat-js:end */

  /* library filters: a row of buttons; without script all cases show */
  var lib = document.querySelector(".library");
  if (lib) {
    var filters = JSON.parse(lib.getAttribute("data-filters") || "{}");
    var keys = Object.keys(filters);
    if (keys.length) {
      var row = document.createElement("div");
      row.className = "library-filters";
      var all = document.createElement("button");
      all.type = "button";
      all.className = "filter is-on";
      all.textContent = lib.getAttribute("data-all") || "すべて";
      all.setAttribute("aria-pressed", "true");
      row.appendChild(all);
      keys.forEach(function (k) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "filter";
        b.textContent = filters[k];
        b.setAttribute("data-cat", k);
        b.setAttribute("aria-pressed", "false");
        row.appendChild(b);
      });
      lib.parentNode.insertBefore(row, lib);
      var cases = [].slice.call(lib.querySelectorAll(".case"));
      var curCat = "";
      function pick(cat) {
        if (cat === curCat) return;
        curCat = cat;
        cases.forEach(function (c) {
          var show = !cat || (" " + c.getAttribute("data-cat") + " ").indexOf(" " + cat + " ") >= 0;
          c.hidden = !show;
          /* round 42: the cards that arrive with a filter change fade in
             softly; the restart clears a fade still running from the
             previous change */
          if (show && !reduce) {
            c.classList.remove("is-appearing");
            void c.offsetWidth;
            c.classList.add("is-appearing");
            c.addEventListener("animationend", function h() {
              c.classList.remove("is-appearing");
              c.removeEventListener("animationend", h);
            });
          }
        });
        [].slice.call(row.querySelectorAll(".filter")).forEach(function (b) {
          var on = (b.getAttribute("data-cat") || "") === (cat || "");
          b.classList.toggle("is-on", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      row.addEventListener("click", function (e) {
        var b = e.target.closest(".filter");
        if (b) pick(b.getAttribute("data-cat") || "");
      });
    }

    /* §12 read-more: the parts beyond the summary open in place;
       without script every part simply shows */
    var moreLabel = lib.getAttribute("data-more") || "";
    var lessLabel = lib.getAttribute("data-less") || "";
    [].slice.call(lib.querySelectorAll(".case")).forEach(function (c) {
      var box = c.querySelector(".case-more");
      var sum = c.querySelector(".case-summary");
      if (!box || !sum || !moreLabel) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "case-more-btn";
      btn.textContent = moreLabel;
      btn.setAttribute("aria-expanded", "false");
      box.classList.add("is-collapsed");
      btn.addEventListener("click", function () {
        if (box.classList.contains("is-closing")) return;
        var opening = box.classList.contains("is-collapsed");
        /* feedback 73 F3: closing mirrors opening — the parts fold back
           down over the same 0.3s, and if the card's head has scrolled
           above the screen while the reader was reading, the reader is
           brought back to the head as it closes, landing at the card
           they just read instead of further down the list. The landing
           is about position, not motion, so it happens under reduced
           motion too — as an instant jump. */
        if (!opening && c.getBoundingClientRect().top < 0) {
          c.scrollIntoView({block: "start",
                            behavior: reduce ? "auto" : "smooth"});
        }
        if (reduce) {
          box.classList.toggle("is-collapsed");
        } else if (opening) {
          /* round 42: opening rises in softly */
          box.classList.remove("is-collapsed");
          box.classList.add("is-opening");
          box.addEventListener("animationend", function h(e) {
            if (e.animationName !== "case-open") return;
            box.classList.remove("is-opening");
            box.removeEventListener("animationend", h);
          });
        } else {
          box.classList.add("is-closing");
          box.addEventListener("animationend", function h(e) {
            if (e.animationName !== "case-close") return;
            box.classList.remove("is-closing");
            box.classList.add("is-collapsed");
            box.removeEventListener("animationend", h);
          });
        }
        var collapsed = !opening;
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
        btn.textContent = collapsed ? moreLabel : lessLabel;
      });
      sum.insertAdjacentElement("afterend", btn);
    });
  }

  /* gentle fade-ins: headings, pull quotes, figures, boxes, photos.
     The HTML shows everything; only the script arms these. */

  /* §10: the contents panel opens and closes with a short height-and-fade;
     with reduced motion it simply opens, as the plain <details> would */
  if (toc && !reduce) {
    var panel = toc.querySelector(".toc-panel");
    var summary = toc.querySelector("summary");
    var tocBusy = false;
    if (panel && summary) {
      summary.addEventListener("click", function (e) {
        if (tocBusy) return;
        if (toc.hasAttribute("open")) {
          e.preventDefault();
          tocBusy = true;
          var h0 = panel.getBoundingClientRect().height;
          var a0 = panel.animate(
            [{height: h0 + "px", opacity: 1}, {height: "0px", opacity: 0}],
            {duration: 250, easing: "ease"});
          a0.onfinish = function () {
            panel.style.height = "";
            panel.style.opacity = "";
            toc.removeAttribute("open");
            tocBusy = false;
          };
        } else {
          tocBusy = true;
          panel.style.height = "0px";
          panel.style.opacity = "0";
          requestAnimationFrame(function () {
            var h1 = panel.scrollHeight;
            var a1 = panel.animate(
              [{height: "0px", opacity: 0}, {height: h1 + "px", opacity: 1}],
              {duration: 250, easing: "ease"});
            a1.onfinish = function () {
              panel.style.height = "";
              panel.style.opacity = "";
              tocBusy = false;
            };
          });
        }
      });
    }
  }
  /* round 144: content-visibility lets the browser skip the sections
     far from the viewport, and a skipped section's ink masks are not
     fetched until the section approaches — but any layout read inside a
     skipped subtree (getBoundingClientRect, offsetTop) forces its style
     computation, which fetches exactly the masks the skip defers (a
     load probe showed 94 mask requests with the script, 8 without).
     The section's own rect is safe to read — its box is the containment
     estimate, no descendants involved — so the arming loops below gate
     on the section: one wholly below the viewport is skipped, and its
     elements are below the fold by definition, armed without a read;
     one at or above the fold is rendered, and its elements are read as
     before. feedback 70 removed the content-visibility skip this gate
     was written for; the gate stays for the gated ink masks (F2), which
     read the same way. */
  function belowFold(el, limit) {
    var stop = el.closest(".stop");
    if (stop && stop.getBoundingClientRect().top > window.innerHeight) return true;
    return el.getBoundingClientRect().top > limit;
  }
  if (!reduce && "IntersectionObserver" in window) {
    var limit = window.innerHeight * 1.33;
    /* round 104: the pull quotes left this list — feedback 38 Part 4
       gives them the wordmark's wipe instead of the fade (below) */
    var targets = [].slice.call(document.querySelectorAll(
      "main h2, .two-chat, .box, .photo, .contact-photo"));
    var fade = targets.filter(function (el) {
      return belowFold(el, limit);
    });
    fade.forEach(function (el) { el.classList.add("fade-prep"); });
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("fade-in");
          io2.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px 33% 0px" });
    fade.forEach(function (el) { io2.observe(el); });
  }

  /* feedback 38 Part 4: the pull quotes brush in with the wordmark's
     wipe. Same arming rule as the fades — armed below 1.33 screens,
     spent a third of a screen before arrival — so the HTML and the
     reduced-motion and no-script states show the finished quote. */
  if (!reduce && "IntersectionObserver" in window) {
    var limitW = window.innerHeight * 1.33;
    var quotes = [].slice.call(document.querySelectorAll(".pull-quote"));
    var qprep = quotes.filter(function (el) {
      return belowFold(el, limitW);
    });
    qprep.forEach(function (el) { el.classList.add("wipe-prep"); });
    var io3 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.remove("wipe-prep");
          e.target.classList.add("wipe-in");
          io3.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px 33% 0px" });
    qprep.forEach(function (el) { io3.observe(el); });
  }

  /* marks that arrive: the hairline between stops draws outwards, the
     compare ✓ marks tick. Same arming rule as the fades: only things
     below 1.33 screens; the HTML shows everything. (The stamp that
     pressed in here is gone — feedback 56 F1, no seals on the site.) */
  if (!reduce && "IntersectionObserver" in window) {
    var limit2 = window.innerHeight * 1.33;
    var groups = [
      ["main .stop + .stop", "line-prep", "line-in"],
      /* round 195: the footer's page-turn hairline is the last of the
         line-draw family — the last page turn arrives the way the rest do */
      [".site-footer", "line-prep", "line-in"],
      [".compare", "tick-prep", "tick"],
      /* feedback 88 F1: the five .ink-art families (parts icons, brush
         slots, glossary paintings, the ensō, the boundary band) left this
         list — their wipe now arms through the mask observer below, which
         waits for the masks to decode before it starts the stroke. */
      /* feedback 62 F2: the red brush mark under a profession/trade name
         draws out from the left after the painting's wipe; the name
         itself is text and stays simply there. */
      [".profession h3,.trade h3", "mark-prep", "mark-in"],
      /* feedback 67 F1: the chapter numeral arrives with the brush, one
         beat after its drawing; F3: the red stroke above each pull quote
         draws itself out from the centre. Same arming rule as everything
         here — below 1.33 screens only; the HTML shows the finished mark. */
      [".chapter-num", "chapter-num-num", "chapter-num-in"],
      [".pull-quote", "qstroke-prep", "qstroke-in"]
    ];
    groups.forEach(function (g) {
      var els = [].slice.call(document.querySelectorAll(g[0])).filter(function (el) {
        return belowFold(el, limit2);
      });
      els.forEach(function (el) { el.classList.add(g[1]); });
      var io3 = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.remove(g[1]);
            e.target.classList.add(g[2]);
            io3.unobserve(e.target);
          }
        });
      }, { rootMargin: "0px 0px 33% 0px" });
      els.forEach(function (el) { io3.observe(el); });
    });
  }

  /* feedback 70 F2 / 64 F3 — the finishing trim, script side. The CSS
     above resolves no mask for a .ink-art that lacks .ink-on (script on,
     screen), so a fresh load fetches only the masks near the top. As a
     slot comes within a third of a screen — the same line every mark here
     arms on — the script marks it .ink-on and its mask fetches with the
     stop that needs it. This is a fetch gate, not a motion, so it runs
     under reduced motion too (the drawing simply shows, unwiped). The
     slot's box is fixed, so nothing moves. Without script the CSS never
     gates (scripting:none) and every mask is set from the start.

     feedback 88 F1: the observer now also arms the wipe, and the wipe
     waits for its masks. The old order started the 0.9s stroke the
     moment .ink-on landed, while the shape and strip webps were still
     in flight — a frame (or, on a slow link, half a second) in which the
     drawing showed before its stroke, or blinked off and back on when
     the masks arrived mid-animation. Now: .ink-on releases the fetch
     gate, .ink-wait holds the drawing hidden (CSS, screen+scripting
     only), the masks load and decode, and only then does .brush-in
     spend the hidden state as the stroke. Two marks entering in one
     callback start a beat (150ms) apart, the way two cards side by side
     on a wide screen should. feedback 90 F1 split this in two: the early
     observer prepares (fetch, decode, hold), a second observer starts the
     stroke only when the mark is ~30% into the viewport, and a mask that
     fails to load shows the drawing plain — no timer, no give-up.
     Reduced motion and the first 1.33 screens keep the finished state,
     as everywhere here. */
  function inkUrls(el) {
    var urls = [];
    var name = el.getAttribute("data-ink");
    if (name) {
      urls.push("/assets/ink/" + name + ".webp");
      if (el.hasAttribute("data-red")) {
        urls.push("/assets/ink/" + name + "-red.webp");
      }
    } else if (el.src) {
      urls.push(el.src); /* the boundary band is an <img>, not a mask slot */
    }
    urls.push("/assets/ink/wipe.webp");
    return urls;
  }
  function armInk(el) {
    el.classList.add("ink-on");
    if (reduce) return; /* the drawing simply shows, unwiped */
    /* the arming decision is made at load, where __inkArmed is set: a mark
       the reader sees on the first screen keeps the finished state, a mark
       that arrives later gets the stroke. Reading belowFold here, at the
       intersection, would judge by the scroll position of the moment and
       skip every mark the reader scrolled down to. */
    if (!el.__inkArmed) return;
    /* brush-prep rides in with the hold: it gives the ::before its
       finished two-layer mask at once, so the mask fetch starts here and
       the list is already final when the stroke starts — brush-in adds
       only the animation (feedback 88 F1: an engine that rebuilds a
       pseudo-element's mask pipeline on a content switch would otherwise
       re-fetch every layer mid-stroke). */
    el.classList.add("ink-wait", "brush-prep");
    /* feedback 90 F1: two moments — prepare early, stroke when visible.
       This early observer (a third of a screen below the fold) only
       prepares: it releases the fetch gate, holds the drawing hidden and
       starts the mask decodes. The stroke is a performance: it starts
       only when the mark itself is ~30% into the viewport, checked
       against the mark's live rect at the moment of the stroke — no
       timer, no stagger, no tracked scroll state that a fast scroll can
       outrun. The stroke is tried from two places, and whichever gets
       there first wins: ioStroke below, when the mark becomes visible
       with its masks ready, and the done callback here, when the masks
       land while the reader is already looking. A mark the reader
       scrolled past before its masks landed keeps its hold: the next
       sighting starts the stroke, so none is skipped and none starts
       off screen. A mask that fails to load shows the drawing plain. */
    var st = el.__ink = {
      left: 0, settled: false, ready: false, failed: false
    };
    var wipe = function () {
      if (st.settled) return;
      /* the mark's live rect, right now: ~30% of it in the viewport, or
         any part of it for a mark taller than the viewport, whose ratio
         can never reach 0.3. If it is not there, the hold stays for the
         next sighting. */
      var r = el.getBoundingClientRect();
      var vis = Math.min(r.bottom, window.innerHeight) -
                Math.max(r.top, 0);
      var on = r.bottom > 0 && r.top < window.innerHeight &&
        (vis / r.height >= 0.3 || r.height > window.innerHeight);
      if (!on) return;
      st.settled = true;
      el.classList.remove("ink-wait", "brush-prep");
      el.classList.add("brush-in");
    };
    var show = function () {
      if (st.settled) return;
      st.settled = true;
      el.classList.remove("ink-wait", "brush-prep");
    };
    st.wipe = wipe;
    st.show = show;
    var urls = inkUrls(el);
    st.left = urls.length;
    urls.forEach(function (u) {
      var img = new Image(), once = false;
      var done = function (ok) {
        if (once) return;
        once = true;
        if (!ok) { st.failed = true; show(); return; }
        if (--st.left === 0) {
          st.ready = true;
          wipe(); /* rect-checked: strokes only if the reader is looking */
        }
      };
      img.onload = function () { done(true); };
      img.onerror = function () { done(false); };
      img.src = u;
      if (img.decode) {
        try {
          img.decode().then(function () { done(true); },
                              function () { done(false); });
        } catch (err) { /* no decode(): onload covers it */ }
      }
    });
  }
  /* round 237: when the stroke's animation ends, the drawing rests. The
     resting state must be the single-layer ink mask, not the two-layer
     mask the stroke wore: WebKit's legacy mask-composite leaks the
     reveal layer's edges as a hairline frame around the slot box at rest
     (Chromium's intersect does not). One listener, scoped to the ink
     slots, spends the reveal layer via .brush-settled in the CSS. The
     event fires on the host element with pseudoElement set for the
     ::before/::after layers; under reduced motion and without script the
     stroke never runs and the class never lands. */
  document.addEventListener("animationend", function (e) {
    if (e.animationName === "brush-wipe" && e.target &&
        e.target.classList && e.target.classList.contains("ink-art")) {
      e.target.classList.add("brush-settled");
    }
  });
  if ("IntersectionObserver" in window) {
    var ioMask = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          ioMask.unobserve(e.target);
          armInk(e.target);
        }
      });
    }, { rootMargin: "0px 0px 33% 0px" });
    /* feedback 90 F1: the second observer — the stroke starts only when
       the mark itself is on screen: ~30% of it visible (threshold 0.3),
       or any part of it for a mark taller than the viewport, whose ratio
       can never reach 0.3. A negative bottom rootMargin was the first
       idea and it has a dead zone: a mark resting in the bottom 30% of
       the viewport at the foot of the page never crosses the line, and
       stays held there forever. The sighting only triggers the attempt —
       wipe() re-checks the live rect, so a mark that left between the
       observer's sample and the callback keeps its hold. If the masks
       are not ready yet, armInk's done callback makes the same attempt
       the moment they land, so a sighting is never lost to ordering. */
    var ioStroke = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var st = e.target.__ink;
        if (!st || st.settled) return;
        var r = e.boundingClientRect;
        var visible = e.isIntersecting &&
          (e.intersectionRatio >= 0.3 ||
           (r.height > window.innerHeight && e.intersectionRatio > 0));
        if (!visible) return;
        if (st.ready) st.wipe();
        else if (st.failed) { st.show(); ioStroke.unobserve(e.target); }
      });
    }, { threshold: [0, 0.3] });
    [].slice.call(document
        .querySelectorAll(".ink-art,.boundary-art")).forEach(function (el) {
      /* feedback 88 F1: the arming decision at load, where the page is
         still at the top: a mark the reader cannot see at load gets the
         stroke when it arrives, a mark visible at load keeps the finished
         state. feedback 97 F1 moved the line from 1.33 screens to the fold
         itself: the third of a screen below the fold kept the first
         drawing on the page (the ensō at stop 一, top 886 on a 390 phone)
         finished for every reader, and it is the drawing that matters
         most. The fades and the wipe keep their 1.33 line — they arm
         early so they can arrive before the reader; a stroke is a
         performance and belongs to the arrival. */
      el.__inkArmed = !reduce && belowFold(el, window.innerHeight);
      ioMask.observe(el);
      ioStroke.observe(el);
    });
  }

  /* feedback 25 F2: a library card answers the pointer — while the mouse
     is on a card, its drawing paints itself in again, once per hover, at
     double speed (.is-fast halves the wipe). Pointer devices only; touch
     screens, reduced motion and no-script see nothing. The class swap is
     the replay button's own pattern: remove, reflow, re-add, all inside
     one task so no frame paints the unmasked state.
     round 141: the glossary cards answer the same way — feedback 67 made
     them lift and deepen their wash like the case cards, and the repaint
     completes the answer, one motion language for every laid card. */
  if (!reduce && window.matchMedia
      && window.matchMedia("(hover:hover)").matches) {
    [].slice.call(document
        .querySelectorAll(".case .brush-slot,.glossary-row .glossary-art,.album .brush-slot")).forEach(function (slot) {
      var card = slot.closest(".case,.glossary-row,.profession,.trade");
      if (!card) return;
      card.addEventListener("mouseenter", function () {
        /* the slot may not be painted yet (the mark groups arm it on
           scroll); only a painted slot re-paints */
        if (!slot.classList.contains("brush-in")) return;
        slot.classList.add("is-fast");
        slot.classList.remove("brush-in");
        void slot.offsetWidth;
        slot.classList.add("brush-in");
      });
    });
  }

  /* round 77: keyboard focus must not fly across the page. The page's
     scroll-behavior:smooth also smooths the browser's own scroll of a
     focused element into view, so Tab-ing to the FAQ — 50,000px down —
     became a seconds-long flight over the whole page. When the focused
     element is keyboard-focused (:focus-visible) and off screen, the
     scroll is made instant for that one step; pointer clicks and anchor
     jumps keep their smoothness. Reduced motion already sets
     scroll-behavior:auto in the CSS. */
  document.addEventListener("focusin", function (e) {
    var el = e.target;
    if (!el || !el.getBoundingClientRect) return;
    var visible = false;
    try { visible = el.matches(":focus-visible"); } catch (err) { visible = false; }
    if (!visible) return;
    var r = el.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    if (r.top >= 0 && r.bottom <= vh) return; /* already in view */
    var de = document.documentElement;
    de.style.scrollBehavior = "auto";
    window.setTimeout(function () { de.style.scrollBehavior = ""; }, 150);
  });
})();