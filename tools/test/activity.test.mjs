// Test für js/activity.js – läuft im Browser:
// node <browser-automation>/browser.mjs http://localhost:8000/ --script tools/test/activity.test.mjs
export default async function run(page) {
  return page.evaluate(async () => {
    const { parseActivity } = await import("/js/activity.js");
    const load = async (f) => parseActivity(f, await (await fetch("/tools/test/fixtures/" + f)).arrayBuffer());
    const out = {}, fail = [];
    const ok = (cond, msg) => { if (!cond) fail.push(msg); };

    const g = await load("lauf.gpx"), t = await load("lauf.tcx"), f = await load("lauf.fit");
    out.km = [g, t, f].map((a) => +(a.total / 1000).toFixed(3));
    for (const [n, a] of [["tcx", t], ["fit", f]]) {
      ok(Math.abs(a.total - g.total) / g.total < 0.01, `${n}: Distanz weicht ab`);
      ok(a.duration === g.duration, `${n}: Dauer ${a.duration} ≠ ${g.duration}`);
      ok(a.avgHr === g.avgHr, `${n}: Puls ${a.avgHr} ≠ ${g.avgHr}`);
      ok(Math.abs(a.gain - g.gain) < 3, `${n}: Höhenmeter ${a.gain} ≠ ${g.gain}`);
      ok(a.start?.getTime() === g.start?.getTime(), `${n}: Startzeit`);
    }
    const raw = await (await fetch("/tools/test/fixtures/lauf.fit")).arrayBuffer();
    const gz = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    const z = await parseActivity("lauf.fit.gz", gz);
    ok(z.total === f.total, "fit.gz: Distanz weicht ab");

    const nz = await load("ohne-zeit.gpx");
    ok(nz.hasTime === false && nz.total > 1000, "ohne Zeit: hasTime sollte false sein");

    const t0 = performance.now(); const big = await load("gross.fit"); out.bigMs = Math.round(performance.now() - t0);
    ok(big.n === 50000, "gross.fit: 50000 Punkte erwartet, " + big.n);
    ok(out.bigMs < 1000, "gross.fit zu langsam");

    for (const bad of ["kaputt.gpx"]) {
      try { await load(bad); fail.push(bad + ": kein Fehler"); } catch (e) { ok(/unsupported|no track points|not a valid/i.test(e.message), bad + ": Text " + e.message); }
    }
    try { await parseActivity("foto.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).buffer); fail.push("jpg: kein Fehler"); }
    catch (e) { ok(/unsupported/i.test(e.message), "jpg: Text " + e.message); }
    return { pass: fail.length === 0, fail, ...out };
  });
}
