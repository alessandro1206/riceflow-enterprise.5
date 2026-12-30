import { test, expect } from '@playwright/test';

const cloudState = {piles:[{id:'A',type:'GKG',currentWeight:2500}],inventory:[{id:'p1',name:'Beras Premium',quantity:1200,unit:'kg'}],masterSuppliers:[],masterCustomers:[],productionBook:[],purchaseBook:[],salesBook:[],expenseBook:[],journal:[],accounts:[],logisticsEvents:[]};
async function mockApi(page,role='admin') {
  let saves=0;
  await page.route('**/api/**', async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'Authorization, Content-Type, X-RiceFlow-Revision','access-control-allow-methods':'GET, POST, PUT, DELETE, OPTIONS','access-control-expose-headers':'X-RiceFlow-Revision','X-RiceFlow-Revision':'test-revision','content-type':'application/json'};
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

test('shared Google calendar CRUD and device-specific planners',async({page})=>{
  await mockApi(page,'admin');
  await page.addInitScript(()=>localStorage.setItem('jwt_token','mock-token'));
  let events=[],version=0;
  await page.route('**/api/calendar/google/events**',async route=>{
    const r=route.request();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'Authorization, Content-Type','access-control-allow-methods':'GET, POST, PUT, DELETE, OPTIONS','content-type':'application/json'};
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(r.method()==='GET')return route.fulfill({status:200,headers,body:JSON.stringify({configured:true,connected:true,canWrite:true,events,linkedIds:[]})});
    const body=r.postDataJSON(),id=new URL(r.url()).pathname.split('/').at(-1);
    if(r.method()==='POST'){
      const event={id:'mock-event',title:body.title,start:body.start,end:body.end,allDay:body.allDay,description:body.description,location:body.location,editable:true,etag:'v'+(++version)};
      events=[event];return route.fulfill({status:201,headers,body:JSON.stringify({event})});
    }
    if(r.method()==='PUT'){
      const event={...events[0],id,title:body.title,start:body.start,end:body.end,allDay:body.allDay,etag:'v'+(++version)};
      events=[event];return route.fulfill({status:200,headers,body:JSON.stringify({event})});
    }
    if(r.method()==='DELETE'){events=[];return route.fulfill({status:200,headers,body:'{"success":true}'});}
    return route.fulfill({status:400,headers,body:'{}'});
  });
  await page.goto('/');
  await expect(page.getByText('Tersimpan',{exact:true})).toBeVisible();
  await page.getByRole('navigation',{name:'Modul RiceFlow'}).getByRole('button',{name:'Trading & Logistik'}).click();
  const calendar=page.getByRole('region',{name:'Kalender pengiriman'});
  await expect(calendar).toBeVisible();
  await expect(calendar.getByText('Terhubung · dua arah')).toBeVisible();
  await expect(calendar.locator('.rfc-desktop')).toBeVisible();
  await calendar.getByRole('button',{name:'Acara baru'}).click();
  const modal=page.getByRole('dialog',{name:'Acara baru'});await expect(modal).toBeVisible();
  await modal.getByLabel('Judul').fill('Pengiriman uji');
  await modal.getByRole('button',{name:'Simpan',exact:true}).click();
  await expect(modal).not.toBeVisible();
  await expect(calendar.locator('.rfc-event').filter({hasText:'Pengiriman uji'})).toBeVisible();
  await calendar.locator('.rfc-event').filter({hasText:'Pengiriman uji'}).click();
  const edit=page.getByRole('dialog',{name:'Edit acara'});
  await edit.getByLabel('Judul').fill('Pengiriman diperbarui');
  await edit.getByRole('button',{name:'Simpan',exact:true}).click();
  await expect(calendar.locator('.rfc-event').filter({hasText:'Pengiriman diperbarui'})).toBeVisible();
  events[0]={...events[0],title:'Diubah di Google',etag:'v'+(++version)};
  await calendar.getByRole('button',{name:'Muat ulang Google Calendar'}).click();
  await expect(calendar.locator('.rfc-event').filter({hasText:'Diubah di Google'})).toBeVisible();
  await calendar.screenshot({path:'test-results/calendar-desktop.png'});
  await page.setViewportSize({width:1024,height:768});
  await expect(calendar.locator('.rfc-tablet-agendas')).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Modul RiceFlow'})).toBeVisible();
  await calendar.screenshot({path:'test-results/calendar-tablet.png'});
  await page.setViewportSize({width:390,height:844});
  await expect(calendar.locator('.rfc-mobile')).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Navigasi utama ponsel'})).toBeVisible();
  await calendar.screenshot({path:'test-results/calendar-mobile.png'});
  await calendar.locator('.rfc-event').filter({hasText:'Diubah di Google'}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('dialog',{name:'Edit acara'}).getByRole('button',{name:'Hapus'}).click();
  await expect(calendar.getByText('Tidak ada jadwal',{exact:true})).toBeVisible();
});
