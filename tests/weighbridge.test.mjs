import test from 'node:test';
import assert from 'node:assert/strict';
import reader from '../WEIGHBRIDGE_FOR_USB/recognition.cjs';
test('plate validation and refusal of uncertain readings',async()=>{
 const result=(plate,readable=true)=>({candidates:[{content:{parts:[{text:JSON.stringify({plate,readable})}]}}]});
 assert.equal(reader.parse(result('p1234ab')),'P 1234 AB');
 assert.equal(reader.parse(result('P 1234 AB',false)),'');
 assert.equal(reader.parse(result('P 1234 AB or P 1234 AC')),'');
 const mock=async()=>Response.json(result('B 123 A'));
 assert.equal(await reader.recognize('data:image/jpeg;base64,/9j/AAAA',{GEMINI_API_KEY:'fake'},mock),'B 123 A');
 await assert.rejects(reader.recognize('data:image/jpeg;base64,/9j/AAAA',{GEMINI_API_KEY:'fake'},async()=>new Response('',{status:429})),/429/);
});
test('require agreement on every character before filling the plate',async()=>{
 const input={imageBase64:'data:image/jpeg;base64,/9j/AAAA',contrastBase64:'data:image/jpeg;base64,/9j/BBBB'};
 const env={GEMINI_API_KEY:'fake'};
 const read=async(second,readable=true)=>{
   const seen=[];
   const plate=await reader.verifyPlate(input,env,async(url,opts)=>{
     seen.push(JSON.parse(opts.body).contents[0].parts[1].inlineData.data);
     const result=seen.length===1?{plate:'L 1805 BO',readable:true}:{plate:second,readable};
     return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]});
   });
   assert.deepEqual(seen,['/9j/AAAA','/9j/BBBB']);
   return plate;
 };
 assert.equal(await read('l1805bo'),'L 1805 BO');
 await assert.rejects(read('L 1806 BO'),/berbeda/);
 await assert.rejects(read('L 1805 BQ'),/berbeda/);
 await assert.rejects(read('L 1805 BO',false),/belum jelas/);
 await assert.rejects(read('L I805 BO'),/belum jelas/);
});