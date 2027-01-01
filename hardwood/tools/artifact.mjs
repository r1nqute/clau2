// claude.ai 아티팩트로 올릴 쪽을 만든다: CSS·JS를 안에 넣은 페이지와, 따로 불러올 data/nba.json.
// 쓰는 법: node tools/artifact.mjs <나올 폴더>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) throw new Error('나올 폴더를 주어야 한다');
const src = readFileSync(resolve(root, 'index.html'), 'utf8');
const title = src.match(/<title>[\s\S]*?<\/title>/)[0];
const themeScript = src.match(/<script>try\{[\s\S]*?<\/script>/)[0];
const css = readFileSync(resolve(root, 'css/app.css'), 'utf8');
const scripts = [...src.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(f => f !== 'data/nba.js');
const js = scripts.map(f => `// ---- ${f}\n` + readFileSync(resolve(root, f), 'utf8')).join('\n').replace(/<\/script/gi, '<\\/script');
// 올리는 쪽은 머리말까지 갖춘 온전한 문서여야 한다(viewport가 없으면 휴대폰에서 컴퓨터 너비로 그려진다)
const page = [
  '<!doctype html>',
  '<html lang="ko">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  title,
  // 아티팩트 찾기에 쓰이는 소개
  '<meta name="claude:search" content="하드우드 매니저는 실제 NBA 선수와 기록으로 만든 농구 감독 시뮬레이션 게임이다. 1977-78부터 2026-27까지 시작 시즌과 구단을 골라 전술, 로테이션, 트레이드, 자유계약, 드래프트, 구단 재정을 맡고 경기를 생중계로 지휘한다. 나머지 구단을 네 단계 수준의 AI 감독이 맡는 AI 랭크 모드, 감독 채팅방, 게임 속 핫뉴스가 있다. 저장 슬롯 10개와 클라우드 저장, 다크 모드, 휴대폰 화면을 지원한다.">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  `<style>\n${css}\n</style>`,
  themeScript,
  '</head>',
  '<body>',
  '<div id="root"></div>\n<div id="modal"></div>\n<div id="busy"></div>\n<div id="toast"></div>',
  `<script>\n${js}\n</script>`,
  '</body>',
  '</html>',
  '',
].join('\n');
mkdirSync(join(out, 'data'), { recursive: true });
writeFileSync(join(out, 'index.html'), page);
const data = readFileSync(resolve(root, 'data/nba.js'), 'utf8');
const json = data.slice(data.indexOf('globalThis.HM_DATA=') + 'globalThis.HM_DATA='.length).replace(/;\s*$/, '');
JSON.parse(json);
writeFileSync(join(out, 'data/nba.json'), json);
console.log('썼다:', join(out, 'index.html'), (page.length / 1e3).toFixed(0) + 'KB', '+ data/nba.json', (json.length / 1e6).toFixed(2) + 'MB');
