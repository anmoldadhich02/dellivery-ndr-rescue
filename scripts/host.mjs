// Bundle static React assets into an ES module for hosts with no asset binding.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const name of [
  "index.html",
  ...readdirSync("dist/assets").map((x) => "assets/" + x),
]) {
  assets["/" + name] = readFileSync("dist/" + name, "utf8");
}
rmSync("dist/assets", { recursive: true });
rmSync("dist/index.html");
mkdirSync("dist/server", { recursive: true });
cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
cpSync("drizzle", "dist/drizzle", { recursive: true });
await build({
  stdin: {
    contents: `
import worker from './src/worker.ts'
const files=${JSON.stringify(assets)}
export default {async fetch(req, env, ctx){
 const path=new URL(req.url).pathname
 if(path.startsWith('/api/'))return worker.fetch(req,env)
 const name=path==='/'?'/index.html':path
 if(!Object.hasOwn(files,name))return new Response('Not found',{status:404})
 return new Response(files[name],{headers:{'Content-Type':name.endsWith('.css')?'text/css':name.endsWith('.js')?'application/javascript':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
}}
`,
    resolveDir: process.cwd(),
  },
  format: "esm",
  bundle: true,
  outfile: "dist/server/index.js",
});
