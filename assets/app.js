/* Dashboard Asesmen Bakat Murid — membaca data/*.json hasil notebook buat_data_dashboard */
(() => {
  "use strict";

  const SEMUA = "Semua";
  const JENJANG = ["SMA", "SMK", "MA"];
  const WARNA = {
    jenjang: ["#1BA68A", "#7FD9C9", "#5B8DEF"],
    donatSek: ["#1BA68A", "#7FD9C9", "#B9C4BA"],
    jk: ["#7FD9C9", "#FFE476"],
    status: ["#1BA68A", "#B9C4BA"],
    tingkat: ["#0E9A85", "#7FD9C9", "#FFE476", "#F28B66"],
  };
  const TINGKAT = ["Sangat Baik", "Baik", "Sedang", "Kurang"];
  const WARNA_SUBTES = { Bahasa: "#1BA68A", Klerikal: "#5B8DEF", Kuantitatif: "#F2A541", Mekanik: "#E4572E",
    Penalaran: "#8E6BBF", Spasial: "#2BB3C0", Verbal: "#D16BA5" };
  const PETA_URL = "https://cdn.jsdelivr.net/npm/@highcharts/map-collection/countries/id/id-all.topo.json";
  // Nama provinsi (dinormalisasi) -> kode peta Highcharts. Provinsi pemekaran Papua digabung ke provinsi induk di peta.
  const KODE_PETA = {
    "aceh": "id-ac", "sumatera utara": "id-su", "sumatera barat": "id-sb", "riau": "id-ri", "kepulauan riau": "id-kr",
    "jambi": "id-ja", "sumatera selatan": "id-sl", "kepulauan bangka belitung": "id-bb", "bangka belitung": "id-bb",
    "bengkulu": "id-be", "lampung": "id-1024", "dki jakarta": "id-jk", "jakarta": "id-jk", "jawa barat": "id-jr",
    "banten": "id-bt", "jawa tengah": "id-jt", "di yogyakarta": "id-yo", "d i yogyakarta": "id-yo", "daerah istimewa yogyakarta": "id-yo",
    "yogyakarta": "id-yo", "jawa timur": "id-ji", "bali": "id-ba", "nusa tenggara barat": "id-nb",
    "nusa tenggara timur": "id-nt", "kalimantan barat": "id-kb", "kalimantan tengah": "id-kt",
    "kalimantan selatan": "id-ks", "kalimantan timur": "id-ki", "kalimantan utara": "id-ku", "sulawesi utara": "id-sw",
    "gorontalo": "id-go", "sulawesi tengah": "id-st", "sulawesi barat": "id-sr", "sulawesi selatan": "id-se",
    "sulawesi tenggara": "id-sg", "maluku": "id-ma", "maluku utara": "id-la", "papua barat": "id-ib",
    "papua barat daya": "id-ib", "papua": "id-pa", "papua selatan": "id-pa", "papua tengah": "id-pa", "papua pegunungan": "id-pa",
  };
  const normal = (t) => String(t).toLowerCase().replace(/^prov(insi)?\.?\s*/, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  // Cocokkan nama provinsi ke kode peta. Toleran terhadap variasi penulisan
  // seperti "D.K.I. Jakarta", "DKI Jakarta", "Daerah Khusus Jakarta", atau "Daerah Khusus Ibukota Jakarta".
  const KUNCI_PETA = Object.keys(KODE_PETA).sort((a, b) => b.length - a.length);
  const tidakCocok = new Set();
  function kodeProv(nama) {
    const n = normal(nama);
    if (KODE_PETA[n]) return KODE_PETA[n];
    const rapat = n.replace(/\b([a-z]) (?=[a-z]\b)/g, "$1"); // "d k i jakarta" -> "dki jakarta"
    if (KODE_PETA[rapat]) return KODE_PETA[rapat];
    const kunci = KUNCI_PETA.find((k) => (" " + n + " ").includes(" " + k + " "));
    if (kunci) return KODE_PETA[kunci];
    if (!tidakCocok.has(nama)) { tidakCocok.add(nama); console.warn("Provinsi tidak ditemukan di peta:", nama); }
    return null;
  }
  const MIN_N = 30;

  const el = (id) => document.getElementById(id);
  const fmt = (v, d = 0) =>
    v == null ? "–" : Number(v).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

  Highcharts.setOptions({
    lang: { decimalPoint: ",", thousandsSep: ".", noData: "Tidak ada data" },
    credits: { enabled: false },
    chart: { style: { fontFamily: 'inherit' }, spacingTop: 8 },
    title: { text: null },
    legend: { itemStyle: { fontWeight: "normal" } },
    tooltip: { valueDecimals: 0 },
  });

  const state = { meta: null, nasional: null, provinsi: null, peta: null, wilayah: {}, sekolah: {}, charts: {} };

  async function ambilJSON(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  }

  async function dataWilayah(prov) {
    if (prov === SEMUA) return state.nasional;
    const f = state.meta.provinsi.find((p) => p.provinsi === prov).file;
    if (!state.wilayah[f]) state.wilayah[f] = await ambilJSON(`data/wilayah/${f}.json`);
    return state.wilayah[f];
  }

  async function dataSekolah(prov) {
    const f = state.meta.provinsi.find((p) => p.provinsi === prov).file;
    if (!state.sekolah[f]) state.sekolah[f] = await ambilJSON(`data/sekolah/${f}.json`);
    return state.sekolah[f];
  }

  // Ubah baris ringkas JSON menjadi objek bernama
  function buka(rec) {
    if (!rec) return null;
    const m = state.meta;
    const r = Object.fromEntries(m.r_kol.map((k, i) => [k, rec.r[i]]));
    const s = (rec.s || []).map((row) => Object.fromEntries(m.s_kol.map((k, i) => [k, row[i]])));
    const q = rec.q ? rec.q.map((row) => Object.fromEntries(m.q_kol.map((k, i) => [k, row[i]]))) : null;
    return { ...rec, r, s, q };
  }

  function cari(rows, f) {
    return buka(rows.find((b) => Object.entries(f).every(([k, v]) => b[k] === v)));
  }

  function isiSelect(sel, opsi, nilai) {
    sel.innerHTML = opsi.map(([v, t]) => `<option value="${v.replace(/"/g, "&quot;")}">${t}</option>`).join("");
    sel.value = opsi.some(([v]) => v === nilai) ? nilai : opsi[0][0];
  }

  function chart(id, opsi) {
    if (state.charts[id]) state.charts[id].destroy();
    state.charts[id] = Highcharts.chart(id, opsi);
  }

  // ---------- grafik ----------
  function donat(id, data, warna) {
    const total = data.reduce((a, d) => a + (d[1] || 0), 0);
    chart(id, {
      chart: { type: "pie" },
      subtitle: { text: `Total<br><b style="font-size:20px">${fmt(total)}</b>`, verticalAlign: "middle", y: -6, useHTML: true },
      plotOptions: { pie: { innerSize: "62%", colors: warna, showInLegend: true, dataLabels: { enabled: true, distance: -22, format: "{point.y:,.0f}", style: { textOutline: "none" } } } },
      tooltip: { pointFormat: "<b>{point.y:,.0f}</b> ({point.percentage:.1f}%)" },
      series: [{ name: "Jumlah", data }],
    });
  }

  function batangKelompok(id, kategori, seri, opsiY = {}) {
    chart(id, {
      chart: { type: "column" },
      xAxis: { categories: kategori },
      yAxis: { title: { text: null }, allowDecimals: false, ...opsiY },
      plotOptions: { column: { dataLabels: { enabled: true, style: { fontWeight: "normal", fontSize: "10px" } } } },
      series: seri,
    });
  }

  function gambar(ctx) {
    const { rec, jenjang, nasional, modeSekolah } = ctx;
    const m = state.meta;
    const r = rec.r;

    // Kartu angka
    const kartu = [
      ["Peserta", r.peserta],
      ["Laki-laki", r.peserta_l, r.peserta ? `${fmt((r.peserta_l / r.peserta) * 100, 1)}%` : ""],
      ["Perempuan", r.peserta_p, r.peserta ? `${fmt((r.peserta_p / r.peserta) * 100, 1)}%` : ""],
    ];
    if (!modeSekolah) {
      kartu.push(["Sekolah", r.sekolah], ["SMA", r.sekolah_sma], ["SMK", r.sekolah_smk], ["MA", r.sekolah_ma]);
    } else {
      kartu.push(["Jenis sekolah", null, rec.jenis_sekolah], ["Status", null, rec.status_sekolah], ["NPSN", null, rec.npsn]);
    }
    el("kpis").innerHTML = kartu
      .map(([l, v, sub]) => `<div class="kpi"><div class="lbl">${l}</div><div class="val">${v == null ? (sub || "–") : fmt(v)}</div>${v != null && sub ? `<div class="sub">${sub}</div>` : ""}</div>`)
      .join("");

    // Donat
    donat("c-donat-sek", [["SMA", r.sekolah_sma], ["SMK", r.sekolah_smk], ["MA", r.sekolah_ma]], WARNA.donatSek);
    donat("c-donat-jk", [["Laki-laki", r.peserta_l], ["Perempuan", r.peserta_p]], WARNA.jk);

    // Partisipasi per jenjang
    if (!modeSekolah) {
      const j = jenjang.map((x) => (x ? x.r : {}));
      const s2 = (a, b, n1, n2, w) => [
        { name: n1, data: j.map((x) => x[a] || 0), color: w[0] },
        { name: n2, data: j.map((x) => x[b] || 0), color: w[1] },
      ];
      batangKelompok("c-jen-pst", JENJANG, s2("peserta_negeri", "peserta_swasta", "Negeri", "Swasta", WARNA.status));
      batangKelompok("c-jen-sek", JENJANG, s2("sekolah_negeri", "sekolah_swasta", "Negeri", "Swasta", WARNA.status));
      const jk = ctx.jenjangJK.map((x) => (x ? x.r : {}));
      batangKelompok("c-jen-jk", JENJANG, [
        { name: "Laki-laki", data: jk.map((x) => x.peserta_l || 0), color: WARNA.jk[0] },
        { name: "Perempuan", data: jk.map((x) => x.peserta_p || 0), color: WARNA.jk[1] },
      ]);
    }

    // Rerata skor per jenjang
    const garisNas = nasional ? nasional.s.map((x) => x.rerata) : null;
    if (!modeSekolah) {
      el("judul-rerata").textContent = "Rerata skor bakat per jenjang";
      el("note-rerata").textContent = "Skor 0–100. Tanda ◆ menunjukkan rerata nasional; arahkan kursor ke batang untuk melihat angkanya.";
      const seri = JENJANG.map((nm, i) => ({
        name: nm, color: WARNA.jenjang[i], tooltip: { valueDecimals: 2 },
        data: jenjang[i] ? jenjang[i].s.map((x) => x.rerata) : m.subtes.map(() => null),
      }));
      if (garisNas) seri.push({ type: "scatter", name: "Rerata nasional", data: garisNas, color: "#1f2a2e",
        marker: { symbol: "diamond", radius: 4 }, tooltip: { pointFormat: "{point.y:,.2f}" } });
      batangKelompok("c-rerata", m.subtes, seri, { max: 100, allowDecimals: true });
      state.charts["c-rerata"].update({ plotOptions: { column: { dataLabels: { enabled: false } } } });
    } else {
      el("judul-rerata").textContent = "Rerata skor sekolah dibanding nasional";
      el("note-rerata").textContent = "Skor 0–100. Pembanding adalah rerata nasional untuk jenis sekolah dan jenis kelamin yang sama.";
      batangKelompok("c-rerata", m.subtes, [
        { name: "Sekolah", data: rec.s.map((x) => x.rerata), color: WARNA.jenjang[0], tooltip: { valueDecimals: 2 } },
        { name: "Nasional", data: rec.s.map((x) => x.rerata_nasional), color: "#B9C4BA", tooltip: { valueDecimals: 2 } },
      ], { max: 100, allowDecimals: true });
      state.charts["c-rerata"].update({ plotOptions: { column: { dataLabels: { format: "{y:,.2f}" } } } });
    }

    // Tabel tingkat: selalu nasional (semua jenis sekolah, semua jenis kelamin) sebagai pembanding tetap
    const kunci = ["pct_sangat_baik", "pct_baik", "pct_sedang", "pct_kurang"];
    const kls = ["t-sb", "t-b", "t-s", "t-k"];
    const nasTetap = cari(state.nasional, { jenis_sekolah: SEMUA, jenis_kelamin: SEMUA });
    el("t-tingkat").innerHTML =
      `<thead><tr><th>Tingkat</th>${m.subtes.map((s) => `<th>${s}</th>`).join("")}</tr></thead><tbody>` +
      kunci.map((k, i) => `<tr class="${kls[i]}"><th>${TINGKAT[i]}</th>${nasTetap.s.map((s) => `<td>${s[k] ? fmt(s[k], 1) : ""}</td>`).join("")}</tr>`).join("") +
      "</tbody>";
    el("judul-tumpuk").textContent = el("scope-teks").textContent || "Wilayah terpilih";

    // Batang bertumpuk
    chart("c-tumpuk", {
      chart: { type: "column", marginTop: 34 },
      xAxis: { categories: m.subtes },
      yAxis: { max: 100, title: { text: null }, labels: { format: "{value}%" } },
      plotOptions: { column: { stacking: "percent", dataLabels: { enabled: true, formatter() { return this.y >= 4 ? Highcharts.numberFormat(this.y, 1) + "%" : ""; }, style: { fontWeight: "normal", fontSize: "11px", textOutline: "none" } } } },
      tooltip: { pointFormat: "{series.name}: <b>{point.y:,.1f}%</b>" },
      series: kunci.map((k, i) => ({
        name: TINGKAT[i], color: WARNA.tingkat[i], data: rec.s.map((s) => s[k] || 0),
        // Sangat Baik selalu diberi label di atas batang, termasuk 0%, agar nilainya terlihat walau potongannya tipis
        ...(i === 0 ? { dataLabels: { enabled: true, inside: false, crop: false, overflow: "allow", y: -2,
          formatter() { return Highcharts.numberFormat(this.y, 1) + "%"; },
          style: { color: "#0B6F60", fontWeight: "600", fontSize: "12px", textOutline: "none" } } } : {}),
      })),
    });

    // Bakat paling menonjol
    // Jumlah siswa: pakai n_menonjol dari tabulasi bila ada; kalau belum ada, ditaksir dari persen × peserta (diberi tanda ≈)
    const N = rec.r.peserta;
    const urut = m.subtes.map((nm, i) => {
      const s = rec.s[i], pasti = s.n_menonjol != null;
      return { name: nm, y: s.pct_menonjol, jml: pasti ? s.n_menonjol : Math.round((s.pct_menonjol || 0) / 100 * N), pasti };
    }).sort((a, b) => b.y - a.y);
    chart("c-menonjol", {
      chart: { type: "bar", marginRight: 28 },
      xAxis: { categories: urut.map((u) => u.name) },
      yAxis: { title: { text: null }, labels: { format: "{value}%" } },
      legend: { enabled: false },
      plotOptions: { bar: { color: "#1BA68A", dataLabels: { enabled: true, format: "{y:,.1f}%" } } },
      tooltip: { formatter() {
        const p = this.point;
        return `<span style="font-size:0.8em">${p.name}</span><br><b>${Highcharts.numberFormat(p.y, 1)}%</b> siswa<br>` +
          `${p.pasti ? "" : "≈ "}${fmt(p.jml)} dari ${fmt(N)} siswa`;
      } },
      series: [{ name: "Paling menonjol", data: urut }],
    });

    // Boxplot
    const adaBox = !modeSekolah && rec.q;
    el("card-box").hidden = !adaBox;
    if (adaBox) {
      chart("c-box", {
        chart: { type: "boxplot" },
        xAxis: { categories: m.subtes, labels: { autoRotation: false, style: { fontSize: "11px" } } },
        yAxis: { min: 0, max: 100, title: { text: "Skor" } },
        legend: { enabled: false },
        plotOptions: { boxplot: { fillColor: "#1BA68A", color: "#0B6F60", medianColor: "#ffffff", medianWidth: 2, whiskerLength: "40%" } },
        tooltip: { pointFormat: "Maksimum: {point.high}<br>Kuartil atas (Q3): {point.q3}<br>Median (Q2): {point.median}<br>Kuartil bawah (Q1): {point.q1}<br>Minimum: {point.low}<br>Rentang antarkuartil (IQR): {(subtract point.q3 point.q1)}" },
        series: [{ name: "Skor", data: rec.q.map((q) => [q.minimum, q.q1, q.median, q.q3, q.maksimum]) }],
      });
    }
  }

  // ---------- peta ----------
  function gambarPeta() {
    if (!state.peta || !state.provinsi) return;
    const m = state.meta;
    const jenis = el("f-jenis").value, jk = el("f-jk").value, prov = el("f-prov").value;
    const ukuran = el("m-ukuran").value, iSub = Number(el("m-subtes").value);
    el("m-subtes-lbl").hidden = ukuran !== "rerata";

    // Kumpulkan per kode peta; provinsi yang berbagi kode digabung berbobot jumlah peserta
    const grup = {};
    state.provinsi.filter((b) => b.jenis_sekolah === jenis && b.jenis_kelamin === jk).forEach((b) => {
      const kode = kodeProv(b.provinsi);
      if (!kode) return;
      const x = buka(b);
      (grup[kode] ??= []).push(x);
    });
    const data = Object.entries(grup).map(([kode, xs]) => {
      const n = xs.reduce((a, x) => a + x.r.peserta, 0);
      const rata = (k, i) => xs.reduce((a, x) => a + (x.s[i][k] || 0) * x.r.peserta, 0) / n;
      const menonjol = m.subtes.map((_, i) => rata("pct_menonjol", i));
      const top = menonjol.indexOf(Math.max(...menonjol));
      const utama = xs.slice().sort((a, b) => b.r.peserta - a.r.peserta)[0];
      return {
        "hc-key": kode, nama: xs.map((x) => x.provinsi).join(", "), provinsi: utama.provinsi, peserta: n,
        value: ukuran === "rerata" ? rata("rerata", iSub) : top, top: m.subtes[top], pTop: menonjol[top],
        rerata: rata("rerata", iSub),
        borderColor: xs.some((x) => x.provinsi === prov) ? "#1f2a2e" : "#ffffff",
        borderWidth: xs.some((x) => x.provinsi === prov) ? 2 : 0.6,
      };
    });

    const kategori = ukuran === "menonjol";
    el("judul-peta").textContent = kategori ? "Bakat paling menonjol di setiap provinsi" : `Rerata skor ${m.subtes[iSub]} di setiap provinsi`;
    el("note-peta").textContent = (kategori ? "Warna menunjukkan subtes yang paling sering menjadi bakat paling menonjol siswa di provinsi itu." :
      "Warna makin gelap berarti rerata skor makin tinggi (skala 0–100).") + " Klik provinsi untuk melihat detailnya. Provinsi hasil pemekaran Papua ditampilkan bersama provinsi induknya.";

    if (state.charts["c-peta"]) state.charts["c-peta"].destroy();
    state.charts["c-peta"] = Highcharts.mapChart("c-peta", {
      chart: { map: state.peta },
      mapNavigation: { enabled: true, buttonOptions: { verticalAlign: "bottom" } },
      colorAxis: kategori ? {
        dataClasses: m.subtes.map((nm, i) => ({ from: i, to: i, name: nm, color: WARNA_SUBTES[nm] })),
      } : { min: Math.floor(Math.min(...data.map((d) => d.value))), max: Math.ceil(Math.max(...data.map((d) => d.value))),
            minColor: "#E6F5F1", maxColor: "#0B6F60", labels: { format: "{value}" } },
      legend: kategori ? { layout: "horizontal", align: "center", verticalAlign: "bottom" } : { title: { text: "Rerata skor" } },
      tooltip: { formatter() {
        const p = this.point;
        return `<b>${p.nama}</b><br>Peserta: ${fmt(p.peserta)}<br>Rerata ${m.subtes[iSub]}: ${fmt(p.rerata, 2)}<br>Paling menonjol: ${p.top} (${fmt(p.pTop, 1)}%)`;
      } },
      plotOptions: { series: { cursor: "pointer", point: { events: { click() { el("f-prov").value = this.provinsi; gantiProv(); } } } } },
      series: [{ name: "Provinsi", joinBy: "hc-key", data, nullColor: "#eef1f0",
        states: { hover: { brightness: 0.1 } },
        dataLabels: { enabled: false } }],
    });
  }

  // ---------- filter ----------
  async function perbarui() {
    const prov = el("f-prov").value, kab = el("f-kab").value, jk = el("f-jk").value;
    let jenis = el("f-jenis").value;
    const npsn = el("f-sek").value;
    const modeSekolah = npsn && npsn !== SEMUA;
    document.body.classList.toggle("mode-sekolah", !!modeSekolah);

    const nasRows = state.nasional;
    const nasional = cari(nasRows, { jenis_sekolah: jenis, jenis_kelamin: jk });
    let ctx;

    if (modeSekolah) {
      const rows = await dataSekolah(prov);
      const sek = rows.filter((b) => b.npsn === npsn);
      jenis = sek[0].jenis_sekolah;
      const rec = cari(sek, { jenis_kelamin: jk });
      const nasJenis = cari(nasRows, { jenis_sekolah: jenis, jenis_kelamin: jk });
      ctx = { rec, modeSekolah: true, nasional: nasJenis };
      el("scope-teks").innerHTML = `<b>${rec.nama_sekolah}</b> · ${rec.kabkota}, ${rec.provinsi} · ${jenis} ${rec.status_sekolah.toLowerCase()} · ${jk === SEMUA ? "semua jenis kelamin" : jk === "L" ? "laki-laki" : "perempuan"}`;
    } else {
      const rows = await dataWilayah(prov);
      const level = prov === SEMUA ? "Nasional" : kab === SEMUA ? "Provinsi" : "Kabupaten/Kota";
      const dasar = { level, provinsi: prov, kabkota: prov === SEMUA ? SEMUA : kab };
      const rec = cari(rows, { ...dasar, jenis_sekolah: jenis, jenis_kelamin: jk });
      const jenjang = JENJANG.map((j) => cari(rows, { ...dasar, jenis_sekolah: j, jenis_kelamin: jk }));
      const jenjangJK = JENJANG.map((j) => cari(rows, { ...dasar, jenis_sekolah: j, jenis_kelamin: SEMUA }));
      ctx = { rec, jenjang, jenjangJK, nasional, modeSekolah: false };
      const nama = level === "Nasional" ? "Nasional" : level === "Provinsi" ? prov : `${kab}, ${prov}`;
      const bag = [jenis === SEMUA ? "semua jenis sekolah" : jenis, jk === SEMUA ? "semua jenis kelamin" : jk === "L" ? "laki-laki" : "perempuan"];
      el("scope-teks").innerHTML = `<b>${nama}</b> · ${bag.join(" · ")}`;
    }

    if (!ctx.rec) {
      el("scope-warn").hidden = false;
      el("scope-warn").textContent = "Tidak ada peserta untuk kombinasi filter ini.";
      return;
    }
    const kecil = ctx.rec.r.peserta < MIN_N;
    el("scope-warn").hidden = !kecil;
    el("scope-warn").textContent = kecil ? `Peserta hanya ${fmt(ctx.rec.r.peserta)} siswa (kurang dari ${MIN_N}); persentase dan rerata perlu dibaca hati-hati.` : "";
    gambar(ctx);
    if (!modeSekolah) gambarPeta();
  }

  async function gantiProv() {
    const prov = el("f-prov").value;
    const kabSel = el("f-kab");
    if (prov === SEMUA) {
      isiSelect(kabSel, [[SEMUA, "Semua kab/kota"]], SEMUA);
      kabSel.disabled = true;
    } else {
      // Daftar kab/kota diambil langsung dari file wilayah provinsi,
      // supaya selalu cocok dengan data yang sedang dipakai.
      const rows = await dataWilayah(prov);
      const kabs = [...new Set(rows.filter((b) => b.level === "Kabupaten/Kota").map((b) => b.kabkota))]
        .sort((a, b) => a.localeCompare(b, "id"));
      isiSelect(kabSel, [[SEMUA, "Semua kab/kota"], ...kabs.map((k) => [k, k])], SEMUA);
      kabSel.disabled = false;
    }
    await gantiKab();
  }

  async function gantiKab() {
    const prov = el("f-prov").value, kab = el("f-kab").value, jenis = el("f-jenis").value;
    const sekSel = el("f-sek");
    if (!state.meta.ada_sekolah || prov === SEMUA || kab === SEMUA) {
      isiSelect(sekSel, [[SEMUA, prov === SEMUA || kab === SEMUA ? "Pilih kab/kota dulu" : "Semua sekolah"]], SEMUA);
      sekSel.disabled = true;
    } else {
      const rows = await dataSekolah(prov);
      const daftar = new Map();
      rows.filter((b) => b.kabkota === kab && b.jenis_kelamin === SEMUA && (jenis === SEMUA || b.jenis_sekolah === jenis))
        .forEach((b) => daftar.set(b.npsn, `${b.nama_sekolah} (${b.npsn})`));
      const opsi = [...daftar.entries()].sort((a, b) => a[1].localeCompare(b[1]));
      isiSelect(sekSel, [[SEMUA, `Semua sekolah (${opsi.length})`], ...opsi], SEMUA);
      sekSel.disabled = opsi.length === 0;
    }
    await perbarui();
  }

  async function mulai() {
    state.meta = await ambilJSON("data/meta.json");
    state.nasional = await ambilJSON("data/nasional.json");
    try { state.provinsi = await ambilJSON("data/provinsi.json"); } catch (e) { state.provinsi = null; }
    try { state.peta = await ambilJSON(PETA_URL); } catch (e) { state.peta = null; console.warn("Peta tidak dapat dimuat", e); }
    if (!state.peta || !state.provinsi) document.getElementById("c-peta").closest("section").hidden = true;
    isiSelect(el("m-subtes"), state.meta.subtes.map((s2, i) => [String(i), s2]), "0");
    el("m-ukuran").addEventListener("change", gambarPeta);
    el("m-subtes").addEventListener("change", gambarPeta);
    el("tahun").textContent = el("tahun2").textContent = state.meta.tahun;
    document.title = `Dashboard Asesmen Bakat Murid ${state.meta.tahun}`;
    isiSelect(el("f-prov"), [[SEMUA, "Seluruh Indonesia"], ...state.meta.provinsi.map((p) => [p.provinsi, p.provinsi])], SEMUA);
    isiSelect(el("f-jenis"), [[SEMUA, "Semua jenis"], ...JENJANG.map((j) => [j, j])], SEMUA);
    isiSelect(el("f-jk"), [[SEMUA, "Semua"], ["L", "Laki-laki"], ["P", "Perempuan"]], SEMUA);
    el("f-prov").addEventListener("change", gantiProv);
    el("f-kab").addEventListener("change", gantiKab);
    el("f-jenis").addEventListener("change", gantiKab);
    el("f-jk").addEventListener("change", perbarui);
    el("f-sek").addEventListener("change", perbarui);
    el("f-reset").addEventListener("click", () => {
      el("f-prov").value = SEMUA; el("f-jenis").value = SEMUA; el("f-jk").value = SEMUA;
      gantiProv();
    });
    await gantiProv();
  }

  mulai().catch((e) => {
    el("scope-teks").textContent = "Data gagal dimuat. Pastikan folder data/ ada dan halaman dibuka lewat server web, bukan file:// .";
    console.error(e);
  });
})();
