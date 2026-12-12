import { test, expect, type Page } from "@playwright/test";

const API_BASE_URL = process.env.E2E_API_URL || "http://127.0.0.1:8000/api/v1";

async function expectNoHorizontalOverflow(page: Page, routeLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow on ${routeLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

test.describe("Budgetly E2E Smoke Suite", () => {
  test("login flow, light-mode sidebar contrast, and zero 360px overflow across user & admin routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/login");

    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expectNoHorizontalOverflow(page, "/login (360px)");

    await page.fill('input[type="email"]', "demo@budgetly.app");
    await page.fill('input[type="password"]', "123456");
    await page.locator('form button[type="submit"]').click();

    await page.waitForURL((url) => url.pathname === "/");
    await expect(page.locator("main, [data-shell-sidebar], header").first()).toBeVisible();

    const routesToCheck = [
      "/",
      "/wallets",
      "/transactions",
      "/categories",
      "/budgets",
      "/analytics",
      "/settings",
      "/admin",
      "/admin/settings",
    ];

    for (const route of routesToCheck) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expectNoHorizontalOverflow(page, `${route} (360px)`);
    }

    // Verify desktop sidebar renders in light palette (not dark charcoal) when light theme is active
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const lightSidebarCheck = await page.evaluate(() => {
      const isDark = document.documentElement.classList.contains("dark");
      const sidebar = document.querySelector<HTMLElement>("[data-shell-sidebar]");
      const bgColor = sidebar ? window.getComputedStyle(sidebar).backgroundColor : null;
      return { isDark, bgColor };
    });

    expect(lightSidebarCheck.isDark).toBe(false);
    expect(lightSidebarCheck.bgColor).not.toBeNull();
    expect(lightSidebarCheck.bgColor).not.toBe("rgb(31, 31, 26)");
    expect(lightSidebarCheck.bgColor).not.toBe("rgb(20, 20, 15)");
  });

  test("maintenance mode blocks non-admin user APIs and redirects to /maintenance without 360px overflow", async ({
    page,
    request,
  }) => {
    const adminLoginRes = await request.post(`${API_BASE_URL}/auth/login`, {
      data: { email: "admin@budgetly.app", password: "123456" },
    });
    expect(adminLoginRes.ok()).toBeTruthy();
    const adminLoginBody = await adminLoginRes.json();
    const adminToken: string = adminLoginBody.data.access_token;

    const regularEmail = `e2e-user-${Date.now()}@budgetly.app`;
    const registerRes = await request.post(`${API_BASE_URL}/auth/register`, {
      data: {
        email: regularEmail,
        password: "Password123!",
        full_name: "E2E Smoke User",
      },
    });
    expect(registerRes.ok()).toBeTruthy();
    const registerBody = await registerRes.json();
    const userToken: string = registerBody.data.access_token;
    const userObj = registerBody.data.user;

    // Enable maintenance mode via Admin Settings API
    const enableRes = await request.put(`${API_BASE_URL}/admin/settings`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { settings: { maintenance_mode: "true" } },
    });
    expect(enableRes.ok()).toBeTruthy();

    try {
      const statusRes = await request.get(`${API_BASE_URL}/system/status`);
      expect(statusRes.ok()).toBeTruthy();
      const statusBody = await statusRes.json();
      expect(statusBody.data.maintenance_mode).toBe(true);

      const blockedApiRes = await request.get(`${API_BASE_URL}/wallets`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      expect(blockedApiRes.status()).toBe(503);

      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto("/login");
      await page.evaluate(
        ({ token, user }) => {
          window.localStorage.setItem("budgetly_auth_token", token);
          window.localStorage.setItem("budgetly_auth_user", JSON.stringify(user));
        },
        { token: userToken, user: userObj }
      );

      await page.goto("/");
      await page.waitForURL((url) => url.pathname.startsWith("/maintenance"));
      await page.waitForLoadState("networkidle");
      await expectNoHorizontalOverflow(page, "/maintenance (360px)");
    } finally {
      await request.put(`${API_BASE_URL}/admin/settings`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { settings: { maintenance_mode: "false" } },
      });
    }
  });
});
