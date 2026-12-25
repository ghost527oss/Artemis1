/*
 * notes.js - IndexedDB storage for note bodies and vault folder handle.
 *
 * Classic script. Sets window.A1.notes. No DOM beyond IndexedDB; no network.
 * Note bodies (can exceed 5 MB total) live in IndexedDB 'notes' object store.
 * Vault folder handle lives in IndexedDB 'vault' object store.
 * Note metadata (id, title, folder, createdAt, updatedAt) lives in state.noteMeta (localStorage, managed by store.js).
 *
 * API (all async, return Promises):
 *   open()                              -> Promise<void>  (call once on startup; safe to call again)
 *   getNote(id)                         -> Promise<string|null>
 *   putNote(id, body)                   -> Promise<void>
 *   deleteNote(id)                      -> Promise<void>
 *   getAllNoteIds()                      -> Promise<string[]>
 *   saveVaultHandle(handle)             -> Promise<void>
 *   getVaultHandle()                    -> Promise<FileSystemDirectoryHandle|null>
 *   clearVaultHandle()                  -> Promise<void>
 *   migrateFromState(notesArr)          -> Promise<string[]>  returns migrated ids
 *   isAvailable()                       -> bool (IndexedDB present)
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};

  var DB_NAME = 'artemis1-notes';
  var DB_VERSION = 1;
  var STORE_NOTES = 'notes';
  var STORE_VAULT = 'vault';

  var _db = null;
  var _ready = null;

  function isAvailable() {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  }

  function open() {
    if (_ready) return _ready;
    if (!isAvailable()) {
      _ready = Promise.reject(new Error('IndexedDB not available'));
      return _ready;
    }
    _ready = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NOTES)) db.createObjectStore(STORE_NOTES);
        if (!db.objectStoreNames.contains(STORE_VAULT)) db.createObjectStore(STORE_VAULT);
      };
      req.onsuccess = function (ev) { _db = ev.target.result; resolve(); };
      req.onerror = function (ev) { reject(ev.target.error); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
    return _ready;
  }

  function tx(storeName, mode, fn) {
    return open().then(function () {
      return new Promise(function (resolve, reject) {
        var t = _db.transaction([storeName], mode);
        t.onerror = function (ev) { reject(ev.target.error); };
        fn(t.objectStore(storeName), resolve, reject);
      });
    });
  }

  function getNote(id) {
    return tx(STORE_NOTES, 'readonly', function (store, resolve, reject) {
      var req = store.get(id);
      req.onsuccess = function () { resolve(req.result !== undefined ? String(req.result) : null); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function putNote(id, body) {
    return tx(STORE_NOTES, 'readwrite', function (store, resolve, reject) {
      var req = store.put(String(body || ''), id);
      req.onsuccess = function () { resolve(); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function deleteNote(id) {
    return tx(STORE_NOTES, 'readwrite', function (store, resolve, reject) {
      var req = store.delete(id);
      req.onsuccess = function () { resolve(); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function getAllNoteIds() {
    return tx(STORE_NOTES, 'readonly', function (store, resolve, reject) {
      var req = store.getAllKeys();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function saveVaultHandle(handle) {
    return tx(STORE_VAULT, 'readwrite', function (store, resolve, reject) {
      var req = store.put(handle, 'handle');
      req.onsuccess = function () { resolve(); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function getVaultHandle() {
    return tx(STORE_VAULT, 'readonly', function (store, resolve, reject) {
      var req = store.get('handle');
      req.onsuccess = function () { resolve(req.result !== undefined ? req.result : null); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  function clearVaultHandle() {
    return tx(STORE_VAULT, 'readwrite', function (store, resolve, reject) {
      var req = store.delete('handle');
      req.onsuccess = function () { resolve(); };
      req.onerror = function (ev) { reject(ev.target.error); };
    });
  }

  // One-time migration: copies plain-text notes from old state.notes array into IndexedDB.
  // Returns the ids migrated.
  function migrateFromState(notesArr) {
    if (!Array.isArray(notesArr) || !notesArr.length) return Promise.resolve([]);
    var ids = [];
    var chain = Promise.resolve();
    notesArr.forEach(function (n) {
      if (!n || !n.id) return;
      var body = String(n.body || n.text || n.content || '');
      ids.push(n.id);
      chain = chain.then(function () { return putNote(n.id, body); });
    });
    return chain.then(function () { return ids; });
  }

  A1.notes = { open: open, isAvailable: isAvailable, getNote: getNote, putNote: putNote, deleteNote: deleteNote, getAllNoteIds: getAllNoteIds, saveVaultHandle: saveVaultHandle, getVaultHandle: getVaultHandle, clearVaultHandle: clearVaultHandle, migrateFromState: migrateFromState };
})(typeof window !== 'undefined' ? window : globalThis);
