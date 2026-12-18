import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {connect} from '../test/client.mjs';

// Apenas as duas amostras e três operações fixas. Não expõe um proxy MCP genérico.
const dir=await mkdtemp(join(tmpdir(),'pti-demo-'));
const client=await connect(['site/1.pdf','site/2.pdf'],dir);
const allowed=new Set(['index.html','app.css','app.js','samples.js','measure.js','report.js','pdf.min.js','pdf.worker.min.js','1.pdf','2.pdf','LICENSE.txt','PDFJS-LICENSE.txt']);
const mime={'.css':'text/css','.js':'text/javascript','.html':'text/html','.pdf':'application/pdf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
  const fail=n=>res.writeHead(n).end();
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  if(req.headers.host!==host)return fail(403);
  try{
    const key=req.url==='/'?'index.html':req.url.slice(1);
    if(req.method==='GET'&&allowed.has(key)){
      let data=await readFile('site/'+key);
      if(key==='index.html')data=data.toString().replace('data-mode="browser"','data-mode="mcp"');
      return res.writeHead(200,{'Content-Type':mime[extname(key)]}).end(data);
    }
    const match=/^api\/(inspect_pdf|get_findings|generate_report)\/([12])$/.exec(key);
    if(!match)return fail(404);
    if(req.method!=='POST'||req.headers.origin!==`http://${host}`||req.headers['x-inspector']!=='samples')return fail(403);
    const response=await client.call(match[1],{document:`pdf_${match[2]}`});
    if(response.isError)return fail(422);
    let value=response.structuredContent;
    if(match[1]==='generate_report'){
      if(!/^pdf_[12]-[a-f0-9-]+\.html$/.test(value.file))return fail(500);
      value=await readFile(join(dir,value.file),'utf8');
    }
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(value));
  }catch{fail(500)}
});
let host;
server.listen(0,'127.0.0.1',()=>{host=`127.0.0.1:${server.address().port}`;console.log(`http://${host}/`)});
async function close(){server.close();await client.close();await rm(dir,{recursive:true,force:true})}
for(const signal of ['SIGTERM','SIGINT','disconnect'])process.once(signal,close);
