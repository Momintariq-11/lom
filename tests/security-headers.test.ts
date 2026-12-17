import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const [rule, ...lines] = fs.readFileSync('public/_headers', 'utf8').trim().split('\n');
const headers = Object.fromEntries(lines.map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
const policy = Object.fromEntries(
  headers['Content-Security-Policy'].split(';').map((d) => {
    const [name, ...sources] = d.trim().split(/\s+/);
    return [name, sources];
  }),
);

describe('security headers', () => {
  it('cover every page with the required rules', () => {
    expect(rule).toBe('/*');
    expect(headers['Strict-Transport-Security']).toMatch(/^max-age=31536000/);
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(policy['frame-ancestors']).toEqual(["'none'"]);
  });

  it('allow nothing by default, and from outside only Turnstile and Cloudflare visitor statistics', () => {
    expect(policy['default-src']).toEqual(["'none'"]);
    const text = headers['Content-Security-Policy'];
    expect(text).not.toMatch(/unsafe-|\*|http:/);
    expect(new Set(text.match(/https:\/\/[^\s;]+/g))).toEqual(
      new Set(['https://challenges.cloudflare.com', 'https://static.cloudflareinsights.com', 'https://cloudflareinsights.com']),
    );
    // The page may send data only to itself and to Cloudflare's statistics
    expect(policy['connect-src']).toEqual(["'self'", 'https://cloudflareinsights.com']);
  });

  it('allow only an empty style tag, which the print window and animations fill with rules', () => {
    const empty = `'sha256-${createHash('sha256').update('').digest('base64')}'`;
    expect(policy['style-src']).toEqual(["'self'", empty]);
  });

  it('match the app: no inline scripts or styles that the rules would block', () => {
    expect(fs.readFileSync('index.html', 'utf8')).not.toMatch(/<script(?![^>]*\ssrc=)|<style|\sstyle=|\son\w+=/);
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));
    for (const file of files) expect(fs.readFileSync(`src/${file}`, 'utf8'), file).not.toMatch(/<style|dangerouslySetInnerHTML/);
  });
});
