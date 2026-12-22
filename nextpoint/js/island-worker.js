// The island takes a few seconds to rise; that happens on its own thread.
import { makeIsland } from '../../resolution/js/world/island.js';
makeIsland((p) => postMessage({ p })).then((I) => postMessage({ H: I.H, wear: I.wear }, [I.H.buffer, I.wear.buffer]), (e) => postMessage({ error: String((e && e.stack) || e) }));
