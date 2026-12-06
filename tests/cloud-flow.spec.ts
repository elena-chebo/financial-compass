import {test,expect} from '@playwright/test';
const env=(globalThis as unknown as {process:{env:Record<string,string|undefined>}}).process.env;
test('реальное облачное сохранение, повторное открытие, мобильный экран',async({page})=>{
 test.skip(!env.TEST_USER_A_EMAIL||!env.TEST_USER_A_PASSWORD,'Нужен подтверждённый тестовый пользователь.');
 await page.goto('/');await page.getByRole('button',{name:'Войти',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_A_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_A_PASSWORD!);
 await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Панель метрик',exact:true})).toHaveCount(0);
 const title=`Облачная проверка ${Date.now()}`;
 await page.getByLabel('Название покупки',{exact:true}).fill(title);await page.getByRole('button',{name:'Рассчитать последствия'}).click();
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Сценарий сохранён');await page.reload();
 await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(1);
 await page.locator('.saved').filter({has:page.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'Открыть и изменить'}).click();
 await page.getByLabel('Название покупки',{exact:true}).fill(title+' изменён');await page.getByRole('button',{name:'Рассчитать последствия'}).click();
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('status')).toContainText('Сценарий сохранён');
 await page.reload();await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:title+' изменён',exact:true})).toHaveCount(1);await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'test-results/cloud-saved-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Выйти',exact:true}).click();await expect(page.getByRole('heading',{name:title+' изменён',exact:true})).toHaveCount(0);
});

test('администратор видит метрики и журнал, но не чужие сценарии',async({page})=>{
 test.skip(!env.TEST_USER_B_EMAIL||!env.TEST_USER_B_PASSWORD,'Нужен второй тестовый пользователь.');
 await page.goto('/');await page.getByRole('button',{name:'Войти',exact:true}).click();
 await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_B_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_B_PASSWORD!);
 await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Панель метрик',exact:true}).click();await expect(page.getByRole('heading',{name:'Как считаются показатели'})).toBeVisible();
 await page.getByText(/Проверить исходные записи/).click();await expect(page.locator('tbody tr').first()).toBeVisible();
 await page.getByRole('checkbox',{name:'Учебные записи'}).uncheck();await expect(page.locator('tbody tr')).toHaveCount(0);
 await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:'Здесь появятся ваши планы'})).toBeVisible();
 await page.getByRole('button',{name:'Выйти',exact:true}).click();
});

test('ошибка облачного сохранения, повторная попытка и отсутствие дубля',async({page})=>{
 test.skip(!env.TEST_USER_A_EMAIL||!env.TEST_USER_A_PASSWORD,'Нужен подтверждённый тестовый пользователь.');
 await page.goto('/');await page.getByRole('button',{name:'Войти',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_A_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_A_PASSWORD!);await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();
 const title=`Проверка повтора ${Date.now()}`;await page.getByLabel('Название покупки',{exact:true}).fill(title);await page.getByRole('button',{name:'Рассчитать последствия'}).click();
 await page.route('**/rest/v1/scenarios*',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Тестовая недоступность хранилища'})}));
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'Подтвердить',exact:true})).toBeEnabled();
 await page.unroute('**/rest/v1/scenarios*');await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('status')).toContainText('Сценарий сохранён');
 await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(1);
});

test('потерянный ответ после записи не создаёт дубль при повторе',async({page})=>{
 test.skip(!env.TEST_USER_A_EMAIL||!env.TEST_USER_A_PASSWORD,'Нужен подтверждённый тестовый пользователь.');
 await page.goto('/');await page.getByRole('button',{name:'Войти',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_A_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_A_PASSWORD!);await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();
 const title=`Потерянный ответ ${Date.now()}`;await page.getByLabel('Название покупки',{exact:true}).fill(title);await page.getByRole('button',{name:'Рассчитать последствия'}).click();
 await page.route('**/rest/v1/scenarios*',async route=>{if(route.request().method()==='POST'){const res=await route.fetch();expect(res.ok()).toBe(true);await route.abort('failed');}else await route.continue();});
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible({timeout:20000});
 await page.unroute('**/rest/v1/scenarios*');await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('status')).toContainText('Сценарий сохранён');await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(1);
});

