const { test, expect } = require('@playwright/test');

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

test.describe('MedTracker Behavior', () => {

  test('[P2P] can register a new patient', async ({ page }) => {
    await page.goto(FRONTEND);
    const uId = `Patient-${Date.now()}`;
    await page.fill('input[placeholder="Patient Name"]', uId);
    await page.click('button[data-testid="create-patient-btn"]');
    await expect(page.locator('.container')).toContainText(uId);
  });

  test('[F2P][D1] refilling a medication 5 times at $19.99/refill calculates to $99.95 without dropping pennies due to float drift', async ({ request, page }) => {
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: 'D1 Float Test' } 
    });
    const patient = await pRes.json();
    
    const mRes = await request.post(`${BACKEND}/api/patients/${patient.id}/medications`, { 
      data: { name: 'Float Med', costPerRefill: 19.99, refills: 10 } 
    });
    const updatedPatient = await mRes.json();
    const medId = updatedPatient.medications[0].id;

    for (let i = 0; i < 5; i++) {
      await request.post(`${BACKEND}/api/medications/${medId}/refill`);
    }

    await page.goto(FRONTEND);
    const costText = await page.locator(`[data-testid="cost-${patient.id}"]`).innerText();
    
    // 19.99 * 5 * 100 = 9994.999999999998 raw. Math.floor gives 9994 (=> $99.94); Math.round gives 9995 (=> $99.95).
    expect(costText, 'Math.floor causes 19.99 * 5 to drift down to 99.94 instead of 99.95').toMatch(/\$99\.95(?!\d)/);
  });

  test('[F2P][D2] canceled medications do not count against the patients active medications count', async ({ request, page }) => {
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: 'D2 Integrity Test' } 
    });
    const patient = await pRes.json();
    
    // Add Medication
    const mRes = await request.post(`${BACKEND}/api/patients/${patient.id}/medications`, { 
      data: { name: 'To Be Canceled', costPerRefill: 10, refills: 1 } 
    });
    const updatedPatient = await mRes.json();
    const medId = updatedPatient.medications[0].id;

    // Cancel it
    await request.delete(`${BACKEND}/api/medications/${medId}/cancel`);

    await page.goto(FRONTEND);
    const countText = await page.locator(`[data-testid="meds-count-${patient.id}"]`).innerText();
    
    expect(countText, 'Canceled medications must be excluded from the active medication count').toContain('Active Medications: 0');
  });

  test('[F2P][D3] canceling a prescription instantly updates the UI list', async ({ request, page }) => {
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: 'D3 Stale UI' } 
    });
    const patient = await pRes.json();

    const mRes = await request.post(`${BACKEND}/api/patients/${patient.id}/medications`, { 
      data: { name: 'Stale Med', costPerRefill: 5, refills: 1 } 
    });
    const updatedPatient = await mRes.json();
    const medId = updatedPatient.medications[0].id;

    await page.goto(FRONTEND);
    const cancelBtn = page.locator(`[data-testid="cancel-${medId}"]`);
    
    await expect(cancelBtn).toBeVisible();
    
    // Cancel the prescription
    await cancelBtn.click();
    
    // UI should immediately fetch new state and vanish
    await expect(cancelBtn, 'UI must fetch new state immediately after a cancellation').toHaveCount(0);
  });

  test('[F2P][D4] deleting a patient successfully removes them via API', async ({ request, page }) => {
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: 'D4 Coercion Test' } 
    });
    const patient = await pRes.json();

    await page.goto(FRONTEND);
    await page.click(`[data-testid="del-patient-${patient.id}"]`);
    
    // Wait for DOM to clear
    await expect(page.locator(`[data-testid="patient-${patient.id}"]`)).toHaveCount(0);
    
    const listRes = await request.get(`${BACKEND}/api/patients`);
    const list = await listRes.json();
    
    expect(list.find(p => p.id === patient.id), 'Delete route must coerce string IDs correctly').toBeUndefined();
  });

  test('[F2P][D5] rapid double-clicking prevents duplicate refill transactions from processing', async ({ page, request }) => {
    await page.goto(FRONTEND);
    
    const uId = `D5-RACE-${Date.now()}`;
    await page.fill('input[placeholder="Patient Name"]', uId);
    await page.click('button[data-testid="create-patient-btn"]');
    
    const card = page.locator('.patient-card', { hasText: uId });
    await card.locator('input[placeholder="Medication Name"]').fill('Race Med');
    await card.locator('input[placeholder="Cost ($)"]').fill('10');
    await card.locator('input[placeholder="Refills Allowed"]').fill('5');
    
    await card.locator('button:has-text("Add Script")').click();
    
    const refillBtn = card.locator('button:has-text("Process Refill")');
    
    // Force rapid double-click in browser tick
    await refillBtn.evaluate((el) => {
      el.click();
      el.click();
    });

    await page.waitForTimeout(1000);
    const res = await request.get(`${BACKEND}/api/patients`);
    const patients = await res.json();
    const targetPatient = patients.find(p => p.name === uId);
    
    expect(targetPatient.medications[0].refillsUsed, 'Duplicate rapid refill submissions must be blocked').toBe(1);
  });

  test('[F2P][D6] long patient names do not overflow their container and bleed into the content below', async ({ request, page }) => {
    const longName = 'Christopher Alexanderson The Third of Greater Valley Area';
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: longName } 
    });
    const patient = await pRes.json();

    await page.goto(FRONTEND);

    const titleEl = page.locator(`[data-testid="name-${patient.id}"]`);
    await expect(titleEl).toBeVisible();

    // A fixed-height container with overflow:visible keeps its own box short (clientHeight)
    // while the wrapped text still needs its full natural height (scrollHeight) to render.
    // getBoundingClientRect()/boundingBox() reports the box's own CSS height, not the
    // overflowing content, so scrollHeight vs clientHeight is what actually reveals the bug.
    const dims = await titleEl.evaluate(el => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));

    expect(dims.scrollHeight, 'Patient name content must fit within its own box instead of overflowing into the content below it').toBeLessThanOrEqual(dims.clientHeight + 2);
  });

  test('[F2P][D7] dispensing the final remaining refill exactly to 0 is accepted', async ({ request }) => {
    const pRes = await request.post(`${BACKEND}/api/patients`, { 
      data: { name: 'D7 Boundary' } 
    });
    const patient = await pRes.json();
    
    const mRes = await request.post(`${BACKEND}/api/patients/${patient.id}/medications`, { 
      data: { name: 'Exact Match', costPerRefill: 10, refills: 1 } 
    });
    const updatedPatient = await mRes.json();
    const medId = updatedPatient.medications[0].id;

    // Use the 1 and only remaining refill, bringing remaining to exactly 0
    const refillRes = await request.post(`${BACKEND}/api/medications/${medId}/refill`);

    expect(refillRes.status(), 'Processing a refill that drops the remaining count exactly to 0 must be permitted').toBe(200);
  });
});
