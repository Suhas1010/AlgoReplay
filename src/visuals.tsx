import { useEffect, useRef } from 'react';
import type { CppFrame } from './cpp.js';
import type { LessonMode, TraceFrame, TreeNode } from './engine.js';

function treePositions(nodes: TreeNode[]) {
  const positions: { x: number; y: number }[] = [];
  const counts = new Map<number, number>();
  nodes.forEach(node => counts.set(node.depth, (counts.get(node.depth) ?? 0) + 1));
  const width = Math.max(290, Math.max(...counts.values()) * 60 + 24, nodes.length * 42);
  const height = Math.max(190, Math.max(...nodes.map(node => node.depth)) * 70 + 70);
  const order: number[] = [];
  function walk(id: number | null) {
    if (id === null) return;
    walk(nodes[id].left);
    order.push(id);
    walk(nodes[id].right);
  }
  walk(0);
  order.forEach((id, rank) => {
    positions[id] = {
      x: order.length === 1 ? width / 2 : 30 + rank * (width - 60) / (order.length - 1),
      y: 34 + nodes[id].depth * 70,
    };
  });
  return { positions, width, height };
}

export function Tree({ frame }: { frame: TraceFrame }) {
  const nodes = frame.nodes ?? [];
  if (!nodes.length) return <Empty text="The tree is empty." />;
  const { width, height, positions } = treePositions(nodes);
  return <div className="tree-wrap">
    <div className="tree" style={{ width, height }} aria-label="Binary tree">
      {nodes.map(({ parent }, id) => {
        if (parent === null) return null;
        const from = positions[parent], to = positions[id];
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        return <span key={`${parent}-${id}`} className={`edge ${frame.active === id ? 'edge-active' : ''}`} aria-hidden="true"
          style={{ left: from.x, top: from.y, width: Math.hypot(to.x - from.x, to.y - from.y), transform: `rotate(${angle}rad)` }} />;
      })}
      {nodes.map(({ value, parent }, id) => {
        const state = frame.active === id ? 'current' : frame.visited?.includes(id) ? 'visited' : frame.frontier?.includes(id) ? 'scheduled' : '';
        return <span key={id} className={`node ${state}`} style={{ left: positions[id].x, top: positions[id].y }}
          aria-label={`${parent === null ? 'Root ' : ''}${value}${state ? ` (${state})` : ''}`}>{value}</span>;
      })}
    </div>
  </div>;
}

export function Empty({ text }: { text: string }) {
  return <div className="empty-stage"><span className="empty-glyph" aria-hidden="true">⋯</span><p>{text}</p></div>;
}

export function Linear({ frame, mode }: { frame: TraceFrame; mode: LessonMode }) {
  const items = frame.items ?? [];
  if (!items.length) return <Empty text={mode === 'stack' ? 'The stack is empty.' : 'The queue is empty.'} />;
  const stack = mode === 'stack';
  const ordered = stack ? items.slice().reverse() : items;
  return <div className={`linear ${stack ? 'stack-view' : 'queue-view'}`}>
    {ordered.map(({ id, value }, index) => <div className="linear-slot" key={id}>
      <span className={`cell ${frame.active === id ? 'current' : ''}`}>{value}</span>
      <span className="end-label">{index === 0 ? (stack ? 'TOP' : items.length === 1 ? 'FRONT / BACK' : 'FRONT') : !stack && index === items.length - 1 ? 'BACK' : ''}</span>
    </div>)}
  </div>;
}

export function ValueRow({ label, values, tone }: { label: string; values: number[]; tone?: string }) {
  return <div className="value-row">
    <span className="value-label">{label}</span>
    <div className="value-list">
      {values.length ? values.map((value, index) => <span key={index} className={`value-pill ${tone ?? ''}`}>{value}</span>)
        : <span className="muted">Empty</span>}
    </div>
  </div>;
}

export function Variables({ frame, previous }: { frame: CppFrame; previous?: CppFrame }) {
  return <>
    <div className="variable-stage">
      {frame.variables.length === 0 && <Empty text="Variables appear as the program runs." />}
      {frame.variables.map(variable => {
        const prior = previous?.variables.find(entry => entry.name === variable.name);
        const changed = prior?.value !== variable.value;
        const array = variable.value.startsWith('[') && !variable.value.includes('[', 1) ? variable.value.slice(1, -1).split(',') : null;
        const priorArray = prior?.value.slice(1, -1).split(',') ?? [];
        return <div key={variable.name} className={`var ${changed ? 'var-change' : ''}`}>
          <div className="var-label"><b>{variable.name}</b><code>{variable.type}</code></div>
          {array ? <div className="array-values">
            {array.map((value, index) => <div key={index}><span className={`value-pill ${priorArray[index] !== value ? 'current' : ''}`}>{value}</span><small>{index}</small></div>)}
          </div> : <code className="var-value">{variable.value}</code>}
        </div>;
      })}
    </div>
    <div className="console"><span className="value-label">PROGRAM OUTPUT</span><pre>{frame.output || 'No output yet.'}</pre></div>
  </>;
}

function colorize(line: string) {
  const pattern = /(\/\/.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:int|bool|long|char|return|while|for|if|else|new|break|nullptr|auto|void|using|namespace|vector|queue|stack)\b|\b\d+\b|#include)/g;
  const segments = line.split(pattern);
  return segments.map((value, index) => {
    if (index % 2 === 0) return value;
    const cls = value.startsWith('//') ? 'comment' : /^['"]/.test(value) ? 'string' : /^\d/.test(value) ? 'number' : 'keyword';
    return <span key={index} className={cls}>{value}</span>;
  });
}

export function Code({ lines, active, custom }: { lines: string[]; active?: number; custom: boolean }) {
  const highlight = useRef<HTMLLIElement | null>(null);
  const viewport = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    const line = highlight.current, list = viewport.current;
    if (!line || !list) return;
    if (line.offsetTop < list.scrollTop) list.scrollTop = line.offsetTop;
    if (line.offsetTop + line.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = line.offsetTop + line.offsetHeight - list.clientHeight;
    }
  }, [active, lines]);
  return <section className="panel code-panel" aria-label={custom ? 'Source trace' : 'Pseudocode'}>
    <div className="panel-title"><span className="panel-icon" aria-hidden="true">{'{ }'}</span><h2>{custom ? 'Source trace' : 'Pseudocode'}</h2><span className="code-lang">C++</span></div>
    <ol className="code-lines" ref={viewport}>
      {lines.map((line, index) => <li key={index} className={index === active ? 'code-active' : ''} aria-current={index === active ? 'step' : undefined} ref={index === active ? highlight : undefined}>
        <span className="line-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <code>{colorize(line)}</code>
      </li>)}
    </ol>
    <div className="code-footer"><span className="legend-dot current" /> Highlighted line for this step</div>
  </section>;
}
