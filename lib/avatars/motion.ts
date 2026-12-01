// Absolute offsets: applying a frame twice must never accumulate pose changes.
// No skeleton retargeting: imported GLB geometry and clothing stay together.
export function avatarMotion(time: number, speaking: boolean, enabled: boolean) {
    if (!enabled) return { lift: 0, lean: 0, turn: 0, nod: 0, mouth: 0, blink: 0 };
    const t = Number.isFinite(time) ? Math.max(0, time) : 0;
    const phase = t % 4.8;
    return {
        lift: Math.sin(t * 1.6) * .008,
        lean: Math.sin(t * .75) * .018,
        turn: Math.sin(t * .6) * .025,
        nod: speaking ? Math.sin(t * 2.8) * .035 : Math.sin(t * .9) * .01,
        mouth: speaking ? .12 + Math.abs(Math.sin(t * 10)) * .3 : 0,
        blink: phase > 4.55 ? Math.sin((phase - 4.55) / .25 * Math.PI) : 0,
    };
}
