// The play script for qa/gate.mjs: it plays with real pointer input only and reads positions from window.__sparkleTest.
// Contract: export async function play({ page, shot, reload, assert, tap, drag, viewport, browser })
//   -> { solved: n >= 2, continued: true, reset: true }
export async function play({ page, shot, reload, assert, tap, drag }) {
  const state = () => page.evaluate(() => window.__sparkleTest.state());
  const sleep = (ms) => page.waitForTimeout(ms);
  const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  async function until(test, ms, label) {
    const end = Date.now() + ms;
    let s = await state();
    while (!test(s)) {
      if (Date.now() > end) throw new Error(`timed out waiting for ${label}; scene=${s.scene} puzzle=${s.puzzle} line="${s.line}"`);
      await sleep(100);
      s = await state();
    }
    return s;
  }
  // press a named button; taps that a hush or a lock swallowed are tried again
  async function press(name, test, label, ms = 1500) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const s = await until((q) => q.buttons[name], 8000, `button ${name}`);
      const c = centre(s.buttons[name]);
      await tap(c.x, c.y);
      try { return await until(test, ms, label); } catch { /* tap again */ }
    }
    throw new Error(`button ${name} never ${label}`);
  }

  await page.waitForFunction(() => window.__sparkleTest, null, { timeout: 15000 });
  let s = await state();
  assert(s.scene === 'title', `starts on the title, got ${s.scene}`);
  assert(s.buttons.begin, 'the title offers Begin');
  await shot('title');

  s = await press('begin', (q) => q.scene === 'prologue' || q.scene === 'play', 'opened the story', 2500);
  if (s.scene === 'prologue') {
    await sleep(500);
    await shot('prologue');
    s = await press('skip', (q) => q.scene === 'play', 'skipped to the first puzzle', 3000);
  }
  s = await until((q) => q.scene === 'play' && q.puzzle === 'first-drop' && !q.signUp, 12000, 'the first puzzle without its sign');
  await shot('play');

  async function solve() {
    let q = await state();
    const steps = q.solution;
    assert(steps.length > 0, 'the puzzle has a stored solution to follow');
    for (const stp of steps) {
      q = await state();
      const before = q.placed.length;
      for (let tries = 0; tries < 4 && q.placed.length === before; tries += 1) {
        const tile = q.tray.find((t) => t.kind === stp.kind);
        assert(tile && tile.rect, `a basket tile for ${stp.kind}`);
        const f = centre(tile.rect);
        await drag(f.x, f.y, stp.to.x, stp.to.y);
        await sleep(250);
        q = await state();
      }
      assert(q.placed.length === before + 1, `${stp.kind} was placed`);
      const taps = Math.abs(stp.turns);
      for (let i = 0; i < taps; i += 1) {
        q = await state();
        const r = stp.turns > 0 ? q.panel?.turnRight : q.panel?.turnLeft;
        assert(r, 'the piece panel shows its turn buttons');
        const c = centre(r);
        await tap(c.x, c.y);
        await sleep(180);
      }
      if (stp.swap) {
        q = await state();
        assert(q.panel?.swap, 'the panel offers Swap');
        const c = centre(q.panel.swap);
        await tap(c.x, c.y);
        await sleep(250);
      }
      q = await state();
      await tap(q.safe.x, q.safe.y);
      await sleep(200);
    }
    q = await state();
    for (let tries = 0; tries < 4; tries += 1) {
      const c = centre(q.buttons.letFall);
      await tap(c.x, c.y);
      await sleep(500);
      q = await state();
      if (q.running || q.solved) break;
    }
    const end = Date.now() + 25000;
    for (;;) {
      q = await state();
      if (q.solved) break;
      if (q.settled && !q.solved && Date.now() > end - 22000) throw new Error(`the stored solution of ${q.puzzle} did not bloom`);
      if (Date.now() > end) throw new Error('timed out waiting for a bloom');
      await sleep(250);
    }
    return until((x) => x.scene === 'success' && x.buttons.next, 8000, 'the success scene');
  }

  await solve();
  await shot('bloom');
  let solved = 1;
  s = await press('next', (q) => q.scene === 'play' && q.puzzle === 'over-the-root', 'opened puzzle 2', 3000);
  s = await until((q) => !q.signUp, 8000, 'puzzle 2 ready');
  await solve();
  solved += 1;
  await shot('bloom2');
  s = await press('next', (q) => q.scene === 'play' && q.puzzle === 'both-sides', 'opened puzzle 3', 3000);
  s = await until((q) => !q.signUp, 8000, 'puzzle 3 ready');
  // place only the first piece, then reload in the middle of the puzzle
  {
    const stp = s.solution[0];
    const tile = s.tray.find((t) => t.kind === stp.kind);
    const f = centre(tile.rect);
    for (let tries = 0; tries < 4; tries += 1) {
      await drag(f.x, f.y, stp.to.x, stp.to.y);
      await sleep(300);
      if ((await state()).placed.length === 1) break;
    }
    assert((await state()).placed.length === 1, 'one piece placed in puzzle 3');
    await page.waitForFunction(() => (localStorage.getItem('sparkle-marble-run') || '').includes('"both-sides":[{'), null, { timeout: 4000 });
  }
  await reload();
  s = await until((q) => q.scene === 'title', 10000, 'the title after reload');
  assert(s.buttons.continue, 'the title offers Continue after a reload');
  assert(s.buttons.newGame, 'the title offers New game');
  await shot('title-saved');
  s = await press('continue', (q) => q.scene === 'play' && q.puzzle === 'both-sides', 'continued', 3000);
  assert(s.placed.length === 1, `the piece was restored, found ${s.placed.length}`);
  await sleep(900);
  await shot('continued');
  const continued = true;

  await reload();
  await until((q) => q.scene === 'title', 10000, 'the title');
  s = await press('newGame', (q) => q.scene === 'confirm', 'asked to confirm', 3000);
  await sleep(900);
  await shot('confirm');
  s = await press('startOver', (q) => q.scene === 'title' && q.buttons.begin, 'started over', 3000);
  assert(s.woken.length === 0, 'nothing is woken after Start over');
  assert(s.buttons.begin, 'Begin is back');
  const reset = true;
  return { solved, continued, reset };
}
