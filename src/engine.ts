export type LessonMode = 'bfs' | 'dfs' | 'stack' | 'queue' | 'bst';

export interface TreeNode {
  value: number;
  parent: number | null;
  depth: number;
  left: number | null;
  right: number | null;
}

export interface TraceFrame {
  line: number;
  title: string;
  detail: string;
  active?: number | null;
  items?: { value: number; id: number }[];
  pending?: string | null;
  nodes?: TreeNode[];
  frontier?: number[];
  visited?: number[];
  value?: number | null;
}

type Operation = { kind: 'push'; value: number; id: number } | { kind: 'pop' | 'read' };
export class TraceInputError extends Error {}

export const lessons = {
  bfs: {
    label: 'Breadth-first search',
    kind: 'TREE TRAVERSAL',
    short: 'BFS',
    summary: 'Visit a binary tree one level at a time using a queue.',
    inputLabel: 'Tree values in level order',
    hint: 'Use commas and null for missing children. Up to 15 nodes across 5 levels.',
    example: '8, 4, 12, 2, 6, 10, 14',
    idea: 'The queue takes nodes out in the order they went in. All nodes on the current level get their turn before any of their children.',
    question: 'Predict the next node visited after 4. Check the front of the queue.',
    code: [
      'vector<int> bfs(Node* root) {',
      '    vector<int> order;',
      '    queue<Node*> q;',
      '    if (root) q.push(root);',
      '    while (!q.empty()) {',
      '        Node* node = q.front(); q.pop();',
      '        order.push_back(node->value);',
      '        if (node->left) q.push(node->left);',
      '        if (node->right) q.push(node->right);',
      '    }',
      '    return order;',
      '}',
    ],
  },
  dfs: {
    label: 'Depth-first search',
    kind: 'TREE TRAVERSAL',
    short: 'DFS',
    summary: 'Follow a branch before backtracking. This trace uses an explicit stack and preorder.',
    inputLabel: 'Tree values in level order',
    hint: 'Use commas and null for missing children. Up to 15 nodes across 5 levels.',
    example: '8, 4, 12, 2, 6, 10, 14',
    idea: 'The stack takes out the newest node first. Push right before left so that left sits on top and gets visited next.',
    question: 'Trace the same tree with BFS. Where do the two visit orders first differ?',
    code: [
      'vector<int> dfs(Node* root) {',
      '    vector<int> order;',
      '    stack<Node*> st;',
      '    if (root) st.push(root);',
      '    while (!st.empty()) {',
      '        Node* node = st.top(); st.pop();',
      '        order.push_back(node->value);',
      '        if (node->right) st.push(node->right);',
      '        if (node->left) st.push(node->left);',
      '    }',
      '    return order;',
      '}',
    ],
  },
  stack: {
    label: 'Stack',
    kind: 'DATA STRUCTURE',
    short: 'Stack',
    summary: 'Push and pop at the same end. The last item in is the first item out.',
    inputLabel: 'Stack operations',
    hint: 'Use up to 14 comma-separated operations with push N, pop, or top.',
    example: 'push 8, push 4, top, pop, push 6, pop',
    idea: 'Every push lands at the top. If you need to reach an earlier item, you have to remove the items added after it first.',
    question: 'Add another pop to the example. Which value will come out?',
    code: [
      'stack<int> st;',
      'for (auto op : operations) {',
      '    if (op.name == "push") {',
      '        st.push(op.value);',
      '    } else if (!st.empty()) {',
      '        if (op.name == "pop") st.pop();',
      '        else show(st.top());',
      '    }',
      '}',
    ],
  },
  queue: {
    label: 'Queue',
    kind: 'DATA STRUCTURE',
    short: 'Queue',
    summary: 'Push at the back and pop from the front. The first item in is the first item out.',
    inputLabel: 'Queue operations',
    hint: 'Use up to 14 comma-separated operations with push N, pop, or front.',
    example: 'push 8, push 4, front, pop, push 6, pop',
    idea: 'Items wait in arrival order. New items go behind everything already waiting, which is why a queue works for level-by-level BFS.',
    question: 'Run the same pushes and pops in Stack and Queue. Compare the first item removed.',
    code: [
      'queue<int> q;',
      'for (auto op : operations) {',
      '    if (op.name == "push") {',
      '        q.push(op.value);',
      '    } else if (!q.empty()) {',
      '        if (op.name == "pop") q.pop();',
      '        else show(q.front());',
      '    }',
      '}',
    ],
  },
  bst: {
    label: 'Binary search tree',
    kind: 'DATA STRUCTURE',
    short: 'BST',
    summary: 'Insert values by comparing them with nodes along one path from the root.',
    inputLabel: 'Values in insertion order',
    hint: 'Enter up to 7 comma-separated integers. Repeated values are skipped.',
    example: '8, 4, 12, 2, 6, 10, 14',
    idea: 'Smaller values go into the left subtree and larger values go into the right subtree. At each comparison, you can rule out an entire subtree.',
    question: 'Try inserting 2, 4, 6, 8. What shape does the tree take when the input is sorted?',
    code: [
      'Node* root = nullptr;',
      'for (int value : values) {',
      '    Node** link = &root;',
      '    while (*link) {',
      '        Node* node = *link;',
      '        if (value == node->value) break;',
      '        if (value < node->value) link = &node->left;',
      '        else link = &node->right;',
      '    }',
      '    if (!*link) *link = new Node(value);',
      '}',
    ],
  },
};

