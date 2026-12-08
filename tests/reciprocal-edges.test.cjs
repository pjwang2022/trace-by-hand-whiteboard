const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('src/canvas_src.html', 'utf8');

// Exercise the actual renderer with measured node bounds, without a browser dependency.
function fixture(round, dx, dy) {
  const edges = { innerHTML: '', querySelectorAll: () => [] };
  const labels = { querySelector: () => null, querySelectorAll: () => [] };
  const boxes = { a: { cx: 100, cy: 100, w: 60, h: 60, round },
    b: { cx: 100 + dx, cy: 100 + dy, w: 80, h: 50, round } };
  const context = vm.createContext({ B: { edges: [] }, selEdge: null,
    document: {}, $: id => id === 'edges' ? edges : labels, box: id => boxes[id] });
  vm.runInContext(source.slice(source.indexOf('function trim('), source.indexOf('function addEdge(')), context);
  const forward = { id: 'ab', from: 'a', to: 'b', dir: true };
  const reverse = { id: 'ba', from: 'b', to: 'a', dir: true };
  context.B.edges = [forward];
  context.renderEdges();
  const straight = edges.innerHTML;
  assert.match(straight, / L/);
  context.B.edges.push(reverse);
  context.renderEdges();
  const paths = [...edges.innerHTML.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  assert.equal(paths.length, 4);
  assert.equal(paths[0], paths[1], 'hit target follows the visible curve');
  assert.equal(paths[2], paths[3]);
  assert.ok(paths.every(p => p.includes(' Q') && !/NaN|Infinity/.test(p)));
  const cross = e => dx * (e._my - 100) - dy * (e._mx - 100);
  assert.ok(cross(forward) > 0 && cross(reverse) < 0, 'midpoints lie on opposite sides');
  for (const [i, edge] of [forward, reverse].entries()) {
    const [px, py, cx, cy, qx, qy] = paths[i * 2].match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number);
    assert.equal(edge._mx, (px + 2 * cx + qx) / 4);
    assert.equal(edge._my, (py + 2 * cy + qy) / 4);
  }
  context.B.edges.pop();
  context.renderEdges();
  assert.equal(edges.innerHTML, straight, 'removing the reverse edge restores the straight path');
}
for (const round of [true, false]) {
  for (const [dx, dy] of [[280, 0], [0, 280], [220, 160], [-220, -160], [90, 0]]) {
    test(`${round ? 'round' : 'rectangular'} nodes, offset ${dx},${dy}`, () => fixture(round, dx, dy));
  }
}
