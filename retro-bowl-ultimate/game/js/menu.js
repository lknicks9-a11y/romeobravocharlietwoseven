/* Main menu: the logo panel and a grid of folders. Each one presses the game's own hidden button. */
(function () {
  const UI = window.RBC27UI;
  /* name, game button, caption, full layout [x, y, w, h] */
  const rows = [
    ["CONTINUE", "#rbh-backups", "", [22, 218, 124, 28]],
    ["COACH MODE", "#rbh-play-dynasty", "HIGH SCHOOL,<br>COLLEGE OR NFL", [164, 52, 147, 112]],
    ["MY CAREER", "#rbh-play-career", "START IN HS,<br>COLLEGE OR NFL", [319, 52, 147, 112]],
    ["EXHIBITION", "#rbh-play-exhibition", "", [164, 172, 147, 40]],
    ["HOW TO PLAY", '#rbh-howto', "", [164, 220, 95, 34]],
    ["SETTINGS", '[data-act="options"]', "", [267, 220, 96, 34]],
    ["CREDITS", "#rbh-credits-tile", "", [371, 220, 95, 34]]
  ];
  const place = (box) => UI.at(box[0], box[1], box[2], box[3]);
  const text = (y, body, cls, x, w) => '<p class="rbm-t ' + (cls || "") + '" style="' + UI.at(x, y, w || 204) + '">' + body + "</p>";
  const btn = (label, box, attrs) => UI.button("<b>" + label + "</b>", { cls: "rbm-small", attrs: Object.assign({ style: place(box) }, attrs) });
  /* What LTB adds, one page. */
  function guideScreen() {
    const frame = (x, y, h, title) => '<div class="rbc-ui-frame" style="' + UI.at(x, y, 220, h) + '"><div class="rbc-ui-ft"><span>' + title + "</span></div></div>";
    const block = (x, y, h, title, body) => frame(x, y, h, title) + text(y + 11, body, "rbm-steps", x + 8);
    return "<h1 style=\"" + UI.at(0, 10, 480) + "\">WHAT'S NEW IN MY CAREER</h1>" +
      block(14, 40, 56, "EARN XP, BUY STATS", "EVERY GAME PAYS XP. SPEND IT ON<br>ANY STAT. EACH POINT COSTS MORE<br>THAN THE LAST, LIKE NBA 2K.") +
      block(246, 40, 56, "AWARD RACES", "WHO LEADS THE HEISMAN, THE MVP<br>AND 27 MORE, AND WHERE YOU ARE.<br>IT IS IN THE LEAGUE TAB.") +
      block(14, 102, 56, "FACIAL HAIR", "20 STYLES IN THE BARBER SHOP,<br>FROM STUBBLE TO A PLAYOFF BEARD,<br>CUT TO FIT EVERY HEAD.") +
      block(246, 102, 56, "RANKINGS LIKE REAL LIFE", "THE TOP 25 NOW MOVES THE WAY THE<br>REAL POLL HAS SINCE 2018. A WEEK<br>OFF NO LONGER COSTS YOU.") +
      block(14, 164, 56, "LINES FOR YOUR POSITION", "COACHES, REPORTERS AND FANS TALK<br>TO THE POSITION YOU PLAY. NEW<br>EVENTS FOR EACH ONE.") +
      block(246, 164, 56, "SAVES AND TYPING", "NEW AND DELETED CAREERS WORK AT<br>ONCE. NAMES USE YOUR OWN<br>KEYBOARD.") +
      btn("BACK", [14, 226, 70, 28], { "data-guide": "close" }) + text(234, "LEAGUE IS ON THE BOTTOM BAR", "rbm-gold", 246);
  }
  function mount() {
    const home = document.getElementById("rbc-home");
    if (!home) return requestAnimationFrame(mount);
    const menu = document.createElement("div");
    menu.id = "rbm";
    menu.innerHTML = '<h1 style="' + UI.at(0, 10, 480) + '">LTB RETRO BOWL MOD</h1>' +
      '<div class="rbc-ui-frame" style="' + UI.at(14, 52, 140, 202) + '"><div class="rbc-ui-ft"><span>LTB</span></div></div>' +
      '<img id="rbm-logo" src="icons/menu-logo.png" alt="" style="' + UI.at(24, 72, 120, 120) + '">' +
      '<p class="rbm-note" style="' + UI.at(14, 191, 140) + '">ORIGINAL MOD<br>BY TFM</p>' +
      (UI.button("<b>WHAT\'S NEW</b>", { cls: "rbm-small", attrs: { "data-guide": "open", style: place([319, 172, 147, 40]) } })) +
      rows.map(([name, , caption, box], i) => UI.button("<b>" + name + "</b>" + (caption ? "<small>" + caption + "</small>" : ""),
        { cls: box[3] > 60 ? "rbm-big" : "rbm-small", attrs: { "data-row": String(i), style: place(box) } })).join("");
    home.querySelector(".rbc-ui-stage").appendChild(menu);
    const app = document.createElement("div");
    app.id = "rbm-app";
    menu.appendChild(app);
    menu.addEventListener("click", (e) => {
      const a = e.target.closest("[data-guide]");
      if (a) {
        e.stopPropagation();
        const open = a.dataset.guide === "open";
        menu.classList.toggle("rbm-app-open", open);
        app.innerHTML = open ? guideScreen() : "";
        return;
      }
      const b = e.target.closest("[data-row]");
      if (!b) return;
      e.stopPropagation();
      press(b.dataset.row);
    });
    /* These need the engine. The game's own buttons stay disabled until it is up
       and would swallow the click, so remember it and run it when ready. */
    const needsEngine = [0, 1, 2, 3, 5];
    const ready = () => !!window.RBC27Home?.state?.ready;
    let waiting = null;
    function press(row) {
      if (needsEngine.includes(Number(row)) && !ready()) {
        waiting = row;
        menu.querySelector('[data-row="' + row + '"]').classList.add("rbm-wait");
        return;
      }
      home.querySelector(rows[row][1])?.click();
    }
    const gold = "var(--rbu-gold,#b59b5f)";
    const css = document.createElement("style");
    css.textContent = "#rbc-home #rbh-toast{z-index:9;top:" + UI.gp(50) + "!important;bottom:auto!important}#rbm{position:absolute;inset:0}" +
      "#rbm h1,#rbm p,#rbm .rbc-ui-btn,#rbm .rbc-ui-frame,#rbm-logo{position:absolute;box-sizing:border-box}" +
      "#rbc-home:not(.rbh-show-slots) .rbc-ui-stage>:not(#rbm):not(#rbh-toast){display:none!important}" +
      "#rbc-home.rbh-show-slots #rbm{pointer-events:none}#rbc-home.rbh-show-slots #rbm>:not(h1){display:none}" +
      /* the save screen wears the same header as this menu */
      "#rbc-home.rbh-show-slots :is(.rbh-band,.rbh-title){display:none}" +
      /* save cards start level with the menu panels, clear of the subtitle */
      "#rbc-home.rbh-show-slots #rbh-slots{transform:translateY(" + UI.gp(6) + ")}" +
      "#rbc-home #rbh-heading{left:0!important;top:" + UI.gp(31) + "!important;width:100%;text-align:center;color:" + gold + ";font-size:" + UI.gp(7) + "}" +
      "#rbm-logo{object-fit:contain;image-rendering:pixelated}" +
      "#rbm h1,#rbm p{margin:0;text-align:center;font-weight:400}#rbm h1{font-size:" + UI.gp(17) + "}#rbm p{color:" + gold + ";font-size:" + UI.gp(7) + "}" +
      "#rbc-home:not(.rbh-show-slots) #rbm>h1{top:" + UI.gp(19) + "!important}" +
      "#rbm p.rbm-note{line-height:1.6}" +
      "#rbm .rbc-ui-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:" + UI.gp(4) + ";padding:0;font-size:" + UI.gp(9) + "}" +
      "#rbm .rbm-wait{opacity:.6;cursor:progress}#rbm .rbm-wait b::after{content:' ...'}" +
      "#rbm .rbc-ui-btn b{font-weight:400}#rbm .rbc-ui-btn small{color:" + gold + ";line-height:1.5;font-size:" + UI.gp(6.6) + "}" +
      "#rbm.rbm-app-open>:not(#rbm-app){display:none!important}#rbm-app{position:absolute;inset:0;pointer-events:none}#rbm-app>*{pointer-events:auto}" +
      "#rbm a.rbc-ui-btn{text-decoration:none;color:inherit}" +
      "#rbm p.rbm-t{font-size:" + UI.gp(6) + ";line-height:1.6;color:inherit}#rbm p.rbm-gold{color:" + gold + ";font-size:" + UI.gp(7) + "}" +
      "#rbm .rbm-big{gap:" + UI.gp(9) + ";font-size:" + UI.gp(13) + "}#rbm .rbm-small{white-space:nowrap;font-size:" + UI.gp(7.5) + "}";
    document.head.appendChild(css);
    const btns = menu.querySelectorAll("[data-row]");
    let shown;
    (function sync() {
      if (waiting !== null && ready()) {
        const row = waiting;
        waiting = null;
        menu.querySelector(".rbm-wait")?.classList.remove("rbm-wait");
        press(row);
      }
      // LTB: only look at the saves while this menu is on screen.
      if (window.RBC27Home?.state?.ready && !window.RBC27Home.state.visible && shown !== undefined) return void setTimeout(sync, 500);
      let saved = false;
      try { const S = window.RBC27Saves; saved = ["dynasty", "career"].some((m) => S.list(m).some((r) => !r.empty)); } catch (_) {}
      if (saved !== shown) {
        shown = saved;
        btns[0].style.display = saved ? "" : "none";
      }
      setTimeout(sync, waiting === null ? 500 : 100);
    })();
  }
  mount();
})();
