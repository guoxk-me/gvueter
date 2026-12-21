import { expect, test, type Page } from '@playwright/test';
async function login(page: Page, operator = false) {
  await page.goto('/login');
  await page.getByLabel('用户名', { exact: true }).fill(operator ? 'lin.wei' : 'admin');
  await page.getByLabel('密码', { exact: true }).fill(operator ? 'demo-only' : '123456');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}
const task = '把林微调到研发中心，并通知她';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const toolbar = (page: Page) => page.locator('header').getByRole('button', { name: 'AI 助手' });
const sidebar = (page: Page) =>
  page.locator('#app-sidebar').getByRole('button', { name: 'AI 助手' });
const input = (page: Page) => page.getByPlaceholder('描述任务，Enter 发送');
async function send(page: Page, text: string) {
  await input(page).fill(text);
  await button(page, '发送').click();
}
test('checks both changes, resumes the pending batch and starts a fresh task from history', async ({
  page,
}) => {
  await login(page);
  await toolbar(page).click();
  await send(page, task);
  await expect(page.getByText('确认以下变更')).toBeInViewport();
  await expect(button(page, '确认执行')).toBeInViewport();
  await expect(page.getByText(/产品设计部 → 研发中心/)).toBeVisible();
  await expect(page.getByText(/收件人 1 人/)).toBeVisible();
  await page.reload();
  await expect(sidebar(page)).toHaveAttribute('aria-description', '待确认');
  await toolbar(page).click();
  await button(page, '继续').click();
  await button(page, '确认执行').click();
  await expect(page.getByText('已完成确认的操作。')).toBeVisible();
  const dialog = page.getByRole('dialog', { name: 'AI 助手' });
  await expect(dialog).toHaveClass(/shell-theme/);
  const stepsToggle = page.getByRole('button', { name: /已完成 .* 步/ });
  await expect(stepsToggle).toHaveAttribute('aria-expanded', 'false');
  await stepsToggle.click();
  await expect(stepsToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByText('查询组织架构')).toBeVisible();
  await expect(dialog.getByText('调动成员', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: '历史任务' }).click();
  await page.getByPlaceholder('搜索历史任务').fill('林微');
  await button(page, '筛选').click();
  await button(page, '照这个再做一次').click();
  await expect(input(page)).toHaveValue(/^参考任务 #/);
  await button(page, '发送').click();
  await expect(page.getByText(/研发中心 → 研发中心/)).toBeVisible();
  await button(page, '拒绝').click();
  await expect(page.getByText('已拒绝，未执行变更。')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'AI 助手' })).toBeHidden();
  await expect(toolbar(page)).toBeFocused();
  await page.keyboard.press('Control+j');
  await expect(input(page)).toBeVisible();
});
test('revises a proposal and allows stop before authorization', async ({ page }) => {
  await login(page);
  await toolbar(page).click();
  await send(page, task);
  await button(page, '修改').click();
  await page.getByPlaceholder('描述需要修改的内容').fill('请下周一到研发中心报到');
  await button(page, '重新拟定').click();
  await expect(page.getByText(/请下周一到研发中心报到/)).toBeVisible();
  await button(page, '停止').click();
  await expect(page.getByText('已停止', { exact: true })).toBeVisible();
  await expect(button(page, '确认执行')).toBeHidden();
});
test('hides the assistant from an account without read:Ai', async ({ page }) => {
  await login(page, true);
  await expect(page.locator('header h1')).toBeVisible();
  await expect(button(page, 'AI 助手')).toHaveCount(0);
  await page.keyboard.press('Control+j');
  await expect(input(page)).toHaveCount(0);
  await button(page, '搜索菜单').click();
  await page.getByRole('combobox', { name: '菜单名称' }).fill('AI');
  await expect(page.getByRole('option', { name: 'AI 助手' })).toHaveCount(0);
});
test.describe('mobile assistant', () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true });
  test('switches modes by keyboard and touch without exposing writes in read-only mode', async ({
    page,
  }) => {
    await login(page);
    const menu = button(page, '打开导航菜单');
    await menu.tap();
    await expect(sidebar(page)).toBeVisible();
    expect((await sidebar(page).boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(sidebar(page).locator('kbd')).toBeHidden();
    await sidebar(page).tap();
    await expect(input(page)).toBeVisible();
    await expect(page.locator('#mobile-navigation')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await toolbar(page).tap();
    const mode = page.getByRole('combobox', { name: '操作模式' });
    await mode.tap();
    const option = page.getByRole('option', { name: '只读' });
    await expect(option).toBeVisible();
    expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(40);
    await option.tap();
    await send(page, task);
    await expect(page.getByText(/只读模式不会写入/)).toBeVisible();
    await expect(button(page, '确认执行')).toBeHidden();
    await send(page, '研发中心现在有几个人？');
    await expect(page.getByText(/研发中心目前有/)).toBeVisible();
    await expect(mode).toBeEnabled();
    await mode.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('option', { name: '执行' })).toBeVisible();
    // AI modified: Reka focuses the current option after the popover has positioned itself.
    await expect(option).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('option', { name: '执行' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(mode).toHaveText('执行');
    expect(
      await page.getByRole('dialog').evaluate((panel) => panel.scrollWidth <= panel.clientWidth),
    ).toBe(true);
  });
});

// AI modified: lose just the notification request and verify a refresh reuses its receipt.
test('a failed notification retries alone with its original operation ID', async ({ page }) => {
  await page.addInitScript(() => {
    const sendRequest = XMLHttpRequest.prototype.send;
    const setHeader = XMLHttpRequest.prototype.setRequestHeader;
    const receipts = new WeakMap<XMLHttpRequest, string>();
    XMLHttpRequest.prototype.setRequestHeader = function (name, header) {
      if (name.toLowerCase() === 'x-operation-id') receipts.set(this, header);
      setHeader.call(this, name, header);
    };
    XMLHttpRequest.prototype.send = function (body) {
      const receipt = receipts.get(this);
      if (receipt) {
        const key =
          typeof body === 'string' && body.includes('targetDepartmentId') ? 'transfers' : 'notices';
        const calls: string[] = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        calls.push(receipt);
        sessionStorage.setItem(key, JSON.stringify(calls));
        if (key === 'notices' && calls.length === 1) {
          this.dispatchEvent(new ProgressEvent('error'));
          return;
        }
      }
      sendRequest.call(this, body);
    };
  });
  await login(page);
  await toolbar(page).click();
  await send(page, task);
  await button(page, '确认执行').click();
  await expect(page.getByText(/写入未确认/)).toBeVisible();
  await page.reload();
  await toolbar(page).click();
  await button(page, '继续').click();
  await expect(page.getByText('已完成确认的操作。')).toBeVisible();
  const [transfers, notices] = await page.evaluate(() =>
    ['transfers', 'notices'].map(
      (key) => JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[],
    ),
  );
  expect(transfers).toHaveLength(1);
  expect(notices).toHaveLength(2);
  expect(notices![0]).toEqual(notices![1]);
  expect(transfers![0]).not.toEqual(notices![0]);
});

// AI modified: a lost stop request must dismiss the pending approval and never resume implicitly.
test('stops locally and reloads the pending task if cancellation loses its connection', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const sendRequest = XMLHttpRequest.prototype.send;
    let isOffline = true;
    XMLHttpRequest.prototype.send = function (body) {
      if (isOffline && typeof body === 'string' && body.includes('"kind":"cancel"')) {
        isOffline = false;
        this.dispatchEvent(new ProgressEvent('error'));
        return;
      }
      sendRequest.call(this, body);
    };
  });
  await login(page);
  await toolbar(page).click();
  await send(page, task);
  await expect(button(page, '确认执行')).toBeVisible();
  await button(page, '停止').click();
  await expect(page.getByText('加载失败，请重试。')).toBeVisible();
  await expect(button(page, '确认执行')).toBeHidden();
  await button(page, '重试').click();
  await expect(button(page, '继续')).toBeVisible();
  await expect(button(page, '确认执行')).toBeHidden();
  await button(page, '停止').click();
  await expect(page.getByText('已停止', { exact: true })).toBeVisible();
});

