// Runs the optional on-device language model off the main thread. WebLLM (Apache-2.0), vendored unmodified.
import { WebWorkerMLCEngineHandler } from '../../vendor/web-llm/0.2.89/index.js';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
