// Makes one folder + zip per browser from extension/, each with the manifest that browser wants.
// The code is shared; only manifest.json differs:
//   firefox (Zen, Firefox): background "scripts", tab hiding, tab right-click menu
//   chrome:  background "service_worker", contextMenus instead of menus, no Firefox-only settings
//   safari:  same as chrome; the Xcode wrapper is made from dist/safari by safari-web-extension-converter
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const base = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));
const firefoxOnly = ['tabHide', 'menus'];

const builds = {
  firefox: (m) => { delete m.background.service_worker; },
  chrome: (m) => {
    delete m.background.scripts;
    delete m.browser_specific_settings;
    m.permissions = [...m.permissions.filter((p) => !firefoxOnly.includes(p)), 'contextMenus'];
  },
};
builds.safari = (m) => { builds.chrome(m); m.permissions = m.permissions.filter((p) => p !== 'tabGroups'); };

for (const [name, tweak] of Object.entries(builds)) {
  const dir = `dist/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync('extension', dir, { recursive: true, filter: (src) => !/\/\.[^/]+$/.test(src) });
  const m = structuredClone(base);
  tweak(m);
  writeFileSync(`${dir}/manifest.json`, JSON.stringify(m, null, 2) + '\n');
  rmSync(`dist/einsteins-desk-${name}.zip`, { force: true });
  execFileSync('zip', ['-qr', `../einsteins-desk-${name}.zip`, '.'], { cwd: dir });
  console.log(`dist/einsteins-desk-${name}.zip`);
}
