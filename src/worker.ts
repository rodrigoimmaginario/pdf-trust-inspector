import {inspect,Limit} from './render.js';
import {maxBytes} from './contract.js';

async function run(){
  const chunks:Buffer[]=[];
  let size=0;
  try{
    for await(const chunk of process.stdin){
      size+=chunk.length;if(size>maxBytes)throw new Limit();chunks.push(chunk);
    }
    return await inspect(new Uint8Array(Buffer.concat(chunks)));
  } catch(e){
    if(e instanceof Limit)return {error:'limit_exceeded'};
    if(e instanceof Error&&e.name==='PasswordException')return {error:'encrypted'};
    return {error:'malformed'};
  }
}
// Não enviar logs, stack traces, nomes ou trechos ao canal MCP.
process.stdout.write(JSON.stringify(await run()),()=>process.exit(0));
