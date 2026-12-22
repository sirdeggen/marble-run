import assert from 'node:assert/strict';
import test from 'node:test';
import { CAST } from '../src/cast.js';
import { FEATURED, PALETTE, bead, block, featuredCast, peg, portrait, tray } from '../src/kit/wood.js';

test('the palette matches the wooden shelf', () => {
  assert.equal(PALETTE.paper, '#F5EFE4');
  assert.equal(PALETTE.birch, '#E6D5B8');
  assert.equal(PALETTE.oak, '#C9A77C');
  assert.equal(PALETTE.walnut, '#5E4632');
  assert.equal(PALETTE.sage, '#9DB08F');
  assert.equal(PALETTE.clay, '#C98A6A');
  assert.equal(PALETTE.sky, '#93AAB7');
  assert.equal(PALETTE.ochre, '#D4A857');
  assert.equal(PALETTE.skin, '#F2D0B1');
});

test('the recurring cast are painted peg dolls with grain and a soft shadow', () => {
  assert.deepEqual(FEATURED, ['audrey', 'mia', 'daddy', 'mommy', 'luke']);
  const dolls = featuredCast();
  assert.deepEqual(dolls.map((doll) => doll.name), ['Audrey', 'Mia', 'Daddy', 'Mommy', 'Luke']);
  const audrey = portrait('audrey', { id: 'gate-audrey' });
  assert.match(audrey, /Audrey/);
  assert.match(audrey, new RegExp(CAST.audrey.hair));
  assert.match(audrey, /feGaussianBlur/);
  assert.match(audrey, /grain/);
  assert.match(audrey, /gate-audrey-shadow/);
  assert.doesNotMatch(audrey, /<script/i);
  assert.doesNotMatch(audrey, /https?:\/\/(?!www\.w3\.org)/);
  for (const id of Object.keys(CAST)) {
    const svg = portrait(id, { id: `doll-${id}` });
    assert.match(svg, new RegExp(CAST[id].hair.replace('#', '')));
    assert.match(svg, /<title>/);
  }
  const mia = portrait('mia', { id: 'other-mia' });
  assert.match(mia, /other-mia-shadow/);
  assert.doesNotMatch(mia, /gate-audrey/);
});

test('blocks, beads, pegs, and trays are rounded and textured', () => {
  for (const svg of [block(), bead(), peg(), tray()]) {
    assert.match(svg, /<svg/);
    assert.match(svg, /feGaussianBlur/);
    assert.match(svg, /grain/);
    assert.match(svg, /rx=|r=/);
    assert.doesNotMatch(svg, /<script/i);
  }
});