function tokens(input: string) {
  return input.trim() ? input.split(',').map(token => token.trim()) : [];
}

function integer(token: string) {
  if (!/^[+-]?\d+$/.test(token) || Math.abs(Number(token)) > 999) {
    throw new TraceInputError('Use whole numbers from −999 to 999.');
  }
  return Number(token) || 0;
}

function node(value: number, parent: number | null = null, depth = 0): TreeNode {
  return { value, parent, depth, left: null, right: null };
}

function parseTree(input: string) {
  const values = tokens(input).map(token => token.toLowerCase() === 'null' ? null : integer(token));
  while (values.length && values.at(-1) === null) values.pop();
  if (!values.length) return [];
  if (values[0] === null) throw new TraceInputError('A nonempty tree needs a root value.');
  if (values.filter(value => value !== null).length > 15) throw new TraceInputError('Use at most 15 tree nodes.');

  const nodes = [node(values[0])];
  let position = 1;
  for (let parent = 0; parent < nodes.length && position < values.length; parent++) {
    for (const side of ['left', 'right'] as const) {
      if (position === values.length) break;
      const value = values[position++];
      if (value === null) continue;
      const depth = nodes[parent].depth + 1;
      if (depth >= 5) throw new TraceInputError('Keep the tree within 5 levels.');
      nodes[parent][side] = nodes.length;
      nodes.push(node(value, parent, depth));
    }
  }
  if (position < values.length) throw new TraceInputError('Every child needs an existing parent. Check the null entries.');
  return nodes;
}

function parseOperations(mode: LessonMode, input: string): Operation[] {
  const items = tokens(input);
  if (items.length > 14) throw new TraceInputError('Use at most 14 operations.');
  const read = mode === 'stack' ? 'top' : 'front';
  return items.map((item, index) => {
    const lower = item.toLowerCase();
    const push = lower.match(mode === 'queue' ? /^(?:push|enqueue)\s+(\S+)$/ : /^push\s+(\S+)$/);
    if (push) return { kind: 'push', value: integer(push[1]), id: index };
    if (lower === 'pop' || (mode === 'queue' && lower === 'dequeue')) return { kind: 'pop' };
    if (lower === read) return { kind: 'read' };
    throw new TraceInputError(`Operation ${index + 1} needs push N, pop, or ${read}.`);
  });
}

function traceOperations(mode: LessonMode, input: string) {
  const operations = parseOperations(mode, input);
  const stack = mode === 'stack';
  const name = stack ? 'stack' : 'queue';
  const end = stack ? 'top' : 'front';
  const items: NonNullable<TraceFrame["items"]> = [];
  const frames: TraceFrame[] = [];
  function capture(line: number, title: string, detail: string, active: number | null = null, pending: string | null = null) {
    frames.push({ line, title, detail, items: items.slice(), active, pending });
  }
  capture(0, `Start with an empty ${name}`, 'Press Next to apply the first operation.');
  for (const [index, operation] of operations.entries()) {
    const { kind } = operation;
    const heading = kind === 'push' ? `Push ${operation.value}` : kind === 'pop' ? 'Pop' : `Read the ${end}`;
    capture(1, heading, `Operation ${index + 1} of ${operations.length}.`, null, heading);
    if (kind === 'push') {
      const { value, id } = operation;
      items.push({ value, id });
      capture(3, `Added ${value}`, `${value} is now at the ${stack ? 'top' : 'back'}.`, id, heading);
      continue;
    }
    if (!items.length) {
      capture(4, `The ${name} is empty`, `The empty check skips this operation safely.`, null, heading);
      continue;
    }
    const item = stack ? items[items.length - 1] : items[0];
    if (kind === 'pop') {
      if (stack) items.pop();
      else items.shift();
      capture(5, `Removed ${item.value}`, `Pop removes the item at the ${end}.`, null, heading);
    } else {
      capture(6, `Read ${item.value}`, `Reading the ${end} leaves the item in place.`, item.id, heading);
    }
  }
  capture(8, 'All operations complete', operations.length ? `${items.length} ${items.length === 1 ? 'item remains' : 'items remain'} in the ${name}.` : 'The input had no operations.');
  return frames;
}

