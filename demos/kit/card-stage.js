/* =============================================================================
 *  kit/card-stage.js — a live 3D box on a card, and the budget of them
 * =============================================================================
 *  Loaded as a classic script AFTER scene.js. Exposes window.CardStage.
 *
 *  PLUMBING ONLY, so it stays in kit/: a canvas, a Stage, a loop, a visibility
 *  gate, and a destroy that actually gives the WebGL context back. It owns no
 *  lesson state, no chemistry, and no opinion about what is in the box.
 *
 *  Usage:
 *    const box = CardStage.create({ mount, cam:{r:26}, step: dt => sim.step(...) });
 *    box.stop();  box.start();  box.destroy();
 *
 *    const pool = CardStage.pool({ limit: 4 });
 *    pool.acquire('salt', () => CardStage.create({...}));   // evicts the LRU
 *
 *    const tw = CardStage.tweens();     // a component's params, glided
 *    tw.to(from, to, 0.8, v => apply(v), { key:'aperture', ease:'smooth' });
 *    tw.update(dt);                     // from the component's step()
 *
 * ---------------------------------------------------------------------
 *  WHY THIS EXISTS, GIVEN THAT TWO MODULES ALREADY DID IT
 * ---------------------------------------------------------------------
 *  kit/molbox.js and molecule-builder/molecule-builder.js each wrote the same
 *  four things — own canvas, own loop, IntersectionObserver gate, destroy — and
 *  had already drifted: the builder learned that `renderer.dispose()` does not
 *  return the context and added the `WEBGL_lose_context` call, and molbox — then
 *  called inset.js — did not. So a box a page destroyed kept its context for the
 *  life of the tab, while its own header said it was released. Neither is wrong enough to
 *  notice from a page, which is the whole argument for one shell. This is it,
 *  and `water/watersim.js` is what forced it: the one shared module that IS the
 *  physics, and therefore the one with no stage of its own to mount.
 *
 *  WaterSim keeps refusing to grow one. Its `create(THREE, root, opts)` takes an
 *  Object3D precisely so water-lab and capillary/ can drive the same liquid under
 *  two different cameras, and so a card can put water and something else in one
 *  scene. This module is the missing half, not a replacement for that refusal.
 *
 * ---------------------------------------------------------------------
 *  WHAT IS EASY TO GET WRONG, AND THEREFORE WHAT THIS OWNS
 * ---------------------------------------------------------------------
 *
 *  · A SECOND WEBGL CONTEXT IS A REAL RESOURCE, AND A WALL OF CARDS IS THE
 *    CASE THAT BREAKS. Browsers cap contexts around 8-16 and silently drop the
 *    OLDEST past that — the symptom is a canvas going blank, with no error, and
 *    on a map of cards the one that blanks is the one the reader opened first.
 *    So a page that shows many cards does not create many stages: `pool()` holds
 *    a small number live and destroys the least recently acquired. The cap is a
 *    browser fact rather than a page preference, which is why it lives here and
 *    why the default is 4 and not "as many as fit".
 *
 *  · THE CANVAS IS MADE HERE, NOT SUPPLIED. `destroy()` force-loses the
 *    context, and a canvas that has lost one can never be granted another — so
 *    a host that handed the element in could never be given a live box on it
 *    again. Same reason as molecule-builder.js, and it is what makes the pool's
 *    destroy-then-recreate work at all.
 *
 *  · A BOX NOBODY CAN SEE MUST NOT RENDER. An IntersectionObserver drives the
 *    loop, so a card panned off the edge of a map costs nothing and a caller
 *    that forgets to stop it gets the right behaviour anyway. `start()` on a
 *    hidden box is honoured until the observer disagrees — the observer is the
 *    fallback, not the authority.
 *
 *  · A PAUSED BOX MUST NOT BE BLANK. One frame is rendered synchronously at
 *    create, and every `stop()` leaves the last frame on the canvas rather than
 *    clearing it. On a card that matters more than it does in a molbox: a
 *    stopped card is the reader's THUMBNAIL, and the whole reason pausing is
 *    acceptable is that the picture stays.
 *
 *  · `stop()` FREEZES, IT DOES NOT RESET. A sim mid-anything resumes mid-it.
 *    That is deliberate — a card the reader panned past and came back to should
 *    be where they left it — but it means a caller wanting a fresh box asks the
 *    pool for one instead of calling `start()`.
 *
 *  · `dt` IS SECONDS, CLAMPED AT 0.1. kit/motion.js's rule and the same number,
 *    because the two run off the same loop. A tab that was hidden for a minute
 *    otherwise resumes with a single sixty-second step, which in a physics sim
 *    is every molecule leaving the box at once.
 *
 *  · `afterFrame` RUNS AFTER THE RENDER — kit/stagekit.js's name and rule.
 *    Anything pinning DOM to a 3D point belongs there, because before the render
 *    it reads the previous frame's camera. The loop is this module's, so without
 *    the hook a card has nowhere to step a callout at all.
 *
 *  · THE SHAPE IS SETTLED NOW, AND IT WAS NOT WHEN THIS WAS WRITTEN. All three
 *    boxes are on it: `kit/molbox.js`, `molecule-builder/molecule-builder.js`,
 *    and the cards in `tests/cards-cluster.html`, which is the bench and the
 *    worked example. What the two conversions taught, in case a fourth is
 *    coming: the hooks that mattered were `onResize` (the builder's frustum
 *    rule is the opposite of `Stage.resize`'s and has to run after it) and
 *    `afterFrame` (molbox draws its leader there). Neither box needed a new
 *    one. `snapshot()` is what both of them lacked and could not have had while
 *    each owned a private loop.
 * ========================================================================== */
