import interpreter from 'JSCPP';

export interface Variable {
  name: string;
  type: string;
  value: string;
}

export interface CppFrame {
  line: number;
  title: string;
  detail: string;
  variables: Variable[];
  output: string;
}

export function traceCpp(code: string, stdin: string): { frames: CppFrame[]; error?: string } {
  const frames: CppFrame[] = [];
  if (!code.trim() || code.length > 5000 || stdin.length > 1000) {
    return { frames, error: 'Enter a program up to 5,000 characters and input up to 1,000 characters.' };
  }
  let output = '';
  let lastLine = -1;
  let previousState = '';
  try {
    const runner = interpreter.run(code, stdin, {
      debug: true,
      stdio: { write: chunk => { output = (output + chunk).slice(0, 2000); } },
    });
    const started = Date.now();
    frames.push({ line: -1, title: 'Ready to trace your program', detail: 'Press Next to follow the highlighted source line.', variables: [], output });
    for (let operations = 0; operations < 30_000 && frames.length < 450; operations++) {
      if (Date.now() - started > 1500) break;
      const line = (runner.nextNode()?.sLine ?? 0) - 1;
      const exit = runner.next();
      const variables = runner.variable()
        .filter((variable): variable is Variable => Boolean(variable.type && variable.value !== undefined))
        .filter(variable => variable.name !== 'endl')
        .slice(0, 48)
        .map(variable => ({ ...variable, value: variable.value.slice(0, 450) }));
      if (exit !== false) {
        frames.push({ line, title: 'Program finished', detail: `main returned ${exit?.v ?? 0}. You can rewind to inspect the variables.`, variables, output });
        return { frames };
      }
      const state = JSON.stringify(variables) + output;
      if (line >= 0 && (line !== lastLine || state !== previousState)) {
        frames.push({ line, title: `Line ${line + 1}`, detail: 'The values below reflect the interpreter state at this step.', variables, output });
        lastLine = line;
        previousState = state;
      }
    }
    return { frames, error: 'Stopped at the trace limit. Use a smaller input or check for an infinite loop.' };
  } catch (error) {
    return { frames, error: (error instanceof Error ? error.message : String(error)).slice(0, 750) };
  }
}
