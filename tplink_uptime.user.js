// ==UserScript==
// @name         TP-Link router up time on the Status page (TPOS)
// @namespace    tplink-uptime.local
// @version      1.0.0
// @description  Adds a "Router Up Time" row to the Network Status page of the stock TP-Link TPOS web interface (Archer C6 v4 and similar). Nothing is installed on the router: the value is read from the router's own system log export (/syslog.txt, the same request as "Save Log") and the row is added in the browser.
// @match        http://192.168.0.1/*
// @match        https://192.168.0.1/*
// @match        http://192.168.1.1/*
// @match        https://192.168.1.1/*
// @match        http://tplinkwifi.net/*
// @match        https://tplinkwifi.net/*
// @match        http://tplinkmodem.net/*
// @match        https://tplinkmodem.net/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==

// If the router is opened under another address, add a line
//   // @match  http://<that address>/*
// to the block above.

(function () {
  'use strict';

  var ROW_ID = 'router-up-time';
  var TICK_MS = 1000;        // how often the displayed value is advanced
  var FETCH_MS = 60000;      // how often the router is asked for a fresh value
  var RETRY_MS = 15000;      // pause after a failed or empty answer
  var XHR_TIMEOUT_MS = 10000;

  // First line of /syslog.txt:
  // "# Time = YYYY-MM-DD H:MM:SS <uptime in seconds>s"
  var UPTIME_RE = /# Time = \d{4}-\d{2}-\d{2} +\d{1,2}:\d{2}:\d{2} (\d+)s/;

  // [row label, singular "day", plural "days"] per interface language.
  var STRINGS = {
    en_US: ['Router Up Time', 'day', 'days'],
    de_DE: ['Betriebszeit des Routers', 'Tag', 'Tage'],
    fr_FR: ['Durée de fonctionnement', 'jour', 'jours'],
    es_ES: ['Tiempo activo del router', 'día', 'días'],
    pt_BR: ['Tempo ativo do roteador', 'dia', 'dias'],
    pt_PT: ['Tempo de funcionamento', 'dia', 'dias'],
    ru_RU: ['Время работы маршрутизатора', 'дн.', 'дн.'],
    uk_UA: ['Час роботи маршрутизатора', 'дн.', 'дн.'],
    pl_PL: ['Czas pracy routera', 'dzień', 'dni'],
    cs_CZ: ['Doba běhu routeru', 'den', 'dny'],
    sk_SK: ['Čas prevádzky smerovača', 'deň', 'dni'],
    hu_HU: ['Router üzemideje', 'nap', 'nap'],
    ro_RO: ['Timp de funcționare', 'zi', 'zile'],
    bg_BG: ['Време на работа на рутера', 'ден', 'дни'],
    sr_SR: ['Vreme rada rutera', 'dan', 'dana'],
    ko_KR: ['공유기 가동 시간', '일', '일'],
    jp_JP: ['ルーターの稼働時間', '日', '日'],
    zh_TW: ['路由器運作時間', '天', '天'],
    ar_AR: ['وقت تشغيل الراوتر', 'يوم', 'أيام'],
  };
  var ENGLISH = STRINGS.en_US;

  // The interface object of the stock firmware (jQuery.su).  It may be missing
  // before the application has started, so every use goes through this accessor.
  function su() {
    try {
      return (window.jQuery && window.jQuery.su) || null;
    } catch (e) {
      return null;
    }
  }

  function networkStatus(s) {
    return (s && s.CHAR && s.CHAR.NETWORK_STATUS) || {};
  }

  // A firmware that already contains the row (see apply_uptime_patch.py).
  function isNative(s) {
    return !!networkStatus(s).ROUTER_UP_TIME;
  }

  function words(s) {
    var code = 'en_US';
    try {
      if (s && s.language && s.language.locale) code = s.language.locale;
    } catch (e) {}
    return STRINGS[code] || ENGLISH;
  }

  // Same request the "Save Log" button makes, with the session token the way
  // the stock jQuery.su.url() helper adds it.
  function syslogUrl(s) {
    var query = '/syslog.txt?code=0&asyn=0&disposition=1';
    try {
      if (s && s.url) return String(s.url(query));
    } catch (e) {}
    var token = '';
    try {
      token = (window.localStorage && localStorage.getItem('token')) || '';
    } catch (e2) {}
    return token ? query + '&id=' + token : query;
  }

  function uptimeFrom(text, s) {
    var m = UPTIME_RE.exec(typeof text === 'string' ? text : '');
    // The stock framework decrypts server answers when its privacy mode is on.
    if (!m && text && s && s.encryptor && typeof s.encryptor.dataDecrypt === 'function') {
      try {
        m = UPTIME_RE.exec(String(s.encryptor.dataDecrypt(text)));
      } catch (e) {}
    }
    return m ? parseInt(m[1], 10) || 0 : 0;
  }

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function format(seconds, w) {
    var days = Math.floor(seconds / 86400);
    var rest = seconds - days * 86400;
    return days + ' ' + (days === 1 ? w[1] : w[2]) + ', ' +
      pad(Math.floor(rest / 3600)) + ':' +
      pad(Math.floor(rest % 3600 / 60)) + ':' +
      pad(rest % 60);
  }

  function labelText(row) {
    var label = row.querySelector('label.widget-fieldlabel');
    return label ? String(label.textContent || '').replace(/\s+/g, ' ').replace(/^ | $/g, '') : '';
  }

  // The "Secondary DNS" row of the Network Status panel; the new row goes right
  // after it.  The neighbouring labels are checked as well so that a page which
  // merely uses the same label somewhere else is left alone.
  function findAnchor(s) {
    var ns = networkStatus(s);
    var want = String(ns.SECONDARY_DNS || 'Secondary DNS');
    var neighbours = [String(ns.PRIMARY_DNS || 'Primary DNS'), String(ns.GATEWAY || 'Default Gateway')];
    var rows = document.querySelectorAll('.displaylabel-container');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (labelText(row) !== want || !row.parentNode) continue;
      var siblings = row.parentNode.querySelectorAll('.displaylabel-container');
      for (var j = 0; j < siblings.length; j++) {
        if (neighbours.indexOf(labelText(siblings[j])) !== -1) return row;
      }
    }
    return null;
  }

  // A copy of the anchor row keeps the exact look of the stock rows.  The copy
  // is detached from the interface framework: no id, no widget declaration, no
  // model binding.
  function ensureRow(anchor, w) {
    var row = document.getElementById(ROW_ID);
    if (!row) {
      row = anchor.cloneNode(true);
      row.removeAttribute('id');
      row.removeAttribute('widget');
      row.removeAttribute('data-bind');
      row.removeAttribute('name');
      row.removeAttribute('label-field');
      row.id = ROW_ID;
      // Inner parts of the stock row (error tip box) keep the id the framework
      // gave them; the copy must not repeat it.
      var inner = row.querySelectorAll('[widget], [id]');
      for (var k = 0; k < inner.length; k++) {
        inner[k].removeAttribute('widget');
        inner[k].removeAttribute('id');
      }
      var label = row.querySelector('label.widget-fieldlabel');
      if (label) label.textContent = w[0];
      var value = row.querySelector('span.text-wrap-display');
      if (value) value.textContent = '';
      try {
        if (window.jQuery && window.jQuery.removeData) window.jQuery.removeData(row);
      } catch (e) {}
    }
    if (row.previousElementSibling !== anchor) anchor.parentNode.insertBefore(row, anchor.nextSibling);
    return row;
  }

  function show(row, text) {
    var value = row.querySelector('span.text-wrap-display');
    if (value && value.textContent !== text) value.textContent = text;
  }

  function fetchUptime(url, s, done) {
    var xhr = new XMLHttpRequest();
    var finish = function (text) {
      done(text ? uptimeFrom(text, s) : 0);
    };
    xhr.open('GET', url, true);
    xhr.timeout = XHR_TIMEOUT_MS;
    xhr.onload = function () {
      finish(xhr.status === 200 ? xhr.responseText : '');
    };
    xhr.onerror = function () {
      finish('');
    };
    xhr.ontimeout = function () {
      finish('');
    };
    try {
      xhr.send();
    } catch (e) {
      finish('');
    }
  }

  var base = 0;        // uptime reported by the router, in seconds
  var baseAt = 0;      // Date.now() when that answer arrived
  var lastFetch = 0;   // Date.now() of the last request
  var busy = false;
  var timer = null;

  function tick() {
    var s = su();
    if (s && isNative(s)) {
      stop();
      return;
    }
    var anchor = findAnchor(s);
    if (!anchor) {
      // The page is not shown: forget the old value so that it is fetched again
      // as soon as the page comes back.
      base = 0;
      lastFetch = 0;
      return;
    }
    var w = words(s);
    var row = ensureRow(anchor, w);
    var now = Date.now();
    var wait = base > 0 ? FETCH_MS : RETRY_MS;
    if (!busy && now - lastFetch >= wait) {
      busy = true;
      lastFetch = now;
      fetchUptime(syslogUrl(s), s, function (seconds) {
        busy = false;
        if (seconds > 0) {
          base = seconds;
          baseAt = Date.now();
        }
      });
    }
    if (base > 0) show(row, format(base + Math.floor((now - baseAt) / 1000), w));
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  if (!window.__tplinkUptime) {
    // The pure helpers are exposed for tests and for checking values in the console.
    window.__tplinkUptime = { version: '1.0.0', tick: tick, stop: stop, format: format, uptimeFrom: uptimeFrom };
    timer = setInterval(tick, TICK_MS);
    tick();
  }
})();
