
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);

let kind = "buy";
let items = JSON.parse(localStorage.getItem("khalEntries") || "[]");
let db = null;
let auth = null;
let user = null;
let stopCloud = null;
let firebaseStarted = false;
let bootstrapping = false;

const rupee = n =>
  "₹" + Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

$("date").value = new Date().toISOString().slice(0, 10);

function totals() {
  let b = items.filter(x => x.kind === "buy")
    .reduce((s, x) => s + Number(x.amount), 0);

  let p = items.filter(x => x.kind === "pay")
    .reduce((s, x) => s + Number(x.amount), 0);

  $("totalBought").textContent = rupee(b);
  $("totalPaid").textContent = rupee(p);
  $("balance").textContent = rupee(b - p);
}

function render() {
  totals();
  $("entries").innerHTML = "";

  if (!items.length) {
    $("entries").innerHTML =
      '<p class="muted">अभी कोई हिसाब नहीं जोड़ा गया।</p>';
    return;
  }

  [...items].sort((a, b) => b.date.localeCompare(a.date))
    .forEach(x => {
      let el = document.createElement("div");
      el.className = "entry";

      let left = document.createElement("div");
      let right = document.createElement("div");

      let title = document.createElement("b");
      title.textContent =
        x.kind === "buy" ? "खल लाया" : "पैसे वापस दिए";

      let meta = document.createElement("small");
      meta.textContent =
        x.date + " · " + (x.person || "नाम नहीं") +
        (x.note ? " · " + x.note : "");

      left.append(title, meta);

      let amt = document.createElement("span");
      amt.className = "money " + (x.kind === "buy" ? "buy" : "pay");
      amt.textContent =
        (x.kind === "buy" ? "+" : "−") + rupee(x.amount);

      right.append(amt);

      let del = document.createElement("button");
      del.className = "small";
      del.textContent = "हटाएँ";
      del.style.marginLeft = "8px";
      del.onclick = () => removeItem(x.id);

      right.append(del);
      el.append(left, right);
      $("entries").append(el);
    });
}

function persist() {
  localStorage.setItem("khalEntries", JSON.stringify(items));
  render();
}

$("buyTab").onclick = () => setKind("buy");
$("payTab").onclick = () => setKind("pay");

function setKind(k) {
  kind = k;
  $("buyTab").classList.toggle("active", k === "buy");
  $("payTab").classList.toggle("active", k === "pay");
}

$("entryForm").onsubmit = async e => {
  e.preventDefault();

  let x = {
    id: crypto.randomUUID(),
    kind,
    date: $("date").value,
    amount: Number($("amount").value),
    person: $("person").value.trim(),
    note: $("note").value.trim()
  };

  items.push(x);
  persist();

  e.target.reset();
  $("date").value = new Date().toISOString().slice(0, 10);

  if (user) await cloudSave(x);
};

async function cloudSave(x) {
  try {
    await setDoc(
      doc(db, "users", user.uid, "entries", x.id),
      x
    );
    $("syncStatus").textContent = "☁️ सिंक हो गया";
  } catch (e) {
    $("syncStatus").textContent = "सिंक नहीं हुआ";
    $("authMsg").textContent = "क्लाउड सेव त्रुटि: " + e.message;
  }
}

async function removeItem(id) {
  items = items.filter(x => x.id !== id);
  persist();

  if (user) {
    try {
      await deleteDoc(doc(db, "users", user.uid, "entries", id));
    } catch (e) {
      $("authMsg").textContent = "क्लाउड से हटाने में त्रुटि: " + e.message;
    }
  }
}

$("exportBtn").onclick = () => {
  let rows = [
    ["तारीख", "प्रकार", "रुपये", "नाम", "विवरण"],
    ...items.map(x => [
      x.date,
      x.kind === "buy" ? "खल लाया" : "पैसे वापस दिए",
      x.amount,
      x.person,
      x.note
    ])
  ];

  let csv = "\uFEFF" + rows.map(r =>
    r.map(v => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(",")
  ).join("\n");

  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" })
  );
  a.download = "khal-hisab.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};

$("saveConfig").onclick = () => {
  let c = {
    apiKey: $("apiKey").value.trim(),
    authDomain: $("authDomain").value.trim(),
    projectId: $("projectId").value.trim(),
    appId: $("appId").value.trim()
  };

  if (Object.values(c).some(v => !v)) {
    $("authMsg").textContent = "सभी Firebase जानकारी भरें।";
    return;
  }

  localStorage.setItem("khalFirebaseConfig", JSON.stringify(c));
  $("authMsg").textContent = "सेटिंग सेव हो गई। अब Google से लॉगिन करें।";
};

function startFirebase() {
  if (firebaseStarted) return;

  let c = JSON.parse(localStorage.getItem("khalFirebaseConfig") || "null");

  if (!c) {
    throw new Error("पहले Firebase सेटिंग सेव करें।");
  }

  const app = getApps().length ? getApp() : initializeApp(c);

  auth = getAuth(app);
  db = getFirestore(app);
  firebaseStarted = true;

  onAuthStateChanged(auth, u => {
    user = u;
    $("logoutBtn").hidden = !u;

    if (stopCloud) {
      stopCloud();
      stopCloud = null;
    }

    if (!u) {
      $("syncStatus").textContent = "ऑफलाइन रिकॉर्ड";
      return;
    }

    $("authMsg").textContent = "लॉगिन: " + (u.email || "Google खाता");
    $("syncStatus").textContent = "☁️ क्लाउड से जुड़ रहा है";

    let firstSnapshot = true;

    stopCloud = onSnapshot(
      collection(db, "users", u.uid, "entries"),
      async snap => {
        if (firstSnapshot) {
          firstSnapshot = false;

          if (snap.empty && items.length) {
            bootstrapping = true;

            try {
              for (const x of items) {
                await setDoc(
                  doc(db, "users", u.uid, "entries", x.id),
                  x
                );
              }
              $("authMsg").textContent = "नया हिसाब क्लाउड में सेव हो गया।";
            } catch (e) {
              $("authMsg").textContent = "बैकअप त्रुटि: " + e.message;
            } finally {
              bootstrapping = false;
            }
            return;
          }
        }

        if (bootstrapping) return;

        items = snap.docs.map(d => d.data());
        persist();
        $("syncStatus").textContent = "☁️ ऑनलाइन सिंक";
      },
      e => {
        $("authMsg").textContent = "सिंक त्रुटि: " + e.message;
        $("syncStatus").textContent = "सिंक नहीं हुआ";
      }
    );
  });
}

$("loginBtn").onclick = async () => {
  try {
    startFirebase();
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    $("authMsg").textContent = "लॉगिन त्रुटि: " + e.message;
  }
};

$("logoutBtn").onclick = async () => {
  if (auth) await signOut(auth);
};

let cfg = JSON.parse(localStorage.getItem("khalFirebaseConfig") || "null");

if (cfg) {
  for (let k of ["apiKey", "authDomain", "projectId", "appId"]) {
    $(k).value = cfg[k] || "";
  }

  try {
    startFirebase();
  } catch (e) {
    $("authMsg").textContent = e.message;
  }
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

render();