function traceTraversal(mode: LessonMode, input: string) {
  const nodes = parseTree(input);
  const breadth = mode === 'bfs';
  const name = breadth ? 'queue' : 'stack';
  const frontier: number[] = [];
  const visited: number[] = [];
  const frames: TraceFrame[] = [];
  function capture(line: number, title: string, detail: string, active: number | null = null) {
    frames.push({ line, title, detail, nodes, frontier: frontier.slice(), visited: visited.slice(), active });
  }
  capture(0, 'Ready to traverse', nodes.length ? `Start at ${nodes[0].value}, the root of the tree.` : 'This input is an empty tree.');
  if (nodes.length) {
    frontier.push(0);
    capture(3, 'Schedule the root', `Push ${nodes[0].value} onto the ${name}. It will be the first node processed.`, 0);
  }
  while (frontier.length) {
    const id = (breadth ? frontier.shift() : frontier.pop())!;
    const current: TreeNode = nodes[id];
    capture(5, `Take ${current.value} from the ${name}`, `It was at the ${breadth ? 'front' : 'top'} and becomes the current node.`, id);

    visited.push(id);
    capture(6, `Visit ${current.value}`, 'Append its value to the visit order.', id);

    const sides = breadth ? ['left', 'right'] as const : ['right', 'left'] as const;
    for (const [offset, side] of sides.entries()) {
      const child = current[side];
      if (child === null) continue;
      frontier.push(child);
      capture(7 + offset, `Schedule the ${side} child ${nodes[child].value}`, `Push it onto the ${name} for a later step.`, id);
    }
  }
  capture(10, 'Traversal complete', nodes.length ? `The ${name} is empty. Read the complete visit order below the tree.` : 'The visit order is empty because the tree has no root.');
  return frames;
}

function traceBst(input: string) {
  const values = tokens(input).map(integer);
  if (values.length > 7) throw new TraceInputError('Use at most 7 insertion values.');
  const nodes: TreeNode[] = [];
  const frames: TraceFrame[] = [];
  function capture(line: number, title: string, detail: string, active: number | null = null, value: number | null = null) {
    frames.push({ line, title, detail, nodes: nodes.map(entry => ({ ...entry })), active, value });
  }
  capture(0, 'Start with an empty tree', 'The first inserted value becomes the root.');
  for (const value of values) {
    capture(2, `Insert ${value}`, 'Begin the search at the root.', null, value);
    let id: number | null = nodes.length ? 0 : null;
    let parent: number | null = null;
    let side: 'left' | 'right' = 'left';
    while (id !== null) {
      const current: TreeNode = nodes[id];
      if (current.value === value) {
        capture(5, `Skip duplicate ${value}`, 'This tree stores one node per distinct value.', id, value);
        break;
      }
      parent = id;
      side = value < current.value ? 'left' : 'right';
      const comparison = side === 'left' ? 'smaller' : 'larger';
      capture(side === 'left' ? 6 : 7, `Go ${side} from ${current.value}`, `${value} is ${comparison} than ${current.value}.`, id, value);
      id = current[side];
    }
    if (id === null) {
      id = nodes.length;
      if (parent !== null) nodes[parent][side] = id;
      nodes.push(node(value, parent, parent === null ? 0 : nodes[parent].depth + 1));
      capture(9, `Inserted ${value}`, parent === null ? 'This node is the root.' : `It becomes the ${side} child of ${nodes[parent].value}.`, id, value);
    }
  }
  capture(10, 'All insertions complete', `The tree contains ${nodes.length} ${nodes.length === 1 ? 'node' : 'nodes'}.`);
  return frames;
}

export function makeTrace(mode: LessonMode, input: string) {
  if (mode === 'stack' || mode === 'queue') return traceOperations(mode, input);
  if (mode === 'bst') return traceBst(input);
  return traceTraversal(mode, input);
}

export function generateInput(mode: LessonMode, random = Math.random) {
  const length = 4 + Math.floor(random() * 3);
  const pool = Array.from({ length: 30 }, (_, index) => index + 1);
  const values = Array.from({ length }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
  if (mode === 'stack' || mode === 'queue') {
    const [first, second, third, ...rest] = values;
    const read = mode === 'stack' ? 'top' : 'front';
    return [`push ${first}`, `push ${second}`, read, 'pop', `push ${third}`, ...rest.map(value => `push ${value}`), 'pop'].join(', ');
  }
  if (mode === 'bst') {
    const sorted = values.slice().sort((a, b) => a - b);
    const root = sorted[Math.floor(sorted.length / 2)];
    return [root, ...values.filter(value => value !== root)].join(', ');
  }
  const treeValues = values.map(String);
  if (random() < 0.5) treeValues.splice(3, 0, 'null');
  return treeValues.join(', ');
}
