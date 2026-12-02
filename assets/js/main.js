/* Nomad Path — site script */
(function () {
  // ── Contact config: fill these in when ready (leave "" to hide) ──
  const CHAT = {
    messenger: "https://m.me/nomadpathmongolia",
    line: "",      // e.g. "https://lin.ee/XXXXXXX"
    kakao: "",     // e.g. "https://pf.kakao.com/_XXXXXX/chat"
    whatsapp: "",  // e.g. "https://wa.me/97699999999"
  };

  // ── Currency ──
  const FALLBACK = { USD: 1, JPY: 152, KRW: 1390, EUR: 0.87, MNT: 3450 };
  const SYM = { USD: "$", JPY: "¥", KRW: "₩", EUR: "€", MNT: "₮" };
  const ROUND = { USD: 1, EUR: 1, JPY: 100, KRW: 1000, MNT: 1000 };
  const lang = document.documentElement.lang || "en";
  const DEF = { en: "USD", ja: "JPY", ko: "KRW" }[lang] || "USD";
  let rates = FALLBACK;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  let cur = store.get("np_cur") || DEF;

  function fmt(usd) {
    const v = Math.round((usd * (rates[cur] || 1)) / ROUND[cur]) * ROUND[cur];
    return SYM[cur] + v.toLocaleString("en-US");
  }
  function paint() {
    document.querySelectorAll("[data-usd]").forEach((el) => (el.textContent = fmt(+el.dataset.usd)));
    document.querySelectorAll(".js-cur").forEach((s) => (s.value = cur));
    document.querySelectorAll(".js-curnote").forEach((n) => n.classList.toggle("hide", cur === "USD"));
  }
  document.querySelectorAll(".js-cur").forEach((s) =>
    s.addEventListener("change", () => { cur = s.value; store.set("np_cur", cur); paint(); })
  );
  paint();
  fetch("https://open.er-api.com/v6/latest/USD")
    .then((r) => r.json())
    .then((d) => { if (d && d.rates) { Object.keys(FALLBACK).forEach((k) => d.rates[k] && (rates[k] = d.rates[k])); paint(); } })
    .catch(() => {});

  // ── Language memory + first-visit redirect from English root ──
  document.querySelectorAll(".js-lang").forEach((s) =>
    s.addEventListener("change", () => { store.set("np_lang", s.selectedOptions[0].dataset.l); location.href = s.value; })
  );
  if (lang === "en" && !store.get("np_lang") && location.pathname === "/") {
    const nl = (navigator.language || "").slice(0, 2);
    store.set("np_lang", nl === "ja" || nl === "ko" ? nl : "en");
    if (nl === "ja" || nl === "ko") location.replace("./" + nl + "/");
  }

  // ── Header ──
  const hdr = document.querySelector(".hdr");
  const solidAlways = hdr && hdr.classList.contains("solid");
  const onScroll = () => { if (!solidAlways && hdr) hdr.classList.toggle("solid", scrollY > 60); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const burger = document.querySelector(".burger"), nav = document.querySelector(".nav");
  if (burger) burger.addEventListener("click", () => { nav.classList.toggle("open"); hdr.classList.add("solid"); });
  nav && nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));

  // ── Tour filters ──
  document.querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((x) => x.classList.remove("on"));
      c.classList.add("on");
      const f = c.dataset.f;
      document.querySelectorAll(".card[data-cat]").forEach((card) =>
        card.classList.toggle("hide", f !== "all" && !card.dataset.cat.split(" ").includes(f))
      );
    })
  );

  // ── Chat links ──
  document.querySelectorAll("[data-chat]").forEach((a) => {
    const url = CHAT[a.dataset.chat];
    if (url) a.href = url; else a.remove();
  });
  const fab = document.querySelector(".fab");
  if (fab) {
    fab.querySelector("button").addEventListener("click", () => fab.classList.toggle("open"));
    document.addEventListener("click", (e) => { if (!fab.contains(e.target)) fab.classList.remove("open"); });
  }

  // ── Prefill inquiry form ──
  const params = new URLSearchParams(location.search);
  const tSel = document.querySelector("#f-tour");
  if (tSel && params.get("tour")) tSel.value = params.get("tour");
  document.querySelectorAll("[data-pick-tour]").forEach((b) =>
    b.addEventListener("click", () => { if (tSel) tSel.value = b.dataset.pickTour; })
  );
  const form = document.querySelector("form[name=inquiry]");
  if (form) form.addEventListener("submit", () => {
    const c = form.querySelector("[name=currency]"); if (c) c.value = cur;
  });

  // ── Reveal on scroll ──
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) =>
    es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 }) : null;
  document.querySelectorAll(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));
  const y = document.querySelector(".js-year"); if (y) y.textContent = new Date().getFullYear();

  // ── Netlify badge detection (keeps our buttons clear of it) ──
  const badgeCheck = () => document.body.classList.toggle("nl-badge", !!document.getElementById("nl-badge-frame"));
  badgeCheck(); setTimeout(badgeCheck, 1500); setTimeout(badgeCheck, 4000);

  // ── Hide chat bubble while the hero is on screen (mobile overlap) ──
  if (document.querySelector('.hero')) {
    const ah = () => document.body.classList.toggle('at-hero', scrollY < innerHeight * 0.5);
    addEventListener('scroll', ah, { passive: true }); ah();
  }

  // ── Hero video ──
  const vid = document.querySelector("video.bg");
  if (vid) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saver = navigator.connection && navigator.connection.saveData;
    if (!reduce && !saver) {
      vid.src = innerWidth < 800 ? vid.dataset.srcSm : vid.dataset.srcLg;
      vid.play && vid.play().catch(() => {});
    }
  }

  // ── Maps (Leaflet) ──
  const fmtUsd = (u) => fmt(u);
  function baseMap(el, opts) {
    const m = L.map(el, Object.assign({ scrollWheelZoom: false, attributionControl: true }, opts || {}));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 12,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    return m;
  }
  const pin = (txt, cls) => L.divIcon({ className: "", html: `<div class="np-pin ${cls || ""}">${txt}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  function initMaps() {
    if (typeof L === "undefined") return;
    document.querySelectorAll(".map-overview").forEach((el) => {
      const tours = JSON.parse(el.dataset.tours);
      const m = baseMap(el);
      const b = [];
      tours.forEach((t, i) => {
        const mk = L.marker([t.lat, t.lng], { icon: pin(i + 1, "gold") }).addTo(m);
        mk.bindPopup(`<div class="mpop"><img src="${t.img}" alt=""><div><b>${t.title}</b><small>${t.days} · ${el.dataset.lFrom} ${fmtUsd(t.usd)}</small><br><a href="${t.url}">→</a></div></div>`);
        b.push([t.lat, t.lng]);
      });
      m.fitBounds(b, { padding: [40, 40] });
    });
    document.querySelectorAll(".map-route").forEach((el) => {
      const r = JSON.parse(el.dataset.route);
      const m = baseMap(el);
      const pts = r.pts.map((p) => [p.lat, p.lng]);
      const seen = {};
      r.pts.forEach((p, i) => {
        const key = p.lat.toFixed(2) + "," + p.lng.toFixed(2);
        if (i > 0 && seen[key]) return; // skip duplicate stops (e.g. return to UB)
        seen[key] = 1;
        L.marker([p.lat, p.lng], { icon: pin(i === 0 ? "UB" : p.day, i === 0 ? "ub" : "") }).addTo(m).bindTooltip(p.label);
      });
      const style = { color: "#0D4795", weight: 3, opacity: 0.85 };
      const dashed = { color: "#DEA722", weight: 3, dashArray: "6 8" };
      for (let i = 0; i < pts.length - 1; i++) {
        const fly = (i === 0 && r.fly) || (i === pts.length - 2 && r.flyback);
        L.polyline([pts[i], pts[i + 1]], fly ? dashed : style).addTo(m);
      }
      m.fitBounds(pts, { padding: [36, 36], maxZoom: 9 });
    });
  }
  if (document.querySelector(".map")) {
    if (typeof L !== "undefined") initMaps(); else addEventListener("load", initMaps);
  }

  // ── Trip finder quiz ──
  const quiz = document.getElementById("quiz");
  if (quiz && quiz.showModal) {
    const tours = JSON.parse(quiz.dataset.tours);
    let ans = [];
    const steps = quiz.querySelectorAll(".qstep"), res = quiz.querySelector(".qresult"), again = quiz.querySelector(".qagain");
    const reset = () => { ans = []; steps.forEach((s, i) => s.classList.toggle("on", i === 0)); res.innerHTML = ""; again.classList.add("hide"); };
    document.querySelectorAll(".js-quiz").forEach((b) => b.addEventListener("click", () => { reset(); quiz.showModal(); }));
    quiz.querySelector(".qclose").addEventListener("click", () => quiz.close());
    quiz.addEventListener("click", (e) => { if (e.target === quiz) quiz.close(); });
    again.addEventListener("click", reset);
    const card = (t, main) => `<a class="qcard${main ? " main" : ""}" href="${t.url}"><img src="${t.img}" alt=""><div><b>${t.title}</b><p>${t.short}</p><small>${t.dl} · ${quiz.dataset.lFrom} ${fmt(t.usd)}</small></div></a>`;
    quiz.querySelectorAll(".qopt").forEach((b) => b.addEventListener("click", () => {
      const step = +b.closest(".qstep").dataset.q;
      ans[step] = b.dataset.v;
      steps[step].classList.remove("on");
      if (step < 2) { steps[step + 1].classList.add("on"); return; }
      const [len, intr, season] = ans;
      const scored = tours.map((t) => {
        let s = 0;
        if (len === "short") s += t.days <= 3 ? 3 : t.days <= 5 ? 0 : -3;
        if (len === "mid") s += t.days >= 4 && t.days <= 7 ? 3 : t.days <= 3 ? 0 : -1;
        if (len === "long") s += t.days >= 8 ? 3 : t.days >= 6 ? 1 : -1;
        if (t.i.includes(intr)) s += 4;
        if (season !== "x") s += t.s.includes(season) ? 2 : -5;
        return { t, s };
      }).sort((a, b) => b.s - a.s);
      res.innerHTML = `<h4>${quiz.dataset.lRes}</h4>${card(scored[0].t, true)}<h4>${quiz.dataset.lAlt}</h4>${card(scored[1].t)}`;
      again.classList.remove("hide");
    }));
  }

  // ── Lightbox for tour photos ──
  const lb = document.getElementById("lightbox");
  if (lb && lb.showModal) {
    document.querySelectorAll("[data-lightbox]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); lb.querySelector("img").src = a.getAttribute("href"); lb.showModal();
    }));
    lb.addEventListener("click", () => lb.close());
  }

  // ── Mobile book bar: show after scrolling past the hero, hide near the form ──
  const bar = document.querySelector(".bookbar");
  if (bar) {
    document.body.classList.add("has-bookbar");
    const contact = document.getElementById("contact");
    const upd = () => {
      const past = scrollY > innerHeight * 0.6;
      const nearForm = contact && contact.getBoundingClientRect().top < innerHeight * 0.9;
      bar.classList.toggle("show", past && !nearForm);
    };
    addEventListener("scroll", upd, { passive: true }); upd();
  }
})();
