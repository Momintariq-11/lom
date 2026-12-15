// electron-builder afterPack hook: runs after the .app is assembled and before it is code-signed.
// codesign rejects Finder/iCloud metadata ("resource fork, Finder information, or similar detritus"),
// which iCloud Drive keeps adding to files under a synced Desktop, so strip it right before signing.
const { execFileSync } = require('node:child_process');

exports.default = async function stripXattrs(context) {
  if (process.platform !== 'darwin') return;
  execFileSync('xattr', ['-cr', context.appOutDir]);
};
