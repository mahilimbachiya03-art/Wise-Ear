// Run with: node tests/test.js   (no packages needed)
const fs = require('fs');
const path = require('path');
const E = require('../app/js/engine.js');
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/rules.json'), 'utf8'));

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name + (extra ? '  -> ' + JSON.stringify(extra) : '')); }
}

// 1. OTP request (English, Gujarati, Hindi)
let r = E.analyze('Sir please tell me the OTP that came on your phone', rules);
check('1a OTP request English = high', r.level === 'high' && r.matched.includes('otp'), r);
r = E.analyze('તમારો ઓટીપી કહો', rules);
check('1b OTP request Gujarati = high', r.level === 'high', r);
r = E.analyze('आपका ओटीपी बताइए', rules);
check('1c OTP request Hindi = high', r.level === 'high', r);

// 2. Fake police threat
r = E.analyze('This is CBI. You will be arrested, there is a warrant in your name', rules);
check('2a fake police English = high', r.level === 'high' && r.matched.includes('police'), r);
r = E.analyze('પોલીસ તમને અરેસ્ટ કરશે', rules);
check('2b fake police Gujarati = high', r.level === 'high', r);

// 3. Prize message
r = E.analyze('Congratulations you have won a lottery of 25 lakh', rules);
check('3 prize = high', r.level === 'high' && r.matched.includes('prize'), r);

// 4. Suspicious KYC link
r = E.analyze('Your KYC update is pending, click here link or your account blocked', rules);
check('4 KYC link = high', r.level === 'high' && r.matched.includes('kyc') && r.matched.includes('link'), r);

// 5. Noisy speech: low confidence must not be trusted, goes to tap buttons
check('5a low confidence = noisy', E.isNoisy(0.2) === true);
check('5b good confidence = not noisy', E.isNoisy(0.9) === false);
r = E.fromTap('otp');
check('5c tap OTP button = high', r.level === 'high' && r.matched[0] === 'otp', r);
check('5d tap Money button = high', E.fromTap('money').level === 'high');
check('5e tap Link button = high', E.fromTap('link').level === 'high');

// 6. Six seconds of silence: retry twice, then fallback
check('6a silence timer is 6 seconds', E.SILENCE_MS === 6000);
check('6b first silence = retry', E.silencePlan(1) === 'retry');
check('6c second silence = retry', E.silencePlan(2) === 'retry');
check('6d third silence = fallback to buttons', E.silencePlan(3) === 'fallback');

// 7. Hindi-only user: language order starts with Hindi, Hindi keywords work
check('7a order for Hindi user', JSON.stringify(E.languageOrder('hi')) === JSON.stringify(['hi', 'gu', 'en']));
r = E.analyze('आपका बैंक खाता बंद हो जाएगा अभी पैसे भेजिए', rules);
check('7b Hindi bank/money = high', r.level === 'high', r);

// 8. Gujarati-English mix
r = E.analyze('તમારું KYC અપડેટ કરો અને OTP આપો', rules);
check('8 Gujarati+English mix = high', r.level === 'high' && r.matched.includes('kyc') && r.matched.includes('otp'), r);
r = E.analyze('ઓ ટી પી આપો', rules);
check('8b split letters o-t-p still caught', r.level === 'high', r);

// 9. Unclear situation: never green, never "definitely"
r = E.analyze('hello how are you', rules);
check('9a unclear text = unclear', r.level === 'unclear', r);
r = E.analyze('hmm', rules);
check('9b one word = unclear', r.level === 'unclear', r);
let r2 = E.applyAnswers(r, [false, false]);
check('9c unclear + two NO answers = medium (never green)', r2.level === 'medium', r2);
r2 = E.applyAnswers(r, [false, true]);
check('9d unclear + a YES answer = high', r2.level === 'high', r2);

// 10. Family member asking for money
r = E.analyze('Hello I am your grandson, new number, I need money urgent', rules);
check('10 family asking money = medium or high', r.level !== 'unclear' && r.level !== 'low' && r.matched.includes('family'), r);

// 11. Caller says a family member is in danger
r = E.analyze('Your son has had an accident, he is in hospital', rules);
check('11a accident + family = danger', r.danger === true && r.level === 'high', r);
r = E.analyze('We have kidnapped your daughter', rules);
check('11b kidnap = danger', r.danger === true, r);
r = E.analyze('તમારા દીકરાનો અકસ્માત થયો છે', rules);
check('11c Gujarati accident = danger', r.danger === true, r);
r = E.analyze('I went to the bank myself today, i know this number', rules);
check('11d safe-looking text with bank only = not danger', r.danger === false);

// extras
check('yes/no parser English', E.parseYesNo('yes', ['yes'], ['no']) === 'yes');
check('yes/no parser Gujarati no', E.parseYesNo('ના', ['હા'], ['ના']) === 'no');
check('next language chain', E.nextLanguage(['gu', 'hi', 'en'], 'gu') === 'hi' && E.nextLanguage(['gu', 'hi', 'en'], 'en') === null);

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
