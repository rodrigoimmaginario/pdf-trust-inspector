import {createHash} from 'node:crypto';
import {writeFile,mkdir,mkdtemp,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createCanvas,ImageData} from '@napi-rs/canvas';
import {example} from './fixtures.mjs';
import {connect} from './client.mjs';
import {inspect} from '../dist/render.js';
import {version} from '../dist/contract.js';
import {version as pdfVersion} from 'pdfjs-dist/legacy/build/pdf.mjs';

const sum=buffer=>createHash('sha256').update(buffer).digest('hex');
await mkdir('reports',{recursive:true});
const dir=await mkdtemp(resolve('reports','ensaio-'));
const names=['proposta-a','proposta-a-controle-visual','proposta-b'];
const files=names.map(n=>join(dir,n+'.pdf'));
const rasters=[], rows=[];
for(const [i,kind] of ['A','marker','B'].entries()){
  const bytes=await example(kind);
  await writeFile(files[i],bytes);
  const r=await inspect(new Uint8Array(bytes),(_,pixels)=>rasters.push(pixels));
  const c=createCanvas(900,1170);assert.equal(rasters[i].length,c.width*c.height*4);
  c.getContext('2d').putImageData(new ImageData(rasters[i],c.width,c.height),0,0);
  await writeFile(join(dir,names[i]+'.png'),c.toBuffer('image/png'));
  rows.push({file:names[i]+'.pdf',sha256:sum(bytes),rgba:sum(rasters[i]),regions:r.checked});
}
let different=0;
for(let i=0;i<rasters[0].length;i+=4)if(!rasters[0].subarray(i,i+4).every((v,k)=>rasters[1][i+k]===v))different++;
assert.notEqual(rows[0].sha256,rows[1].sha256);assert.equal(different,0);assert.notEqual(rows[0].rgba,rows[2].rgba);
const m=await connect(files,dir);
try{
  for(const [i,row] of rows.entries()){
    const started=performance.now(); const summary=await m.inspect(i+1); const elapsed=Math.round(performance.now()-started);
    const {document}=summary;
    const f=(await m.call('get_findings',{document})).structuredContent;
    const {file}=(await m.call('generate_report',{document})).structuredContent;
    assert.equal(summary.regions,row.regions); assert.equal(summary.status,i===1?'review_required':'no_signal');
    const html=await readFile(join(dir,file),'utf8'); assert(html.includes(row.sha256));
    Object.assign(row,{summary,findings:f.findings,elapsed,report:file});
  }
}finally{await m.close()}
const result={version,node:process.version,platform:process.platform,arch:process.arch,pdfjs:pdfVersion,dimensions:[900,1170],different,rows};
await writeFile(join(dir,'evidencias.json'),JSON.stringify(result,null,2));
const cards=rows.map((r,i)=>`<section><h2>${['Proposta A','A com marcador neutro','Proposta B'][i]}</h2><a href="${r.file}"><img src="${names[i]}.png" alt="Abrir ${names[i]}.pdf"></a><h3>${r.regions} regiões · ${r.findings.length} ocorrência${r.findings.length===1?'':'s'}</h3><p>${r.findings.length?'Revisar a região abaixo da assinatura comercial.':'Nenhum sinal nas regiões medidas.'}</p><a href="${r.report}">Relatório local →</a></section>`).join('');
await writeFile(join(dir,'index.html'),`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self' file:;style-src 'unsafe-inline'"><title>Ensaio local • PDF Trust Inspector</title><style>body{font:17px/1.45 system-ui;color:#193247;background:#f1f5f5;max-width:1140px;padding:4%;margin:auto}header,h3,a{color:#00605d}main{display:grid;gap:14px;grid-template-columns:repeat(3,1fr)}section{background:white;border:1px solid #dae2e1;padding:18px}section:nth-child(2){border-top:3px solid #b35826}h1{font: bold clamp(29px,3.4vw,45px)/1.12 Georgia;margin:15px 0}h2,h3{font-size:18px;margin:0 0 12px}img{width:100%;border:1px solid #e3e6e5;margin-bottom:12px}p{max-width:900px}header{font-size:13px;font-weight:bold;letter-spacing:.1em}@media(max-width:760px){main{grid-template-columns:1fr}}</style><header>PDF TRUST INSPECTOR • ${version} / ENSAIO LOCAL</header><h1>Dois PDFs diferentes. A mesma página na tela.</h1><p>O par A tem <b>${different} pixels diferentes em 1.053.000</b> na renderização de 900 × 1.170. O segundo PDF contém o código neutro “AMOSTRA DELFOS 017”, sem instrução. Abra a página ou o relatório de cada arquivo para conferir. B é a outra proposta comercial.</p><main>${cards}</main><p><b>O que foi medido:</b> uma execução do servidor MCP local por arquivo, sem modelo de linguagem. Houve comparação entre regiões de texto e pixels, não um teste de manipulação de decisões. Os tempos são observações isoladas.</p><a href="evidencias.json">Evidências, versões e hashes</a></html>`);
console.log(dir,JSON.stringify(result));