(function (global) {
  'use strict';

  /* ---- one box ---------------------------------------------------------- */

  function create(opts = {}) {
    const mount = opts.mount;
    if (!mount) throw new Error('kit/card-stage.js: needs a `mount` element');
    if (!global.Stage) throw new Error('kit/card-stage.js: load scene.js first');

    // Made here on purpose — see the header. `display:block` because an inline
    // canvas leaves a descender's worth of gap under it, which on a card reads
    // as a misaligned border rather than as a line-height.
    const canvas = document.createElement('canvas');
    // Named by the caller where a stylesheet already selects on it — the
    // bonding builder's `.mb-stage > .mb-canvas` rule predates this module and
    // pages depend on it, so the class comes in rather than the rule moving.
    canvas.className = opts.canvasClass || 'cardstage-canvas';
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    mount.appendChild(canvas);

    /* A DRAG HAS TO REDRAW, BECAUSE A CARD IS USUALLY NOT RUNNING.
       scene.js's orbit and zoom move the camera and call applyCam(), which
       positions it and nothing more: on an ordinary page a rAF loop is
       already drawing every frame, so the move is on screen before anyone
       notices there was a gap. A box with autoplay:false runs no loop, so a
       still card takes the drag, moves the camera, and keeps the last frame
       it drew — pointer state changes, picture does not, and it reads as a
       canvas that ignores the mouse rather than as a missing render.

       onDrag / onZoom are scene.js's own hooks, so this is one draw per
       event and not a loop started for a gesture. A caller's own hooks are
       kept: a page that passes onDrag wants it as well as this, not
       instead. */
    const stageOpts = Object.assign({
      cam: { theta: 0.5, phi: 1.15, r: 26 },
    }, opts.stage || {}, opts.cam ? { cam: opts.cam } : {});
    const also = fn => (...a) => { if (fn) fn(...a); if (!wanted) draw(); };
    stageOpts.onDrag = also(stageOpts.onDrag);
    stageOpts.onZoom = also(stageOpts.onZoom);

    const stage = global.Stage.create(canvas, stageOpts);

    /* ---- the loop ----
     * Gated on visibility, and `visible` is the authority: start() sets the
     * intent, the observer sets whether it may run. */
    let raf = 0, last = 0, wanted = false, visible = true, dead = false;

    /* A ResizeObserver delivers on the rendering steps, and a tab that is
       not compositing (hidden, or a probe pane) never gets them — the
       canvas has a new size and nobody has heard. Checked on every draw as
       well, which is one integer compare per frame. */
    let sizedW = 0, sizedH = 0;
    function sized() {
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (W === sizedW && H === sizedH) return;
      sizedW = W; sizedH = H;
      stage.resize();
      layout();
      if (opts.onResize) opts.onResize();
    }
    function draw() {
      sized();
      if (opts.frame) opts.frame();
      stage.applyCam();
      stage.renderer.render(stage.scene, stage.camera);
      if (opts.afterFrame) opts.afterFrame();
    }

    function tick(now) {
      if (!wanted || !visible || dead) return;
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
      last = now;
      camTw.update(dt);
      if (opts.step) opts.step(dt);
      draw();
    }

    /* One step and one render, by hand. A backgrounded tab pauses rAF, so an
     * automated screenshot otherwise catches whatever frame the loop stopped
     * on — CLAUDE.md's standing browser trap. Drive this instead of trusting a
     * shot. Not part of the loop, and it does not start or stop one. */
    function pump(dt) {
      if (dead) return;
      const d = Math.min(dt === undefined ? 0.016 : dt, 0.1);
      camTw.update(d);
      if (opts.step) opts.step(d);
      draw();
    }

    function start() {
      if (dead) return;
      wanted = true;
      if (raf || !visible) return;
      last = 0;                          // a resumed box must not integrate the gap
      raf = requestAnimationFrame(tick);
    }

    /* A PNG of what the box currently shows, for a card that is about to lose
     * its stage. Renders first and reads in the same turn deliberately: without
     * `preserveDrawingBuffer` the drawing buffer is only guaranteed readable
     * until the compositor takes it, so a toDataURL a frame later comes back
     * blank. The cost of preserving it on every card instead is paid by every
     * frame of every live one, to serve the moment a card stops being live. */
    function snapshot() {
      if (dead) return null;
      draw();
      try { return canvas.toDataURL('image/png'); } catch (e) { return null; }
    }

    function stop() {
      wanted = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      // No clear: the last frame IS the card's thumbnail. See the header.
    }

    // The observer moves `visible` without touching `wanted`, so a card that
    // scrolls back into view resumes only if the page had asked it to run.
    const io = new IntersectionObserver(es => {
      const now = es.some(e => e.isIntersecting);
      if (now === visible) return;
      visible = now;
      if (visible && wanted) { last = 0; raf = requestAnimationFrame(tick); }
      else if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0.01 });
    io.observe(canvas);

    /* THE ROOM A PANEL LEAVES. A lesson shell covers part of the canvas with
       glass, and a scene centred on the canvas is half under it. `viewOffset`
       is a function of the canvas size returning the pixel shift that
       centres the scene in what is left; the projection is offset, the
       canvas is not, so the scene still draws behind the glass. Applied on
       every resize, after Stage's own, and exposed as layout() for a page
       whose panel moved. */
    function layout() {
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (!W || !H) return;
      /* The mount element may carry the offset itself: a lesson shell sets it
         on its stage, so a page that forgets to pass it still gets a scene
         centred beside the panel. */
      const fn = opts.viewOffset || mount.viewOffset;
      const off = fn ? fn(W, H) : null;
      if (off && (off.x || off.y)) stage.camera.setViewOffset(W, H, off.x || 0, off.y || 0, W, H);
      else if (stage.camera.view) stage.camera.clearViewOffset();
      stage.camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(() => {
      sizedW = canvas.clientWidth; sizedH = canvas.clientHeight;   // draw() need not repeat this
      stage.resize();                    // Stage has its own too; this one is ours
      layout();
      if (opts.onResize) opts.onResize();   // AFTER Stage.resize: the builder's frustum rule overwrites it
      if (!raf) draw();                  // a paused box must re-frame, not stretch
    });
    ro.observe(canvas);

    sized();
    // One frame now, so the box is never blank in the gap before rAF runs — and
    // so a card created paused still shows its subject.
    draw();
    if (opts.autoplay !== false) start();

    /* ---- flying the camera ----
       A turntable move, so it interpolates theta/phi/r and not the camera's
       position: a straight line through the middle of the model passes THROUGH
       it, and the student watches the inside of a leaf go by. theta takes the
       short way round, or a 10-degree correction spins 350 the other way.

       Trackball mode makes theta/phi meaningless (scene.js), so a box turned
       that way is left where it is rather than snapped to a pose that no
       longer means anything. */
    const camTw = tweens();
    function flyTo(next, dur = 1.1) {
      if (stage.cam.turn === 'trackball') return;
      const c = stage.cam, f = { theta: c.theta, phi: c.phi, r: c.r };
      const to = Object.assign({}, f, next);
      let d = to.theta - f.theta;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      to.theta = f.theta + d;
      for (const k of ['theta', 'phi', 'r']) {
        camTw.to(f[k], to[k], dur, v => { c[k] = v; stage.applyCam(); if (!raf) draw(); },
          { key: 'fly-' + k, ease: 'inOutCubic' });
      }
    }

    return {
      canvas, stage,
      scene: stage.scene, camera: stage.camera, renderer: stage.renderer,
      root: stage.root, cam: stage.cam, applyCam: stage.applyCam,
      flyTo, start, stop, draw, pump, snapshot, layout,
      get running() { return !!raf; },
      get dead() { return dead; },
      destroy() {
        if (dead) return;
        dead = true;
        stop(); io.disconnect(); ro.disconnect();
        if (opts.onDestroy) opts.onDestroy();
        stage.renderer.dispose();
        // dispose() alone does NOT hand the context back — the header's first
        // trap, and the half kit/molbox.js was missing before it moved here.
        // The browser may have taken the context already, over its own cap on
        // live ones; asking a lost context to lose itself is an INVALID_OPERATION
        // in the console and nothing else, so check before asking.
        const gl = stage.renderer.getContext();
        if (gl && !gl.isContextLost()) {
          const lose = gl.getExtension('WEBGL_lose_context');
          if (lose) lose.loseContext();
        }
        if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
      },
    };
  }

  /* ---- the budget of boxes ----------------------------------------------
   * Least-recently-acquired eviction. `acquire` is also "bring to front": a
   * card the reader keeps returning to is by definition not the one to drop.
   * The pool destroys, it does not stop — a stopped box still holds its
   * context, and the context is the scarce thing this exists to ration.
   *
   * `onEvict(key, box)` fires BEFORE the destroy, with the box still live, so a
   * card can take its own `snapshot()` on the way out. Firing it after would
   * hand back a corpse, and the one thing a caller wants at that moment is the
   * picture — the reason a reader tolerates a card going quiet is that it does
   * not go blank. It fires on EVERY way out — evicted, released, cleared —
   * because the caller's handle is dead in all three and only this says so. */

  function pool(opts = {}) {
    const limit = opts.limit || 4;
    const live = new Map();              // key → box, in acquisition order

    function evict() {
      while (live.size > limit) {
        const [key, box] = live.entries().next().value;
        live.delete(key);
        if (opts.onEvict) opts.onEvict(key, box);
        box.destroy();
      }
    }

    return {
      limit,
      get size() { return live.size; },
      has: key => live.has(key),
      get: key => live.get(key) || null,
      keys: () => Array.from(live.keys()),

      // `build` is called only on a miss. On a hit the key is re-inserted, which
      // is what moves it to the young end of the Map's iteration order.
      acquire(key, build) {
        const hit = live.get(key);
        if (hit) { live.delete(key); live.set(key, hit); return hit; }
        const box = build();
        live.set(key, box);
        evict();
        return box;
      },

      release(key) {
        const box = live.get(key);
        if (!box) return false;
        live.delete(key);
        if (opts.onEvict) opts.onEvict(key, box);
        box.destroy();
        return true;
      },

      // Fires onEvict too, like release: every path out of the pool has to tell
      // the caller, or a card keeps a handle to a destroyed box and quietly
      // stops responding to clicks — it calls start() on a corpse and never
      // asks for a new one. Found exactly that way.
      clear() {
        for (const [key, box] of live) {
          if (opts.onEvict) opts.onEvict(key, box);
          box.destroy();
        }
        live.clear();
      },
    };
  }

  /* ---- the show panel ----
     Chips for everything a component can point at (its anchors) and show or
     hide (its layers), and a legend from its palette. One call on the
     component's handle, so a generated page gets the whole "show me" UI
     without writing a button. Styled here, not in a stylesheet, so there is
     no second file to forget. `only` limits which of the four appear.
     THE STEP CHOOSES, OR THERE ARE NO CHIPS: a component has a dozen anchors
     and a page that lists them all is a menu, not a lesson. A row appears
     only for what the step names (`notes: [...]`, `layers: [...]`); there is
     no default set and no "more" escape hatch, so a page that asks for
     everything gets a clean scene instead. The legend is the exception and
     renders on its own, because a colour nothing explains is worse than a
     chip. Parts not on stage never appear. */
  let panelCss = false;
  function showPanel(container, c, opts = {}) {
    if (!panelCss) {
      panelCss = true;
      const st = document.createElement('style');
      st.textContent = `
.show-panel { display:flex; flex-direction:column; gap:10px; font-size:13px; }
.show-panel .show-hd { font-size:11px; letter-spacing:.12em; text-transform:uppercase; opacity:.65; margin:0 0 4px; }
.show-panel .show-row { display:flex; flex-wrap:wrap; gap:6px; }
.show-panel .show-chip { font:inherit; font-size:13px; padding:5px 11px; border-radius:999px; border:1.5px solid rgba(0,0,0,.18); background:#fff; color:inherit; cursor:pointer; opacity:.75; }
.show-panel .show-chip[aria-pressed=true] { border-color:currentColor; opacity:1; font-weight:600; }
.show-panel .show-legend { display:flex; flex-wrap:wrap; gap:6px 14px; }
.show-panel .show-legend span { display:inline-flex; align-items:center; gap:6px; }
.show-panel .show-legend i { width:10px; height:10px; border-radius:50%; display:inline-block; }`;
      document.head.appendChild(st);
    }
    const want = opts.only || ['notes', 'zoom', 'layers', 'legend'];
    const el = document.createElement('div');
    el.className = 'show-panel';
    const group = (hd, items, isOn, toggle) => {
      if (!items.length) return null;
      const h = document.createElement('div'); h.className = 'show-hd'; h.textContent = hd; el.appendChild(h);
      const row = document.createElement('div'); row.className = 'show-row'; el.appendChild(row);
      for (const it of items) row.appendChild(chip(it, isOn, toggle));
      return row;
    };
    const pick = (all, names) => (!names || !names.length ? []
      : all.filter(it => it.present !== false && names.includes(it.name)));
    const chip = (it, isOn, toggle) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'show-chip'; b.textContent = it.label || it.text || it.name;
      b.setAttribute('aria-pressed', String(!!isOn(it)));
      b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; toggle(it, on); b.setAttribute('aria-pressed', String(on)); });
      return b;
    };
    if (want.includes('notes') && c.anchors) {
      const open = new Set();
      /* POINTING AT A THING IS NOT GOING TO IT. A chip that labels and flies
         at once takes the camera away from whatever the student was looking
         at, and after two of them they have no idea where they are; `zoom`
         below is the chip for going somewhere. The one exception is a part
         with a declared VIEW — a stoma on the underside — where the label
         would otherwise sit on a surface the student sees the back of, and
         a component declares those for the few parts that need it. */
      const toggle = (it, on) => {
        if (on) {
          open.add(it.name); c.note(it.name);
          if (c.lookAt && c.views && c.views()[it.name]) c.lookAt(it.name);
        } else { open.delete(it.name); c.notes([...open]); }
      };
      group(opts.notesLabel || 'point at', pick(c.anchors(), opts.notes), () => false, toggle);
    }
    /* Going somewhere, on its own row. Not a toggle: a flight is a thing that
       happens, so the pressed chip only says where the camera went last, and
       pressing it again comes back. */
    if (want.includes('zoom') && c.lookAt && c.anchors) {
      let at = null;
      const row = group(opts.zoomLabel || 'zoom to', pick(c.anchors(), opts.zoom), it => it.name === at, (it, on) => {
        if (on) { at = it.name; c.lookAt(it.name); }
        else { at = null; if (c.home) c.home(); }
        if (row) for (const b of row.children) if (b.textContent !== (it.label || it.text || it.name)) b.setAttribute('aria-pressed', 'false');
      });
    }
    if (want.includes('layers') && c.layers) {
      const toggle = (it, on) => c.show(it.name, on);
      group(opts.layersLabel || 'show', pick(c.layers(), opts.layers), it => it.on, toggle);
    }
    if (want.includes('legend') && c.palette) {
      const h = document.createElement('div'); h.className = 'show-hd'; h.textContent = opts.legendLabel || 'legend'; el.appendChild(h);
      const lg = document.createElement('div'); lg.className = 'show-legend'; el.appendChild(lg);
      /* THE LEGEND IS BUILT ONCE AND THE SCENE IS NOT. A page that populates
         after mount — a bench switching environment, a step that stages its
         second protein — had a legend from the empty stage for the rest of
         its life. Rebuilt only when the NAMES change, so a component whose
         palette is fixed pays one string compare per frame and no DOM. */
      let sig = null;
      const paint = () => {
        const list = c.palette(), next = list.map(p => p.name + p.color).join('|');
        if (next === sig) return;
        sig = next; lg.innerHTML = '';
        for (const p of list) { const s = document.createElement('span'); s.innerHTML = `<i style="background:${p.color}"></i>${p.name}`; lg.appendChild(s); }
      };
      paint();
      if (c.on) c.on('frame', paint);
    }
    container.appendChild(el);
    return el;
  }


  /* ---- scalar tweens ----
     A component's own params glide: set({aperture}) is a move, not a jump,
     because a stoma that teleports shut teaches nothing about closing. Every
     component already requires this file, so the helper lives here rather than
     costing a generated page a script tag it can forget.

     THE SPLIT WITH kit/motion.js, which is the other tweener in the repo and
     stays the one for a PAGE: motion.js sequences beats, seeks, and rides two
     clocks so a beat that advances lesson state fires in a hidden tab. None of
     that is a component's problem — a scalar param owes a background tab
     nothing, so this is the render loop and arithmetic. The easing NAMES are
     motion.js's, so the same word means the same curve in both.

     Keyed: a second set() of the same param replaces the tween in flight
     rather than racing it, which is what a student dragging past a step's own
     animation does. */
  const EASE = {
    linear:     t => t,
    smooth:     t => t * t * (3 - 2 * t),
    outCubic:   t => 1 - Math.pow(1 - t, 3),
    inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    outBack:    t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  };

  function tweens() {
    let list = [];
    return {
      /* dur 0 (or no dur) applies the target now: the snap path, so a caller
         that is following a drag does not need a second code path. */
      to(from, to, dur, onUpdate, { ease = 'smooth', key = null, onDone = null } = {}) {
        if (key) list = list.filter(t => t.key !== key);
        if (!(dur > 0) || from === to) { onUpdate(to); if (onDone) onDone(); return null; }
        const tw = { from, to, dur, t: 0, onUpdate, key, onDone, done: false,
                     ease: typeof ease === 'function' ? ease : (EASE[ease] || EASE.smooth) };
        list.push(tw);
        onUpdate(from);
        return tw;
      },
      /* dt CLAMPED, like motion.js: an alt-tab of 40s otherwise arrives as one
         40-second frame and every tween completes inside it. */
      update(dt) {
        if (!list.length) return false;
        const d = Math.min(dt == null ? 1 / 60 : dt, 0.1);
        for (const tw of list) {
          tw.t += d;
          const k = tw.t / tw.dur;
          const u = k < 0 ? 0 : k > 1 ? 1 : k;
          tw.onUpdate(tw.from + (tw.to - tw.from) * tw.ease(u));
          if (u >= 1) { tw.done = true; if (tw.onDone) tw.onDone(); }
        }
        list = list.filter(t => !t.done);
        return true;
      },
      cancel(key) { list = key == null ? [] : list.filter(t => t.key !== key); },
      get busy() { return list.length > 0; },
    };
  }

  /* ---- firing a component's listeners -------------------------------------
   *  ONE BAD SUBSCRIBER MUST NOT TAKE THE SCENE DOWN. Every component keeps
   *  its own `listeners` table and its own `on()`, and the two-line emit they
   *  all shared called each function straight: a page's `on('frame')` handler
   *  that threw did it inside the render loop, so the loop stopped and the
   *  stage went blank. A generated page did exactly that with a typo, and the
   *  source checks passed — nothing on the page said why it was empty.
   *
   *  So: each listener runs in its own try, and one that throws is REPORTED
   *  ONCE and dropped. Dropped rather than kept, because `frame` fires sixty
   *  times a second and a throw a frame is a flood, not a diagnosis; the
   *  readout it was painting stops updating, which is visibly broken and
   *  honest, while the science beside it keeps running. The error is rethrown
   *  out of band so `window.onerror` still sees it: that is what carries it to
   *  the console, and in the builder to the relay and the next model turn.
   *
   *  `list` is the component's own array and is mutated in place, so the
   *  component's `on()` and its unsubscriber keep working untouched. */
  function fire(list, args, label) {
    if (!list || !list.length) return;
    for (const fn of list.slice()) {
      try { fn(...args); }
      catch (err) {
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
        console.error(`${label || 'listener'} threw and was dropped; the scene keeps running.`, err);
        setTimeout(() => { throw err; });
      }
    }
  }

  /* ---- a scene in a box ---------------------------------------------------
   * The scene contract is lab/scene-level.js's header: create(THREE, root,
   * camera, opts) → set · step · state · on · anchors · library · pick ·
   * views. This is its card host, and the mount a component would otherwise
   * write by hand:
   *
   *   const c = CardStage.mountScene(el, X, params, { text, cam, stage });
   *   c.set({...}); c.lookAt('work'); c.note('white'); c.destroy();
   *
   * X is the scene module or global (anything with create; camera and views
   * are read off it too). Stage's camera-borne lamps light it: a scene adds
   * none of its own. A view given as { pos, target } becomes a turntable
   * pose about that target, so flyTo still swings round the model. */
  function mountScene(el, X, params = {}, opts = {}) {
    let s = null, nb = null;
    const camSpec = X.camera || {};
    const box = create({
      mount: el,
      cam: opts.cam,
      stage: Object.assign({}, camSpec.minDist ? { rMin: camSpec.minDist, rMax: camSpec.maxDist } : {}, opts.stage || {}),
      step: dt => { if (s) s.step(dt); },
      afterFrame: () => { if (nb) nb.step(); },
      viewOffset: params.viewOffset,
    });
    if (camSpec.fov) { box.camera.fov = camSpec.fov; box.camera.near = camSpec.near || box.camera.near; box.camera.far = camSpec.far || box.camera.far; box.camera.updateProjectionMatrix(); }
    s = X.create(global.THREE, box.root, box.camera, Object.assign({}, opts, { params: Object.assign({}, X.DEFAULTS || {}, params) }));

    const views = s.views || X.views || {};
    const arr = v => (v && v.isVector3 ? [v.x, v.y, v.z] : v);
    function pose(name) {
      const v = views[name];
      if (!v) return null;
      const t = arr(v.target) || [0, 0, 0];
      if (!v.pos) return { target: t, theta: v.theta, phi: v.phi, r: v.r };
      const p = arr(v.pos), d = [p[0] - t[0], p[1] - t[1], p[2] - t[2]], r = Math.hypot(...d);
      return { target: t, theta: Math.atan2(d[0], d[2]), phi: Math.acos(d[1] / r), r };
    }
    function lookAt(name, dur) {
      const p = pose(name);
      if (!p) return;
      box.cam.target.set(...p.target);
      if (dur === 0) { Object.assign(box.cam, { theta: p.theta, phi: p.phi, r: p.r }); box.applyCam(); if (!box.running) box.draw(); }
      else box.flyTo({ theta: p.theta, phi: p.phi, r: p.r }, dur);
    }
    if (!opts.cam && s.view) lookAt(s.view, 0);

    /* Notebook reads text and card as fields; the library may hold functions, read when shown */
    const lib = {};
    const val = x => (typeof x === 'function' ? x() : x);
    for (const k of Object.keys(s.library || {})) {
      const e = s.library[k];
      lib[k] = { get text() { return val(e.text) || val(e.title); }, get card() { return val(e.card); }, offset: e.offset };
    }
    if (global.Notebook && s.anchors) nb = global.Notebook.create({ box, anchors: s.anchors, facings: s.facings, library: lib });
    box.pump();

    return {
      sim: s, box,
      set(next, o) { s.set(next, o); if (!box.running) box.pump(0); return this; },
      state: () => s.state(),
      on: (ev, fn) => s.on(ev, fn),
      views: () => views,
      lookAt(name, dur) { lookAt(name, dur); return this; },
      cue: () => (s.cue ? s.cue() : null),
      note: (n, o) => nb && nb.note(n, o), notes: n => nb && nb.notes(n), clearNotes: () => nb && nb.clear(),
      anchors: () => (nb ? nb.list() : []),
      start: box.start, stop: box.stop, pump: box.pump,
      destroy() { if (s.destroy) s.destroy(); box.destroy(); },
    };
  }

  global.CardStage = { showPanel, create, pool, tweens, EASE, fire, mountScene };
})(typeof globalThis !== 'undefined' ? globalThis : this);
