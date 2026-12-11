/* ZETA chart kit (D3) */
(function () {
  const Z = window.ZETA;
  const PAL = ["#5df2a0", "#3fd6ff", "#8b6cff", "#ffb547", "#ff5d8f", "#ffd36b", "#6ea8ff", "#c38bff", "#7dffd1", "#ff9e6e", "#8aa0c0"];
  Z.PAL = PAL;
  const color = (keys) => {
    const m = {}, special = keys.includes("Unexplained"); let j = 0;
    const pal = special ? PAL.filter((c) => c !== "#ff5d8f") : PAL;
    keys.forEach((k) => (m[k] = k === "other" ? "#56627e" : k === "Unexplained" ? "#ff5d8f" : pal[j++ % pal.length]));
    return (k) => m[k] || "#888";
  };
  Z.colorFor = color;
  const W = (el) => Math.max(200, el.clientWidth || el.parentElement.clientWidth || 600);
  const tipOn = (sel, html) => sel.on("mousemove", (e, d) => Z.tipShow(e, html(d))).on("mouseleave", Z.tipHide);
  const ch = (Z.ch = {});

  ch.legend = (el, keys, col, names = {}) => {
    if (!el || !el.isConnected) return;
    const d = document.createElement("div"); d.className = "legend2";
    d.innerHTML = keys.map((k) => `<span class="lg"><i style="background:${col(k)}"></i>${Z.esc(names[k] || k)}</span>`).join("");
    el.appendChild(d);
  };

  ch.stacked = (el, rows, keys, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const w = W(el), h = o.height || 260, m = { t: 14, r: 12, b: 26, l: 44 };
    const col = o.color || color(keys);
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const xs = rows.map((r) => r[o.x || "b"]);
    const st = d3.stack().keys(keys).value((d, k) => d[k] || 0)(rows);
    const x = d3.scaleBand().domain(xs).range([m.l, w - m.r]).padding(o.bar ? 0.15 : 0);
    const ymax = d3.max(st, (s) => d3.max(s, (d) => d[1])) || 1;
    const y = d3.scaleLinear().domain([0, ymax]).nice().range([h - m.b, m.t]);
    const defs = svg.append("defs");
    keys.forEach((k, i) => {
      const g = defs.append("linearGradient").attr("id", "g" + i + (o.id || "")).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
      g.append("stop").attr("offset", "0%").attr("stop-color", col(k)).attr("stop-opacity", 0.95);
      g.append("stop").attr("offset", "100%").attr("stop-color", col(k)).attr("stop-opacity", 0.35);
    });
    svg.append("g").attr("class", "gridl").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(""));
    if (o.flaps) {
      o.flaps.forEach(([a, b, label]) => {
        const xa = x(String(a)), xb = x(String(b));
        if (xa == null) return;
        svg.append("rect").attr("x", xa).attr("y", m.t).attr("width", Math.max(2, (xb || xa) - xa + x.bandwidth())).attr("height", h - m.b - m.t).attr("fill", "rgba(139,108,255,.07)");
        if (o._lastFlapX != null && xa - o._lastFlapX < 12) return;
        o._lastFlapX = xa;
        svg.append("text").attr("x", xa + 3).attr("y", m.t + 6).attr("fill", "rgba(200,190,255,.6)").attr("font-size", 9).attr("font-family", "JetBrains Mono").attr("transform", `rotate(90 ${xa + 3} ${m.t + 6})`).text(label.split(" (")[0].split(" / ")[0]);
      });
    }
    if (o.bar) {
      svg.append("g").selectAll("g").data(st).join("g").attr("fill", (d, i) => `url(#g${i}${o.id || ""})`)
        .selectAll("rect").data((d) => d.map((v) => ((v.key = d.key), v))).join("rect")
        .attr("x", (d) => x(d.data[o.x || "b"])).attr("width", x.bandwidth()).attr("y", h - m.b).attr("height", 0)
        .call((s) => tipOn(s, (d) => `<b>${d.data[o.x || "b"]}</b><br>${Z.esc((o.names || {})[d.key] || d.key)}: ${Z.fmt(d[1] - d[0])}`))
        .on("click", (e, d) => o.onClick && o.onClick(d.data[o.x || "b"], d.key))
        .transition().duration(900).delay((d, i) => i * 4).attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1])));
    } else {
      const area = d3.area().curve(d3.curveMonotoneX).x((d) => x(d.data[o.x || "b"]) + x.bandwidth() / 2).y0((d) => y(d[0])).y1((d) => y(d[1]));
      svg.append("g").selectAll("path").data(st).join("path").attr("fill", (d, i) => `url(#g${i}${o.id || ""})`).attr("stroke", (d) => col(d.key)).attr("stroke-width", 0.6).attr("d", area)
        .style("opacity", 0).transition().duration(900).style("opacity", 1);
      const ov = svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", w - m.l - m.r).attr("height", h - m.t - m.b).attr("fill", "transparent");
      const vline = svg.append("line").attr("y1", m.t).attr("y2", h - m.b).attr("stroke", "rgba(255,255,255,.35)").style("opacity", 0);
      ov.on("mousemove", (e) => {
        const [px] = d3.pointer(e); const i = Math.max(0, Math.min(xs.length - 1, Math.floor((px - m.l) / x.step())));
        const r = rows[i]; if (!r) return; vline.attr("x1", x(xs[i]) + x.bandwidth() / 2).attr("x2", x(xs[i]) + x.bandwidth() / 2).style("opacity", 1);
        const tot = keys.reduce((s, k) => s + (r[k] || 0), 0);
        Z.tipShow(e, `<b>${xs[i]}</b> · ${Z.fmt(tot)}<br>` + keys.filter((k) => r[k]).map((k) => `<span style="color:${col(k)}">■</span> ${Z.esc((o.names || {})[k] || k)}: ${Z.fmt(r[k])}`).join("<br>"));
      }).on("mouseleave", () => { vline.style("opacity", 0); Z.tipHide(); }).on("click", (e) => { const [px] = d3.pointer(e); const i = Math.floor((px - m.l) / x.step()); o.onClick && rows[i] && o.onClick(xs[i]); });
    }
    const every = Math.ceil(xs.length / Math.max(4, Math.floor((w - 60) / 52)));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(xs.filter((d, i) => i % every === 0)).tickSizeOuter(0));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format(o.pct ? ".0f" : "~s")));
    if (o.legend !== false) ch.legend(el, keys, col, o.names);
  };

  ch.bars = (el, data, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const w = W(el), rowH = o.rowH || 26, h = o.height || data.length * rowH + 10, m = { t: 4, r: 54, b: 4, l: o.labelW || 150 };
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const x = d3.scaleLinear().domain([0, o.max || d3.max(data, (d) => d.value) || 1]).range([m.l, w - m.r]);
    const y = d3.scaleBand().domain(data.map((d, i) => i)).range([m.t, h - m.b]).padding(0.28);
    const g = svg.selectAll("g").data(data).join("g").style("cursor", o.onClick ? "pointer" : "default").on("click", (e, d) => o.onClick && o.onClick(d));
    g.append("rect").attr("x", m.l).attr("y", (d, i) => y(i)).attr("height", y.bandwidth()).attr("rx", 5).attr("width", w - m.r - m.l).attr("fill", "rgba(120,150,210,.06)");
    g.append("rect").attr("x", m.l).attr("y", (d, i) => y(i)).attr("height", y.bandwidth()).attr("rx", 5).attr("fill", (d, i) => d.color || o.color || PAL[i % PAL.length]).attr("width", 0)
      .transition().duration(900).delay((d, i) => i * 40).attr("width", (d) => Math.max(2, x(d.value) - m.l));
    g.append("text").attr("x", m.l - 8).attr("y", (d, i) => y(i) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("fill", "#c5d0e6").attr("font-size", 12).text((d) => d.label.length > 26 ? d.label.slice(0, 25) + "…" : d.label);
    g.append("text").attr("x", (d) => x(d.value) + 6).attr("y", (d, i) => y(i) + y.bandwidth() / 2 + 4).attr("fill", "#fff").attr("font-size", 11).attr("font-family", "JetBrains Mono").text((d) => (o.fmt || Z.fmt)(d.value));
    tipOn(g, (d) => `<b>${Z.esc(d.label)}</b><br>${(o.fmt || Z.fmt)(d.value)}${d.note ? "<br>" + Z.esc(d.note) : ""}`);
  };

  ch.donut = (el, data, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const s = o.size || 220, r = s / 2;
    const svg = d3.select(el).append("svg").attr("width", s).attr("height", s).append("g").attr("transform", `translate(${r},${r})`);
    const pie = d3.pie().value((d) => d.value).sort(null).padAngle(0.012);
    const arc = d3.arc().innerRadius(r * 0.64).outerRadius(r - 4).cornerRadius(4);
    const tot = d3.sum(data, (d) => d.value);
    svg.selectAll("path").data(pie(data)).join("path").attr("fill", (d, i) => d.data.color || PAL[i % PAL.length]).attr("stroke", "#03050b").attr("stroke-width", 1)
      .call((p) => tipOn(p, (d) => `<b>${Z.esc(d.data.label)}</b><br>${Z.fmt(d.data.value)} · ${(100 * d.data.value / tot).toFixed(1)}%`))
      .on("click", (e, d) => o.onClick && o.onClick(d.data))
      .transition().duration(1000).attrTween("d", function (d) { const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, d); return (t) => arc(i(t)); });
    svg.append("text").attr("text-anchor", "middle").attr("y", -2).attr("fill", "#fff").attr("font-family", "Space Grotesk").attr("font-weight", 700).attr("font-size", r * 0.28).text(o.center || Z.fmt(tot));
    svg.append("text").attr("text-anchor", "middle").attr("y", r * 0.2).attr("fill", "#93a3c4").attr("font-size", 10).attr("font-family", "JetBrains Mono").attr("letter-spacing", ".15em").text(o.sub || "TOTAL");
  };

  ch.clock = (el, hours, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const s = o.size || 300, r = s / 2, inner = r * 0.3;
    const svg = d3.select(el).append("svg").attr("width", s).attr("height", s).append("g").attr("transform", `translate(${r},${r})`);
    const mx = d3.max(hours) || 1;
    const y = d3.scaleRadial().domain([0, mx]).range([inner, r - 18]);
    const ang = (i) => (i / 24) * 2 * Math.PI;
    [0.25, 0.5, 0.75, 1].forEach((f) => svg.append("circle").attr("r", y(mx * f)).attr("fill", "none").attr("stroke", "rgba(120,150,210,.1)"));
    // night shading 18-06
    svg.append("path").attr("d", d3.arc().innerRadius(inner).outerRadius(r - 16).startAngle(ang(18)).endAngle(ang(30))()).attr("fill", "rgba(139,108,255,.07)");
    const arc = d3.arc().innerRadius(inner).outerRadius((d) => y(d.v)).startAngle((d) => ang(d.i) + 0.02).endAngle((d) => ang(d.i + 1) - 0.02).cornerRadius(3);
    const data = hours.map((v, i) => ({ v, i }));
    svg.selectAll("path.b").data(data).join("path").attr("class", "b").attr("fill", (d) => d3.interpolateRgb("#3fd6ff", "#ff5d8f")(d.v / mx)).attr("opacity", 0.9)
      .attr("d", (d) => arc({ ...d, v: 0 })).call((p) => tipOn(p, (d) => `<b>${String(d.i).padStart(2, "0")}:00–${String(d.i + 1).padStart(2, "0")}:00</b><br>${Z.fmt(d.v)} reports`))
      .transition().duration(1100).delay((d) => d.i * 25).attrTween("d", function (d) { const it = d3.interpolate(0, d.v); return (t) => arc({ ...d, v: it(t) }); });
    [0, 6, 12, 18].forEach((hh) => svg.append("text").attr("x", Math.sin(ang(hh)) * (r - 6)).attr("y", -Math.cos(ang(hh)) * (r - 6) + 4).attr("text-anchor", "middle").attr("fill", "#93a3c4").attr("font-size", 10).attr("font-family", "JetBrains Mono").text(String(hh).padStart(2, "0")));
    const pk = hours.indexOf(mx);
    svg.append("text").attr("text-anchor", "middle").attr("y", -4).attr("fill", "#fff").attr("font-family", "Space Grotesk").attr("font-weight", 700).attr("font-size", 22).text(`${String(pk).padStart(2, "0")}h`);
    svg.append("text").attr("text-anchor", "middle").attr("y", 14).attr("fill", "#93a3c4").attr("font-size", 9).attr("font-family", "JetBrains Mono").attr("letter-spacing", ".15em").text("PEAK HOUR");
  };

  ch.heat = (el, m, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const w = W(el), rows = m.length, cols = m[0].length, lw = 34, cw = (w - lw) / cols, chh = o.cell || 20, h = rows * chh + 22;
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const mx = d3.max(m.flat()) || 1;
    const c = d3.scaleSequential(d3.interpolateRgbBasis(["#0a1124", "#1d3a7a", "#3fd6ff", "#5df2a0", "#ffd36b", "#ff5d8f"])).domain([0, mx]);
    const labels = o.rows || ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    m.forEach((row, i) => {
      svg.append("text").attr("x", 0).attr("y", i * chh + chh / 2 + 4).attr("fill", "#93a3c4").attr("font-size", 10).attr("font-family", "JetBrains Mono").text(labels[i]);
      row.forEach((v, j) => svg.append("rect").attr("x", lw + j * cw + 1).attr("y", i * chh + 1).attr("width", cw - 2).attr("height", chh - 2).attr("rx", 3).attr("fill", c(v))
        .on("mousemove", (e) => Z.tipShow(e, `<b>${labels[i]} ${String(j).padStart(2, "0")}:00</b><br>${Z.fmt(v)} reports`)).on("mouseleave", Z.tipHide));
    });
    for (let j = 0; j < cols; j += 3) svg.append("text").attr("x", lw + j * cw + cw / 2).attr("y", h - 4).attr("text-anchor", "middle").attr("fill", "#5f6f90").attr("font-size", 9).attr("font-family", "JetBrains Mono").text(String(j).padStart(2, "0"));
  };

  ch.calendar = (el, days, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const w = W(el), lw = 34, cw = (w - lw) / 31, chh = Math.min(22, cw), h = 12 * chh + 20;
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const map = {}; days.forEach((d) => (map[d.m + "-" + d.d] = d.n));
    const vals = days.map((d) => d.n).sort((a, b) => a - b); const med = vals[vals.length >> 1] || 1;
    const c = d3.scaleSequential(d3.interpolateRgbBasis(["#0a1124", "#1d3a7a", "#3fd6ff", "#5df2a0", "#ffd36b", "#ff5d8f"])).domain([0, Math.log2(6)]);
    const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let mo = 1; mo <= 12; mo++) {
      svg.append("text").attr("x", 0).attr("y", (mo - 1) * chh + chh / 2 + 4).attr("fill", "#93a3c4").attr("font-size", 10).attr("font-family", "JetBrains Mono").text(M[mo - 1]);
      for (let d = 1; d <= 31; d++) {
        const n = map[mo + "-" + d]; if (n == null) continue;
        const x = Math.log2(Math.max(0.5, n / med)) + 1;
        svg.append("rect").attr("x", lw + (d - 1) * cw + 1).attr("y", (mo - 1) * chh + 1).attr("width", cw - 2).attr("height", chh - 2).attr("rx", 3).attr("fill", c(Math.max(0, x))).style("cursor", "pointer")
          .on("mousemove", (e) => Z.tipShow(e, `<b>${M[mo - 1]} ${d}</b><br>${Z.fmt(n)} reports · ${(n / med).toFixed(2)}× median day`)).on("mouseleave", Z.tipHide)
          .on("click", () => o.onClick && o.onClick(mo, d));
      }
    }
    for (let d = 1; d <= 31; d += 5) svg.append("text").attr("x", lw + (d - 1) * cw + cw / 2).attr("y", h - 2).attr("text-anchor", "middle").attr("fill", "#5f6f90").attr("font-size", 9).attr("font-family", "JetBrains Mono").text(d);
  };

  ch.lines = (el, rows, keys, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const w = W(el), h = o.height || 240, m = { t: 12, r: 14, b: 24, l: 40 };
    const col = o.color || color(keys);
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const x = d3.scaleLinear().domain(d3.extent(rows, (r) => r[o.x])).range([m.l, w - m.r]);
    const y = d3.scaleLinear().domain([0, o.ymax || d3.max(rows, (r) => d3.max(keys, (k) => r[k] || 0)) || 1]).nice().range([h - m.b, m.t]);
    svg.append("g").attr("class", "gridl").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.l - m.r)).tickFormat(""));
    keys.forEach((k) => {
      const line = d3.line().curve(d3.curveMonotoneX).x((r) => x(r[o.x])).y((r) => y(r[k] || 0));
      const p = svg.append("path").datum(rows).attr("fill", "none").attr("stroke", col(k)).attr("stroke-width", 2.2).attr("d", line);
      const L = p.node().getTotalLength(); p.attr("stroke-dasharray", L).attr("stroke-dashoffset", L).transition().duration(1400).attr("stroke-dashoffset", 0);
    });
    if (o.marks) o.marks.forEach(([xv, label]) => { svg.append("line").attr("x1", x(xv)).attr("x2", x(xv)).attr("y1", m.t).attr("y2", h - m.b).attr("stroke", "#ffb547").attr("stroke-dasharray", "4 4"); svg.append("text").attr("x", x(xv) + 4).attr("y", m.t + 10).attr("fill", "#ffb547").attr("font-size", 10).attr("font-family", "JetBrains Mono").text(label); });
    const ov = svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", w - m.l - m.r).attr("height", h - m.t - m.b).attr("fill", "transparent");
    ov.on("mousemove", (e) => { const [px] = d3.pointer(e); const xv = x.invert(px); const r = rows.reduce((a, b) => (Math.abs(b[o.x] - xv) < Math.abs(a[o.x] - xv) ? b : a)); Z.tipShow(e, `<b>${r[o.x]}</b><br>` + keys.map((k) => `<span style="color:${col(k)}">■</span> ${Z.esc(k)}: ${(+r[k] || 0).toFixed(o.dec ?? 1)}${o.unit || ""}`).join("<br>")); }).on("mouseleave", Z.tipHide);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.min(10, w / 70)).tickFormat(d3.format("d")));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4));
    if (o.legend !== false) ch.legend(el, keys, col);
  };

  ch.spark = (el, vals, o = {}) => {
    if (!el || !el.isConnected) return;
    const w = o.w || 110, h = o.h || 34;
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h);
    const x = d3.scaleLinear().domain([0, vals.length - 1]).range([0, w]);
    const y = d3.scaleLinear().domain([0, d3.max(vals) || 1]).range([h - 2, 2]);
    const g = svg.append("defs").append("linearGradient").attr("id", "sp" + (o.id || "")).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
    g.append("stop").attr("offset", 0).attr("stop-color", o.color || "#5df2a0").attr("stop-opacity", 0.5); g.append("stop").attr("offset", 1).attr("stop-color", o.color || "#5df2a0").attr("stop-opacity", 0);
    svg.append("path").datum(vals).attr("fill", `url(#sp${o.id || ""})`).attr("d", d3.area().curve(d3.curveMonotoneX).x((d, i) => x(i)).y0(h).y1((d) => y(d)));
    svg.append("path").datum(vals).attr("fill", "none").attr("stroke", o.color || "#5df2a0").attr("stroke-width", 1.6).attr("d", d3.line().curve(d3.curveMonotoneX).x((d, i) => x(i)).y((d) => y(d)));
  };

  ch.counter = (el, to, dur = 1400) => {
    if (!el || !el.isConnected) return;
    const t0 = performance.now(); const f = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3); el.textContent = Z.fmt(Math.round(to * e)); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
  };

  ch.radar = (el, axes, vals, o = {}) => {
    if (!el || !el.isConnected) return;
    el.innerHTML = "";
    const s = o.size || 260, r = s / 2 - 52;
    const svg = d3.select(el).append("svg").attr("width", s).attr("height", s).append("g").attr("transform", `translate(${s / 2},${s / 2})`);
    const n = axes.length, ang = (i) => (i / n) * 2 * Math.PI - Math.PI / 2;
    [0.25, 0.5, 0.75, 1].forEach((f) => svg.append("polygon").attr("points", axes.map((a, i) => [Math.cos(ang(i)) * r * f, Math.sin(ang(i)) * r * f].join(",")).join(" ")).attr("fill", "none").attr("stroke", "rgba(120,150,210,.15)"));
    axes.forEach((a, i) => { svg.append("line").attr("x2", Math.cos(ang(i)) * r).attr("y2", Math.sin(ang(i)) * r).attr("stroke", "rgba(120,150,210,.15)"); svg.append("text").attr("x", Math.cos(ang(i)) * (r + 16)).attr("y", Math.sin(ang(i)) * (r + 16) + 4).attr("text-anchor", "middle").attr("fill", "#93a3c4").attr("font-size", 10).attr("font-family", "JetBrains Mono").text(a); });
    const pts = vals.map((v, i) => [Math.cos(ang(i)) * r * v, Math.sin(ang(i)) * r * v]);
    svg.append("polygon").attr("points", vals.map(() => "0,0").join(" ")).attr("fill", "rgba(93,242,160,.22)").attr("stroke", "#5df2a0").attr("stroke-width", 2)
      .transition().duration(1200).attr("points", pts.map((p) => p.join(",")).join(" "));
    pts.forEach((p) => svg.append("circle").attr("cx", p[0]).attr("cy", p[1]).attr("r", 3.5).attr("fill", "#fff"));
  };
})();
