// Wise Ear screen logic. Uses the browser Web Speech API only: no server, no keys, no audio stored.
(function () {
  'use strict';
  var E = window.WiseEngine;
  var S = window.WISE_STRINGS;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    lang: 'gu',            // language chosen by the person (default Gujarati)
    order: [],             // order we try for recognition
    tryLang: 'gu',
    rec: null,
    timer: null,
    silenceCount: 0,
    rules: null,
    result: null,
    answers: [],
    qIndex: 0,
    heard: '',
    lastSpoken: ''
  };

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ---------- helpers ----------
  function t() { return S[state.lang]; }
  function show(id, on) { $(id).classList.toggle('hidden', !on); }

  function speak(text) {
    state.lastSpoken = text;
    $('message').textContent = text;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = E.LANG_CODES[state.lang];
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch (e) { /* speaking is optional, the text is already on screen */ }
  }

  function hideRows() { ['confirmRow', 'tapRow', 'questionRow'].forEach(function (r) { show(r, false); }); }

  function applyLabels() {
    var s = t();
    document.documentElement.lang = state.lang;
    $('title').textContent = s.title;
    $('mic').textContent = $('mic').classList.contains('listening') ? s.listening : s.tap;
    $('langBtn').textContent = s.language + ': ' + s.langName;
    $('hint').textContent = s.hint;
    $('repeatBtn').textContent = s.repeat;
    $('call1930').textContent = s.call1930;
    $('call112').textContent = s.call112;
    $('confirmYes').textContent = s.yes; $('confirmNo').textContent = s.no;
    $('qYes').textContent = s.yes; $('qNo').textContent = s.no;
    $('tapOtp').textContent = s.tapOtp; $('tapMoney').textContent = s.tapMoney; $('tapLink').textContent = s.tapLink;
  }

  // ---------- result screen ----------
  function showResult(res) {
    state.result = res;
    hideRows();
    stopListening();
    var s = t();
    var badge = $('badge');
    badge.className = 'badge ' + res.level;
    badge.textContent = s.levels[res.level];
    show('badge', true);
    show('call112', res.danger);
    speak(res.danger ? s.say.danger : s.say[res.level]);
    $('mic').textContent = s.tap;
  }

  function askQuestion() {
    var s = t();
    show('questionRow', true);
    speak(s.q[state.qIndex]);
  }

  function afterAnalysis(res) {
    state.answers = [];
    state.qIndex = 0;
    // medium and unclear results get the yes/no questions, others show the result straight away
    if (!res.danger && (res.level === 'medium' || res.level === 'unclear')) {
      state.result = res;
      show('badge', false);
      askQuestion();
    } else {
      showResult(res);
    }
  }

  function onAnswer(isYes) {
    state.answers.push(isYes);
    if (isYes || state.qIndex >= 1) {
      showResult(E.applyAnswers(state.result, state.answers));
    } else {
      state.qIndex += 1;
      askQuestion();
    }
  }

  // ---------- listening ----------
  function stopListening() {
    clearTimeout(state.timer);
    if (state.rec) {
      try { state.rec.onend = null; state.rec.abort(); } catch (e) { /* already stopped */ }
      state.rec = null;
    }
    $('mic').classList.remove('listening');
  }

  function fallbackToButtons(messageText) {
    stopListening();
    hideRows();
    show('tapRow', true);
    speak(messageText + ' ' + t().tapPrompt);
    $('mic').textContent = t().tap;
  }

  function fatal(messageText) {
    stopListening();
    hideRows();
    show('badge', false);
    speak(messageText);
  }

  function onSilence() {
    stopListening();
    state.silenceCount += 1;
    if (E.silencePlan(state.silenceCount) === 'retry') {
      speak(t().silence);
      setTimeout(startListening, 1500);
    } else {
      fallbackToButtons(t().silence);
    }
  }

  function tryNextLanguage() {
    var next = E.nextLanguage(state.order, state.tryLang);
    if (next) { state.tryLang = next; startListening(true); }
    else fallbackToButtons(t().silence);
  }

  function startListening(keepLanguage) {
    if (!SR) { fatal(t().unsupported); return; }
    if (!navigator.onLine) { fatal(t().noInternet); return; }
    stopListening();
    hideRows();
    show('badge', false);
    show('call112', false);
    if (keepLanguage !== true) {
      state.order = E.languageOrder(state.lang);
      state.tryLang = state.lang;
    }
    var rec = new SR();
    rec.lang = E.LANG_CODES[state.tryLang];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    state.rec = rec;

    rec.onresult = function (ev) {
      clearTimeout(state.timer);
      var alt = ev.results[0][0];
      var text = (alt.transcript || '').trim();
      if (!text) { tryNextLanguage(); return; }
      if (E.isNoisy(alt.confidence)) { fallbackToButtons(t().noise); return; }
      state.silenceCount = 0;
      state.heard = text;
      stopListening();
      // repeat back what we heard, so a wrong word does not give a wrong answer
      show('confirmRow', true);
      speak(t().heard + '"' + text + '". ' + t().confirm);
    };
    rec.onerror = function (ev) {
      var code = ev.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') fatal(t().micBlocked);
      else if (code === 'network') fatal(t().noInternet);
      else if (code === 'no-speech') onSilence();
      else if (code === 'language-not-supported') tryNextLanguage();
      else if (code === 'audio-capture') fallbackToButtons(t().noise);
      else if (code !== 'aborted') fallbackToButtons(t().noise);
    };
    rec.onend = function () { /* handled by result, error or the silence timer */ };

    try {
      rec.start();
      $('mic').classList.add('listening');
      $('mic').textContent = t().listening;
      $('message').textContent = t().ask;
      state.timer = setTimeout(onSilence, E.SILENCE_MS);
    } catch (e) {
      fallbackToButtons(t().noise);
    }
  }

  // ---------- events ----------
  function cycleLanguage() {
    var langs = ['gu', 'hi', 'en'];
    state.lang = langs[(langs.indexOf(state.lang) + 1) % langs.length];
    try { localStorage.setItem('wiseEarLang', state.lang); } catch (e) { /* storage is optional */ }
    applyLabels();
    $('message').textContent = t().ask;
  }

  function init() {
    try { var saved = localStorage.getItem('wiseEarLang'); if (saved && S[saved]) state.lang = saved; } catch (e) { /* ignore */ }
    applyLabels();
    $('message').textContent = t().ask;

    fetch('data/rules.json').then(function (r) { return r.json(); }).then(function (rules) {
      state.rules = rules;
    }).catch(function () { fatal(t().unsupported); });

    $('mic').addEventListener('click', function () {
      if ($('mic').classList.contains('listening')) { stopListening(); applyLabels(); return; }
      state.silenceCount = 0;
      startListening();
    });
    $('confirmYes').addEventListener('click', function () {
      hideRows();
      afterAnalysis(E.analyze(state.heard, state.rules));
    });
    $('confirmNo').addEventListener('click', function () { state.silenceCount = 0; startListening(); });
    ['tapOtp', 'tapMoney', 'tapLink'].forEach(function (id) {
      $(id).addEventListener('click', function () { hideRows(); showResult(E.fromTap($(id).dataset.kind)); });
    });
    $('qYes').addEventListener('click', function () { hideRows(); onAnswer(true); });
    $('qNo').addEventListener('click', function () { hideRows(); onAnswer(false); });
    $('langBtn').addEventListener('click', cycleLanguage);
    $('repeatBtn').addEventListener('click', function () { if (state.lastSpoken) speak(state.lastSpoken); });
    window.addEventListener('offline', function () { fatal(t().noInternet); });
  }

  init();
})();
 
