// Serve the built assets at the real Pages base path, including real 404s
// for missing optional language catalogues. Never serves files outside dist.
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
createServer((req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(!path.startsWith('/MnemoFlux/')){res.writeHead(404).end();return;}
  const file=resolve(root,path.slice('/MnemoFlux/'.length)||'index.html');
  if(!file.startsWith(root+sep)||!statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404).end();}
}).listen(4179,'127.0.0.1');