// AI modified: a partial answer must reach the screen before the completed transcript replaces it.
test('streams a single reply and respects scrolling away from the latest text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await login(page);
  await toolbar(page).click();
  const feed = page.getByRole('region', { name: '对话', exact: true });
  const live = feed.locator('.ai-markdown[aria-busy="true"]');
  const question = '研发中心现在有几个人？';
  await send(page, question);
  await expect(live).toContainText('研发中心');
  await expect(live).not.toContainText('主要职责');
  await expect(feed.getByRole('button', { name: '已完成 1/1 步' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(live.locator('strong')).toHaveText(/^\d+$/);
  await expect(input(page)).toBeEnabled();
  await expect(live).toHaveCount(0);
  await expect(feed.locator('.ai-markdown')).toContainText('平台研发、架构与基础服务');

  await send(page, question);
  await expect(live).toContainText('研发中心');
  await feed.evaluate((panel) => panel.scrollTo(0, 0));
  const latest = button(page, '回到最新');
  await expect(latest).toBeVisible();
  await expect(input(page)).toBeEnabled();
  expect(await feed.evaluate((panel) => panel.scrollTop)).toBe(0);
  await expect(feed.locator('.ai-markdown')).toHaveCount(2);
  await latest.click();
  await expect(latest).toBeHidden();
  await expect
    .poll(() => feed.evaluate((panel) => panel.scrollHeight - panel.scrollTop - panel.clientHeight))
    .toBeLessThan(2);
});

test('stopping mid-sentence prevents a late approval or a saved reply', async ({ page }) => {
  await login(page);
  await toolbar(page).click();
  await send(page, task);
  const feed = page.getByRole('region', { name: '对话', exact: true });
  await expect(feed.locator('.ai-markdown[aria-busy="true"]')).toContainText('请核对');
  await button(page, '停止').click();
  await expect(feed.getByText('已停止', { exact: true })).toBeVisible();
  await expect(feed.locator('.ai-markdown')).toHaveCount(0);
  await page.reload();
  await toolbar(page).click();
  await expect(feed.getByText('已停止', { exact: true })).toBeVisible();
  await expect(feed.locator('.ai-markdown')).toHaveCount(0);
  await expect(button(page, '确认执行')).toBeHidden();
});

// AI modified: launchers are actions, so the active page, tabs and unsent draft must survive a round trip.
test('shares the assistant across sidebar, search, toolbar and shortcut without navigating', async ({
  page,
}) => {
  await login(page);
  const rail = sidebar(page);
  await expect(rail).toBeVisible();
  await expect(rail.locator('kbd')).toHaveText(/^(⌘|Ctrl) J$/);
  expect(await rail.evaluate((node) => node.previousElementSibling?.getAttribute('href'))).toBe(
    '/',
  );
  await page.locator('#app-sidebar').getByRole('link', { name: '用户管理' }).click();
  await expect(page).toHaveURL(/\/system\/users$/);
  const tabs = page.getByRole('navigation', { name: '已打开的页面' }).getByRole('link');
  await expect(tabs).toHaveCount(2);
  await rail.click();
  await input(page).fill('保留未发出的任务');
  await page.keyboard.press('Escape');
  await expect(rail).toBeFocused();

  const search = button(page, '搜索菜单');
  await search.press('ControlOrMeta+k');
  const query = page.getByRole('combobox', { name: '菜单名称' });
  await query.fill('AI');
  await expect(page.getByRole('option', { selected: true })).toHaveText('AI 助手');
  await query.press('Enter');
  await expect(input(page)).toHaveValue('保留未发出的任务');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();

  await toolbar(page).click();
  await expect(input(page)).toHaveValue('保留未发出的任务');
  await page.keyboard.press('Escape');
  await expect(toolbar(page)).toBeFocused();
  await page.keyboard.press('Control+j');
  await expect(input(page)).toHaveValue('保留未发出的任务');
  await page.keyboard.press('Escape');
  await expect(toolbar(page)).toBeFocused();
  await expect(page).toHaveURL(/\/system\/users$/);
  await expect(tabs).toHaveCount(2);
  await button(page, '折叠侧栏').click();
  await rail.hover();
  await expect(page.getByRole('tooltip')).toContainText('AI 助手');
  await rail.click();
  await expect(input(page)).toHaveValue('保留未发出的任务');
});

test('keeps streaming while dismissed and waits for an explicit decision', async ({ page }) => {
  await login(page);
  await sidebar(page).click();
  await send(page, task);
  await expect(page.locator('.ai-markdown[aria-busy="true"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sidebar(page)).toBeFocused();
  await expect(sidebar(page)).toHaveAttribute('data-ai-activity', 'running');
  await expect(sidebar(page)).toHaveAttribute('aria-description', '待确认');
  await expect(toolbar(page)).toHaveAttribute('data-ai-activity', 'approval');
  await toolbar(page).click();
  await expect(button(page, '确认执行')).toBeInViewport();
  await button(page, '拒绝').click();
  await expect(input(page)).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(sidebar(page)).toHaveAttribute('data-ai-activity', 'idle');
  await expect(toolbar(page)).not.toHaveAttribute('aria-description');
});
