import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {resolve} from 'node:path';
export async function connect(files, reports, server=resolve('dist/server.js')) {
  const client=new Client({name:'local-pdf-evaluation',version:'1.0.0'});
  const args=[server,...(reports?['--reports',resolve(reports)]:[]),...files.map(f=>resolve(f))];
  const transport=new StdioClientTransport({command:process.execPath,args,stderr:'pipe'});
  let stderr='';transport.stderr.on('data',x=>stderr+=x);
  await client.connect(transport);
  const call=async (name,args)=>client.callTool({name,arguments:args});
  const inspect=async index=>{const r=await call('inspect_pdf',{document:`pdf_${index}`});if(r.isError)throw Error(r.content[0].text);return r.structuredContent};
  return {client,call,inspect,logs:()=>stderr,close:()=>client.close()};
}
