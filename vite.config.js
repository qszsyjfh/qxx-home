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

export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), saveAssetsPlugin()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 100_000,
  },
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    // 买来的模型原文件绝不通过开发服务器对外提供
    fs: { deny: ['assets-private/fbx/**', 'assets-private/blend/**', '.env', '.env.*'] },
  },
  // 手机预览：cloudflared 临时网址 → 本机 4173 端口上打包好的（加密）版本
  preview: { port: 4173, strictPort: true, allowedHosts: ['.trycloudflare.com'] },
});
