import { build } from "esbuild";
import { mkdir, writeFile, copyFile, readdir, readFile } from "node:fs/promises";
await mkdir("dist/web", { recursive: true });
const web = await build({
  metafile: true,
  entryPoints: ["web/main.jsx"],
  outfile: "dist/web/app.js",
  bundle: true,
  minify: true,
  format: "esm",
  loader: { ".woff2": "dataurl", ".pdf": "dataurl", ".css": "text" },
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "eof",
});
const api = await build({
  metafile: true,
  entryPoints: ["server/index.js"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node24",
  minify: true,
  external: ["pg-native", "cloudflare:sockets"],
  outfile: "dist/server.cjs",
  legalComments: "eof",
});
for (const name of ["reader.py", "schema.sql"])
  await copyFile("server/" + name, "dist/" + name);
await writeFile(
  "dist/web/index.html",
  `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>ExpenseIQ • Workspace</title>
<style>body{margin:0;background:#f6f8f8}</style></head><body>
<div id="expenseiq-standalone"></div><script type="module">import mount from './app.js';mount({parentElement:document.querySelector('#expenseiq-standalone').attachShadow({mode:'open'})})</script></body></html>`,
);
// Include the copyright and license notices for bundled dependencies.
const paths = [...Object.keys(web.metafile.inputs), ...Object.keys(api.metafile.inputs)]
const modules = new Set(paths.map(p=>p.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean))
const notices=[]
for(const dir of [...modules].sort()){
  const files=await readdir(dir)
  const meta=JSON.parse(await readFile(dir+'/package.json','utf8'))
  const license=files.find(f=>/^licen[sc]e(\.md|\.txt)?$/i.test(f))
  notices.push(meta.name+' '+meta.version+' | '+meta.license+'\n'+(license?await readFile(dir+'/'+license,'utf8'):meta.homepage||''))
}
await writeFile('dist/THIRD_PARTY_NOTICES.txt', notices.join('\n\n----------------------------\n\n'))
