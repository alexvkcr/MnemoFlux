import {test,expect} from '@playwright/test';
import {readFileSync,readdirSync} from 'node:fs';
import sharp from 'sharp';

const root=new URL('../../public/',import.meta.url);
const fixture={id:'es-abigarrar',language:'es',word:'Abigarrar',variants:['Abigarrado'],bridge:'Puente de prueba',association:'Escena de prueba',image:'images/es-abigarrar.webp',meanings:[{id:'es-abigarrar-1',revision:2,text:'Combinar colores de prueba.'},{id:'es-abigarrar-2',revision:1,text:'Reunir objetos de prueba.'}]};
const DAY=86400000;
const migration=Date.parse('2026-12-10T21:56:04Z');
const original={version:1,discoveries:[{wordId:fixture.id,language:'es',timestamp:migration-20*DAY}],favorites:[fixture.id],attempts:[0,2,5,8].map((day,i)=>({id:'old-'+i,wordId:fixture.id,language:'es',timestamp:migration-(10-day)*DAY,sessionId:'old-'+i,grade:i<2?'association':'immediate',custom:'dato histórico'})),custom:'conservado'};

async function useFixture(page,size=24){
 await page.clock.setFixedTime(new Date(migration+30*DAY));
 const bytes=await sharp({create:{width:size,height:Math.round(size*2/3),channels:3,background:'#773399'}}).webp().toBuffer();
 await page.route('**/catalog/*.json',route=>route.request().url().endsWith('/es.json')?route.fulfill({json:{version:1,entries:[fixture]}}):route.fulfill({status:404,body:''}));
 await page.route('**/images/es-abigarrar.webp',route=>route.fulfill({contentType:'image/webp',body:bytes}));
}
async function records(page,keys){
 return page.evaluate(async keys=>{
  const db=await new Promise((ok,fail)=>{const r=indexedDB.open('mnemoflux',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});
  return new Promise((ok,fail)=>{const tx=db.transaction('progress','readonly');const s=tx.objectStore('progress');const rs=keys.map(k=>s.get(k));tx.oncomplete=()=>{db.close();ok(rs.map(r=>r.result??null))};tx.onerror=()=>{db.close();fail(tx.error)};});
 },keys);
}
async function seed(page,value){
 // Initial page load creates the real IndexedDB schema; put only isolated fixture data.
 await page.goto('./');await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
 await page.evaluate(async value=>{
  const db=await new Promise((ok,fail)=>{const r=indexedDB.open('mnemoflux',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});
  await new Promise((ok,fail)=>{const tx=db.transaction('progress','readwrite');tx.objectStore('progress').put(value,'v1');tx.oncomplete=()=>ok();tx.onerror=()=>fail(tx.error)});db.close();
 },value);
 await page.reload();await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
}
async function navigate(page,name){
 const desktop=page.locator('.sidebar').getByRole('button',{name,exact:true});
 if(await desktop.isVisible()){await desktop.click();return}
 const mobile=page.locator('.mobile-nav').getByRole('button',{name,exact:true});
 if(await mobile.isVisible()){await mobile.click();return}
 await page.getByRole('button',{name:'Mostrar todas las secciones'}).click();
 await page.getByRole('navigation',{name:'Todas las secciones'}).getByRole('button',{name,exact:true}).click();
}
async function start(page,direction){
 await navigate(page,'Practicar');
 await page.getByRole('button',{name:'Repasar',exact:true}).click();
 await page.getByRole('combobox',{name:'Dirección',exact:true}).selectOption(direction);
 await page.getByRole('button',{name:/Comenzar sesión/}).click();
}
const card=page=>page.locator('.flashcard');
const boxes=page=>card(page).locator('.meaning-box');
async function traditionalReveal(page){
 await card(page).getByRole('button',{name:/Mostrar respuesta/}).click();
 await card(page).getByRole('button',{name:/Evaluar recuerdo/}).click();
}
async function waitAttempts(page,count){
 await expect.poll(async()=>{const [raw]=await records(page,['v1']);return raw?.attempts?.length||0;}).toBe(count);
 return (await records(page,['v1']))[0];
}
function watchErrors(page){
 const errors=[];page.on('pageerror',err=>errors.push(err.message));return errors;
}

test('published build loads actual catalog, library, illustrations and statistics',async({page})=>{
 const errors=watchErrors(page);
 const all=readdirSync(new URL('catalog/',root)).filter(f=>/^[a-z]{2}\.json$/.test(f)).flatMap(f=>{const s=JSON.parse(readFileSync(new URL('catalog/'+f,root),'utf8'));return Array.isArray(s)?s:s.entries});
 await page.goto('./');
 await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
 await expect(page.locator('.stat').filter({hasText:'Palabras disponibles'}).locator('strong')).toHaveText(String(all.length));
 await navigate(page,'Vocabulario');
 const spanish=all.filter(e=>e.language==='es');
 const illustrated=spanish.find(e=>e.image);
 if(illustrated){
  await page.getByPlaceholder('Buscar palabra, significado o puente…').fill(illustrated.word);
  const row=page.locator('.word-row').filter({has:page.getByRole('heading',{name:illustrated.word,exact:false})}).first();
  await expect(row).toBeVisible();await row.getByText('Ver asociación',{exact:true}).click();
  const img=row.locator('img');await img.scrollIntoViewIfNeeded();
  await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 }
 await navigate(page,'Estadísticas');await expect(page.getByRole('heading',{name:'Seguimiento de acepciones'})).toBeVisible();
 await expect(page.locator('.sense-metrics').first().locator('strong').first()).toHaveText(String(all.reduce((n,e)=>n+(e.meanings?.length||1),0)));
 expect(errors).toEqual([]);
});

test('legacy history migrates lazily; partial and retry persist exact IDs and preserve mastery',async({page})=>{
 const errors=watchErrors(page);await useFixture(page);await seed(page,original);
 expect((await records(page,['v1','v1-before-migration','v2-last-good']))).toEqual([original,null,null]);
 await expect(page.locator('.stat').filter({hasText:'Dominadas'}).locator('strong')).toHaveText('1');
 await start(page,'word-to-meaning');await expect(boxes(page)).toHaveCount(0);await expect(card(page).getByRole('heading',{name:'Abigarrar / Abigarrado'})).toBeVisible();
 await traditionalReveal(page);await expect(boxes(page)).toHaveCount(2);
 await card(page).getByRole('button',{name:'Recuerdo parcial',exact:true}).click();
 const confirm=card(page).getByRole('button',{name:/Confirmar recuerdo parcial/});
 await expect(confirm).toBeDisabled();
 await card(page).getByLabel(fixture.meanings[0].text,{exact:true}).check();
 await card(page).getByLabel(fixture.meanings[1].text,{exact:true}).check();await expect(confirm).toBeDisabled();
 await card(page).getByLabel(fixture.meanings[1].text,{exact:true}).uncheck();await confirm.click();
 const p=await waitAttempts(page,5);expect(p.attempts.at(-1).grade).toBe('partial');expect(p.attempts.at(-1).meaningRecall.recalledIds).toEqual([fixture.meanings[0].id]);expect(p.attempts.at(-1).meaningRecall.tested).toEqual(fixture.meanings.map(({id,revision})=>({id,revision})));
 await expect(boxes(page)).toHaveCount(0);await traditionalReveal(page);await card(page).getByRole('button',{name:'Inmediatamente',exact:true}).click();
 await expect(page.getByRole('heading',{name:'¡Buen trabajo!'})).toBeVisible();
 const saved=await waitAttempts(page,6);expect(saved.attempts.at(-1).repeatInSession).toBe(true);expect(saved.version).toBe(2);expect(saved.attempts.slice(0,4)).toEqual(original.attempts);expect(saved.discoveries).toEqual(original.discoveries);expect(saved.favorites).toEqual(original.favorites);expect(saved.custom).toBe(original.custom);
 const [backup,shadow]=await records(page,['v1-before-migration','v2-last-good']);expect(backup).toEqual(original);expect(shadow).toEqual(saved);
 await page.reload();await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();await expect(page.locator('.stat').filter({hasText:'Dominadas'}).locator('strong')).toHaveText('1');
 await navigate(page,'Revisar');await page.getByRole('button',{name:/Ver ficha y estadísticas de Abigarrar/}).click();
 await expect(page.getByRole('heading',{name:'Seguimiento por acepción'})).toBeVisible();await expect(page.locator('.sense-stat-card')).toHaveCount(2);
 await expect(page.locator('.sense-stat-card').nth(1)).toContainText('Último resultado fallido');
 await page.getByRole('button',{name:'Cerrar ficha'}).click();
 await start(page,'meaning-to-word');await expect(boxes(page)).toHaveCount(1);await expect(boxes(page)).toHaveText(fixture.meanings[1].text);
 await traditionalReveal(page);await expect(boxes(page)).toHaveCount(1);await expect(card(page).getByRole('button',{name:'Recuerdo parcial',exact:true})).toHaveCount(0);
 await card(page).getByRole('button',{name:'Inmediatamente',exact:true}).click();
 const recognized=await waitAttempts(page,7);expect(recognized.attempts.at(-1).meaningRecall).toEqual({tested:[{id:fixture.meanings[1].id,revision:1}],recalledIds:[],wordRecalled:true});
 expect(errors).toEqual([]);
});

test('assisted modes keep separate evidence and do not alter traditional mastery or due date',async({page})=>{
 await useFixture(page);await seed(page,original);
 await start(page,'keys-to-word-meaning');await expect(card(page)).toContainText(fixture.bridge);await expect(boxes(page)).toHaveCount(0);await expect(card(page).locator('img')).toHaveCount(0);
 await card(page).getByRole('button',{name:/Mostrar respuesta/}).click();await expect(boxes(page)).toHaveCount(2);await expect(card(page).locator('img')).toHaveCount(1);
 await card(page).getByRole('button',{name:'Recuerdo parcial',exact:true}).click();
 await card(page).getByLabel(/Palabra: Abigarrar/).check();await card(page).getByLabel(fixture.meanings[1].text,{exact:true}).check();await card(page).getByRole('button',{name:/Confirmar recuerdo parcial/}).click();
 const partial=await waitAttempts(page,5);expect(partial.attempts.at(-1).meaningRecall.wordRecalled).toBe(true);expect(partial.attempts.at(-1).meaningRecall.recalledIds).toEqual([fixture.meanings[1].id]);
 await start(page,'association-to-word-meaning');await expect(card(page).locator('img')).toHaveCount(1);await expect(boxes(page)).toHaveCount(0);
 await card(page).getByRole('button',{name:/Mostrar respuesta/}).click();await card(page).getByRole('button',{name:'Palabra y todas las acepciones'}).click();
 await waitAttempts(page,6);await navigate(page,'Inicio');await expect(page.locator('.stat').filter({hasText:'Dominadas'}).locator('strong')).toHaveText('1');
 await navigate(page,'Estadísticas');await expect(page.locator('.panel').filter({has:page.getByRole('heading',{name:'Repasos solo con claves',exact:true})}).getByText('Parciales',{exact:true})).toBeVisible();
 await expect(page.locator('.history')).toContainText('solo claves');
});

test('real IndexedDB rejects a stale tab and retains both exportable states',async({page,context})=>{
 await useFixture(page);await seed(page,original);
 const other=await context.newPage();await useFixture(other);await other.goto('./');await expect(other.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
 await navigate(page,'Vocabulario');await page.locator('.word-row .icon-button').click();
 await expect.poll(async()=>{const [raw]=await records(page,['v1']);return raw?.favorites?.length}).toBe(0);
 await navigate(other,'Vocabulario');await other.locator('.word-row .icon-button').click();
 await expect(other.getByRole('alert')).toContainText('Progreso protegido: escritura bloqueada');
 await expect(other.getByRole('button',{name:'Exportar estado de esta pestaña'})).toBeVisible();
 const [stored,shadow,backup]=await records(page,['v1','v2-last-good','v1-before-migration']);
 expect(stored.favorites).toEqual([]);expect(stored).toEqual(shadow);expect(backup).toEqual(original);expect(stored.attempts).toEqual(original.attempts);
 await other.close();
});

test('export and import use versioned JSON and keep the displaced history recoverable',async({page})=>{
 await useFixture(page);await seed(page,original);
 await navigate(page,'Ajustes');
 const exported=page.waitForEvent('download');
 await page.getByRole('button',{name:'Exportar progreso',exact:true}).click();
 const file=await exported;
 expect(JSON.parse(readFileSync(await file.path(),'utf8'))).toEqual({...original,version:2});
 expect((await records(page,['v1']))[0]).toEqual(original);
 const replacement={...original,version:1,favorites:[],attempts:original.attempts.slice(0,2)};
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('input[type=file]').setInputFiles({name:'fixture-v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replacement))});
 await expect(page.getByRole('status')).toContainText('Progreso importado correctamente.');
 const [current,displaced,initial,shadow]=await records(page,['v1','v1-before-replacement','v1-before-migration','v2-last-good']);
 expect(current).toEqual({...replacement,version:2});expect(displaced).toEqual(original);expect(initial).toEqual(original);expect(shadow).toEqual(current);
 await page.reload();await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
 expect((await records(page,['v1']))[0]).toEqual(current);
});

async function verifyViewer(page,scope,{escape=false}={}){
 const trigger=scope.getByRole('button',{name:/Ampliar ilustración de/});
 await expect(trigger).toBeVisible();
 const before=(await records(page,['v1','v2-last-good','v1-before-migration']));
 const startScroll=await page.evaluate(()=>window.scrollY);
 const pages=page.context().pages().length;
 await trigger.click();
 const viewer=page.getByRole('dialog',{name:/Imagen ampliada de/});
 const close=viewer.getByRole('button',{name:'Cerrar imagen ampliada'});
 await expect(viewer).toBeVisible();await expect(close).toBeFocused();
 const img=viewer.getByRole('img',{name:/Ilustración de la asociación mnemotécnica de/});
 await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 const metrics=await img.evaluate(el=>{const r=el.getBoundingClientRect();const d=el.closest('dialog').getBoundingClientRect();return {w:r.width,h:r.height,nw:el.naturalWidth,nh:el.naturalHeight,viewport:window.innerWidth,viewportHeight:window.innerHeight,dialogWidth:d.width,dialogHeight:d.height,top:r.top,bottom:r.bottom,fit:getComputedStyle(el).objectFit,mobile:matchMedia('(max-width:767px),(pointer:coarse)').matches};});
 expect(metrics.fit).toBe('contain');expect(metrics.dialogWidth).toBeCloseTo(metrics.viewport,0);expect(metrics.dialogHeight).toBeCloseTo(metrics.viewportHeight,0);
 expect(metrics.w).toBeLessThanOrEqual(metrics.viewport+1);expect(metrics.h).toBeLessThanOrEqual(metrics.viewportHeight+1);
 if(metrics.mobile){expect(metrics.w).toBeCloseTo(metrics.viewport,0);}
 else{expect(metrics.w).toBeLessThanOrEqual(metrics.nw+1);expect(metrics.h).toBeLessThanOrEqual(metrics.nh+1);if(metrics.nw<metrics.viewport-32&&metrics.nh<metrics.viewportHeight-68){expect(metrics.w).toBeCloseTo(metrics.nw,0);expect(metrics.h).toBeCloseTo(metrics.nh,0);}}
 // Tab may move within the native dialog or temporarily to browser chrome,
 // but must never focus background controls.
 await page.keyboard.press('Tab');
 expect(await page.evaluate(()=>document.activeElement===document.body||!!document.activeElement?.closest('.association-lightbox'))).toBe(true);
 if(escape)await page.keyboard.press('Escape');else await close.click();
 await expect(viewer).toHaveCount(0);await expect(trigger).toBeFocused();
 expect(page.context().pages().length).toBe(pages);
 expect(await records(page,['v1','v2-last-good','v1-before-migration'])).toEqual(before);
 // Focus restoration uses preventScroll; the page stays where it was after
 // Playwright's automatic scrolling to the trigger.
 expect(await page.evaluate(()=>document.body.style.overflow)).toBe('');
 return startScroll;
}

test('lightbox in library and nested review: size, close, Escape and unchanged history',async({page})=>{
 const errors=watchErrors(page);await useFixture(page,640);await seed(page,original);
 await navigate(page,'Vocabulario');const row=page.locator('.word-row');await row.getByText('Ver asociación',{exact:true}).click();
 await verifyViewer(page,row);
 await expect(row.locator('details')).toHaveAttribute('open','');
 await navigate(page,'Revisar');await page.getByRole('button',{name:/Ver ficha y estadísticas de Abigarrar/}).click();
 const detail=page.locator('.review-modal');
 await verifyViewer(page,detail,{escape:true});
 await expect(detail).toBeVisible();await expect(detail.getByRole('heading',{name:'Seguimiento por acepción'})).toBeVisible();
 await page.keyboard.press('Escape');await expect(detail).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('lightbox preserves discovery, review question and reveal state',async({page})=>{
 await useFixture(page,1536);await page.goto('./');await expect(page.getByRole('heading',{name:'Una palabra cada vez.'})).toBeVisible();
 await navigate(page,'Practicar');await page.getByRole('button',{name:'Descubrir',exact:true}).click();await page.getByRole('button',{name:/Comenzar sesión/}).click();
 await verifyViewer(page,card(page));await expect(card(page).getByRole('button',{name:/He visualizado la asociación/})).toBeVisible();
 await card(page).getByRole('button',{name:/He visualizado la asociación/}).click();await expect(page.getByRole('heading',{name:'¡Buen trabajo!'})).toBeVisible();
 await expect.poll(async()=>{const [raw]=await records(page,['v1']);return raw?.discoveries.length||0}).toBe(1);
 await start(page,'meaning-to-word');await expect(card(page).locator('img')).toHaveCount(0);
 await card(page).getByRole('button',{name:/Necesito una pista/}).click();await verifyViewer(page,card(page));
 await expect(card(page).getByRole('button',{name:/Evaluar recuerdo/})).toBeVisible();
 await navigate(page,'Inicio');await start(page,'association-to-word-meaning');
 await verifyViewer(page,card(page),{escape:true});await expect(card(page).getByRole('button',{name:/Mostrar respuesta/})).toBeVisible();
 await expect(boxes(page)).toHaveCount(0);
});
