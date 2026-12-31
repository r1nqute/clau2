// 도구들이 함께 쓰는 엔진 불러오기: index.html에 적힌 순서대로 화면이 아닌 파일만 읽는다
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(f => !/js\/(ui-|storage|main|icons|charts)/.test(f));
for (const f of files) require(path.join(root, f));
module.exports = { HM: globalThis.HM, D: globalThis.HM_DATA, root, files };
