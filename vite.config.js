import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';

// 只在本地开发时使用：让 tools/convert.html 把转换好的模型存到 assets-private/build/
function saveAssetsPlugin() {
  const outDir = path.resolve('assets-private/build');
  return {
    name: 'save-converted-assets',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save', (req, res) => {
        const name = new URL(req.url, 'http://x').searchParams.get('name') || '';
        if (req.method !== 'POST' || !/^[\w.-]+$/.test(name)) {
          res.statusCode = 400;
          return res.end('bad request');
        }
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          fs.mkdirSync(outDir, { recursive: true });
          const buf = Buffer.concat(chunks);
          fs.writeFileSync(path.join(outDir, name), buf);
          res.end(`saved ${name} ${buf.length}`);
        });
      });
    },
  };
}

// 两种打包：
//   正式版（npm run build）→ docs/，给 GitHub Pages，她看的就是这个
//   预览版（npm run build:preview）→ preview-dist/，给 Netlify 私密网址，多一个测试面板
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [viteSingleFile(), saveAssetsPlugin()],
  build: {
    outDir: mode === 'preview' ? 'preview-dist' : 'docs',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 100_000,
  },
  server: {
    port: 5173,
    strictPort: true,
    // 只在本机能打开（手机预览走 Netlify 私密网址），这样买来的模型原文件不会被别的设备访问
    host: 'localhost',
  },
  preview: { port: 4173, strictPort: true },
}));
