/* IFO or UFO? — the identification game */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  Z.page("game", {
    title: "IFO or UFO?", section: "Play", icon: "game", crumb: "Play · Can you out-identify the engine?", nofilters: true,
    suggest: ["Give me tips to spot Starlink", "How do lanterns differ from flares?", "Why do meteors get reported as UFOs?"],
    async render(wrap, arg) {
      const S = Z.store.get("game", { score: 0, played: 0, streak: 0, best: 0 });
      const mode = ["daily", "hynek"].includes(arg) ? arg : "classic";
      const RANKS = [[0, "Sky-watcher"], [100, "Field investigator"], [300, "Case officer"], [700, "Blue Book analyst"], [1500, "AATIP veteran"], [3000, "Director of Unidentified"]];
      const rank = () => RANKS.filter((r) => S.score >= r[0]).pop()[1];
      const today = new Date(); const dkey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`; const seedBase = +dkey.replace(/-/g, "") * 100;
      const D = Z.store.get("daily", {}); const dd = D[dkey] || { i: 0, marks: [] };
      let dailyDone = mode === "daily" && dd.i >= 5;
      wrap.innerHTML = `<div class="gamecard">
        <div style="display:flex;align-items:flex-end;gap:20px;margin-bottom:16px">
          <div><div class="k">The identification game</div><div style="font:700 40px var(--disp);color:#fff;line-height:1.05">IFO <span class="dim">or</span> <span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">UFO?</span></div>
          <div class="muted">${mode === "hynek" ? "Read the account and classify the encounter on Hynek's scale — from distant lights to abduction." : mode === "daily" ? `Today's five reports — the same five for everyone. ${dkey}.` : "A real report, as the witness wrote it. Identify it, or call it unexplained. Most sightings have an answer, but not all of them."}</div>
          <div class="seg" style="margin-top:10px"><button data-gm="classic" class="${mode === "classic" ? "on" : ""}">Classic</button><button data-gm="daily" class="${mode === "daily" ? "on" : ""}">Daily challenge</button><button data-gm="hynek" class="${mode === "hynek" ? "on" : ""}">Hynek classifier</button></div>
          <div class="mono dim" style="margin-top:8px;font-size:11.5px">RANK · <span class="mint" id="grank">${rank()}</span> · collected ${Object.keys(Z.cards ? Z.cards() : {}).length} specimen cards</div></div>
          <div style="margin-left:auto;display:flex;gap:18px;text-align:center">
            <div><div class="score mint" id="gs">${S.score}</div><div class="k">score</div></div>
            <div><div class="score" id="gst">${S.streak}</div><div class="k">streak</div></div>
            <div><div class="score vio" id="gb">${S.best}</div><div class="k">best</div></div>
            <div><div class="score dim" id="gp">${S.played}</div><div class="k">played</div></div></div></div>
        <div class="panel glow" id="gcard" style="min-height:300px"><div class="dots muted">Pulling a report from the archive</div></div>
        <div class="grid g2" id="gopts" style="margin-top:14px"></div>
        <div id="greveal" style="margin-top:14px"></div></div>`;
      Z.$$("[data-gm]").forEach((b) => (b.onclick = () => Z.go("#/game/" + (b.dataset.gm === "classic" ? "" : b.dataset.gm))));
      const shareDaily = () => { const m = (Z.store.get("daily", {})[dkey] || dd).marks; const txt = `ZETA · IFO or UFO? daily ${dkey}\n${m.map((x) => (x ? "🟩" : "🟥")).join("")} ${m.filter(Boolean).length}/5\n🛸 Rank: ${rank()}`; navigator.clipboard.writeText(txt).then(() => Z.toast("Result copied — paste it anywhere"), () => Z.toast(txt)); };
      const dailySummary = () => { const m = (Z.store.get("daily", {})[dkey] || dd).marks; Z.$("#gopts").innerHTML = ""; Z.$("#greveal").innerHTML = "";
        Z.$("#gcard").innerHTML = `<div style="text-align:center;padding:30px"><div class="k">Daily challenge · ${dkey}</div><div style="font-size:46px;letter-spacing:6px;margin:14px 0">${m.map((x) => (x ? "🟩" : "🟥")).join("")}</div>
          <div class="bigstat">${m.filter(Boolean).length}/5</div><div class="muted" style="margin:8px 0 16px">New set tomorrow. Same five reports for everyone today.</div>
          <button class="btn pri" id="gshare">Copy result</button> <button class="btn" id="gpc">Postcard</button> <button class="btn" data-href="#/game/">Play classic →</button></div>`;
        Z.$("#gshare").onclick = shareDaily;
        Z.$("#gpc").onclick = () => Z.postcard({ kicker: "IFO OR UFO? · DAILY CHALLENGE", title: `${m.filter(Boolean).length} out of 5`, sub: dkey, body: `Rank: ${rank()}. ${m.map((x) => (x ? "Identified" : "Missed")).join(" · ")}`, stat: [S.score, "career score"], shape: "disk", stamp: m.filter(Boolean).length === 5 ? "PERFECT" : "FILED" }); };
      const save = () => { Z.store.set("game", S); ["gs:score", "gst:streak", "gb:best", "gp:played"].forEach((p) => { const [id, k] = p.split(":"); Z.$("#" + id).textContent = S[k]; }); };
      const next = async () => {
        Z.$("#greveal").innerHTML = ""; Z.$("#gopts").innerHTML = "";
        Z.$("#gcard").innerHTML = '<div class="dots muted">Pulling a report from the archive</div>';
        if (mode === "daily" && (Z.store.get("daily", {})[dkey] || dd).i >= 5) return dailySummary();
        const g = await Z.api("/api/game?" + new URLSearchParams(mode === "hynek" ? { mode: "hynek" } : mode === "daily" ? { daily: dkey, i: dd.i } : {}));
        if (g.error) { Z.$("#gcard").innerHTML = `<div class="empty">${esc(g.error)}</div>`; return; }
        Z.pageCtx = { report_text: g.text, date: [g.year, g.month, g.day, g.hour], location: g.location, options: g.options, answered: false };
        const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        Z.$("#gcard").innerHTML = `<div style="display:grid;grid-template-columns:1fr 220px;gap:20px">
          <div><div class="k">${esc(g.src_name)}</div><div style="font:700 24px var(--disp);color:#fff;margin:6px 0">${esc(g.location || "Unknown location")}</div>
          <div class="mono muted" style="font-size:12.5px">${g.day ? g.day + " " : ""}${g.month ? M[g.month - 1] + " " : ""}${g.year}${g.hour != null ? " · " + String(g.hour).padStart(2, "0") + ":00 local" : ""} · reported shape: <b>${esc(g.shape)}</b></div>
          <div class="quote" style="margin-top:16px">${esc(g.text)}</div></div>
          <div>${g.sky ? `<canvas id="gdome" width="440" height="440" style="width:220px;height:220px;filter:blur(${6}px);transition:filter .6s"></canvas><div class="k" style="text-align:center;margin-top:6px" id="gdl">sky hidden until you answer</div>` : `<div class="muted" style="font-size:12px">No time/place for a sky reconstruction.</div>`}</div></div>`;
        if (g.sky && g.lat != null) { const hh = g.hour ?? 21; const utc = new Date(Date.UTC(g.year, (g.month || 1) - 1, g.day || 1, hh - Math.round(g.lon / 15), 0)); Z.sky.draw(Z.$("#gdome"), { lat: g.lat, lon: g.lon, date: utc, mini: true }); }
        Z.$("#gopts").innerHTML = g.options.map((o) => `<button class="opt" data-o="${esc(o)}">${o === "Still unexplained" ? "🛸 " : ""}${esc(o)}</button>`).join("");
        Z.$$(".opt").forEach((b) => (b.onclick = () => {
          const pick = b.dataset.o, right = (g.accept || [g.answer]).includes(pick);
          Z.$$(".opt").forEach((x) => { x.disabled = true; if (x.dataset.o === g.answer || (right && x === b)) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
          if (right && Z.unlock && g.shape && Z.unlock("shape:" + g.shape)) setTimeout(() => Z.toast(`★ New specimen card: ${g.shape} — see the Field Guide`), 700);
          if (mode === "daily") { dd.i++; dd.marks.push(right); const all = Z.store.get("daily", {}); all[dkey] = dd; Z.store.set("daily", all); }
          S.played++; if (right) { S.score += 10 + S.streak * 2; S.streak++; S.best = Math.max(S.best, S.streak); Z.sound.ping(988, 0.5); } else { S.streak = 0; Z.sound.ping(220, 0.6); }
          save(); Z.$("#grank").textContent = rank();
          if (Z.$("#gdome")) { Z.$("#gdome").style.filter = "none"; Z.$("#gdl").textContent = "the sky at that moment"; }
          Z.pageCtx.answered = true; Z.pageCtx.answer = g.answer; Z.pageCtx.engine_reasons = g.why;
          Z.$("#greveal").innerHTML = `<div class="panel"><div class="ph"><h3 class="${right ? "mint" : "rose"}">${right ? "✓ Nailed it" : "✗ Not quite"} — ${esc(g.answer)}</h3><div class="r"><button class="btn sm" id="gopen">Full report</button><button class="btn sm" id="gwit">3D view</button><button class="btn pri" id="gnext">${mode === "daily" ? (dd.i >= 5 ? "See today's result →" : `Report ${dd.i + 1} of 5 →`) : "Next report →"}</button></div></div>
            <div class="grid g2"><div><div class="k">${g.answer === "Still unexplained" ? "Why it resists explanation" : "Why the engine thinks so"}</div>${(g.why || []).map((w) => `<div class="pill2">◆ ${esc(w)}</div>`).join("<br>") || '<span class="muted">—</span>'}</div>
            <div><div class="k">Explained score</div><div class="meter" style="margin:6px 0 12px"><i style="width:${g.explained}%"></i></div><div class="k">Strangeness</div><div class="meter warm" style="margin-top:6px"><i style="width:${g.strange}%"></i></div></div></div></div>`;
          Z.$("#gnext").onclick = next; Z.$("#gopen").onclick = () => Z.openReport(g.id); Z.$("#gwit").onclick = () => Z.go("#/witness/" + g.id);
        }));
      };
      next();
    },
  });
})();
