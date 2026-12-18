// Opcional: npm install --no-save --package-lock=false playwright; npx playwright install chromium
import {createRequire} from 'node:module';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.PW||'playwright');
let url=process.argv[2],server,browser;
try{
  if(!url){
    server=fork('web/local.mjs',{silent:true});server.stderr.pipe(process.stderr);
    url=(await once(server.stdout,'data'))[0].toString().trim();
  }
  const engine=process.env.WK?webkit:chromium;
  browser=await engine.launch({executablePath:process.env.WK||process.env.CHROMIUM});
  const dir=process.env.CAPTURE;
  for(const [width,height] of [[1320,900],[390,844]]){
    const page=await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(12500);
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,180))});
    page.on('request',r=>{if(r.method()!=='GET')requests.push(r.url())});
    const hit=id=>page.locator('#'+id).click();
    const capture=name=>dir?page.screenshot({path:`${dir}/${server?'mcp':'web'}-${width}-${name}.png`,fullPage:true}):null;
    await page.goto(url);
    await page.waitForSelector('#inspect:enabled');
    const mode=await page.locator('html').getAttribute('data-mode');assert.equal(mode,server?'mcp':'browser');
    await hit('inspect');await page.getByText('Nenhuma divergência detectada').waitFor();
    assert.match(await page.innerText('#status'),/16 regiões/);assert(!await page.isVisible('#locate'));
    const first=await page.locator('canvas').evaluate(c=>c.toDataURL());
    await hit('second');await page.waitForSelector('#inspect:enabled');
    assert.equal(await page.locator('canvas').evaluate(c=>c.toDataURL())===first,true);
    await hit('inspect');await page.getByText('Revisão indicada').waitFor();
    assert.match(await page.innerText('#status'),/17 regiões/);
    await hit('locate');await page.waitForSelector('#mark:visible');await hit('read');
    await page.getByText('AMOSTRA DELFOS 017',{exact:true}).waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await capture('marker');await hit('report');
    const frame=page.frameLocator('iframe');await frame.getByText('Verificação humana indicada').waitFor();
    const body=await frame.locator('body').innerText();
    const hash=createHash('sha256').update(readFileSync('samples/proposta-a-controle-visual.pdf')).digest('hex');
    assert(body.includes(hash)&&!body.includes('DELFOS')&&body.includes('Página 1'));
    await capture('report');await hit('done');await hit('first');await page.waitForSelector('#inspect:enabled');
    assert(!await page.isVisible('#text')&&!await page.isVisible('#mark')&&!await page.isVisible('#report'));
    assert.deepEqual(errors,[]);assert.equal(requests.length,server?4:0);
    console.log(engine.name(),url,width,mode,'OK: pixels, 16/17, marker, report, SHA-256, reset; POST:',requests.length);
    await page.close();
  }
}finally{await browser?.close();server?.disconnect()}
