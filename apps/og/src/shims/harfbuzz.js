// Stand-in for the `harfbuzzjs` package entry (aliased in wrangler.toml).
//
// satori 0.33+ shapes text with HarfBuzz. The package entry starts loading
// hb.wasm from disk the moment it's imported, which Workers can't do: there's
// no filesystem, no `self.location`, and no compiling WASM from bytes at
// runtime. Here the WASM comes in pre-compiled through Wrangler's
// CompiledWasm rule (like yoga.wasm and resvg), and loading waits until
// satori first awaits it, so nothing async runs at global scope.
import createHarfBuzz from '../../node_modules/harfbuzzjs/hb.js';
import hbjs from '../../node_modules/harfbuzzjs/hbjs.js';
import hbWasm from '../../node_modules/harfbuzzjs/hb.wasm';
// A 31-byte module that imports one JS function taking an i32 and re-exports
// it as a WebAssembly function: (module (type (func (param i32)))
// (import "e" "f" (func (type 0))) (export "f" (func 0)))
import thunkVi from './thunk-vi.wasm';

// HarfBuzz stores JS callbacks in its function table with addFunction. In a
// browser that wraps each one by compiling a tiny module at runtime, which
// Workers forbid. The only callback satori's text shaping needs is the
// free() hook ('vi'), so that wrapper ships pre-compiled; any other
// signature (glyph drawing, custom font funcs) fails loudly instead.
const THUNKS = { vi: thunkVi };

function precompiledAddFunction(instance) {
  const add = instance.addFunction;
  instance.addFunction = (fn, sig) => {
    const thunk = THUNKS[sig];
    if (!thunk) throw new Error(`HarfBuzz callback type '${sig}' isn't supported on Workers`);
    return add(new WebAssembly.Instance(thunk, { e: { f: fn } }).exports.f, sig);
  };
  return instance;
}

let loading = null;

function load() {
  // hb.js looks up its own folder once, synchronously, before it reaches the
  // instantiateWasm hook: via self.location in a worker, or __dirname when
  // nodejs_compat makes it think it's in Node. Workers have neither, so give
  // it placeholders for that moment only. The folder is never used, because
  // the hook supplies the WASM.
  const placeholders = { location: { href: 'https://worker.invalid/' }, __dirname: '/' };
  const added = Object.keys(placeholders).filter((k) => !(k in globalThis));
  for (const k of added) globalThis[k] = placeholders[k];
  try {
    return createHarfBuzz({
      instantiateWasm(imports, done) {
        WebAssembly.instantiate(hbWasm, imports).then((instance) => done(instance, hbWasm));
        return {};
      },
    }).then((instance) => hbjs(precompiledAddFunction(instance)));
  } finally {
    for (const k of added) delete globalThis[k];
  }
}

// satori does `await harfbuzz`, so a thenable is enough, and starts the load
export default {
  then(resolve, reject) {
    loading ??= load();
    return loading.then(resolve, reject);
  },
};
