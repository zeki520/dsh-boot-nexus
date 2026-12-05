/* Test-only bridge: production slot registration, actual React and ReactDOM. */
(function () {
  'use strict';
  var state = window.__UNIFIED_CARD_FIXTURE__ = {
    ready: false, selftest: new URLSearchParams(location.search).has('selftest'),
    errors: [], consoleErrors: [], registrations: [], previews: [], clientReady: 0,
    reactVersion: window.React && React.version,
    reactDOMVersion: window.ReactDOM && ReactDOM.version,
  };
  function record(type, message, stack) { state.errors.push({ type: type, message: String(message), stack: stack || '' }); }
  addEventListener('error', function (event) { record('error', event.message || 'Resource load error', event.error && event.error.stack); });
  addEventListener('unhandledrejection', function (event) { record('unhandledrejection', event.reason && event.reason.message || event.reason, event.reason && event.reason.stack); });
  var oldError = console.error;
  console.error = function () {
    state.consoleErrors.push(Array.from(arguments).map(function (value) { return value && value.stack || String(value); }).join(' '));
    oldError.apply(console, arguments);
  };
  var records = [];
  var cleanups = [];
  var slots = {
    inject: function (_name, callback) { return callback(); },
    register: function (options, component) {
      var record = { options: options, component: component };
      records.push(record);
      state.registrations.push({ name: options.name, id: options.id || '', key: options.key || '', component: component.name || 'anonymous' });
      return function () { records = records.filter(function (candidate) { return candidate !== record; }); };
    },
  };
  var owner = {
    slots: slots,
    get: function (key) { if (key !== 'slots') throw new Error('Unsupported fixture dependency ' + key); return slots; },
    effect: function (callback) { var cleanup = callback(); if (typeof cleanup === 'function') cleanups.push(cleanup); },
  };
  var ctx = { inject: function (dependencies, callback) {
    if (dependencies.length !== 1 || dependencies[0] !== 'slots') throw new Error('Unexpected plugin injection');
    return callback(owner);
  } };
  // Only the host preview service is a recording fixture; the 550C engine is real.
  window.__BOOT_NEXUS__ = {
    state: 'fixture', phase: 'idle', failed: false, logs: [],
    clientReady: function () { state.clientReady += 1; },
    preview: function (options) { state.previews.push(options || null); return Promise.resolve(true); },
  };
  window.__ModuleLoader__ = { load: function (descriptor) {
    var plugin = descriptor.factory(function (name) {
      if (name === 'react') return window.React;
      throw new Error('Unsupported fixture module ' + name);
    });
    if (!plugin || typeof plugin.apply !== 'function') throw new Error('Plugin apply export missing');
    plugin.apply(ctx);
  } };
  state.mount = function () {
    if (state.selftest) {
      function ReactProbe() {
        var pair = React.useState(0);
        return React.createElement('button', { id: 'real-react-probe', onClick: function () { pair[1](pair[0] + 1); } }, 'React hooks: ' + pair[0]);
      }
      state.root = ReactDOM.createRoot(document.getElementById('fixture-root'));
      state.root.render(React.createElement(ReactProbe));
    } else {
      var matches = records.filter(function (record) { return record.options.name === 'plugins.bundle.config' && record.options.key === 'dsh-boot-nexus'; });
      if (matches.length !== 1) throw new Error('Expected exactly one registered plugins.bundle.config dsh-boot-nexus, got ' + matches.length);
      var record = matches[0];
      var injected = typeof record.options.inject === 'function' ? record.options.inject() : {};
      state.slot = { name: record.options.name, key: record.options.key, component: record.component.name };
      state.root = ReactDOM.createRoot(document.getElementById('fixture-root'));
      state.root.render(React.createElement(record.component, Object.assign({}, injected, { runtime: React, view: 'page' })));
    }
    state.ready = true;
  };
  addEventListener('pagehide', function () { cleanups.reverse().forEach(function (cleanup) { cleanup(); }); }, { once: true });
})();
