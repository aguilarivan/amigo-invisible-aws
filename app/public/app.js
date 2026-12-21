const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let viewId = 0;
let names = [],
  status = { completed: 0, total: 10, unlocked: false },
  options = {},
  mode = "write",
  page = "login",
  roomCode = "";
try {
  roomCode = sessionStorage.getItem("family-code") || "";
} catch {}
function show(html) {
  viewId++;
  $("#screen").innerHTML = html;
}
function back() {
  return '<button class="back" id="back">Volver</button>';
}
function bindBack() {
  $("#back").onclick = home;
}
async function api(path, body) {
  const sentCode = roomCode;
  const response = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "x-room-code": sentCode,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = await response.json();
  if (response.status === 401) {
    if (roomCode !== sentCode) throw new Error("La sesión cambió.");
    roomCode = "";
    try {
      sessionStorage.removeItem("family-code");
    } catch {}
    login();
    throw new Error("Código de familia incorrecto.");
  }
  if (!response.ok)
    throw new Error(data.error || "No se pudo conectar. Probá otra vez.");
  return data;
}
async function refresh() {
  const data = await api("status");
  names = data.names;
  status = data;
  return data;
}
function login() {
  page = "login";
  $(".app").inert = false;
  $("#film")?.remove();
  show(
    '<h2>Entrar al juego</h2><p>Usá el código que compartió la familia. No te pedimos tu nombre.</p><form id="join"><label>Código de familia<input id="code" type="password" autocomplete="off" required maxlength="128"></label><button class="primary wide">Entrar</button><p id="error" role="status"></p></form>',
  );
  $("#join").onsubmit = async (e) => {
    e.preventDefault();
    const button = e.target.querySelector("button");
    button.disabled = true;
    roomCode = $("#code").value.trim();
    try {
      await refresh();
      try {
        sessionStorage.setItem("family-code", roomCode);
      } catch {}
      home();
      intro(0);
    } catch (error) {
      if ($("#error")) $("#error").textContent = error.message;
      button.disabled = false;
    }
  };
}
function home() {
  page = "home";
  document.body.classList.remove("intro-mode");
  if (!status.unlocked) mode = "write";
  show(
    '<div class="group-progress" role="status"><span>Pistas guardadas</span><strong>' +
      status.completed +
      " / " +
      status.total +
      '</strong></div><div class="meter" role="progressbar" aria-label="Pistas guardadas" aria-valuenow="' +
      status.completed +
      '" aria-valuemin="0" aria-valuemax="' +
      status.total +
      '"><i style="width:' +
      (status.completed / status.total) * 100 +
      '%"></i></div><div class="tabs"><button id="write" class="' +
      (mode === "write" ? "active" : "") +
      '">Escribir pistas</button><button id="play" ' +
      (!status.unlocked ? 'disabled aria-describedby="locknote"' : "") +
      ' class="' +
      (mode === "play" ? "active" : "") +
      '">' +
      (!status.unlocked ? "🔒 " : "") +
      "Ver pistas</button></div>" +
      (!status.unlocked
        ? '<p class="locknote" id="locknote">Se abren cuando todos hayan escrito.</p>'
        : "") +
      "<h2>" +
      (mode === "write"
        ? "Elegí a quien te tocó"
        : "¿De quién querés ver las pistas?") +
      "</h2>" +
      (mode === "write"
        ? '<p class="choose-note">A quien le regalás. No elijas tu nombre.</p>'
        : "") +
      '<div class="names">' +
      names
        .map(
          (n, i) =>
            '<button class="name" data-i="' + i + '">' + esc(n) + "</button>",
        )
        .join("") +
      '</div><button class="help" id="help">Cómo jugar</button><p id="error" role="status"></p>',
  );
  $("#help").onclick = () => intro(0);
  $("#write").onclick = () => {
    mode = "write";
    home();
  };
  $("#play").onclick = async () => {
    if (!status.unlocked) return;
    $("#play").disabled = true;
    const requestView = viewId;
    try {
      const loaded = await api("clues");
      if (viewId !== requestView || !roomCode) return;
      options = loaded.clues;
      mode = "play";
      home();
    } catch (error) {
      if (viewId !== requestView) return;
      if ($("#error")) $("#error").textContent = error.message;
      if ($("#play")) $("#play").disabled = !status.unlocked;
    }
  };
  document
    .querySelectorAll("[data-i]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          mode === "write"
            ? edit(names[+b.dataset.i])
            : play(names[+b.dataset.i])),
    );
}
function edit(n) {
  page = "edit";
  show(
    back() +
      '<div class="recipient">Para que <strong>' +
      esc(n) +
      '</strong> intente adivinar quién sos</div><h2 class="form-title">Una verdad y una mentira</h2><p class="form-note">Las dos son sobre vos. No escribas tu nombre.</p><form id="form"><div class="fields"><label class="clue-field"><span><b class="field-icon">✓</b> Una verdad</span><textarea name="truth" required maxlength="160" placeholder="Algo real sobre vos…"></textarea></label><label class="clue-field"><span><b class="field-icon false">?</b> Una mentira</span><textarea name="lie" required maxlength="160" placeholder="Algo inventado, pero creíble…"></textarea></label></div><button class="primary">Guardar mis pistas</button><div id="error" role="status"></div></form>',
  );
  bindBack();
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      f = new FormData(form),
      truth = f.get("truth").trim(),
      lie = f.get("lie").trim();
    if (
      !truth ||
      !lie ||
      truth.toLocaleLowerCase("es") === lie.toLocaleLowerCase("es")
    ) {
      $("#error").textContent = "Escribí dos pistas distintas.";
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    button.textContent = "Guardando…";
    const requestView = viewId;
    try {
      await api("clues", { recipient: n, truth, lie });
      refresh()
        .then(() => {
          if (page === "home") home();
        })
        .catch(() => {});
      if (viewId !== requestView || !roomCode) return;
      page = "done";
      show(
        '<div class="message"><span class="icon">💌</span><h2>¡Listo, gracias!</h2><p>Cuando todos hayan escrito,<br>se podrán ver las pistas.</p><button class="primary wide" id="done">Volver al inicio</button></div>',
      );
      $("#done").onclick = async () => {
        const doneView = viewId;
        try {
          await refresh();
        } catch {}
        if (roomCode && viewId === doneView) home();
      };
    } catch (error) {
      if (viewId !== requestView) return;
      if ($("#error")) $("#error").textContent = error.message;
      button.disabled = false;
      button.textContent = "Guardar mis pistas";
    }
  };
}
function play(n) {
  if (!status.unlocked) {
    home();
    return;
  }
  const c = options[n];
  if (!c) {
    mode = "write";
    home();
    return;
  }
  page = "play";
  show(
    back() +
      "<h2>Pistas para " +
      esc(n) +
      "</h2><p>Una verdad y una mentira.</p>" +
      c.options
        .map(
          (text, i) =>
            '<div class="clue"><small>PISTA ' +
            (i + 1) +
            "</small>" +
            esc(text) +
            "</div>",
        )
        .join("") +
      '<p class="guess-note">¿Quién creés que te regala?<br>¡Decilo en voz alta!</p>',
  );
  bindBack();
}
let introTimer;
function intro(step) {
  clearTimeout(introTimer);
  let film = $("#film");
  if (!film) {
    film = document.createElement("div");
    film.id = "film";
    film.className = "film";
    film.setAttribute("role", "dialog");
    film.setAttribute("aria-modal", "true");
    film.setAttribute("aria-label", "Cómo jugar");
    document.body.appendChild(film);
  }
  $(".app").inert = true;
  const stars = Array.from(
    { length: 22 },
    (_, i) =>
      '<i style="left:' +
      ((i * 37 + 7) % 100) +
      "%;top:" +
      ((i * 23 + 3) % 100) +
      "%;animation-delay:" +
      i * 0.17 +
      's"></i>',
  ).join("");
  const arts = [
    '<div class="film-box"><span class="film-ribbon"></span></div>',
    '<div class="film-words"><span>Verdad.</span><span>Mentira.</span></div>',
    '<div class="film-envelope"><span class="film-seal"></span></div>',
  ];
  const titles = [
    "Vamos a jugar al<br><em>amigo invisible.</em>",
    "Una verdad<br><em>y una mentira.</em>",
    "Elegí a quien<br><em>te tocó.</em>",
  ];
  const copy = [
    "Vamos a adivinar quién nos regala.",
    "Escribí dos cosas sobre vos,<br>sin decir tu nombre.",
    "Elegí a la persona que te tocó en el sorteo.<br>No elijas tu propio nombre.",
  ];
  film.innerHTML =
    '<div class="film-stars" aria-hidden="true">' +
    stars +
    '</div><button class="film-tap" id="filmnext" aria-label="' +
    (step === 2 ? "Entrar al juego" : "Continuar la historia") +
    '"><div class="film-scene"><div class="film-art" aria-hidden="true">' +
    arts[step] +
    "</div><h2>" +
    titles[step] +
    "</h2><p>" +
    copy[step] +
    '</p></div><span class="film-cue">' +
    (step === 2 ? "Tocá para entrar al juego" : "Tocá para seguir") +
    '</span></button><button class="film-skip" id="filmskip">Saltar intro</button>';
  $("#filmskip").onclick = () => {
    clearTimeout(introTimer);
    film.remove();
    $(".app").inert = false;
    home();
    $("#write").focus();
  };
  $("#filmnext").onclick = () => {
    if (step < 2) {
      intro(step + 1);
    } else {
      $("#filmnext").disabled = true;
      home();
      film.classList.add("exit");
      introTimer = setTimeout(() => {
        film.remove();
        $(".app").inert = false;
        $("#write").focus();
      }, 1050);
    }
  };
  $("#filmnext").focus();
}

let polling = false;
setInterval(async () => {
  if (!roomCode || polling || document.hidden) return;
  polling = true;
  try {
    const previous = status.completed;
    await refresh();
    if (page === "home" && previous !== status.completed) home();
    $("#connection").textContent = "Pistas anónimas · Para toda la familia";
  } catch {
    if (roomCode) $("#connection").textContent = "Sin conexión. Reintentando…";
  } finally {
    polling = false;
  }
}, 8000);
(async () => {
  if (roomCode) {
    show('<p role="status">Conectando con la familia…</p>');
    try {
      await refresh();
      home();
      intro(0);
    } catch {
      if (roomCode) login();
    }
  } else login();
})();
