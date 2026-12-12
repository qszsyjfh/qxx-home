import fs from 'node:fs';

const dir = process.argv[2] || 'docs';
const size = fs.statSync(`${dir}/index.html`).size;
console.log(`
最终 ${dir}/index.html 大小：${(size / 1024 / 1024).toFixed(2)} MB`);
fs.copyFileSync('admin.html', `${dir}/admin.html`); // xmww 的管理页（要登录）
if (dir === 'docs') {
  if (fs.existsSync('test.html')) fs.copyFileSync('test.html', 'docs/test.html');
  fs.writeFileSync('docs/.nojekyll', '');
}
