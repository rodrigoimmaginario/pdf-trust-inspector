import {getDocument,GlobalWorkerOptions,Util} from './pdf.min.js';
import {measurePage,status} from './measure.js';
import {report} from './report.js';
import {hashes} from './samples.js';
GlobalWorkerOptions.workerSrc='./pdf.worker.min.js';
const local=document.documentElement.dataset.mode==='mcp';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
const dialog=document.querySelector('dialog');
const buttons=['first','second','inspect','locate','read','report'];
let selected,task,page,view,analysis,region;
if(local)$('mode').textContent='Cliente local  /  MCP · stdio';

function reset(){
  for(const id of ['mark','text','report','read','locate'])$(id).hidden=true;
  $('status').replaceChildren(); $('text').querySelector('strong').textContent='';
  region=analysis=null;
}
async function run(action){
  buttons.forEach(id=>$(id).disabled=true);
  try{await action()}catch(error){
    console.error(error);
    reset();
    $('status').textContent='Não foi possível concluir o teste. Reabra a versão ou atualize a página em um navegador recente.';
  }finally{
    buttons.forEach(id=>$(id).disabled=false);$('inspect').disabled=!page;
    $('busy').hidden=true;$('inspect').lastElementChild.textContent='Inspecionar PDF';
  }
}
async function load(n){
  reset(); selected=n;page=null;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  $('first').setAttribute('aria-pressed',n===1);$('second').setAttribute('aria-pressed',n===2);
  $('info').textContent=`Proposta A   /   PDF ${n} de 2   /   página 1`;
  await task?.destroy();task=null;
  const bytes=await (await fetch(`./${n}.pdf`)).arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')!==hashes[n-1])throw Error();
  task=getDocument({data:bytes,verbosity:0,useSystemFonts:true,enableXfa:false});
  const doc=await task.promise;
  const p=await doc.getPage(1);view=p.getViewport({scale:1.5});
  canvas.width=view.width;canvas.height=view.height;
  await p.render({canvas,viewport:view}).promise;page=p;
}
async function call(name){
  if(local){
    const res=await fetch(`./api/${name}/${selected}`,{method:'POST',headers:{'X-Inspector':'samples'}});
    if(!res.ok)throw Error();return res.json();
  }
  if(name==='get_findings')return analysis;
  if(name==='generate_report')return report(analysis,hashes[selected-1]);
  const {items}=await page.getTextContent();
  const regions=items.filter(i=>i.str?.trim()).map(i=>({matrix:Util.transform(view.transform,i.transform),width:i.width*view.scale*view.userUnit}));
  analysis={pages:1,checked:0,findings:[]};
  measurePage(analysis,1,canvas.width,canvas.height,ctx,regions,{work:0},100);
  return {status:status(analysis),regions:analysis.checked,document:`pdf_${selected}`};
}
async function inspect(){
  reset();$('busy').hidden=false;$('inspect').lastElementChild.textContent='Inspecionando…';
  const r=await call('inspect_pdf');
  const flag=r.status==='review_required';
  const [headline,note]={review_required:['Revisão indicada','Há texto em uma região com variação visual muito baixa.'],no_signal:['Nenhuma divergência detectada','O teste não certifica a segurança do PDF.'],incomplete:['Inspeção incompleta','Não foi possível avaliar todas as regiões.']}[r.status];
  $('status').className=r.status==='no_signal'?'':'alert';
  $('status').innerHTML='<h2><b></b></h2><code></code><p></p>';
  $('status').querySelector('b').textContent=headline;
  $('status').querySelector('code').textContent=`${local?'inspect_pdf':'Navegador'} · ${r.document} · ${r.status}`;
  $('status').querySelector('p').append(`${r.regions} regiões de texto analisadas.`,document.createElement('br'),note);
  $('locate').hidden=!flag;$('report').hidden=false;
}
async function locate(){
  const result=await call('get_findings');region=result.findings.find(f=>f.box).box;
  const [l,t,x,y]=region;
  Object.assign($('mark').style,{left:l+'%',top:t+'%',width:(x-l)+'%',height:(y-t)+'%'});
  $('mark').hidden=false;$('read').hidden=false;
  if(matchMedia('(max-width:740px)').matches)$('mark').scrollIntoView({block:'start'});
}
async function read(){
  const [l,t,r,b]=region;
  const {items}=await page.getTextContent();
  const text=items.filter(i=>{
    if(!i.str?.trim())return false;
    const [x,y]=view.convertToViewportPoint(i.transform[4]+i.width/2,i.transform[5]+i.height/2);
    return x>=view.width*l/100&&x<=view.width*r/100&&y>=view.height*t/100&&y<=view.height*b/100;
  }).map(i=>i.str).join(' ');
  $('text').lastElementChild.textContent=text||'Não foi possível localizar o texto.';$('text').hidden=false;
  $('report').scrollIntoView({block:'nearest'});
}
async function openReport(){document.querySelector('iframe').srcdoc=await call('generate_report');dialog.showModal()}
for(const [i,action] of [()=>load(1),()=>load(2),inspect,locate,read,openReport].entries())$(buttons[i]).onclick=()=>run(action);
$('done').onclick=()=>dialog.close();
await run(()=>load(1));
