import {createCanvas} from '@napi-rs/canvas';
import {getDocument,Util} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {maxPages,maxFindings,type Result} from './contract.js';
import {Limit,measurePage} from './measure.js';
export {Limit,lowVariation} from './measure.js';

const assets=dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/package.json')));
// Callback para a comparação local dos pixels. Não exposto pelo MCP.
export async function inspect(bytes:Uint8Array, observe?:(page:number,rgba:Uint8ClampedArray)=>void):Promise<Result>{
  const task=getDocument({data:bytes,verbosity:0,stopAtErrors:true,disableFontFace:true,
    useSystemFonts:false,useWorkerFetch:false,useWasm:false,isOffscreenCanvasSupported:false,
    cMapUrl:join(assets,'cmaps')+'/',cMapPacked:true,standardFontDataUrl:join(assets,'standard_fonts')+'/',
    maxImageSize:12_000_000,enableXfa:false});
  try{
    const doc=await task.promise;
    if(doc.numPages>maxPages)throw new Limit();
    const out:Result={pages:doc.numPages,checked:0,findings:[]};
    const budget={work:0};
    for(let page=1;page<=doc.numPages;page++){
      if(out.findings.length>=maxFindings){out.findings.push({page,kind:'limit'});return out;}
      const p=await doc.getPage(page);
      const view=p.getViewport({scale:1.5});
      const W=Math.ceil(view.width),H=Math.ceil(view.height);
      if(!(W>0&&H>0&&W<=5000&&H<=5000&&W*H<=6_000_000))throw new Limit();
      const {items}=await p.getTextContent();
      if(items.length>6000)throw new Limit();
      const c=createCanvas(W,H);
      await p.render({canvas:c as unknown as HTMLCanvasElement,viewport:view}).promise;
      const ctx=c.getContext('2d');
      if(observe)observe(page,ctx.getImageData(0,0,W,H).data);
      const regions=items.flatMap(item=>'str' in item&&item.str.trim()?[{
        matrix:Util.transform(view.transform,item.transform),width:item.width*view.scale*view.userUnit
      }]:[]);
      measurePage(out,page,W,H,ctx,regions,budget,maxFindings);
      if(out.findings.length>maxFindings)return out;
      p.cleanup();
    }
    return out;
  }finally{await task.destroy();}
}
