const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const pathMatch = location.pathname.match(/^\/g\/([0-9a-f-]{36})$/i);
let groupId = pathMatch?.[1],
  names = [],
  status = {},
  options = {},
  mode = "write",
  page = "",
  viewId = 0,
  roomCode = "";
try {
  roomCode =
    sessionStorage.getItem("organizer-code") ||
    sessionStorage.getItem("family-code") ||
    "";
} catch {}
function show(html) {
  viewId++;
  $("#screen").innerHTML = html;
}
function back() {
  return '<button class="back" id="back">Volver a los nombres</button>';
}
function bindBack() {
  $("#back").onclick = home;
}
function errorMessage(error) {
  const el = $("#error");
  if (el) el.textContent = error.message || "No se pudo conectar.";
}
async function request(path, body) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(!groupId && roomCode ? { "x-room-code": roomCode } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(data.error || "No se pudo conectar. Probá otra vez."),
      { status: response.status },
    );
  return data;
}
async function refresh() {
  const data = await request("/api/groups/" + groupId + "/status");
  status = data;
  names = data.names;
  document.title = data.title + " · Amigo invisible";
  $("#paper-label").textContent = data.title.toUpperCase();
  return data;
}
function organizerLogin() {
  page = "login";
  show(
    '<span class="over-title">CADA GRUPO, SU PROPIO JUEGO</span><h2>Familia, trabajo<br>y amigos.</h2><p class="small-copy">Creá un grupo, agregá los nombres y compartí su enlace. Las pistas quedan separadas.</p><form id="join"><label>Código de organizador<input id="code" type="password" autocomplete="off" required placeholder="Tu código privado"></label><button class="primary wide">Ver mis grupos</button><p class="error" id="error" role="status"></p></form><p class="small-copy" style="margin-top:20px;margin-bottom:0">¿Te invitaron a jugar? Abrí el enlace que te compartieron.</p>',
  );
  $("#join").onsubmit = async (e) => {
    e.preventDefault();
    const button = e.target.querySelector("button");
    button.disabled = true;
    roomCode = $("#code").value.trim();
    const view = viewId;
    try {
      const data = await request("/api/groups");
      if (view !== viewId) return;
      try {
        sessionStorage.setItem("organizer-code", roomCode);
      } catch {}
      organizerHome(data.groups);
    } catch (error) {
      if (view !== viewId) return;
      errorMessage(error);
      button.disabled = false;
    }
  };
}
function organizerHome(groups) {
  page = "groups";
  show(
    '<span class="over-title">TU MESA DE JUEGO</span><div class="section-heading"><h2>Mis grupos</h2><button class="tiny-button" id="logout">Salir</button></div><p class="small-copy">Un enlace distinto para cada grupo.</p><div class="group-list">' +
      groups
        .map(
          (g) =>
            '<a class="group-card" href="/g/' +
            esc(g.id) +
            '" style="text-decoration:none;color:inherit"><span class="group-icon">' +
            esc(g.title[0]) +
            "</span><span><h3>" +
            esc(g.title) +
            "</h3><small>" +
            g.total +
            ' personas · Enlace privado</small></span><span class="fold"></span></a>',
        )
        .join("") +
      "</div>" +
      (!groups.length
        ? '<p class="small-copy">Todavía no hay grupos. Creá el primero.</p>'
        : "") +
      '<button class="primary wide" id="create">Crear otro grupo</button>',
  );
  $("#create").onclick = createGroup;
  $("#logout").onclick = () => {
    roomCode = "";
    try {
      sessionStorage.removeItem("organizer-code");
      sessionStorage.removeItem("family-code");
    } catch {}
    organizerLogin();
  };
}
function createGroup() {
  page = "create";
  show(
    '<button class="back" id="back">Volver a mis grupos</button><span class="over-title">UN GRUPO NUEVO</span><h2>¿Con quién jugamos?</h2><form id="new-group"><div class="fields"><label>Nombre del grupo<input name="title" required maxlength="60" placeholder="Ej.: Trabajo"></label><label>Personas que participan<textarea name="names" required rows="6" placeholder="Un nombre por renglón"></textarea></label></div><p class="small-copy" style="margin-top:10px;margin-bottom:0">Entre 2 y 40 personas. El sorteo ya lo hicieron ustedes.</p><button class="primary wide">Crear grupo y obtener enlace</button><p class="error" id="error" role="status"></p></form>',
  );
  $("#back").onclick = loadOrganizer;
  $("#new-group").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target),
      button = e.target.querySelector("button"),
      view = viewId;
    button.disabled = true;
    try {
      const created = await request("/api/groups", {
        title: f.get("title").trim(),
        names: f
          .get("names")
          .split(/[\n,]/)
          .map((n) => n.trim())
          .filter(Boolean),
      });
      if (view === viewId) location.assign(created.path);
    } catch (error) {
      if (view !== viewId) return;
      errorMessage(error);
      button.disabled = false;
    }
  };
}
async function loadOrganizer() {
  if (!roomCode) {
    organizerLogin();
    return;
  }
  show('<p role="status">Abriendo tus grupos…</p>');
  const view = viewId;
  try {
    const data = await request("/api/groups");
    if (view === viewId) organizerHome(data.groups);
  } catch (error) {
    if (view !== viewId) return;
    organizerLogin();
    errorMessage(error);
  }
}
function home() {
  page = "home";
  if (!status.unlocked) mode = "write";
  show(
    '<div class="progress-row"><span class="group-title">' +
      esc(status.title) +
      '</span><span class="counter"><strong>' +
      status.completed +
      " / " +
      status.total +
      '</strong> cargados</span></div><div class="meter" role="progressbar" aria-label="Pistas guardadas" aria-valuenow="' +
      status.completed +
      '" aria-valuemin="0" aria-valuemax="' +
      status.total +
      '"><i style="width:' +
      (status.completed / status.total) * 100 +
      '%"></i></div><div class="tabs"><button class="tab ' +
      (mode === "write" ? "active" : "") +
      '" id="write">Escribir pistas</button><button class="tab ' +
      (mode === "play" ? "active" : "") +
      '" id="play" ' +
      (!status.unlocked ? 'disabled aria-describedby="locknote"' : "") +
      ">" +
      (!status.unlocked ? "🔒 " : "") +
      "Ver pistas</button></div>" +
      (!status.unlocked
        ? '<div class="locknote" id="locknote"><strong>🔒 Ver pistas está bloqueado</strong><span>Se habilita cuando todos hayan cargado sus dos pistas.</span></div>'
        : '<div class="unlocknote">✓ Ya están todas. Podés ver las pistas.</div>') +
      '<h2 class="choose-title">' +
      (mode === "write" ? "¿A quién le regalás?" : "¿Qué pistas querés ver?") +
      '</h2><p class="choose-note">' +
      (mode === "write"
        ? "Elegí a quien te tocó. No tu nombre."
        : "Elegí un nombre para abrir sus dos pistas.") +
      '</p><div class="names">' +
      names
        .map(
          (name, i) =>
            '<button class="name" data-i="' +
            i +
            '"><span class="initial" aria-hidden="true">' +
            esc(name[0]) +
            "</span>" +
            esc(name) +
            "</button>",
        )
        .join("") +
      '</div><div class="group-tools"><button class="text-button" id="share">Compartir grupo</button><button class="text-button" id="help">Cómo jugar</button></div><p class="error" id="error" role="status"></p>',
  );
  $("#write").onclick = () => {
    mode = "write";
    home();
  };
  $("#play").onclick = async () => {
    if (!status.unlocked) return;
    const view = viewId;
    $("#play").disabled = true;
    try {
      const data = await request("/api/groups/" + groupId + "/clues");
      if (view !== viewId) return;
      options = data.clues;
      mode = "play";
      home();
    } catch (error) {
      if (view !== viewId) return;
      errorMessage(error);
      $("#play").disabled = !status.unlocked;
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
  $("#share").onclick = shareGroup;
  $("#help").onclick = () => intro(0);
}
function shareGroup() {
  page = "share";
  show(
    back() +
      '<span class="over-title">SOLO PARA TU GRUPO</span><h2>Pasá el enlace.</h2><p class="small-copy">Quien tenga este enlace puede entrar a ' +
      esc(status.title) +
      '. Compartilo únicamente con quienes juegan.</p><label>Enlace del grupo<input id="group-link" class="share-link" readonly value="' +
      esc(location.origin + "/g/" + groupId) +
      '"></label><button class="primary wide" id="copy" style="margin-top:15px">Copiar enlace</button><p class="success-message" id="copy-status" role="status"></p>',
  );
  bindBack();
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + "/g/" + groupId);
      $("#copy-status").textContent = "¡Copiado! Ya lo podés compartir.";
    } catch {
      $("#group-link").select();
      $("#copy-status").textContent = "Seleccioná y copiá el enlace.";
    }
  };
}
function edit(name) {
  page = "edit";
  show(
    back() +
      '<div class="recipient">Para que <strong>' +
      esc(name) +
      '</strong> intente adivinar quién sos</div><h2 class="form-title">Dejá tus dos pistas.</h2><p class="form-note">Escribí sobre vos, sin decir tu nombre.</p><form id="form"><div class="fields"><label class="clue-field"><span>Una verdad <small class="field-note">ALGO REAL</small></span><textarea name="truth" required maxlength="160" placeholder="Por ejemplo: me encanta cocinar."></textarea></label><label class="clue-field"><span>Una mentira <small class="field-note">PARA DESPISTAR</small></span><textarea name="lie" required maxlength="160" placeholder="Por ejemplo: nunca como postre."></textarea></label></div><button class="primary wide">Guardar mis pistas</button><p class="error" id="error" role="status"></p></form>',
  );
  bindBack();
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target),
      truth = f.get("truth").trim(),
      lie = f.get("lie").trim();
    if (
      !truth ||
      !lie ||
      truth.toLocaleLowerCase("es") === lie.toLocaleLowerCase("es")
    ) {
      errorMessage(new Error("Escribí dos pistas distintas."));
      return;
    }
    const button = e.target.querySelector("button"),
      view = viewId;
    button.disabled = true;
    button.textContent = "Guardando…";
    try {
      await request("/api/groups/" + groupId + "/clues", {
        recipient: name,
        truth,
        lie,
      });
      refresh()
        .then(() => {
          if (page === "home") home();
        })
        .catch(() => {});
      if (view !== viewId) return;
      page = "done";
      show(
        '<div class="done"><span class="done-mark">✳</span><span class="over-title">TUS PISTAS QUEDARON GUARDADAS</span><h2>¡Listo, gracias!</h2><p>Cuando todos hayan escrito,<br>se podrán abrir las pistas del grupo.</p><button class="primary wide" id="done">Volver a los nombres</button></div>',
      );
      $("#done").onclick = async () => {
        const current = viewId;
        try {
          await refresh();
        } catch {}
        if (current === viewId) home();
      };
    } catch (error) {
      if (view !== viewId) return;
      errorMessage(error);
      button.disabled = false;
      button.textContent = "Guardar mis pistas";
    }
  };
}
function orderClues(values) {
  return Math.random() < 0.5 ? [...values].reverse() : [...values];
}
function play(name) {
  if (!status.unlocked || !options[name]) {
    home();
    return;
  }
  page = "play";
  show(
    back() +
      '<span class="over-title">UN SOBRE PARA ' +
      esc(name).toUpperCase() +
      '</span><h2>¿Quién te regala?</h2><p class="small-copy">Una verdad y una mentira. Las pistas aparecen en orden aleatorio.</p><div class="clue-notes">' +
      orderClues(options[name].options)
        .map(
          (text, i) =>
            '<article class="clue-note"><small>PISTA ' +
            (i + 1) +
            "</small><p>" +
            esc(text) +
            "</p></article>",
        )
        .join("") +
      '</div><p class="guess-note">¿Quién creés que te regala?</p>',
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
  if (!groupId || polling || document.hidden) return;
  polling = true;
  try {
    const previous = status.completed;
    await refresh();
    if (page === "home" && previous !== status.completed) home();
    $("#connection").textContent = "Conectado";
  } catch {
    $("#connection").textContent = "Reconectando…";
  } finally {
    polling = false;
  }
}, 8000);
// Application bootstrap
(async () => {
  if (!groupId) {
    loadOrganizer();
    return;
  }
  show('<p role="status">Abriendo tu grupo…</p>');
  try {
    await refresh();
    home();
    let seen = false;
    try {
      seen = sessionStorage.getItem("intro-" + groupId);
      sessionStorage.setItem("intro-" + groupId, "1");
    } catch {}
    if (!seen) intro(0);
  } catch (error) {
    page = "error";
    show(
      '<span class="over-title">ENLACE DEL GRUPO</span><h2>No pudimos abrirlo.</h2><p class="small-copy">' +
        esc(error.message) +
        '</p><button class="primary wide" id="retry">Volver a intentar</button>',
    );
    $("#retry").onclick = () => location.reload();
  }
})();
