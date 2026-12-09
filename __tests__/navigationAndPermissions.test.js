import fs from 'fs';
import path from 'path';
import { mobileMenuConfig } from '../src/navigation/menuConfig';

describe('Navigation & Menu Config Integrity', () => {
  test('every route in mobileMenuConfig is registered in DrawerNavigator.js', () => {
    const drawerSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/navigation/DrawerNavigator.js'),
      'utf8'
    );

    const routes = [];
    mobileMenuConfig.forEach((section) => {
      if (section.route) routes.push(section.route);
      if (Array.isArray(section.items)) {
        section.items.forEach((item) => {
          if (item.route) routes.push(item.route);
        });
      }
    });

    const missing = routes.filter((route) => !drawerSrc.includes(`name="${route}"`));
    expect(missing).toEqual([]);
  });

  test('mobileMenuConfig sections have valid keys, titles, and icons', () => {
    expect(mobileMenuConfig.length).toBeGreaterThan(0);
    mobileMenuConfig.forEach((section) => {
      expect(section.key).toBeTruthy();
      expect(section.title).toBeTruthy();
      expect(section.icon).toBeTruthy();
    });
  });
});
