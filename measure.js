export const version = '0.1.0-alpha.1';
export const status = (r) => r.findings.some(f => f.kind !== 'low_variation') ? 'incomplete' : r.findings.length ? 'review_required' : 'no_signal';
export class Limit extends Error {
}
// Uma área uniforme pode conter uma camada de texto legítima. Não inferir intenção.
export function lowVariation(pixels) {
    let lo = 255, hi = 0;
    for (let i = 0; i < pixels.length; i += 4) {
        const y = .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        if (hi - lo >= 24)
            return false;
    }
    return true;
}
// Mesmo cálculo no navegador e no subprocesso Node. Coordenadas em pixels.
export function measurePage(out, page, W, H, ctx, regions, budget, maxFindings) {
    let hasText = false;
    for (const { matrix, width } of regions) {
        if (out.findings.length >= maxFindings) {
            out.findings.push({ page, kind: 'limit' });
            return;
        }
        hasText = true;
        const [a, b, cross, d, x, y] = matrix;
        const height = Math.abs(d);
        if (!(a > 0 && d < 0 && Math.abs(b) < .01 && Math.abs(cross) < .01 && height >= 3 && width >= 2)) {
            out.findings.push({ page, kind: 'unsupported_geometry' });
            continue;
        }
        const x1 = Math.floor(x), x2 = Math.ceil(x + width), y1 = Math.floor(y - height * .9), y2 = Math.ceil(y + height * .18);
        if (!(x1 >= 0 && y1 >= 0 && x2 <= W && y2 <= H)) {
            out.findings.push({ page, kind: 'clipped' });
            continue;
        }
        budget.work += (x2 - x1) * (y2 - y1);
        if (budget.work > 60_000_000)
            throw new Limit();
        const pixels = ctx.getImageData(x1, y1, x2 - x1, y2 - y1).data;
        out.checked++;
        if (lowVariation(pixels)) {
            const pct = (n, total) => Math.round(1000 * n / total) / 10;
            const box = [pct(x1, W), pct(y1, H), pct(x2, W), pct(y2, H)];
            out.findings.push({ page, kind: 'low_variation', box });
        }
    }
    if (!hasText)
        out.findings.push({ page, kind: 'no_text' });
}
