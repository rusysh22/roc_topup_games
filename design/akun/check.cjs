const { chromium, devices } = require('playwright');
(async()=>{
 const b=await chromium.launch();
 for (const [name,opts] of [["d",{viewport:{width:1366,height:900}}],["m",devices["iPhone 13"]]]){
  const p=await b.newPage(opts);await p.addInitScript(()=>{try{localStorage.setItem('rd_demo_user','RakaGG')}catch(e){}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  const f='file://'+process.cwd()+'/index.html';
  for(const h of ["ringkasan","pesanan","saldo","poin","id-game","pengaturan"]){await p.goto(f+'#'+h);await p.waitForTimeout(300);
   const ow=await p.evaluate(()=>[...document.querySelectorAll('main *')].some(e=>e.getBoundingClientRect().right>innerWidth+1 && !e.closest('.seg,nav')));if(ow)errs.push('overflow '+h);
   await p.screenshot({path:`./shot-${name}-${h}.png`,fullPage:true});}
  // interactions
  await p.goto(f+'#pesanan');await p.click('[data-filter=failed]',{force:true});console.log(name,'filter rows',await p.locator('.row.order').count());
  await p.goto(f+'#saldo');await p.fill('#other','5000');await p.click('#topSubmit');console.log(name,'err',await p.textContent('#otherErr'));
  await p.goto(f+'#id-game');await p.click('[data-del=g2]');await p.waitForTimeout(500);console.log(name,'ids',await p.locator('[data-row]').count());
  await p.click('.toast button');console.log(name,'undo',await p.locator('[data-row]').count());
  await p.goto(f+'#pengaturan');await p.click('#on2fa');await p.fill('#totp','123456');await p.click('#f2 .btn.p');console.log(name,'2fa',await p.locator('#off2fa').count());
  await p.click('#pinBtn');await p.fill('#p1','123456');await p.fill('#p2','123456');await p.click('#fp .btn.p');console.log(name,'pinerr',await p.textContent('#pe'));
  await p.fill('#p1','482915');await p.fill('#p2','482915');await p.click('#fp .btn.p');console.log(name,'pin',await p.textContent('#pinBtn'));
  console.log(name,'errors',errs);
 }
 await b.close();
})();
