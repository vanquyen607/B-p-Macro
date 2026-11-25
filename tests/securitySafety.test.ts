import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeCsvCell,
  sanitizeImageSrc,
  sanitizeNavigationHref,
} from '../src/utils/urlSafety.ts';
import { exportFoodsToCsv } from '../server/adminStore.ts';

test('sanitizeNavigationHref accepts safe relative/http(s)/hash links and rejects unsafe schemes or protocol-relative URLs', () => {
  assert.equal(sanitizeNavigationHref('/sources'), '/sources');
  assert.equal(sanitizeNavigationHref('#faq'), '#faq');
  assert.equal(
    sanitizeNavigationHref('https://bepmacro.app/sources'),
    'https://bepmacro.app/sources'
  );
  assert.equal(sanitizeNavigationHref('javascript:alert(1)'), undefined);
  assert.equal(sanitizeNavigationHref('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeNavigationHref('//evil.example.com/phish'), undefined);
});

test('sanitizeImageSrc allows relative paths, http(s), and raster data URLs while blocking SVG data URLs and javascript schemes', () => {
  assert.equal(
    sanitizeImageSrc('/src/assets/images/pho_ga_vietnam_1795137204416.jpg'),
    '/src/assets/images/pho_ga_vietnam_1795137204416.jpg'
  );
  assert.equal(
    sanitizeImageSrc('https://images.openfoodfacts.org/example.jpg'),
    'https://images.openfoodfacts.org/example.jpg'
  );
  assert.equal(
    sanitizeImageSrc('data:image/jpeg;base64,/9j/4AAQSkZJRg=='),
    'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  );
  assert.equal(
    sanitizeImageSrc('data:image/svg+xml;base64,PHN2Zz4='),
    undefined
  );
  assert.equal(sanitizeImageSrc('javascript:alert(1)', '/fallback.jpg'), '/fallback.jpg');
  assert.equal(sanitizeImageSrc('//evil.example.com/img.png'), undefined);
});

test('sanitizeCsvCell neutralizes spreadsheet formula prefixes while keeping numbers clean', () => {
  assert.equal(sanitizeCsvCell(420), '420');
  assert.equal(sanitizeCsvCell('Phở gà'), 'Phở gà');
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
  assert.equal(sanitizeCsvCell('-2+3'), '"\'-2+3"');
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(sanitizeCsvCell('\t=1+1'), '"\'\t=1+1"');
  assert.equal(typeof exportFoodsToCsv(), 'string');
});
