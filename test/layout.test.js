import assert from 'node:assert/strict';
import test from 'node:test';
import { IPAD_VIEWS, PHONE_VIEWS, controls, layoutFor, overlaps, px, unpx } from '../src/games/marble-run/layout.js';

const INSETS = [{ top: 0, right: 0, bottom: 0, left: 0 }, { top: 24, right: 0, bottom: 20, left: 0 }, { top: 0, right: 44, bottom: 21, left: 44 }];

test('the board is inside the viewport, big enough, and every control is finger sized and apart', () => {
  for (const [w, h] of [...IPAD_VIEWS, ...PHONE_VIEWS]) {
    const phone = Math.min(w, h) < 600;
    for (const ins of INSETS) {
      if (h >= w && ins.left) continue; // side insets only exist in landscape
      for (const free of [false, true]) {
        const L = layoutFor(w, h, ins, { tiles: free ? 9 : 3, free });
        const name = `${w}x${h} ${JSON.stringify(ins)} ${free ? 'free' : 'puzzle'}`;
        const b = L.board;
        assert.ok(b.x >= ins.left - 0.5 && b.y >= ins.top - 0.5 && b.x + b.w <= w - ins.right + 0.5 && b.y + b.h <= h - ins.bottom + 0.5, `${name} board inside: ${JSON.stringify(b)}`);
        assert.ok(b.u >= (phone ? (free ? 29 : 33) : ins.left > 30 ? 54 : 60), `${name} scale ${b.u}`);
        const cs = controls(L);
        if (free) { L.slots.forEach((r, i) => cs.push([`slot${i}`, r])); cs.push(['clear', L.clear]); }
        for (const [k, r] of cs) {
          assert.ok(r.x >= ins.left - 0.5 && r.y >= ins.top - 0.5 && r.x + r.w <= w - ins.right + 0.5 && r.y + r.h <= h - ins.bottom + 0.5, `${name} ${k} on screen ${JSON.stringify(r)}`);
          assert.ok(r.w >= 64 && r.h >= 64, `${name} ${k} size ${r.w}x${r.h}`);
        }
        for (const k of ['home', 'hint', 'undo', 'fall']) assert.ok(L[k].w >= (phone ? 64 : 84), `${name} ${k} main action size`);
        for (let i = 0; i < cs.length; i += 1) for (let j = i + 1; j < cs.length; j += 1) {
          if (free && /^(turn|swap|pick)/.test(cs[i][0] + cs[j][0]) === false && false) continue;
          assert.ok(!overlaps(cs[i][1], cs[j][1]), `${name} ${cs[i][0]} overlaps ${cs[j][0]}`);
        }
        assert.ok(!overlaps(L.speech, L.home) && !overlaps(L.speech, L.hint) && !overlaps(L.speech, L.undo), `${name} speech clear of buttons`);
      }
    }
  }
});

test('Home is in the same corner in every orientation, and the speech leaf stays off the board', () => {
  for (const [w, h] of IPAD_VIEWS) {
    const L = layoutFor(w, h);
    assert.ok(L.home.x < 60 && L.home.y < 24, `${w}x${h}`);
    assert.ok(!overlaps(L.speech, L.board), `${w}x${h} speech vs board`);
  }
});

test('1024x768 matches the spec numbers and px/unpx are inverses', () => {
  const L = layoutFor(1024, 768);
  assert.equal(Math.round(L.board.w), 728); // 11 per cent wider than the first build's 656
  assert.equal(Math.round(L.board.h), 582);
  assert.ok(L.board.y + L.board.h < 768 * 0.88, 'the soil band under the board is at least 12 per cent of the height');
  const p = px(L, 3.5, 2);
  const q = unpx(L, p.x, p.y);
  assert.ok(Math.abs(q.x - 3.5) < 1e-9 && Math.abs(q.y - 2) < 1e-9);
  assert.equal(Math.round(layoutFor(768, 1024).board.w), 740);
});
