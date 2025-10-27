import { test, expect } from '@playwright/test';

test.describe('Alias Game - Full Integration', () => {
  test('should create group on desktop and join from phone', async ({ browser }) => {
    // Create two browser contexts - one for desktop, one for phone
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 720 }
    });
    const phoneContext = await browser.newContext({
      viewport: { width: 375, height: 667 } // iPhone size
    });

    const desktopPage = await desktopContext.newPage();
    const phonePage = await phoneContext.newPage();

    // Open both apps
    await desktopPage.goto('http://localhost:5173');
    await phonePage.goto('http://localhost:5174');
    
    // Wait for connections
    await desktopPage.waitForTimeout(2000);
    await phonePage.waitForTimeout(2000);

    // Desktop: Create a group
    const groupInput = desktopPage.locator('input[placeholder="שם קבוצה חדשה"]');
    await groupInput.click();
    await groupInput.fill('Integration Test Team');
    await desktopPage.waitForTimeout(500);
    
    await desktopPage.locator('button:has-text("הוסף קבוצה")').click();
    await desktopPage.waitForTimeout(1500);
    
    // Verify group was created on desktop
    await expect(desktopPage.locator('strong:has-text("Integration Test Team")').first()).toBeVisible();

    // Phone: Join the group
    await phonePage.waitForTimeout(1000); // Wait for socket to sync
    
    const phoneNameInput = phonePage.locator('input[placeholder="שם פרטי"]');
    await phoneNameInput.click();
    await phoneNameInput.fill('Test Player');
    await phonePage.waitForTimeout(500);
    
    // Select the group we just created
    const groupSelect = phonePage.locator('select.input');
    await groupSelect.selectOption({ label: 'Integration Test Team' });
    await phonePage.waitForTimeout(500);
    
    // Click join
    await phonePage.locator('button:has-text("הצטרפות")').click();
    await phonePage.waitForTimeout(2000);
    
    // Verify joined message appears on phone
    const chipText = await phonePage.locator('.chip').count();
    expect(chipText).toBeGreaterThan(0);

    // Cleanup
    await desktopContext.close();
    await phoneContext.close();
  });

  test('should show participant on desktop after joining from phone', async ({ browser }) => {
    const desktopContext = await browser.newContext();
    const phoneContext = await browser.newContext();

    const desktopPage = await desktopContext.newPage();
    const phonePage = await phoneContext.newPage();

    await desktopPage.goto('http://localhost:5173');
    await phonePage.goto('http://localhost:5174');
    
    await desktopPage.waitForTimeout(2000);
    await phonePage.waitForTimeout(2000);

    // Desktop: Create a group
    const groupInput = desktopPage.locator('input[placeholder="שם קבוצה חדשה"]');
    await groupInput.fill('Test Group 2');
    await desktopPage.locator('button:has-text("הוסף קבוצה")').click();
    await desktopPage.waitForTimeout(1500);

    // Phone: Join the group
    await phonePage.waitForTimeout(1000);
    
    const phoneNameInput = phonePage.locator('input[placeholder="שם פרטי"]');
    await phoneNameInput.fill('Alice');
    
    const groupSelect = phonePage.locator('select.input');
    await groupSelect.selectOption({ label: 'Test Group 2' });
    
    await phonePage.locator('button:has-text("הצטרפות")').click();
    await phonePage.waitForTimeout(2000);

    // Desktop: Check that participant appears
    await desktopPage.waitForTimeout(1000);
    
    // Look for the participant in the group section
    const participantsSection = desktopPage.locator('text=/משתתפים:.*Alice/');
    await expect(participantsSection).toBeVisible({ timeout: 5000 });

    await desktopContext.close();
    await phoneContext.close();
  });
});
