import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();});
test('расчёт, подтверждение, повторное открытие и редактирование',async({page})=>{
 await page.getByRole('button',{name:'Рассчитать последствия'}).click();
 await expect(page.getByLabel('Результат расчёта')).toContainText('300 000 ₽');
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();
 await page.getByRole('button',{name:'Отмена',exact:true}).click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('compass-scenarios')||'[]').length)).toBe(0);
 await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).evaluate(el=>{(el as HTMLButtonElement).click();(el as HTMLButtonElement).click();});
 await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:'Новый ноутбук'})).toHaveCount(1);
 await page.getByRole('button',{name:'Открыть и изменить'}).click();await page.getByLabel('Название покупки',{exact:true}).fill('Камера');
 await page.getByRole('button',{name:'Рассчитать последствия'}).click();await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();
 await page.reload();await page.getByRole('button',{name:'Мои сценарии',exact:true}).click();await expect(page.getByRole('heading',{name:'Камера'})).toHaveCount(1);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('compass-scenarios')||'[]').length)).toBe(1);
});
test('ошибка сохранения отображается и можно повторить',async({page})=>{
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('storage unavailable');};});
 await page.getByRole('button',{name:'Рассчитать последствия'}).click();await page.getByRole('button',{name:'Сохранить выбранный вариант'}).click();await page.getByRole('button',{name:'Подтвердить',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'Подтвердить',exact:true})).toBeEnabled();
});
test('мобильный экран без горизонтальной прокрутки',async({page})=>{await page.setViewportSize({width:390,height:844});await expect(page.getByRole('button',{name:'Рассчитать последствия'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.getByRole('button',{name:'Рассчитать последствия'}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);});

test('скриншоты для визуальной проверки',async({page})=>{await page.screenshot({path:'test-results/desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/mobile.png',fullPage:true});});
test('план на мобильном экране',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.getByRole('button',{name:'Рассчитать последствия'}).click()
 await page.locator('.scenario').nth(1).click()
 await expect(page.locator('.schedule tbody tr')).toHaveCount(3)
 await page.getByLabel('Ежемесячное пополнение').fill('40000')
 await expect(page.locator('.plan')).toContainText('не успеть')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
