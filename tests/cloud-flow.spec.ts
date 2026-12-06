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
