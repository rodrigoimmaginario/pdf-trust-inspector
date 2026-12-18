import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,snapshot} from '../dist/core.js';
import {result,status} from '../dist/contract.js';
import {example} from './fixtures.mjs';

test('interrompe o processo sem emitir falso negativo',async()=>{
  const r=await analyze(Buffer.from(await example('A')),1);
  assert.equal(r.error,'timeout');
});
test('nega arquivo ausente e extensão errada',()=>{
  assert.equal(snapshot('missing.pdf').error,'invalid_input');
  assert.equal(snapshot('package.json').error,'invalid_input');
});
test('contrato rejeita texto livre do processo de leitura',()=>{
  assert(!result.safeParse({pages:1,checked:2,findings:[{kind:'low_variation',page:1,text:'amostra'}]}).success);
});
test('inspeção parcial prevalece mesmo com divergências',()=>{
  assert.equal(status({pages:2,checked:2,findings:[{kind:'low_variation',page:1},{kind:'no_text',page:2}]}),'incomplete');
});
test('rejeita coordenadas fora de escala e números inválidos',()=>{
  for(const v of [-1,101,Number.NaN])assert(!result.safeParse({pages:1,checked:1,findings:[{page:1,kind:'low_variation',box:[0,0,1,v]}]}).success);
});
