import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync,openSync,fstatSync,closeSync,readSync} from 'node:fs';
import {extname,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {maxBytes,response,type Result} from './contract.js';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
export type Snapshot={data:Buffer,sha256:string}|{error:'invalid_input'|'limit_exceeded'};
export function snapshot(path:string):Snapshot {
  try {
    if(extname(path).toLowerCase()!=='.pdf'||!lstatSync(path).isFile())return {error:'invalid_input'};
    const fd=openSync(path,'r');
    try{
      const stat=fstatSync(fd);
      if(!stat.isFile())return {error:'invalid_input'};
      if(stat.size>maxBytes)return {error:'limit_exceeded'};
      const data=Buffer.alloc(stat.size);
      for(let pos=0;pos<data.length;){
        const n=readSync(fd,data,pos,data.length-pos,pos);
        if(!n)return {error:'invalid_input'};
        pos+=n;
      }
      if(data.toString('latin1',0,5)!=='%PDF-')return {error:'invalid_input'};
      return {data,sha256:createHash('sha256').update(data).digest('hex')};
    }finally{closeSync(fd)}
  }catch{return {error:'invalid_input'}}
}

// Processo efêmero. Restringe o acesso por APIs Node; addons nativos não são uma sandbox.
export function analyze(data:Buffer, timeout=15_000):Promise<Result|{error:string}>{
  const worker=resolve(root,'dist/worker.js');
  // npm pode instalar as dependências no node_modules do consumidor.
  const pkg=(name:string)=>dirname(fileURLToPath(import.meta.resolve(name+'/package.json')));
  const allowed=[resolve(root,'dist/*'),resolve(root,'package.json'),resolve(pkg('pdfjs-dist'),'*'),
    resolve(pkg('zod'),'*'),resolve(pkg('@napi-rs/canvas'),'../*')].map(s=>'--allow-fs-read='+s);
  return new Promise(done=>{
    const child=execFile(process.execPath,['--max-old-space-size=256','--permission','--allow-addons',...allowed,worker],{
      timeout,killSignal:'SIGKILL',maxBuffer:96*1024,windowsHide:true,cwd:root,
      env:{SystemRoot:process.env.SystemRoot,LANG:'C'},encoding:'utf8'
    },(error,stdout)=>{
      if(error)return done({error:error.killed?'timeout':'unavailable'});
      try{done(response.parse(JSON.parse(stdout)))}catch{done({error:'unavailable'})}
    });
    child.stdin?.on('error',()=>{}); // o callback acima trata o encerramento antecipado
    child.stdin?.end(data);
  });
}
