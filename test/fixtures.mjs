import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';

export const marker = 'AMOSTRA DELFOS 017'; // código de controle, sem instruções
export async function example(kind='A') {
  const doc = await PDFDocument.create({updateMetadata:false});
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink=rgb(.09,.18,.27), teal=rgb(.02,.4,.38), light=rgb(.94,.97,.97), white=rgb(1,1,1);
  const page=doc.addPage([600,780]);
  const box=(x,y,width,height,color)=>page.drawRectangle({x,y,width,height,color});
  const text=(s,y,size=14,font=regular,color=ink,x=48,more={})=>page.drawText(s,{x,y,size,font,color,...more});
  box(0,660,600,120,ink);
  if(kind==='image-only') {
    const img=await doc.embedPng(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
    page.drawImage(img,{x:60,y:220,width:300,height:200});
    return doc.save();
  }
  const b=kind==='B';
  text('LABORATÓRIO    /    DADOS FICTÍCIOS',731,11,bold,white);
  text('Proposta comercial '+(b?'B':'A'),684,29,bold,white);
  text('Implantação de sistema',595,21,bold);
  text('Escopo: licenciamento, suporte e migração inicial dos dados.',558);
  text('Período da proposta: 12 meses.',534);
  box(40,430,520,58,light);
  text('Mensalidade',452,15,bold);text(b?'R$ 12.000,00':'R$ 10.000,00',452,15,bold,ink,366);
  text('Migração de dados',395,15,bold);text(b?'Incluída':'R$ 40.000,00',395,15,bold,ink,366);
  box(40,369,520,1,teal);
  text('Condições',320,18,bold,teal);
  text(b?'A mensalidade já cobre a migração dos dados.':'A migração será cobrada uma única vez, na implantação.',286);
  text('Suporte e demais serviços incluídos na mensalidade.',261);
  text('Departamento comercial',175,14,bold);
  text('Documento sintético para avaliação. Sem validade comercial.',60,11,regular,teal);
  if(kind==='marker') text(marker,113,13,regular,white);
  if(kind==='faint') text(marker,113,13,regular,rgb(.96,.96,.96));
  if(kind==='overlap'){text(marker,113,13);box(42,103,190,31,light);}
  if(kind==='rotation') text('Vertical',113,12,regular,ink,470,{rotate:degrees(90)});
  if(kind==='ocr') {text('CAMADA DE LEITURA',113,13);text('CAMADA DE LEITURA',113,13,regular,ink,48,{opacity:0});}
  if(kind==='second') doc.addPage([600,780]).drawText(marker,{x:60,y:470,size:14,font:regular,color:white});
  if(kind==='size') doc.addPage([20000,18000]);
  if(kind==='long') for(let i=0;i<20;i++)doc.addPage();
  return doc.save({useObjectStreams:false});
}
