import { test, expect } from '@playwright/test';

const cloudState = {piles:[{id:'A',type:'GKG',currentWeight:2500}],inventory:[{id:'p1',name:'Beras Premium',quantity:1200,unit:'kg'}],masterSuppliers:[],masterCustomers:[],productionBook:[],purchaseBook:[],salesBook:[],expenseBook:[],journal:[],accounts:[],logisticsEvents:[]};
async function mockApi(page,role='admin') {
  let saves=0;
  await page.route('**/api/**', async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS','access-control-expose-headers':'X-RiceFlow-Revision','X-RiceFlow-Revision':'test-revision','content-type':'application/json'};
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
    let body=[];
    if(path==='/api/auth/login')body={access_token:'mock-token',role,username:'Demo'};
    if(path==='/api/auth/me')body={role,username:'Demo'};
    if(path==='/api/state'){body=cloudState;if(request.method()==='POST'){saves++;body={success:true};}}
    if(path==='/api/brand-images')body={};
    return route.fulfill({status:200,headers,body:JSON.stringify(body)});
  });
  return ()=>saves;
}

test('login, initial cloud load does not write, and keyboard module navigation',async({page})=>{
  const saves=await mockApi(page);
  await page.goto('/');
  await page.getByRole('button',{name:'Portal Staf'}).click();
  await expect(page.getByRole('heading',{name:'Masuk ke workspace'})).toBeVisible();
  await page.screenshot({path:'test-results/login.png',fullPage:true});
  await page.getByLabel('Username').fill('Demo');
  await page.getByLabel('Password',{exact:true}).fill('demo-password');
  await page.getByRole('button',{name:'Masuk',exact:true}).click();
  await expect(page.getByRole('navigation',{name:'Modul RiceFlow'})).toBeVisible();
  await expect(page.getByText('Tersimpan',{exact:true})).toBeVisible();
  await page.waitForTimeout(700);
  expect(saves()).toBe(0);
  await page.screenshot({path:'test-results/workspace.png',fullPage:true});
  await page.keyboard.press('Control+k');
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox',{name:'Cari modul'}).fill('produksi');
  await dialog.getByRole('button',{name:'Produksi & Gabah'}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.rf-toolbar-title strong')).toHaveText('Produksi & Gabah');
});

test('mobile role-aware menu is usable and has no page overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await mockApi(page,'operator');
  await page.addInitScript(()=>localStorage.setItem('jwt_token','mock-token'));
  await page.goto('/');
  await expect(page.getByText('Tersimpan',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Buka menu'}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByRole('button',{name:'Produksi & Gabah'})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Manajemen Pengguna'})).toHaveCount(0);
  await dialog.getByRole('button',{name:'Dashboard'}).click();
  await expect(dialog).not.toBeVisible();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth > window.innerWidth+2);
  expect(overflow).toBe(false);
  await page.screenshot({path:'test-results/mobile.png',fullPage:true});
});
