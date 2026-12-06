declare module 'JSCPP' {
  interface Location {
    sLine: number;
  }
  interface Variable {
    name: string;
    type?: string;
    value?: string;
  }
  interface Debugger {
    next(): false | { v: number } | undefined;
    nextNode(): Location | null;
    variable(): Variable[];
  }
  const interpreter: {
    run(code: string, stdin: string, config: { debug: true; stdio: { write: (chunk: string) => void } }): Debugger;
  };
  export default interpreter;
}

declare module 'process/browser.js' {
  const process: { env: Record<string, string>; nextTick: (callback: () => void) => void };
  export default process;
}
