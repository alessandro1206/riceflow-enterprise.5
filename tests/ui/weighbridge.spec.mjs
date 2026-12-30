import {test,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
test('Dahua still, crop, review and local photo isolation',async({page})=>{
 await page.addInitScript(()=>{
   window.calls=[];
   window.electronAPI={on:()=>()=>{},getSnapshot:async()=>{
    const c=document.createElement('canvas');c.width=1920;c.height=1080;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1920,1080);
    ctx.fillStyle='black';ctx.font='100px monospace';ctx.fillText('P 1234 AB',500,600);
    return c.toDataURL('image/jpeg');
   },runLocalAI:async({imageBase64,contrastBase64})=>{if(!contrastBase64||imageBase64===contrastBase64)throw Error('missing contrast image');const img=new Image();img.src=imageBase64;await img.decode();window.calls.push(img.width);return {success:true,plate:'P 1234 AB'}},
   confirmPlate:async p=>{window.calls.push(p.plate);return {webhookSent:true,webhookStatus:202}},
   startLiveFeed:async()=>({success:true,url:'http://127.0.0.1:9876'}),stopLiveFeed:async()=>{}};
 });
 await page.route('http://127.0.0.1:9876/**',r=>r.abort());
 await page.goto(pathToFileURL(resolve('WEIGHBRIDGE_FOR_USB/web/index.html')).href);
 const q=id=>page.locator('#'+id);
 await q('input-cam-ip').fill('mock');await q('btn-snapshot').click();
 await expect(q('crop')).toBeVisible();
 const b=await q('crop').boundingBox();
 await page.mouse.move(b.x+b.width*.2,b.y+b.height*.4);await page.mouse.down();
 await page.mouse.move(b.x+b.width*.7,b.y+b.height*.65);await page.mouse.up();
 await q('btn-run-ai').click();await expect(q('alpr-plate')).toHaveValue('P 1234 AB');
 const calls=await page.evaluate(()=>window.calls);expect(calls.length).toBe(1);expect(calls[0]).toBeLessThan(1100);
 await page.screenshot({path:'test-results/weighbridge.png',fullPage:true});
 await q('alpr-plate').fill('P 1234 AC');page.once('dialog',d=>d.accept());await q('confirm').click();
 await expect(q('confirm')).toBeDisabled();expect(await page.evaluate(()=>window.calls[1])).toBe('P 1234 AC');
 await q('btn-snapshot').click();
 await page.evaluate(()=>{window.previousRead=window.electronAPI.runLocalAI;window.electronAPI.runLocalAI=async()=>({success:false,error:'Dua hasil berbeda.'})});
 await q('btn-run-ai').click();await expect(q('alpr-status')).toContainText('berbeda');
 await expect(q('alpr-plate')).toHaveValue('');await expect(q('confirm')).toBeDisabled();
 await page.evaluate(()=>{window.electronAPI.runLocalAI=window.previousRead});
 await q('btn-live-toggle').click();await expect(q('btn-run-ai')).toBeDisabled();await expect(q('alpr-plate')).toHaveValue('');
 const img=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
 await q('input-local-photo').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
 await expect(q('crop')).toBeVisible();await q('btn-run-ai').click();await expect(q('alpr-plate')).toHaveValue('P 1234 AB');await expect(q('confirm')).toBeDisabled();
});