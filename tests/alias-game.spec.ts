import { test, expect } from '@playwright/test';

test.describe('Alias Game', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for socket connection
    await page.waitForTimeout(2000);
  });

  test('should load the game and show main sections', async ({ page }) => {
    // Check for main sections in Hebrew
    await expect(page.locator('h2:has-text("קבוצות")')).toBeVisible();
    await expect(page.locator('h2:has-text("לוח מסלול")')).toBeVisible();
    await expect(page.locator('h2:has-text("תור נוכחי")')).toBeVisible();
  });

  test('should allow creating a new group', async ({ page }) => {
    // Find the input field with Hebrew placeholder "שם קבוצה חדשה"
    const groupInput = page.locator('input[placeholder="שם קבוצה חדשה"]');
    
    // Slowly type the group name so it's visible
    await groupInput.click();
    await page.waitForTimeout(500);
    
    // Use a unique name with timestamp to avoid conflicts
    const uniqueGroupName = `Test Group ${Date.now()}`;
    await groupInput.fill(uniqueGroupName, { timeout: 1000 });
    await page.waitForTimeout(1000);
    
    // Find and click the add button "הוסף קבוצה"
    const addButton = page.locator('button:has-text("הוסף קבוצה")');
    await addButton.click();
    await page.waitForTimeout(1000);
    
    // Verify the group was added (check for strong tag in the group list) - use first() to handle multiple matches
    await expect(page.locator(`strong:text-is("${uniqueGroupName}")`).first()).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(1000);
  });

  test('should display difficulty selector', async ({ page }) => {
    // Check for difficulty select dropdown with Hebrew options
    const difficultySelect = page.locator('select.input').first();
    await expect(difficultySelect).toBeVisible();
    
    // Verify the options exist (קל, בינוני, קשה)
    const options = difficultySelect.locator('option');
    expect(await options.count()).toBe(3);
  });

  test('should have track length configuration', async ({ page }) => {
    // Look for the track length input (אורך מסלול)
    const trackLengthLabel = page.locator('text=אורך מסלול:');
    await expect(trackLengthLabel).toBeVisible();
    
    // Find the track length input
    const trackLengthInput = page.locator('input[type="number"]').nth(1);
    await expect(trackLengthInput).toBeVisible();
  });

  test('should have turn duration configuration', async ({ page }) => {
    // Check for turn duration input (משך תור)
    const turnDurationLabel = page.locator('text=משך תור (שניות):');
    await expect(turnDurationLabel).toBeVisible();
    
    const turnDurationInput = page.locator('input[type="number"]').first();
    await expect(turnDurationInput).toBeVisible();
    
    // Verify default or current value
    const value = await turnDurationInput.inputValue();
    expect(parseInt(value)).toBeGreaterThan(0);
  });

  test('should show no active turn message initially', async ({ page }) => {
    // Check that "אין תור פעיל" (no active turn) is displayed
    await expect(page.locator('text=אין תור פעיל')).toBeVisible();
  });

  test('should display game board section', async ({ page }) => {
    // Check for board elements
    const board = page.locator('.board');
    await expect(board).toBeVisible();
    
    const boardTrack = page.locator('.board-track');
    await expect(boardTrack).toBeVisible();
  });

  test('interactive: create group and change settings', async ({ page }) => {
    // Create first group
    const groupInput = page.locator('input[placeholder="שם קבוצה חדשה"]');
    await groupInput.click();
    await groupInput.fill('Team Alpha');
    await page.waitForTimeout(800);
    
    await page.locator('button:has-text("הוסף קבוצה")').click();
    await page.waitForTimeout(1000);
    
    // Create second group
    await groupInput.click();
    await groupInput.fill('Team Beta');
    await page.waitForTimeout(800);
    
    await page.locator('button:has-text("הוסף קבוצה")').click();
    await page.waitForTimeout(1000);
    
    // Change turn duration
    const turnDurationInput = page.locator('input[type="number"]').first();
    await turnDurationInput.click();
    await turnDurationInput.fill('90');
    await page.waitForTimeout(500);
    
    await page.locator('button:has-text("שמירה")').first().click();
    await page.waitForTimeout(1000);
    
    // Change difficulty
    const difficultySelect = page.locator('select.input').first();
    await difficultySelect.selectOption('hard');
    await page.waitForTimeout(500);
    
    await page.locator('button:has-text("שמירה")').nth(1).click();
    await page.waitForTimeout(1000);
    
    // Verify both groups are visible
    await expect(page.locator('strong:has-text("Team Alpha")').first()).toBeVisible();
    await expect(page.locator('strong:has-text("Team Beta")').first()).toBeVisible();
  });
});
