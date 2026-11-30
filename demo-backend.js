// お試しモード用の「裏側のまね」。
// 本番の Google Apps Script（gas/Code.gs）と同じ決まりで動き、データはこのブラウザの中（localStorage）にだけ保存します。
(function () {
  const KEY = "kanagawa-proto-demo-v2";
  const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 0・O・1・I を除いた32文字
  const EVENT_ID = "E2027KN";

  // ブラウザの保存場所が使えないとき（一部の閲覧方法）は、開いているあいだだけ覚えておく
  const memory = {};
  const store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return memory[k] || null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { memory[k] = v; } },
    remove: function (k) { try { localStorage.removeItem(k); } catch (e) { delete memory[k]; } }
  };

  function load() {
    try {
      const d = JSON.parse(store.get(KEY));
      if (d && d.customers) return d;
    } catch (e) { /* 壊れていたら作り直す */ }
    return {
      customers: [],
      attendance: [],
      booths: [],
      // お試しスタッフ：受付係とブース係を切り替えられるようにしておく
      staff: [{ lineUserId: "U-demo-staff", name: "お試しスタッフ", role: "受付", active: true }],
      // お試しの招待QR（staff.html?invite=招待コード で開くと、新しいスタッフとして試せる）
      invites: [
        { code: "DEMYBTHA22", role: "A社ブース", from: "", to: "", max: 3, used: 0, active: true },
        { code: "DEMYUKTK22", role: "受付", from: "", to: "", max: 1, used: 0, active: true }
      ]
    };
  }
  function save(d) { store.set(KEY, JSON.stringify(d)); }

  function userFromToken(token) {
    if (token === "demo-visitor") return "U-demo-visitor";
    if (token === "demo-staff") return "U-demo-staff";
    if (token === "demo-newstaff") return "U-demo-newstaff";
    throw new Error("本人確認ができませんでした。");
  }
  function newId(d) {
    for (let t = 0; t < 20; t++) {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      let s = "";
      for (let i = 0; i < 8; i++) s += ID_CHARS[bytes[i] % 32];
      if (!d.customers.some(function (c) { return c.id === s; })) return s;
    }
    throw new Error("会員番号を作れませんでした。");
  }
  function clean(v, max) { return String(v == null ? "" : v).trim().slice(0, max); }
  function now() { return new Date().toISOString(); }

  function publicCustomer(c) { return { id: c.id, name: c.name, job: c.job }; }
  function ensureAttendance(d, customerId) {
    let a = d.attendance.find(function (x) { return x.customerId === customerId && x.eventId === EVENT_ID; });
    if (!a) { a = { customerId: customerId, eventId: EVENT_ID, registeredAt: now(), checkedInAt: "", checkedInBy: "" }; d.attendance.push(a); }
    return a;
  }
  function requireStaff(d, token) {
    const uid = userFromToken(token);
    const s = d.staff.find(function (x) { return x.lineUserId === uid && x.active; });
    if (!s) { const e = new Error("スタッフとして登録されていません。"); e.staffCode = uid; throw e; }
    return s;
  }

  const handlers = {
    me: function (d, b) {
      const uid = userFromToken(b.idToken);
      const c = d.customers.find(function (x) { return x.lineUserId === uid; });
      if (!c) return { ok: true, registered: false };
      ensureAttendance(d, c.id);
      return { ok: true, registered: true, customer: publicCustomer(c), eventId: EVENT_ID };
    },
    register: function (d, b) {
      const uid = userFromToken(b.idToken);
      let c = d.customers.find(function (x) { return x.lineUserId === uid; });
      if (!c) {
        const name = clean(b.name, 40), job = clean(b.job, 20), area = clean(b.area, 20);
        if (!name || !job || !area) throw new Error("名前・職種・地域を入れてください。");
        if (b.agreePurpose !== true) throw new Error("利用目的への同意が必要です。");
        const email = clean(b.email, 80);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("メールアドレスの形が正しくありません。");
        const phone = clean(b.phone, 20).replace(/[^\d]/g, "");
        if (phone && d.customers.some(function (x) { return x.phone === phone; })) {
          throw new Error("この電話番号はすでに登録されています。受付でお声がけください。");
        }
        c = { id: newId(d), name: name, job: job, area: area, lineUserId: uid, phone: phone, email: clean(b.email, 80),
              createdAt: now(), agreePurpose: true, agreeNews: b.agreeNews === true, consentAt: now() };
        d.customers.push(c);
      }
      ensureAttendance(d, c.id);
      return { ok: true, registered: true, customer: publicCustomer(c), eventId: EVENT_ID };
    },
    staffMe: function (d, b) {
      const s = requireStaff(d, b.idToken);
      return { ok: true, staff: { name: s.name, role: s.role }, eventId: EVENT_ID };
    },
    redeemInvite: function (d, b) {
      const uid = userFromToken(b.idToken);
      const code = String(b.code || "").replace(/[\s-]/g, "").toUpperCase();
      if (!/^[A-Z2-9]{10}$/.test(code)) throw new Error("招待QRの形が違います。主催者に確かめてください。");
      const inv = (d.invites || []).find(function (x) { return x.code === code; });
      if (!inv) throw new Error("この招待QRは使えません。主催者に確かめてください。");
      if (!inv.active) throw new Error("この招待QRは止められています。主催者に確かめてください。");
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
      if (inv.from && today < inv.from) throw new Error("この招待QRは " + inv.from + " から使えます。");
      if (inv.to && today > inv.to) throw new Error("この招待QRの期限（" + inv.to + "）が過ぎています。");
      const mine = d.staff.find(function (x) { return x.lineUserId === uid; });
      if (mine && !mine.active) throw new Error("このLINEはスタッフから外されています。主催者に確かめてください。");
      if (mine && mine.role === inv.role) return { ok: true, already: true, staff: { name: mine.name, role: mine.role } };
      inv.usedBy = inv.usedBy || [];
      const firstTime = inv.usedBy.indexOf(uid) < 0;
      if (firstTime && inv.usedBy.length >= inv.max) throw new Error("この招待QRは決められた人数（" + inv.max + "人）まで使われました。主催者に確かめてください。");
      let s = mine;
      if (s) { s.role = inv.role; s.how = "招待 " + code; }
      else { s = { lineUserId: uid, name: "お試し新スタッフ", role: inv.role, active: true, how: "招待 " + code }; d.staff.push(s); }
      if (firstTime) { inv.usedBy.push(uid); inv.used = inv.usedBy.length; }
      return { ok: true, already: false, staff: { name: s.name, role: s.role } };
    },
    // お試しモードだけの機能：スタッフの担当（受付／ブース名）を切り替える
    demoSetRole: function (d, b) {
      const s = requireStaff(d, b.idToken);
      const role = clean(b.role, 40);
      if (!role) throw new Error("担当を選んでください。");
      s.role = role;
      return { ok: true, staff: { name: s.name, role: s.role } };
    },
    lookup: function (d, b) {
      const s = requireStaff(d, b.idToken);
      const c = d.customers.find(function (x) { return x.id === clean(b.customerId, 8).toUpperCase(); });
      if (!c) throw new Error("この会員番号は見つかりません。");
      const a = d.attendance.find(function (x) { return x.customerId === c.id && x.eventId === EVENT_ID; });
      const v = d.booths.find(function (x) { return x.customerId === c.id && x.eventId === EVENT_ID && x.booth === s.role; });
      return { ok: true, customer: publicCustomer(c), checkedInAt: a ? a.checkedInAt : "", visitedAt: v ? v.at : "" };
    },
    checkin: function (d, b) {
      const s = requireStaff(d, b.idToken);
      if (s.role !== "受付") throw new Error("受付の担当ではありません。");
      const c = d.customers.find(function (x) { return x.id === clean(b.customerId, 8).toUpperCase(); });
      if (!c) throw new Error("この会員番号は見つかりません。");
      const a = ensureAttendance(d, c.id);
      if (a.checkedInAt) return { ok: true, already: true, checkedInAt: a.checkedInAt };
      a.checkedInAt = now(); a.checkedInBy = s.name;
      return { ok: true, already: false, checkedInAt: a.checkedInAt };
    },
    boothVisit: function (d, b) {
      const s = requireStaff(d, b.idToken);
      if (s.role === "受付") throw new Error("ブースの担当ではありません。");
      const c = d.customers.find(function (x) { return x.id === clean(b.customerId, 8).toUpperCase(); });
      if (!c) throw new Error("この会員番号は見つかりません。");
      const v = d.booths.find(function (x) { return x.customerId === c.id && x.eventId === EVENT_ID && x.booth === s.role; });
      if (v) { v.consent = b.consent === true; return { ok: true, already: true, at: v.at }; }
      const rec = { customerId: c.id, eventId: EVENT_ID, booth: s.role, at: now(), staff: s.name, consent: b.consent === true };
      d.booths.push(rec);
      return { ok: true, already: false, at: rec.at };
    },
    // お試しモードだけの機能：記録の中身を見る（本番ではスプレッドシートで見る）
    demoDump: function (d) { return { ok: true, data: d }; },
    demoReset: function () { store.remove(KEY); return { ok: true }; }
  };

  window.DemoBackend = {
    handle: async function (body) {
      const d = load();
      const h = handlers[body.action];
      if (!h) throw new Error("知らないお願いです。");
      try {
        const res = h(d, body);
        if (body.action !== "demoReset") save(d);
        return res;
      } catch (e) {
        throw e;
      }
    }
  };
})();
