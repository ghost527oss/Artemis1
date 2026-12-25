'use strict';
// Install and offline support. Registers sw.js only on http(s); a file:// copy never touches it.
// Every step is silent on failure so the app itself never depends on this file.
(function (root) {
  var P = { canInstall: false, installed: false, offlineReady: false, updateReady: false, secure: false, ios: false, listeners: [] };
  var deferred = null, waiting = null, reloadOnChange = false;

  function standalone() {
    try { return (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) || root.navigator.standalone === true; } catch (e) { return false; }
  }
  function isIos() {
    var ua = String(root.navigator.userAgent || '');
    return /iPhone|iPad|iPod/.test(ua) || (root.navigator.platform === 'MacIntel' && root.navigator.maxTouchPoints > 1);
  }
  function notify() {
    P.listeners = P.listeners.filter(function (fn) { try { return fn(P) !== false; } catch (e) { return false; } });
  }
  P.subscribe = function (fn) { P.listeners.push(fn); };
  P.install = function () {
    if (!deferred) return;
    var d = deferred; deferred = null; P.canInstall = false; notify();
    try { d.prompt(); } catch (e) { /* ignore */ }
  };
  P.applyUpdate = function () {
    if (!waiting) return;
    reloadOnChange = true;
    try { waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { reloadOnChange = false; }
  };

  try {
    P.installed = standalone();
    P.ios = isIos();
    P.secure = /^https?:$/.test(root.location.protocol) && 'serviceWorker' in root.navigator;
    root.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault(); deferred = ev; P.canInstall = !P.installed; notify();
    });
    root.addEventListener('appinstalled', function () { deferred = null; P.canInstall = false; P.installed = true; notify(); });
    if (root.matchMedia) {
      var mq = root.matchMedia('(display-mode: standalone)');
      var onMode = function () { P.installed = standalone(); if (P.installed) P.canInstall = false; notify(); };
      if (mq.addEventListener) mq.addEventListener('change', onMode);
    }
  } catch (e) { /* ignore */ }

  function watch(reg) {
    function check() {
      if (reg.active && reg.active.state === 'activated') P.offlineReady = true;
      if (reg.waiting && root.navigator.serviceWorker.controller) { waiting = reg.waiting; P.updateReady = true; }
      notify();
    }
    function track(w) {
      if (!w) return;
      w.addEventListener('statechange', check);
    }
    track(reg.installing);
    reg.addEventListener('updatefound', function () { track(reg.installing); });
    check();
  }

  if (P.secure) {
    try {
      root.navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloadOnChange) root.location.reload();
      });
      root.addEventListener('load', function () {
        root.navigator.serviceWorker.register('sw.js').then(watch).catch(function () { /* silent */ });
      });
    } catch (e) { /* ignore */ }
  }

  root.ArtemisPWA = P;
})(window);
