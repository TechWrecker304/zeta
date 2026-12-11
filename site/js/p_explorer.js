/* Explorer — search every report */
(function () {
  const Z = window.ZETA, esc = Z.esc;
  const FLAGS = [["radar", "Radar"], ["photo", "Photo/video"], ["entity", "Entities"], ["landing", "Landing"], ["em", "EM effects"], ["trace", "Physical traces"], ["maneuver", "Extreme maneuvers"], ["abduction", "Abduction"]];
  const WITS = [["pilot", "Pilots"], ["police", "Police"], ["military", "Military"], ["scientist", "Scientists"], ["multiple", "Multiple witnesses"]];
  Z.page("explorer", {
    title: "Explorer", section: "Investigate", crumb: "Investigate · Search every report",
    suggest: ["Summarise these results", "What do pilot reports have in common?", "Which of these look most like Starlink?"],
    async render(wrap) {
      const st = Z.explorer || (Z.explorer = { sort: "signal", page: 0, flag: "", wit: "" });
      st.page = 0;
      wrap.innerHTML = `<div class="grid" style="grid-template-columns:260px 1fr;align-items:start">
        <div class="panel" style="position:sticky;top:0">
          <div class="k">Sort by</div><select id="esort" style="width:100%;margin:6px 0 14px">${[["signal", "Highest signal"], ["qualified", "Best qualified (A1 → F6)"], ["strange", "Strangest"], ["explained", "Most explainable"], ["date", "Newest"], ["old", "Oldest"]].map(([v, l]) => `<option value="${v}" ${st.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <div class="k">Evidence</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px">${FLAGS.map(([k, l]) => `<span class="chip ${st.flag === k ? "on" : ""}" data-f="${k}">${l}</span>`).join("")}</div>
          <div class="k">Witnesses</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px">${WITS.map(([k, l]) => `<span class="chip ${st.wit === k ? "on" : ""}" data-w="${k}">${l}</span>`).join("")}</div>
          <div class="k">Results through time</div><div id="espark" style="margin-top:6px"></div>
          <div class="dim" style="font-size:11.5px;margin-top:12px">Search supports phrases ("bright orb"), OR, NOT and prefix* — e.g. <span class="mono">pilot AND radar</span>. Press <kbd>/</kbd> to search from anywhere.</div>
        </div>
        <div><div class="ph"><h3 id="ecount">…</h3><span class="sub" id="esub"></span><div class="r"><button class="btn sm" id="eprev">← Prev</button><button class="btn sm" id="enext">Next →</button></div></div>
        <div class="list" id="elist"></div></div></div>`;
      const load = async () => {
        const extra = { sort: st.sort, page: st.page, size: 40 };
        if (st.flag) extra.flag = st.flag; if (st.wit) extra.wit = st.wit;
        Z.$("#elist").innerHTML = '<div class="dots muted">Searching</div>';
        const j = await Z.api("/api/search?" + Z.qs(extra));
        Z.pageCtx = { query: Z.F.q, filters: { ...Z.F, flag: st.flag, wit: st.wit }, total: j.total, first_results: j.rows.slice(0, 10).map((r) => ({ id: r.id, year: r.year, loc: r.location, txt: r.txt.slice(0, 120) })) };
        Z.$("#ecount").textContent = `${Z.fmt(j.total)} reports`;
        Z.$("#esub").textContent = `page ${j.page + 1} of ${Math.max(1, Math.ceil(j.total / j.size))}`;
        Z.$("#eprev").disabled = j.page === 0; Z.$("#enext").disabled = (j.page + 1) * j.size >= j.total;
        Z.$("#elist").innerHTML = j.rows.length ? j.rows.map((r) => `<div class="item" data-rid="${r.id}">${Z.sigBadge(r.signal)}
          <div><div class="t">${esc(r.location || "Unknown location")} <span class="dim mono" style="font-size:11px">· ${Z.dstr(r)}</span></div>
          <div class="s">${esc(r.txt || "")}</div>
          <div class="m">${esc(r.src_name)} · ${r.shape} · strange ${r.strange} · explained ${r.explained}</div></div>
          <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">${Z.qTag(r.rel, r.cred)}${Z.hyTag(r.hynek)}${Z.ifoTag(r.ifo_top)}</div></div>`).join("") : `<div class="empty"><h2>Nothing matches</h2><p>Loosen the filters or try another phrase.</p></div>`;
        Z.$$("#elist [data-rid]").forEach((e) => (e.onclick = () => Z.openReport(e.dataset.rid)));
        const T = await Z.get("/api/timeline?" + Z.qs({ stack: "ifo", y0: Z.F.y0 || 1940, ...(st.flag ? { flag: st.flag } : {}), ...(st.wit ? { wit: st.wit } : {}) }));
        const el = Z.$("#espark"); if (el) { el.innerHTML = ""; Z.ch.spark(el, T.rows.map((r) => T.keys.reduce((s, k) => s + (r[k] || 0), 0)), { w: 220, h: 50, id: "ex" }); el.insertAdjacentHTML("beforeend", `<div class="mono dim" style="font-size:10px;display:flex;justify-content:space-between"><span>${T.rows[0] ? T.rows[0].b : ""}</span><span>${T.rows.length ? T.rows[T.rows.length - 1].b : ""}</span></div>`); }
      };
      Z.$("#esort").onchange = (e) => { st.sort = e.target.value; st.page = 0; load(); };
      Z.$$("[data-f]").forEach((c) => (c.onclick = () => { st.flag = st.flag === c.dataset.f ? "" : c.dataset.f; st.page = 0; Z.$$("[data-f]").forEach((x) => x.classList.toggle("on", x.dataset.f === st.flag)); load(); }));
      Z.$$("[data-w]").forEach((c) => (c.onclick = () => { st.wit = st.wit === c.dataset.w ? "" : c.dataset.w; st.page = 0; Z.$$("[data-w]").forEach((x) => x.classList.toggle("on", x.dataset.w === st.wit)); load(); }));
      Z.$("#eprev").onclick = () => { st.page = Math.max(0, st.page - 1); load(); Z.$("#view").scrollTop = 0; };
      Z.$("#enext").onclick = () => { st.page++; load(); Z.$("#view").scrollTop = 0; };
      load();
    },
  });
})();
