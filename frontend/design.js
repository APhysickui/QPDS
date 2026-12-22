import { copy } from './controls.js';
/** Original torus-knot contour study. Decoration only; never simulated equity. */
export function initDesign() {
    const canvas = document.getElementById('probabilityCanvas');
    const container = canvas?.parentElement, ctx = canvas?.getContext('2d');
    const toggle = document.getElementById('motionToggle');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = reduce.matches, visible = true, frame = 0, last = 0, time = 0, width = 1, height = 1, px = 0, py = 0, tx = 0, ty = 0;
    const strands = Array.from({ length: 34 }, (_, strand) => {
        const offset = (strand - 16.5) * 0.016;
        return Array.from({ length: 240 }, (_, i) => {
            const t = i / 239 * Math.PI * 2, r = 1.65 + 0.55 * Math.cos(3 * t) + offset;
            return [r * Math.cos(2 * t), r * Math.sin(2 * t), 0.75 * Math.sin(3 * t) + offset * Math.cos(t)];
        });
    });
    function paint() {
        if (!ctx)
            return;
        ctx.clearRect(0, 0, width, height);
        const rotation = time * .13 + px, tilt = .5 + py, scale = Math.min(width, height) * .185;
        const ca = Math.cos(rotation), sa = Math.sin(rotation), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let n = 0; n < strands.length; n++) {
            ctx.beginPath();
            strands[n].forEach(([x, y, z], i) => {
                const xx = x * ca + z * sa, zz = z * ca - x * sa, yy = y * ct - zz * st, depth = y * st + zz * ct;
                const perspective = 5 / (5 - depth * .35);
                const sx = width * .5 + xx * scale * perspective, sy = height * .49 + yy * scale * perspective;
                if (i === 0)
                    ctx.moveTo(sx, sy);
                else
                    ctx.lineTo(sx, sy);
            });
            ctx.strokeStyle = n % 5 === 0 ? 'rgba(223,249,117,.72)' : 'rgba(209,238,108,.27)';
            ctx.lineWidth = n % 5 === 0 ? 1.1 : .65;
            ctx.stroke();
        }
    }
    function resize() { if (!canvas || !container || !ctx)
        return; const rect = container.getBoundingClientRect(); width = rect.width; height = rect.height; const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = width * dpr; canvas.height = height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); paint(); }
    function tick(now) { frame = 0; if (paused || !visible || document.hidden)
        return; if (now - last >= 32) {
        time += .024;
        px += (tx - px) * .05;
        py += (ty - py) * .05;
        paint();
        last = now;
    } frame = requestAnimationFrame(tick); }
    function sync() { cancelAnimationFrame(frame); frame = 0; document.documentElement.dataset.motion = paused ? 'off' : 'on'; toggle?.setAttribute('aria-pressed', String(paused)); toggle?.setAttribute('aria-label', paused ? copy('播放装饰动画', 'Play animation') : copy('暂停装饰动画', 'Pause animation')); if (toggle)
        toggle.textContent = paused ? '▷' : 'Ⅱ'; if (!paused && visible && !document.hidden)
        frame = requestAnimationFrame(tick);
    else
        paint(); }
    toggle?.addEventListener('click', () => { paused = !paused; sync(); });
    reduce.addEventListener('change', e => { paused = e.matches; sync(); });
    document.addEventListener('visibilitychange', sync);
    container?.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || paused)
        return; const r = container.getBoundingClientRect(); tx = (e.clientX - r.left - r.width / 2) / r.width * .7; ty = (e.clientY - r.top - r.height / 2) / r.height * .5; });
    container?.addEventListener('pointerleave', () => { tx = ty = 0; });
    if (container) {
        new ResizeObserver(resize).observe(container);
        new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, { threshold: .05 }).observe(container);
    }
    resize();
    sync();
    document.getElementById('heroReplay')?.addEventListener('click', () => {
        const panel = document.querySelector('#workbench .practice');
        if (panel) panel.open = true;
    });
    const companion = document.getElementById('pokerCompanion');
    if (companion && ['localhost', '127.0.0.1'].includes(location.hostname))
        companion.href = 'http://localhost:5173/DPoker/';
}
