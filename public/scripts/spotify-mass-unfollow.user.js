// ==UserScript==
// @name         codedCitadel — Spotify Mass Unfollow
// @namespace    https://codedcitadel.com
// @version      1.1.001
// @description  Select followed artists/profiles on Spotify and unfollow them in one click.
// @author       codedCitadel
// @match        https://open.spotify.com/*
// @grant        none
// @run-at       document-idle
// @downloadURL  https://codedcitadel.com/scripts/spotify-mass-unfollow.user.js
// @updateURL    https://codedcitadel.com/scripts/spotify-mass-unfollow.user.js
// ==/UserScript==

// ==CC-HowTo==
// 1. Go to [Spotify](https://open.spotify.com/)
// 2. Click on your profile (top right) > profile
// @image /scripts-media/spotify-mass-unfollow/howto-2.jpg
// 3. Scroll to 'following' and click on 'show all'
// @image /scripts-media/spotify-mass-unfollow/howto-3.jpg
// 4. Press F12 > Console
// 5. Paste the code and hit Enter
// 6. Select the profiles by clicking on the checkbox and then Unfollow
// @image /scripts-media/spotify-mass-unfollow/howto-6.jpg
// ==/CC-HowTo==

(function () {
  "use strict";

  const HASH =
    "896ebcb47815681340860d121cb5d494e157e2a78d3950385cd54e0393c67148";
  const PATHFINDER = "https://api-partner.spotify.com/pathfinder/v2/query";
  const STYLE_ID = "cc-spotify-unfollow-style";
  const BTN_ID = "cc-spotify-unfollow-btn";
  const LOG_ID = "cc-spotify-unfollow-log";
  const CHECK_CLASS = "cc-spotify-unfollow-check";
  const CARD_ATTR = "data-cc-unfollow-card";

  const headers = {
    authorization: null,
    clientToken: null,
    appVersion: "1.3.13.1057.g8fe4b2a43d9d",
  };

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function captureFromHeaders(h, url) {
    if (!h || !url || String(url).indexOf("api-partner.spotify.com") === -1) {
      return;
    }
    const get = (key) => {
      if (typeof h.get === "function") return h.get(key);
      const hit = Object.entries(h).find(
        ([k]) => k.toLowerCase() === key.toLowerCase()
      );
      return hit ? hit[1] : null;
    };
    const auth = get("authorization");
    const token = get("client-token");
    const ver = get("spotify-app-version");
    if (auth) headers.authorization = auth;
    if (token) headers.clientToken = token;
    if (ver) headers.appVersion = ver;
  }

  const origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      const url = input && input.url ? input.url : input;
      const h = (init && init.headers) || (input && input.headers);
      captureFromHeaders(h, url);
    } catch (_) {}
    return origFetch.apply(this, arguments);
  };

  const origOpen = XMLHttpRequest.prototype.open;
  const origSet = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__ccUrl = url;
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (key, value) {
    this.__ccH = this.__ccH || {};
    this.__ccH[key] = value;
    captureFromHeaders(this.__ccH, this.__ccUrl);
    return origSet.apply(this, arguments);
  };

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    const css = document.createElement("style");
    css.id = STYLE_ID;
    css.textContent = `
      [${CARD_ATTR}="1"]{cursor:pointer;}
      .${CHECK_CLASS}{
        position:absolute;top:8px;right:8px;z-index:10;
        width:22px;height:22px;margin:0;cursor:pointer;
        accent-color:#1ed760;
        pointer-events:auto;
      }
      #${BTN_ID}{
        position:fixed;right:24px;bottom:24px;z-index:9999;
        border:0;border-radius:999px;padding:12px 22px;
        background:#1ed760;color:#000;font-weight:700;
        font-size:14px;letter-spacing:.02em;cursor:pointer;
        font-family:spotifyMix,CircularSp,CircularSp-Arab,CircularSp-Hebr,CircularSp-Cyrl,CircularSp-Grek,CircularSp-Deva,var(--fallback-fonts,sans-serif);
        box-shadow:0 8px 24px rgba(0,0,0,.45);
      }
      #${BTN_ID}:hover{transform:scale(1.04);background:#3be477;}
      #${BTN_ID}:disabled{opacity:.55;cursor:wait;transform:none;}
      #${LOG_ID}{
        position:fixed;right:24px;bottom:80px;z-index:9999;
        width:280px;max-height:280px;overflow:auto;
        background:#181818;color:#fff;border-radius:8px;
        padding:12px 14px;font-size:13px;line-height:1.45;
        box-shadow:0 8px 24px rgba(0,0,0,.5);
        font-family:spotifyMix,CircularSp,var(--fallback-fonts,sans-serif);
        display:none;
      }
      #${LOG_ID} .cc-log-title{font-weight:700;margin-bottom:8px;color:#1ed760;}
      #${LOG_ID} .cc-log-row{opacity:.92;margin:4px 0;}
      #${LOG_ID} .cc-log-err{color:#f3727f;}
    `;
    document.documentElement.appendChild(css);
  }

  function parseUri(id) {
    const m = String(id).match(
      /^card-title-(spotify:(?:artist|user|playlist|show|album|episode):[A-Za-z0-9]+)/
    );
    return m ? m[1] : null;
  }

  function cardRoot(titleEl) {
    return titleEl.closest('[data-encore-id="card"]') || titleEl.parentElement;
  }

  function titleEls() {
    return document.querySelectorAll('[id^="card-title-spotify:"]');
  }

  function selected() {
    const out = [];
    titleEls().forEach((el) => {
      const card = cardRoot(el);
      const box = card && card.querySelector("." + CHECK_CLASS);
      if (box && box.checked) {
        out.push({
          uri: parseUri(el.id),
          name: (el.textContent || "").trim() || "Unknown",
          card,
          box,
        });
      }
    });
    return out.filter((x) => x.uri);
  }

  function isCheckTarget(event) {
    return event.target.closest("." + CHECK_CLASS);
  }

  function onCardPointerDown(event) {
    if (isCheckTarget(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onCardClick(event) {
    const card = event.currentTarget;
    const box = card.querySelector("." + CHECK_CLASS);
    if (!box || isCheckTarget(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    box.checked = !box.checked;
    updateButton();
  }

  function wireCardSelect(card, box) {
    if (card.getAttribute(CARD_ATTR) === "1") return;
    card.setAttribute(CARD_ATTR, "1");
    box.addEventListener("change", updateButton);
    card.addEventListener("pointerdown", onCardPointerDown, true);
    card.addEventListener("click", onCardClick, true);
  }

  function ensureCheckbox(titleEl) {
    const card = cardRoot(titleEl);
    if (!card) return;
    const cs = getComputedStyle(card);
    if (cs.position === "static") card.style.position = "relative";
    let box = card.querySelector("." + CHECK_CLASS);
    if (!box) {
      box = document.createElement("input");
      box.type = "checkbox";
      box.className = CHECK_CLASS;
      box.title = "Select to unfollow";
      card.appendChild(box);
    }
    wireCardSelect(card, box);
  }

  function ensureChrome() {
    if (!document.getElementById(BTN_ID)) {
      const btn = document.createElement("button");
      btn.id = BTN_ID;
      btn.type = "button";
      btn.textContent = "Unfollow 0";
      btn.style.display = "none";
      btn.addEventListener("click", onMainButtonClick);
      document.body.appendChild(btn);
    }
    if (!document.getElementById(LOG_ID)) {
      const log = document.createElement("div");
      log.id = LOG_ID;
      document.body.appendChild(log);
    }
  }

  function setRefreshButton(btn) {
    btn.dataset.mode = "refresh";
    btn.disabled = false;
    btn.dataset.busy = "0";
    btn.textContent = "Refresh page";
    btn.style.display = "block";
  }

  function renderSelectedList() {
    const btn = document.getElementById(BTN_ID);
    const log = document.getElementById(LOG_ID);
    if (!log || (btn && btn.dataset.busy === "1")) return;
    const items = selected();
    if (!items.length) {
      if (!btn || btn.dataset.mode !== "refresh") log.style.display = "none";
      return;
    }
    showLog(
      '<div class="cc-log-title">Selected (' +
        items.length +
        ")</div>" +
        items
          .map(function (item) {
            return '<div class="cc-log-row">' + escapeHtml(item.name) + "</div>";
          })
          .join("")
    );
  }

  function updateButton() {
    const n = selected().length;
    const btn = document.getElementById(BTN_ID);
    if (!btn || btn.dataset.busy === "1") return;
    if (btn.dataset.mode === "refresh") {
      btn.textContent = "Refresh page";
      btn.style.display = "block";
      return;
    }
    btn.textContent = n === 1 ? "Unfollow 1" : "Unfollow " + n;
    btn.style.display = n ? "block" : "none";
    renderSelectedList();
  }

  function onMainButtonClick() {
    const btn = document.getElementById(BTN_ID);
    if (btn && btn.dataset.mode === "refresh") {
      location.reload();
      return;
    }
    runUnfollow();
  }

  function scan() {
    injectCss();
    ensureChrome();
    titleEls().forEach(ensureCheckbox);
    updateButton();
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function showLog(html) {
    const log = document.getElementById(LOG_ID);
    log.style.display = "block";
    log.innerHTML = html;
    log.scrollTop = log.scrollHeight;
  }

  function appendLog(html) {
    const log = document.getElementById(LOG_ID);
    log.insertAdjacentHTML("beforeend", html);
    log.scrollTop = log.scrollHeight;
  }

  async function waitForAuth(timeoutMs) {
    if (headers.authorization && headers.clientToken) return true;
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (headers.authorization && headers.clientToken) return true;
      await sleep(150);
    }
    return !!(headers.authorization && headers.clientToken);
  }

  async function removeFromLibrary(uri) {
    const res = await origFetch(PATHFINDER, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json;charset=UTF-8",
        authorization: headers.authorization,
        "client-token": headers.clientToken,
        "app-platform": "WebPlayer",
        "spotify-app-version": headers.appVersion,
      },
      body: JSON.stringify({
        variables: {
          libraryItemUris: [uri],
          interactionId: uuid(),
        },
        operationName: "removeFromLibrary",
        extensions: {
          persistedQuery: { version: 1, sha256Hash: HASH },
        },
      }),
      credentials: "include",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error("HTTP " + res.status);
    }
    if (json.errors && json.errors.length) {
      throw new Error(json.errors[0].message || "GraphQL error");
    }
    return json;
  }

  async function runUnfollow() {
    const btn = document.getElementById(BTN_ID);
    const items = selected();
    if (!items.length || btn.dataset.busy === "1") return;
    btn.dataset.busy = "1";
    btn.disabled = true;
    showLog(
      '<div class="cc-log-title">Unfollowing ' +
        items.length +
        " profile" +
        (items.length === 1 ? "" : "s") +
        "</div>"
    );
    const ready = await waitForAuth(8000);
    if (!ready) {
      appendLog(
        '<div class="cc-log-err">Could not capture Spotify session. Scroll the page once, then try again.</div>'
      );
      btn.dataset.busy = "0";
      btn.disabled = false;
      updateButton();
      return;
    }
    let ok = 0;
    const done = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      try {
        await removeFromLibrary(item.uri);
        ok += 1;
        done.push(item.name);
        appendLog(
          '<div class="cc-log-row">' + escapeHtml(item.name) + " unfollowed</div>"
        );
        if (item.box) item.box.checked = false;
        if (item.card) item.card.style.opacity = "0.35";
      } catch (err) {
        appendLog(
          '<div class="cc-log-err">' +
            escapeHtml(item.name) +
            " failed: " +
            escapeHtml(err.message) +
            "</div>"
        );
      }
      if (i < items.length - 1) await sleep(1000);
    }
    btn.dataset.busy = "0";
    btn.disabled = false;
    if (done.length) offerUnfollowedDownload(done);
    if (ok === items.length) {
      setRefreshButton(btn);
      return;
    }
    updateButton();
  }

  function offerUnfollowedDownload(names) {
    const label =
      names.length === 1
        ? "Download a .txt with the 1 artist you unfollowed?"
        : "Download a .txt with the " +
          names.length +
          " artists you unfollowed?";
    if (!window.confirm(label)) return;
    const blob = new Blob([names.join("\n") + "\n"], {
      type: "text/plain;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "spotify-unfollowed.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 1000);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  scan();
  setInterval(scan, 1000);
})();
