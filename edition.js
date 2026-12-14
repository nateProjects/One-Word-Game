// Which edition of One Word this copy is.
//
// This file is the web edition, served as-is from the repo. The native app
// builds (native/scripts/build-www.mjs) write their own edition.js into
// their copy of the web files, so pages can ask EDITION what they are
// running in instead of sniffing the platform.
//
//   id        edition name, matching native/editions.json
//   platform  'web' | 'ios' | 'android'
//   store     where purchases go: null (none), 'app-store' or 'google-play'

const EDITION = Object.freeze({
  id: 'web',
  platform: 'web',
  store: null,
});
