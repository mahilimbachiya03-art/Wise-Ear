// Wise Ear rule engine. Pure functions, no browser needed, so it can be tested with node.
// Works as a normal <script> in the browser (window.WiseEngine) and as a CommonJS module in node.
(function (root) {
  'use strict';

  var LANG_CODES = { gu: 'gu-IN', hi: 'hi-IN', en: 'en-IN' };
  var LANG_ORDER = ['gu', 'hi', 'en'];
  var SILENCE_MS = 6000;
  var MAX_SILENCE_RETRIES = 2;
  var LOW_CONFIDENCE = 0.4;

  // lower case, remove punctuation (keeps letters of every language), squeeze spaces
  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[.,!?;:"'()\[\]{}\-_\/\\|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasAny(text, list) {
    var spaceless = text.replace(/ /g, '');
    for (var i = 0; i < list.length; i++) {
      var k = normalize(list[i]);
      if (!k) continue;
      if (text.indexOf(k) !== -1) return true;
      // speech engines often split words ("o t p"), so also compare without spaces
      var ks = k.replace(/ /g, '');
      if (ks.length >= 3 && spaceless.indexOf(ks) !== -1) return true;
    }
    return false;
  }

  function wordCount(text) {
    return text ? text.split(' ').length : 0;
  }

  // Step 7 of the design: family member hurt / kidnapped, or a threat about family
  function detectDanger(text, rules) {
    var d = rules.danger;
    if (hasAny(text, d.kidnap)) return true;
    return hasAny(text, d.harm) && hasAny(text, d.family);
  }

  // Returns { level, matched, danger, heard }
  // level: 'high' | 'medium' | 'low' | 'unclear'
  function analyze(rawText, rules) {
    var text = normalize(rawText);
    var matched = [];
    var topLevel = null;
    rules.categories.forEach(function (c) {
      if (hasAny(text, c.keywords)) {
        matched.push(c.id);
        if (c.level === 'high') topLevel = 'high';
        else if (!topLevel) topLevel = 'medium';
      }
    });
    var danger = detectDanger(text, rules);
    var level;
    if (danger) level = 'high';
    else if (topLevel) level = topLevel;
    else if (hasAny(text, rules.safe)) level = 'low';
    else level = 'unclear';
    if (wordCount(text) < 2 && !matched.length && !danger) level = 'unclear';
    return { level: level, matched: matched, danger: danger, heard: text };
  }

  // Panic buttons used when the microphone cannot be used
  function fromTap(kind) {
    var ok = { otp: 1, money: 1, link: 1 };
    if (!ok[kind]) return { level: 'unclear', matched: [], danger: false, heard: '' };
    return { level: 'high', matched: [kind], danger: false, heard: kind };
  }

  function parseYesNo(rawText, yesWords, noWords) {
    var t = normalize(rawText);
    if (hasAny(t, noWords)) return 'no';
    if (hasAny(t, yesWords)) return 'yes';
    return null;
  }

  // Follow-up questions for 'medium' and 'unclear' results.
  // answers: array of booleans (true = yes). Any yes raises the risk; all no never gives green.
  function applyAnswers(result, answers) {
    var out = { level: result.level, matched: result.matched.slice(), danger: result.danger, heard: result.heard };
    var yes = answers.some(function (a) { return a === true; });
    if (yes) { out.level = 'high'; return out; }
    if (answers.length && out.level === 'unclear') out.level = 'medium';
    return out;
  }

  // Silence handling: after 6 s of nothing retry, after 2 retries show the tap buttons.
  function silencePlan(silenceCount) {
    return silenceCount <= MAX_SILENCE_RETRIES ? 'retry' : 'fallback';
  }

  // Noise handling: a low confidence result means we should not trust it.
  function isNoisy(confidence) {
    return typeof confidence === 'number' && confidence > 0 && confidence < LOW_CONFIDENCE;
  }

  // gu-IN -> hi-IN -> en-IN, starting from the language the person picked
  function languageOrder(first) {
    var rest = LANG_ORDER.filter(function (l) { return l !== first; });
    return [first].concat(rest);
  }

  function nextLanguage(order, current) {
    var i = order.indexOf(current);
    return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
  }

  var api = {
    LANG_CODES: LANG_CODES, SILENCE_MS: SILENCE_MS, MAX_SILENCE_RETRIES: MAX_SILENCE_RETRIES,
    normalize: normalize, analyze: analyze, fromTap: fromTap, parseYesNo: parseYesNo,
    applyAnswers: applyAnswers, silencePlan: silencePlan, isNoisy: isNoisy,
    languageOrder: languageOrder, nextLanguage: nextLanguage, detectDanger: detectDanger
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WiseEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
            
