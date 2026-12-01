import fs from 'node:fs';

const size = fs.statSync('docs/index.html').size;
console.log(`\n最终 docs/index.html 大小：${(size / 1024 / 1024).toFixed(2)} MB`);
if (fs.existsSync('test.html')) fs.copyFileSync('test.html', 'docs/test.html');
fs.writeFileSync('docs/.nojekyll', '');
