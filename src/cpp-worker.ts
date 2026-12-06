import { traceCpp } from './cpp.js';

self.addEventListener('message', (event: MessageEvent<{ code: string; stdin: string }>) => {
  const { code, stdin } = event.data;
  self.postMessage(traceCpp(code, stdin));
});
