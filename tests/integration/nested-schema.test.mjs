import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';

const baseUrl = process.env.DAAS_TEST_URL ?? 'http://127.0.0.1:5279';
const city = { fieldName: 'city', fieldType: 3 };
const address = { fieldName: 'address', fieldType: 20, fields: [city] };
const customer = { fieldName: 'customer', fieldType: 20, fields: [address] };
const fields = [{ fieldName: 'id', fieldType: 5 }, customer];

async function json(url, method = 'GET', body) {
  const response = await fetch(new URL(url, baseUrl), {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.ok(response.ok, `${method} failed with HTTP ${response.status}`);
  return response.json();
}

test('rejects a malformed child before persistence', async () => {
  const response = await fetch(new URL('/api/schema', baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Invalid', fields: [{ ...customer, fields: [city, city] }] }),
  });
  assert.equal(response.status, 400);
  assert.ok((await response.json()).errors['fields[0].fields[1]']);
});

test('retrieves nested definitions and versions public datasets by count', async t => {
  const aiRecord = { id: randomUUID(), customer: { address: { city: 'Hyderabad' } } };
  let calls = 0;
  const provider = createServer((request, response) => {
    request.resume();
    calls++;
    // An invalid second response exercises the built-in fallback on explicit regeneration.
    const text = JSON.stringify(calls === 1 ? [aiRecord, aiRecord] : [{ customer: null }]);
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));
  });
  provider.listen(5281, '127.0.0.1');
  await once(provider, 'listening');
  t.after(() => new Promise(resolve => provider.close(resolve)));

  const { id } = await json('/api/schema', 'POST', { name: 'Nested workflow', fields });
  const schemaUrl = `/api/schema/${id}`;
  t.after(() => fetch(new URL(schemaUrl, baseUrl), { method: 'DELETE' }));
  const saved = await json(schemaUrl);
  assert.deepEqual((await json('/api/schema')).find(schema => schema.id === id), saved);
  const fieldIds = new Set();
  function readFields(stored) {
    return stored.map(({ id: fieldId, schemaId, fieldName, fieldType, fields: children }) => {
      assert.equal(schemaId, id);
      assert.ok(fieldId > 0 && !fieldIds.has(fieldId));
      fieldIds.add(fieldId);
      return children ? { fieldName, fieldType, fields: readFields(children) } : { fieldName, fieldType };
    });
  }
  assert.deepEqual(readFields(saved.fields), fields);

  function checkRecords(rows, count) {
    assert.equal(rows.length, count);
    for (const row of rows) {
      assert.match(row.id, /^[0-9a-f-]{36}$/i);
      assert.equal(typeof row.customer.address.city, 'string');
    }
    return rows;
  }
  checkRecords(await json(`${schemaUrl}/data/2`), 2);
  const link = await json(`${schemaUrl}/links`, 'POST', { defaultRecordCount: 2 });
  const initial = checkRecords(await json(link.url), 2);
  assert.deepEqual(await json(link.url), initial);
  const one = checkRecords(await json(`${link.url}?count=1`), 1);
  assert.equal(calls, 0);

  const regenerate = `${schemaUrl}/links/${link.id}/regenerate?generationMode=1`;
  assert.deepEqual(await json(regenerate, 'POST'), [aiRecord, aiRecord]);
  assert.deepEqual(await json(link.url), [aiRecord, aiRecord]);
  const fallback = checkRecords(await json(regenerate, 'POST'), 2);
  assert.notDeepEqual(fallback, [aiRecord, aiRecord]);
  assert.deepEqual(await json(link.url), fallback);
  assert.deepEqual(await json(`${link.url}?count=1`), one);
  assert.equal(calls, 2);
});

test('creates, reloads and previews nested fields in the React app', async t => {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(new URL('/index.html', baseUrl).href);
  const name = `Nested editor ${randomUUID()}`;
  await page.getByRole('button', { name: 'New schema' }).click();
  const dialog = page.getByRole('dialog', { name: 'New schema' });
  await dialog.getByLabel('Schema name').fill(name);
  async function field(position, name, type) {
    await dialog.getByLabel(`Field ${position} name`, { exact: true }).fill(name);
    await dialog.getByLabel(`Field ${position} type`, { exact: true }).selectOption({ label: type });
  }
  await field('1', 'customer', 'Object');
  await field('1.1', 'address', 'Object');
  await field('1.1.1', 'city', 'String');
  const group = dialog.getByRole('group', { name: 'address', exact: true });
  await group.getByRole('button', { name: 'Add child field' }).click();
  await field('1.1.2', 'city', 'String');
  const save = dialog.getByRole('button', { name: 'Save schema' });
  await save.click();
  await dialog.getByText(/appears twice in address/).waitFor();
  await dialog.getByLabel('Remove field 1.1.2', { exact: true }).click();

  const created = page.waitForResponse(r => new URL(r.url()).pathname === '/api/schema' && r.request().method() === 'POST');
  await save.click();
  const response = await created;
  assert.equal(response.status(), 200);
  const { id } = await response.json();
  t.after(() => fetch(new URL(`/api/schema/${id}`, baseUrl), { method: 'DELETE' }));
  await dialog.waitFor({ state: 'hidden' });
  await page.reload();
  await page.getByRole('searchbox', { name: 'Find a schema' }).fill(name);
  await page.getByRole('button', { name: new RegExp(name) }).click();
  const inspector = page.getByRole('region', { name: 'Schema details' });
  await inspector.getByText('city', { exact: true }).waitFor();
  await inspector.getByRole('link', { name: 'Generate records' }).click();
  await page.getByText('Inspect schema fields', { exact: true }).click();
  await page.getByRole('table', { name: `Fields in ${name}` }).getByText('city', { exact: true }).waitFor();
  assert.equal(await page.getByRole('radio', { name: /Random/ }).isChecked(), true);
  await page.getByRole('radio', { name: /AI assisted/ }).waitFor();
  await page.getByRole('button', { name: 'Generate records' }).click();
  const rows = JSON.parse(await page.locator('pre.json-output').innerText());
  assert.equal(typeof rows[0].customer.address.city, 'string');
});
