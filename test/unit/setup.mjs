// A tiny fake `browser` so extension modules can be imported in Node.
// Only what module top-level code and the tested functions touch; tests change `store` and `manifest`.
export const store = {};
export const manifest = { browser_specific_settings: { gecko: { data_collection_permissions: { required: ['none'] } } } };
globalThis.browser = {
  runtime: { getManifest: () => manifest },
  storage: { local: { get: async (k) => ({ [k]: store[k] }), set: async (o) => Object.assign(store, o) } },
  permissions: { contains: async () => true },
};
