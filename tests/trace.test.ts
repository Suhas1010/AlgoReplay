import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons, makeTrace, generateInput, type LessonMode } from '../src/engine.js';
import { traceCpp } from '../src/cpp.js';
import { cppExample } from '../src/example.js';

const target = (mode: 'bfs' | 'dfs', input: string) => {
  const frame = makeTrace(mode, input).at(-1)!;
  return frame.visited!.map(id => frame.nodes![id].value);
};

test('BFS and DFS produce different orders on the same tree', () => {
  const example = lessons.bfs.example;
  assert.deepEqual(target('bfs', example), [8, 4, 12, 2, 6, 10, 14]);
  assert.deepEqual(target('dfs', example), [8, 4, 2, 6, 12, 10, 14]);
  assert.deepEqual(target('bfs', '1,null,2,3'), [1, 2, 3]);
  assert.deepEqual(target('dfs', '1,2,2'), [1, 2, 2]);
  assert.deepEqual(target('bfs', 'null'), []);
  assert.throws(() => makeTrace('dfs', '1,null,null,2'), /parent/);
});

test('Stack and queue handle repeated values and empty removals', () => {
  const stack = makeTrace('stack', 'pop,push -2,push -2,push 8,top,pop');
  assert.equal(stack[2].title, 'The stack is empty');
  assert.equal(stack.find(frame => frame.title.startsWith('Removed'))?.title, 'Removed 8');
  assert.deepEqual(stack.at(-1)?.items?.map(item => item.value), [-2, -2]);
  const queue = makeTrace('queue', 'enqueue 1,push 2,front,dequeue');
  assert.equal(queue.find(frame => frame.title.startsWith('Removed'))?.title, 'Removed 1');
  assert.deepEqual(queue.at(-1)?.items?.map(item => item.value), [2]);
  assert.throws(() => makeTrace('stack', 'push 1000'), /999/);
});

test('BST branches correctly and snapshots keep earlier states', () => {
  const frames = makeTrace('bst', '4,2,6,4,3');
  assert.deepEqual(frames[0].nodes, []);
  assert.equal(frames.find(frame => frame.title === 'Inserted 4')?.nodes?.[0].left, null);
  assert.equal(frames.find(frame => frame.title === 'Skip duplicate 4')?.nodes?.length, 3);
  const tree = frames.at(-1)?.nodes;
  assert.deepEqual(tree?.map(node => [node.value, node.left, node.right]), [
    [4, 1, 2], [2, null, 3], [6, null, null], [3, null, null],
  ]);
});

test('Generated examples parse in all guided lessons', () => {
  for (const mode of Object.keys(lessons) as LessonMode[]) {
    for (const sample of [0.01, 0.3, 0.6, 0.99]) {
      const frames = makeTrace(mode, generateInput(mode, () => sample));
      assert.ok(frames.length > 1);
      assert.ok(frames.every(frame => frame.line < lessons[mode].code.length));
    }
  }
});

test('C++ trace loads array values, reads stdin, and prints the result', () => {
  const result = traceCpp(cppExample, '7');
  assert.equal(result.error, undefined);
  assert.equal(result.frames.at(-1)?.output.trim(), '3');
  assert.ok(result.frames.some(frame => frame.variables.some(variable => variable.name === 'values' && variable.value === '[4,9,2,7,3]')));
  assert.ok(result.frames.some(frame => frame.variables.some(variable => variable.name === 'found' && variable.value === '-1')));
  assert.ok(traceCpp('int main() { this is invalid; }', '').error);
  assert.match(traceCpp('int main() { while (true) {} }', '').error ?? '', /trace limit/);
});
