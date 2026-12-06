import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { lessons, type LessonMode, type TraceFrame } from './engine.js';
import { cppExample } from './example.js';
import type { CppFrame } from './cpp.js';
import type { SavedRun } from './database.js';
import { Code, Empty, Linear, Tree, ValueRow, Variables } from './visuals.js';

type Mode = LessonMode | 'cpp';
const icons: Record<Mode, string> = { stack: '▤', queue: '▥', bst: '♧', bfs: '⊞', dfs: '⑂', cpp: '{ }' };
const tabs: { label: string; modes: Mode[] }[] = [
  { label: 'Data structures', modes: ['stack', 'queue', 'bst'] },
  { label: 'Tree traversals', modes: ['bfs', 'dfs'] },
  { label: 'Your code', modes: ['cpp'] },
];

async function api<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(`/api${path}`, data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'The request could not be completed.');
  return result as T;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Try again in a moment.';
}

function App() {
  const [mode, setMode] = useState<Mode>('bfs');
  const [input, setInput] = useState(lessons.bfs.example);
  const [source, setSource] = useState(cppExample);
  const [stdin, setStdin] = useState('7');
  const [applied, setApplied] = useState('');
  const [compiledSource, setCompiledSource] = useState('');
  const [compiledStdin, setCompiledStdin] = useState('');
  const [trace, setTrace] = useState<TraceFrame[]>([]);
  const [cppTrace, setCppTrace] = useState<CppFrame[]>([]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(780);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [savedOpen, setSavedOpen] = useState(false);
  const [storage, setStorage] = useState<boolean | null>(null);
  const [savedRuns, setSavedRuns] = useState<SavedRun[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const sequence = useRef(0);
  const worker = useRef<Worker | null>(null);
  const workerTimer = useRef<number | null>(null);
  const drafts = useRef<Partial<Record<LessonMode, string>>>({});
  const custom = mode === 'cpp';
  const lesson = custom ? null : lessons[mode];
  const traversal = mode === 'bfs' || mode === 'dfs';
  const tree = traversal || mode === 'bst';
  const frames = custom ? cppTrace : trace;
  const frame = trace[step];
  const cppFrame = cppTrace[step];
  const current = custom ? cppFrame : frame;
  const maximum = Math.max(0, frames.length - 1);
  const dirty = custom ? source !== compiledSource || stdin !== compiledStdin : input.trim() !== applied;
  const title = lesson?.label ?? 'Trace your C++';

  function cancelWorker() {
    worker.current?.terminate();
    worker.current = null;
    if (workerTimer.current !== null) window.clearTimeout(workerTimer.current);
    workerTimer.current = null;
  }

  function begin() {
    setPlaying(false);
    setBusy(true);
    setError('');
    cancelWorker();
    return ++sequence.current;
  }

  async function run(lessonMode: LessonMode, value: string, generate = false) {
    const ticket = begin();
    try {
      if (generate) {
        const generated = await api<{ input: string }>(`/examples/${lessonMode}`);
        if (ticket !== sequence.current) return;
        value = generated.input;
        updateInput(lessonMode, value);
      }
      const result = await api<{ frames: TraceFrame[]; input: string }>('/traces', { lesson: lessonMode, input: value });
      if (ticket !== sequence.current) return;
      setTrace(result.frames);
      setApplied(result.input);
      setStep(0);
    } catch (problem) {
      if (ticket === sequence.current) setError(errorMessage(problem));
    } finally {
      if (ticket === sequence.current) setBusy(false);
    }
  }

  function runCpp(code: string, data: string) {
    const ticket = begin();
    setStep(0);
    setCppTrace([]);
    setCompiledSource(code);
    setCompiledStdin(data);
    const finish = (result: { frames: CppFrame[]; error?: string }) => {
      if (ticket !== sequence.current) return;
      cancelWorker();
      setCppTrace(result.frames);
      setError(result.error ?? '');
      setBusy(false);
    };
    try {
      const job = new Worker('/assets/cpp-worker.js', { type: 'module' });
      worker.current = job;
      job.onmessage = event => finish(event.data);
      job.onerror = () => finish({ frames: [], error: 'The C++ interpreter could not load. Try reloading the page.' });
      workerTimer.current = window.setTimeout(() => finish({ frames: [], error: 'This program took too long. Try a smaller example.' }), 4000);
      job.postMessage({ code, stdin: data });
    } catch {
      finish({ frames: [], error: 'The C++ interpreter could not start in this browser.' });
    }
  }

  function updateInput(lessonMode: LessonMode, value: string) {
    drafts.current[lessonMode] = value;
    if (lessonMode === 'bfs' || lessonMode === 'dfs') {
      drafts.current.bfs = value;
      drafts.current.dfs = value;
    }
    setInput(value);
  }

  function select(target: Mode, savedInput?: string) {
    if (target === mode && savedInput === undefined) return;
    setMode(target);
    setStep(0);
    setSavedNotice('');
    if (target === 'cpp') {
      runCpp(source, stdin);
      return;
    }
    setTrace([]);
    setApplied('');
    const value = savedInput ?? drafts.current[target] ?? lessons[target].example;
    updateInput(target, value);
    void run(target, value);
  }

  useEffect(() => {
    void run('bfs', lessons.bfs.example);
    return () => { sequence.current++; cancelWorker(); };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      const next = Math.min(step + 1, maximum);
      setStep(next);
      if (next === maximum) setPlaying(false);
    }, speed);
    return () => window.clearTimeout(timer);
  }, [playing, speed, step, maximum]);

  function seek(value: number) {
    setPlaying(false);
    setStep(Math.max(0, Math.min(maximum, value)));
  }

  function play() {
    if (busy || !maximum) return;
    if (playing) { setPlaying(false); return; }
    if (step === maximum) setStep(0);
    setPlaying(true);
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || busy ||
          (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, [contenteditable]'))) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        seek(step + (event.key === 'ArrowLeft' ? -1 : 1));
      }
      if (event.code === 'Space' && maximum) {
        event.preventDefault();
        play();
      }
    }
    document.addEventListener('keydown', keyboard);
    return () => document.removeEventListener('keydown', keyboard);
  });

  async function refreshSaved() {
    const result = await api<{ enabled: boolean; runs: SavedRun[] }>('/saved-runs');
    setStorage(result.enabled);
    setSavedRuns(result.runs);
  }

  async function toggleSaved() {
    setSavedOpen(!savedOpen);
    if (savedOpen) return;
    setSavedNotice('');
    try { await refreshSaved(); } catch (problem) { setSavedNotice(errorMessage(problem)); }
  }

  async function save() {
    if (custom || saving || !trace.length || dirty) return;
    setSaving(true);
    setSavedNotice('');
    try {
      await api('/saved-runs', { lesson: mode, input: applied });
      await refreshSaved();
      setSavedNotice('Run saved.');
    } catch (problem) {
      setSavedNotice(errorMessage(problem));
    } finally { setSaving(false); }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (custom) runCpp(source, stdin);
    else void run(mode, input);
  }

  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>DSA Step Lab</div>
        <button className={`button top-action ${savedOpen ? 'pressed' : ''}`} onClick={() => void toggleSaved()} aria-expanded={savedOpen}>Saved runs</button>
      </div>
    </header>
    <div className="layout">
      <aside className="sidebar">
        <nav aria-label="Lessons">
          {tabs.map(group => <div className="nav-group" key={group.label}>
            <p>{group.label}</p>
            {group.modes.map(key => <button key={key} className={`nav-item ${mode === key ? 'selected' : ''}`}
              aria-current={mode === key ? 'page' : undefined} onClick={() => select(key)}>
              <span className="nav-icon" aria-hidden="true">{icons[key]}</span>
              <span>{key === 'cpp' ? 'C++ editor' : key === 'bfs' ? 'BFS' : key === 'dfs' ? 'DFS' : lessons[key].label}</span>
            </button>)}
          </div>)}
        </nav>
      </aside>
      <main>
        <div className="lesson-heading">
          <div className="eyebrow"><span />{lesson?.kind ?? 'CODE TRACE'}</div>
          <h1>{title}</h1>
          <p>{lesson?.summary ?? 'Paste a small C++ program and follow its lines, local variables, arrays, and output.'}</p>
        </div>
        {savedOpen && <section className="panel saved-panel" aria-label="Saved practice runs">
          <div className="saved-heading">
            <h2>Saved practice runs</h2>
            <button className="button" onClick={() => void save()} disabled={custom || !trace.length || dirty || busy || saving || storage !== true}>{saving ? 'Saving…' : 'Save current run'}</button>
          </div>
          {storage === false && <p>Saved runs need a PostgreSQL connection on this deployment.</p>}
          {storage === true && !savedRuns.length && <p>Save a guided run to reopen it from this browser.</p>}
          {savedRuns.length > 0 && <ul className="saved-list">{savedRuns.map(run => <li key={run.id}>
            <button className="saved-item" onClick={() => select(run.lesson, run.input)}>
              <b>{lessons[run.lesson].short}</b><code>{run.input || '(empty)'}</code>
            </button>
          </li>)}</ul>}
          <p className="inline-notice" aria-live="polite">{savedNotice}</p>
        </section>}
        <form className="panel input-panel" onSubmit={submit}>
          {custom ? <>
            <label htmlFor="source">C++ program</label>
            <textarea id="source" className="editor" spellCheck={false} autoCapitalize="off" maxLength={5000} value={source} onChange={event => setSource(event.target.value)} />
            <div className="input-row">
              <label className="stdin-label" htmlFor="stdin">Standard input</label>
              <input id="stdin" value={stdin} maxLength={1000} onChange={event => setStdin(event.target.value)} placeholder="Optional values for cin" />
              <button type="button" className="button" onClick={() => { setSource(cppExample); setStdin('7'); runCpp(cppExample, '7'); }}>Example</button>
              <button type="submit" className="button primary" disabled={busy}>Trace code</button>
            </div>
            <p className="hint">Supports small programs with loops, functions, basic arrays, and cin/cout. Standard containers such as vector and full modern C++ are outside the interpreter’s scope.</p>
          </> : <>
            <label htmlFor="trace-input">{lesson!.inputLabel}</label>
            <div className="input-row">
              <input id="trace-input" spellCheck={false} autoComplete="off" maxLength={480} value={input}
                onChange={event => { updateInput(mode, event.target.value); setError(''); }} aria-describedby="input-hint" />
              <button type="button" className="button" onClick={() => { updateInput(mode, lesson!.example); void run(mode, lesson!.example); }} disabled={busy}>Example</button>
              <button type="button" className="button" onClick={() => void run(mode, input, true)} disabled={busy}>Generate</button>
              <button type="submit" className="button primary" disabled={busy}>Run</button>
            </div>
            <p className="hint" id="input-hint">{lesson!.hint}</p>
          </>}
          {busy && <p className="inline-notice" role="status">{custom ? 'Tracing C++…' : 'Loading trace…'}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {dirty && current && !error && !busy && <p className="inline-notice">Run the edited input to update this trace.</p>}
        </form>

        <div className="workbench">
          <section className="panel visual-panel" aria-label="Execution visualizer">
            <div className="panel-title">
              <span className="panel-icon visualize-icon" aria-hidden="true">◇</span><h2>{custom ? 'Program state' : 'Visualization'}</h2>
              <span className="step-label">STEP {step} / {maximum}</span>
            </div>
            <div className={`stage ${custom ? 'custom-stage' : ''}`}>
              {custom && cppFrame && <Variables frame={cppFrame} previous={cppTrace[step - 1]} />}
              {custom && !cppFrame && <Empty text="Trace a program to see its variables." />}
              {!custom && !frame && <Empty text={busy ? 'Preparing your trace…' : 'Run an example to begin.'} />}
              {!custom && frame && tree && <Tree frame={frame} />}
              {!custom && frame && !tree && <Linear frame={frame} mode={mode} />}
            </div>
            {!custom && frame && traversal && frame.nodes && <>
              <div className="legend"><span><i className="legend-dot current" />Current</span><span><i className="legend-dot scheduled" />{mode === 'bfs' ? 'Queued' : 'On stack'}</span><span><i className="legend-dot visited" />Visited</span></div>
              <ValueRow label={mode === 'bfs' ? 'Queue · front first' : 'Stack · top first'} values={(mode === 'bfs' ? frame.frontier! : frame.frontier!.slice().reverse()).map(id => frame.nodes![id].value)} tone="scheduled" />
              <ValueRow label="Visit order" values={frame.visited!.map(id => frame.nodes![id].value)} tone="visited" />
            </>}
            {!custom && mode === 'bst' && <ValueRow label="Insert value" values={frame?.value == null ? [] : [frame.value]} tone="scheduled" />}
            <div className="step-explain" aria-live={playing ? 'off' : 'polite'}>
              <strong>{current?.title ?? 'Ready when you are'}</strong>
              <p>{current?.detail ?? 'Run an example to load the timeline.'}</p>
            </div>
            <div className="playback">
              <input className="scrubber" type="range" min="0" max={maximum || 1} value={step} disabled={!maximum || busy}
                aria-label="Trace position" aria-valuetext={`Step ${step} of ${maximum}`} onChange={event => seek(Number(event.target.value))} />
              <div className="playback-buttons">
                <button className="button" disabled={step === 0 || busy} onClick={() => seek(0)}>Reset</button>
                <button className="button" disabled={step === 0 || busy} onClick={() => seek(step - 1)}>Back</button>
                <button className="button" disabled={!maximum || busy} onClick={play}>{playing ? 'Pause' : 'Play'}</button>
                <button className="button primary" disabled={step >= maximum || busy} onClick={() => seek(step + 1)}>Next</button>
                <select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
                  <option value={1250}>0.6×</option><option value={780}>1×</option><option value={380}>2×</option>
                </select>
              </div>
            </div>
          </section>
          <Code lines={custom ? (compiledSource || source).split('\n') : lesson!.code} active={current?.line} custom={custom} />
        </div>
        {lesson && <section className="panel intuition"><div className="idea-icon" aria-hidden="true">?</div><div>
          <h2>Why it works</h2><p>{lesson.idea}</p><p className="try-it">{lesson.question}</p>
        </div></section>}
        <div className="keyboard-hint"><kbd>←</kbd> <kbd>→</kbd> Step <kbd>Space</kbd> Play or pause</div>
      </main>
    </div>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
