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