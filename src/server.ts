#!/usr/bin/env node
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {realpathSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {analyze,snapshot,type Snapshot} from './core.js';
import {report} from './report.js';
import {status,version,type Result} from './contract.js';

type Slot={source:Snapshot, result?:Result, file?:string};
const ok=(data:Record<string,unknown>)=>({content:[{type:'text' as const,text:JSON.stringify(data)}],structuredContent:data});
const fail=(code:string)=>({isError:true,content:[{type:'text' as const,text:code}]});
async function start(args:string[]){
  let reports:string|undefined;
  if(args[0]==='--reports'){
    args.shift();reports=realpathSync(args.shift()!);
    if(!statSync(reports).isDirectory())throw Error();
  }
  if(!args.length||args.length>16||args.some(x=>x.startsWith('--')))throw Error();
  const slots=new Map<string,Slot>();let total=0;
  for(const [i,file] of args.entries()){
    const source=snapshot(file);
    if('data' in source)total+=source.data.length;
    if(total>32*1024*1024)throw Error();
    slots.set(`pdf_${i+1}`,{source});
  }
  const server=new McpServer({name:'pdf-trust-inspector',version});
  const inputSchema=z.strictObject({document:z.enum([...slots.keys()])});
  const readOnly={readOnlyHint:true,openWorldHint:false,idempotentHint:true};
  let busy=false;
  server.registerTool('inspect_pdf',{
    description:'Check text-region visibility in a PDF selected at startup. IDs follow startup order. No OCR. No result certifies safety.',
    inputSchema,annotations:readOnly
  },async({document})=>{
    const slot=slots.get(document)!;
    if('error' in slot.source)return fail(slot.source.error);
    if(!slot.result){
      if(busy)return fail('busy');
      busy=true;
      try{
        const r=await analyze(slot.source.data);
        if('error' in r)return fail(r.error);
        slot.result=r;
      }catch{return fail('unavailable')}finally{busy=false}
    }
    const r=slot.result;
    return ok({document,status:status(r),pages:r.pages,regions:r.checked,count:r.findings.length,scope:'rendered_region_variation_only',ocr:false});
  });
  server.registerTool('get_findings',{
    description:'Review numeric locations of findings after inspection. Box: left, top, right, bottom in percent, from upper left. No extracted text.',
    inputSchema,annotations:readOnly
  },({document})=>{
    const r=slots.get(document)!.result;
    return r?ok({document,status:status(r),findings:r.findings}):fail('inspect_first');
  });
  server.registerTool('generate_report',{
    description:'Write a local HTML report in the owner-configured reports folder. Does not open the report. Only available with --reports.',
    inputSchema,annotations:{readOnlyHint:false,openWorldHint:false,destructiveHint:false,idempotentHint:true}
  },({document})=>{
    if(!reports)return fail('reports_disabled');
    const slot=slots.get(document)!;
    if(!slot.result||'error' in slot.source)return fail('inspect_first');
    if(!slot.file){
      const file=`${document}-${randomUUID()}.html`;
      try{writeFileSync(join(reports,file),report(slot.result,slot.source.sha256),{mode:0o600,flag:'wx'});slot.file=file}
      catch{return fail('cannot_write')}
    }
    return ok({document,file:slot.file});
  });
  await server.connect(new StdioServerTransport());
}
start(process.argv.slice(2)).catch(()=>{console.error('Expected [--reports EXISTING_DIR] FILE.pdf ... (1–16 files, 32 MiB total).');process.exitCode=1});
