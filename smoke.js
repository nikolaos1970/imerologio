// Ημερολόγιο Καθηγητή — Copyright (C) 2026 Νικόλαος Παπανικολόπουλος Ι. — GPL-3.0-or-later (βλέπε LICENSE)
// Αυτόματη «smoke» δοκιμή. Εκτέλεση:  npm install jsdom  &&  node tests/smoke.js
// Φορτώνει το index.html σε προσομοιωμένο browser (jsdom) και ελέγχει τα βασικά.
// Δεν αντικαθιστά τη δοκιμή σε πραγματικό κινητό (λήψη αρχείων, εκτύπωση, εγκατάσταση PWA).

const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", process.argv[2] || "index.html"), "utf8");
let failed = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? "ΟΚ   " : "ΑΠΟΤΥΧΙΑ ") + name + (cond ? "" : "  → " + extra));
  if (!cond) failed++;
};

function load(beforeParse) {
  const errs = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url: "https://test.local/app/",
    pretendToBeVisual: true,
    beforeParse(w) {
      // Το jsdom δεν έχει αυτά τα API· τα δανειζόμαστε από το Node.
      w.TextEncoder = TextEncoder;
      w.TextDecoder = TextDecoder;
      w.DecompressionStream = DecompressionStream;
      w.Response = Response;
      w.scrollTo = () => {};
      if (beforeParse) beforeParse(w);
      w.addEventListener("error", (e) => errs.push(e.message));
    },
  });
  return { w: dom.window, errs, E: (s) => dom.window.eval(s) };
}
const blobToBuffer = (w, blob) =>
  new Promise((res) => {
    const r = new w.FileReader();
    r.onload = () => res(r.result);
    r.readAsArrayBuffer(blob);
  });

(async () => {
  const { w, E, errs } = load();

  // 1. Υπολογισμοί βαθμών
  const R = E(`(()=>{
    S.classes.push({id:"c1",name:"Δοκιμή",yr:"3",wr:true,cols:tpl(true),students:[],dy:[]});
    v={n:"cl",cid:"c1"};const c=cls();
    c.students.push(mk("Α","Α","","1"),mk("Β","Β","","2"));
    const k=n=>c.cols.find(x=>x.name===n).id,a=c.students[0],b=c.students[1];
    a.g[k("Τεστ 1")]="15";a.g[k("Διαγώνισμα 1")]="18";b.g[k("Τεστ 1")]="10";
    a.g[k("Α΄ Τετράμηνο")]="17";a.g[k("Β΄ Τετράμηνο")]="15";a.g[k("Γραπτά εξετάσεις")]="16";
    return {ov:ov(c,a),cov:cov(c),sugg:sugg(c,a,"1"),ann:ann(c,a),avg:cav(c,c.cols[0]).a};
  })()`);
  ok("σταθμισμένος συνολικός βαθμός μαθητή (15×1 + 18×2)/3 = 17", R.ov === 17, R.ov);
  ok("μέσος όρος τάξης (συνολικά) = 13,5", R.cov === 13.5, R.cov);
  ok("πρόταση τετραμήνου Α΄ = 17", R.sugg === 17, R.sugg);
  ok("ετήσιος Γ΄ Λυκείου με γραπτά: 60% προφορικός + 40% γραπτά = 16", R.ann === 16, R.ann);
  ok("μέσος όρος στήλης «Τεστ 1» = 12,5", R.avg === 12.5, R.avg);

  // 2. Εξαγωγή σε XLSX και ανάγνωση πίσω (γύρος)
  E(`window.cap=[];out=function(n,t,m){cap.push({n,t});return Promise.resolve(true)};xlsx("c1");`);
  const buf = await blobToBuffer(w, w.cap[0].t);
  const rows = await w.readXlsx(buf);
  ok("το xlsx έχει επικεφαλίδα «Επώνυμο»", rows[0].includes("Επώνυμο"), JSON.stringify(rows[0]));
  ok("το xlsx έχει τον βαθμό 15 στη γραμμή του πρώτου μαθητή", rows[1].includes("15"), JSON.stringify(rows[1]));

  // 3. Εισαγωγή από πίνακα: ενημερώνει υπάρχοντα μαθητή, δεν διπλασιάζει
  w.impRows([["Επώνυμο", "Όνομα", "Τεστ 1"], ["Α", "Α", "19"]]);
  const after = E(`(()=>{const c=cls();return {n:c.students.length,t1:c.students[0].g[c.cols[0].id]}})()`);
  ok("η εισαγωγή ενημερώνει και δεν διπλασιάζει μαθητές", after.n === 2 && after.t1 === "19", JSON.stringify(after));

  // 4. Φραγμός αρχείων δοκιμής στην κανονική εφαρμογή (παραλείπεται στο demo)
  if (!E("typeof mkDemo==='function'")) {
    E(`imp(JSON.stringify({demo:true,classes:[]}))`);
    ok("αρχείο δοκιμής (demo) δεν εισάγεται", /δοκιμής/.test(w.document.querySelector("#t").textContent));
  }

  // 5. Όλες οι οθόνες ζωγραφίζονται
  for (const n of ["home", "cl", "st", "tb", "cols", "dy", "pr", "bk", "help", "stats", "cmp"]) {
    try {
      E(`v={n:"${n}",cid:"c1",sid:cls().students[0].id};render();`);
    } catch (e) {
      ok("οθόνη " + n, false, e.message);
    }
  }
  ok("καμία οθόνη δεν έριξε σφάλμα", errs.length === 0, errs.join("; "));

  // 6. Ανάκτηση από εσωτερικό αντίγραφο όταν τα κύρια δεδομένα είναι χαλασμένα
  const good = JSON.stringify({ year: "2026–2027", avg: true, classes: [{ id: "x", name: "Σώθηκε", cols: [], students: [], dy: [] }] });
  const key = E("K");
  const L2 = load((w2) => {
    w2.localStorage.setItem(key, "{χαλασμένο");
    w2.localStorage.setItem(key + "_snap", good);
  });
  ok("αυτόματη ανάκτηση από το εσωτερικό αντίγραφο", L2.E("S.classes[0].name") === "Σώθηκε", L2.E("S.classes.length"));

  // 7. Παλέτα χρωμάτων: προεπιλογή, επιλογή, αποθήκευση (στο demo είναι κλειδωμένη στη «d»)
  const isDemo = E("typeof mkDemo==='function'");
  const pal = (x) => x.E('document.documentElement.getAttribute("data-pal")');
  ok("προεπιλεγμένη παλέτα", pal({ E }) === (isDemo ? "d" : "a"), pal({ E }));
  if (!isDemo) {
    E(`v={n:"help"};render();`);
    ok("η Βοήθεια δείχνει 3 επιλογές παλέτας", E("document.querySelectorAll('[data-pb]').length") === 3);
    E(`pickPal("b")`);
    ok("η επιλογή παλέτας αλλάζει και αποθηκεύεται", pal({ E }) === "b" && w.localStorage.getItem(E("PK")) === "b");
    const L3 = load((w3) => w3.localStorage.setItem(key + "_pal", "g"));
    ok("η αποθηκευμένη παλέτα φορτώνεται στην εκκίνηση", pal(L3) === "g", pal(L3));
  }

  console.log(failed ? `\n${failed} αποτυχίες` : "\nΌλες οι δοκιμές πέρασαν");
  process.exit(failed ? 1 : 0);
})();
