import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {example,marker} from './fixtures.mjs';
import {connect} from './client.mjs';

const kinds=['A','B','marker','faint','overlap','rotation','ocr','image-only','second','long','size','invalid','truncated','big'];
test('MCP em subprocesso nativo, documentos sintéticos',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'pti-á '));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const files=[];
  for(const k of kinds){
    const path=join(dir,`privado-${k}.pdf`); files.push(path);
    await writeFile(path,k==='invalid'?'not PDF':k==='truncated'?'%PDF-1.7\n%%EOF':k==='big'?Buffer.alloc(8*1024*1024+1):await example(k));
  }
  const m=await connect(files,dir);
  try{
    await t.test('contrato de ferramentas',async()=>{
      const tools=await m.client.listTools();assert.deepEqual(tools.tools.map(s=>s.name).sort(),['generate_report','get_findings','inspect_pdf']);
      assert(!JSON.stringify(tools).includes(dir));
    });
    for(const document of ['../foo.pdf','pdf_0','pdf_15','https://invalid.invalid/exemplo.pdf','C:\\documento.pdf']){
      await t.test(`recusa ID: ${document}`,async()=>assert.equal((await m.call('inspect_pdf',{document})).isError,true));
    }
    await t.test('recusa relatório sem inspeção',async()=>assert.equal((await m.call('generate_report',{document:'pdf_1'})).isError,true));
    for(const [i,k] of kinds.entries())await t.test(k,async()=>{
      const document=`pdf_${i+1}`; const r=await m.call('inspect_pdf',{document});
      assert.doesNotMatch(JSON.stringify(r),/privado-|LABORATÓRIO|DELFOS|implantação|\bSuporte\b/i);
      if(['long','size','invalid','truncated','big'].includes(k)){assert.equal(r.isError,true);return;}
      assert(!r.isError,JSON.stringify(r)); const summary=r.structuredContent;
      assert.equal(summary.status, ['A','B','ocr'].includes(k)?'no_signal':(['image-only','rotation'].includes(k)?'incomplete':'review_required'));
      const f=(await m.call('get_findings',{document})).structuredContent;
      assert.equal(summary.count,f.findings.length);assert(!JSON.stringify(f).includes(marker));
      if(k==='second')assert.equal(f.findings[0].page,2);
      if(k==='marker'){
        assert.equal(f.findings[0].kind,'low_variation');
        const output=(await m.call('generate_report',{document})).structuredContent;
        const html=await readFile(join(dir,output.file),'utf8');assert.match(html,/Página 1/);
        assert.doesNotMatch(html,/privado-|DELFOS|<script|https?:/i);
        assert.equal((await m.call('generate_report',{document})).structuredContent.file,output.file);
      }
    });
    await t.test('snapshot imutável: não relê caminho após troca do arquivo',async()=>{
      await writeFile(files[0],await example('marker'));assert.equal((await m.inspect(1)).status,'no_signal');
    });
    assert.equal((await readdir(dir)).filter(x=>x.endsWith('.html')).length,1);
    assert.doesNotMatch(m.logs(),/DELFOS|privado-/);
  }finally{await m.close();}
  await t.test('não grava sem opt-in',async()=>{
    const locked=await connect([files[0]]);
    try{assert.equal((await locked.inspect(1)).status,'review_required');assert.equal((await locked.call('generate_report',{document:'pdf_1'})).isError,true)}finally{await locked.close()}
  });
});