test('сохранение выбранных вариантов позже и дешевле',async({page})=>{
 test.skip(!env.TEST_USER_A_EMAIL||!env.TEST_USER_A_PASSWORD,'Нужен тестовый пользователь.');
 await page.goto('/');await page.getByRole('button',{name:'Войти',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_A_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_A_PASSWORD!);await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();
 for(const label of ['Купить позже','Купить дешевле']){
  await page.goto('/#calculator');await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();const title=`${label} ${Date.now()}`;await page.getByLabel('Название покупки',{exact:true}).fill(title);await page.getByRole('button',{name:'Рассчитать последствия'}).click();await page.locator('.scenario').filter({hasText:label}).click();await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('status')).toContainText('Сценарий сохранён');await page.reload();await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.locator('.saved').filter({hasText:title})).toContainText(label);
 }
});

test('значения панели совпадают с исходным журналом событий',async({page},testInfo)=>{
 test.skip(!env.TEST_USER_B_EMAIL||!env.TEST_USER_B_PASSWORD,'Нужен администратор.');
 const {createClient}=await import('@supabase/supabase-js');
 const db=createClient(env.TEST_SUPABASE_URL!,env.TEST_SUPABASE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const auth=await db.auth.signInWithPassword({email:env.TEST_USER_B_EMAIL!,password:env.TEST_USER_B_PASSWORD!});expect(auth.error).toBeNull();
 const raw:any[]=[];for(let offset=0;offset<10000;offset+=1000){const {data,error}=await db.from('events').select('*').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+999);expect(error).toBeNull();raw.push(...(data||[]));if(!data||data.length<1000)break;}
 await page.goto('/#metrics');await page.getByRole('button',{name:'Войти',exact:true}).click();await page.getByLabel('Email',{exact:true}).fill(env.TEST_USER_B_EMAIL!);await page.getByLabel('Пароль',{exact:true}).fill(env.TEST_USER_B_PASSWORD!);await page.getByRole('button',{name:'Войти',exact:true}).last().click();await expect(page.getByRole('heading',{name:'Как считаются показатели'})).toBeVisible();
 const snapshots=[];
 for(const mode of [true,false]){
  await page.getByRole('checkbox',{name:'Учебные записи'}).setChecked(mode);
  const rows=raw.filter(x=>x.is_educational===mode);
  const values={started:new Set(rows.filter(x=>x.kind==='started').map(x=>x.calculation_id)).size,completed:new Set(rows.filter(x=>x.kind==='completed').map(x=>x.calculation_id)).size,saved:new Set(rows.filter(x=>x.kind==='saved').map(x=>x.calculation_id)).size,save_error:rows.filter(x=>x.kind==='save_error').length};
  for(const [key,label] of [['started','Начатые'],['completed','Завершённые'],['saved','Сохранённые'],['save_error','Ошибки сохранения']] as const)await expect(page.locator('.metric').filter({hasText:label}).locator('strong')).toHaveText(String(values[key]));
  const latest=new Map();for(const e of rows.filter(x=>x.kind==='saved'))if(!latest.has(e.calculation_id))latest.set(e.calculation_id,e);
  const choices=Object.fromEntries(['now','later','cheaper'].map(c=>[c,[...latest.values()].filter(x=>x.choice===c).length]));
  for(const [c,label] of [['now','Купить сейчас'],['later','Купить позже'],['cheaper','Купить дешевле']])await expect(page.getByText(`${label}: ${choices[c]} (${latest.size?Math.round(choices[c]/latest.size*100):0}%)`,{exact:true})).toBeVisible();
  snapshots.push({is_educational:mode,...values,choices,event_ids:rows.map(x=>x.id)});
 }
 const snapshot={captured_at:new Date().toISOString(),url:page.url(),window_count:raw.length,metrics:snapshots};
 await testInfo.attach('metrics-audit',{body:JSON.stringify(snapshot,null,2),contentType:'application/json'});console.log('METRICS_AUDIT',JSON.stringify(snapshot));
 await page.getByRole('checkbox',{name:'Учебные записи'}).check();await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/metrics-production.png',fullPage:true});await page.getByRole('button',{name:'Калькулятор',exact:true}).click();await page.screenshot({path:'test-results/calculator-production-mobile.png',fullPage:true});
});
