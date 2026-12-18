import {copyFileSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
mkdirSync('site',{recursive:true});
const copy=(a,b)=>copyFileSync(a,`site/${b}`);
for(const file of ['index.html','app.css','app.js'])copy(`web/${file}`,file);
for(const file of ['measure.js','report.js'])copy(`dist/${file}`,file);
for(const file of ['pdf.min','pdf.worker.min'])copy(`node_modules/pdfjs-dist/build/${file}.mjs`,`${file}.js`);
copy('node_modules/pdfjs-dist/LICENSE','PDFJS-LICENSE.txt');
copy('LICENSE','LICENSE.txt');
const hashes=[];
for(const [i,name] of ['proposta-a.pdf','proposta-a-controle-visual.pdf'].entries()){
  copy('samples/'+name,`${i+1}.pdf`);
  hashes.push(createHash('sha256').update(readFileSync('samples/'+name)).digest('hex'));
}
writeFileSync('site/samples.js',`export const hashes=${JSON.stringify(hashes)};\n`);
writeFileSync('site/.nojekyll','');
