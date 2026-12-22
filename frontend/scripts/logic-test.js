// Тест чистой логики приложения (без React Native и без сети): статистика и рекорды журнала,
// «снимок» данных для ИИ-компаньона, склонения, перевод ошибок входа.
// Транспилирует нужные .ts-файлы во временную папку и проверяет их на тестовых данных.
//
//   npm test                      — прогнать проверки (код возврата 0 = всё прошло)
//   node scripts/logic-test.js --print   — ещё и показать, какой текст получает ИИ
const fs = require('fs');
const os = require('os');
const path = require('path');
const front = path.resolve(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'striva-logic-'));
const ts = require(path.join(front, 'node_modules', 'typescript'));

const files = ['src/utils/layout.ts', 'src/utils/training.ts', 'src/utils/date.ts', 'src/utils/stats.ts', 'src/utils/companion.ts', 'src/data/exercises.ts', 'src/utils/authErrors.ts', 'src/utils/workout.ts', 'src/utils/premium.ts', 'src/utils/chatSync.ts'];
for (const f of files) {
  const src = fs.readFileSync(path.join(front, f), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const dest = path.join(out, f.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, js);
}
const date = require(path.join(out, 'src/utils/date.js'));
const stats = require(path.join(out, 'src/utils/stats.js'));
const comp = require(path.join(out, 'src/utils/companion.js'));
const auth = require(path.join(out, 'src/utils/authErrors.js'));
const prem = require(path.join(out, 'src/utils/premium.js'));
const cs = require(path.join(out, 'src/utils/chatSync.js'));

let ok = true;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); ok = ok && cond; };

const training = require(path.join(out, 'src/utils/training.js'));

// --- Подстройка под экран и системный шрифт ---
const layout = require(path.join(out, 'src/utils/layout.js'));
check('screen: usual phones unchanged', [412, 393, 400, 430, 599].every(w => layout.deviceTextScale(w, 900) === 1));
check('screen: narrow phones shrink text', layout.deviceTextScale(360, 780) === 0.9 && layout.deviceTextScale(320, 640) === 0.84 && layout.deviceTextScale(280, 600) === 0.84);
check('screen: tablet slightly larger', layout.deviceTextScale(800, 1280) === 1.1 && layout.deviceTextScale(1280, 800) === 1.1);
check('screen: bad size → no scaling', layout.deviceTextScale(0, 0) === 1 && layout.deviceTextScale(NaN, 800) === 1);
check('font: titles shrink fully, captions gently', layout.scaleFont(32, 0.9) === 29 && layout.scaleFont(12, 0.9) === 11.5 && layout.scaleFont(14, 1) === 14);
check('font: never below 10 (or original if smaller)', layout.scaleFont(11, 0.84) >= 10 && layout.scaleFont(9, 0.84) === 9);
// Системный размер шрифта отключают только обёртки из components/AppText. Text/TextInput прямо из
// 'react-native' снова начнут его учитывать — и интерфейс разъедется на маленьких экранах.
const srcFiles = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
  const f = path.join(d, e.name);
  if (e.isDirectory()) walk(f); else if (/\.tsx?$/.test(e.name)) srcFiles.push(f);
});
walk(path.join(front, 'src'));
srcFiles.push(path.join(front, 'App.tsx'));
const rawText = srcFiles.filter(f => !f.endsWith('AppText.tsx')).filter(f => {
  const code = fs.readFileSync(f, 'utf8');
  const imports = [...code.matchAll(/import\s*\{([^}]*)\}\s*from\s*'react-native'/g)].map(m => m[1]);
  return imports.some(list => list.split(',').map(x => x.trim().split(/\s+as\s+/)[0]).some(n => n === 'Text' || n === 'TextInput'))
    || /Animated\.Text\b|createAnimatedComponent\(\s*Text/.test(code);
});
check('Text/TextInput only from components/AppText', rawText.length === 0, rawText.map(f => path.relative(front, f)).join(', '));
check('level: unknown → auto', training.levelInfo(null).id === 'auto' && training.levelInfo('xxx').id === 'auto');
check('level: auto adds nothing to AI context', training.levelPrompt('auto') === '');
check('level: chosen level reaches AI', ['beginner', 'intermediate', 'advanced'].every(id => training.levelPrompt(id).startsWith('Уровень подготовки')));

check('set ok', [['8', ''], ['8', '0'], ['12', '52.5'], ['60', '52.']].every(([r, w]) => training.setProblem(r, w) === null));
check('set typos caught', [['', '50'], ['0', '50'], ['4.5', '50'], ['8', '2..5'], ['8', '.'], ['8', '5000']].every(([r, w]) => !!training.setProblem(r, w)));

const today = date.getCurrentDateString();
const d = n => date.addDaysStr(today, n);
const S = (exercise, weight, reps) => ({ exercise, weight, reps });
const map = new Map([
  [d(-15), [S('Жим штанги лёжа', 70, 8), S('Жим штанги лёжа', 70, 8)]],
  [d(-8), [S('Присед со штангой', 90, 5), S('присед со штангой', 100, 3)]],
  [d(-3), [S('Жим штанги лёжа', 75, 6), S('Жим штанги лёжа', '80', '3'), S('Подтягивания', 0, 12)]],
  [d(-1), [S('Тяга верхнего блока', 50, 10)]],
  [today, [S('Жим штанги лёжа', 60, 10)]],
]);
const keys = [...map.keys()].sort();
const groups = { keys, map };

const st = stats.computeExerciseStats(groups);
const bench = st[stats.exerciseKey('Жим штанги лёжа')];
check('bench best weight 80x3', bench.bestWeight === 80 && bench.bestWeightReps === 3, JSON.stringify(bench).slice(0, 120));
check('bench last = before today', bench.lastDate === d(-3) && bench.lastSets.length === 2, bench.lastDate);
check('bench days 3', bench.days === 3);
check('case-insensitive merge', st[stats.exerciseKey('ПРИСЕД со штангой')].sets === 2);
check('1RM epley (75x6 → 90)', Math.abs(bench.best1RM - 90) < 0.01, String(bench.best1RM));
const pull = st[stats.exerciseKey('Подтягивания')];
check('bodyweight maxReps', pull.maxReps === 12 && pull.bestWeight === 0);
const onlyToday = stats.computeExerciseStats({ keys: [today], map: new Map([[today, [S('Бег', 0, 1)]]]) });
check('lastDate falls back to today', onlyToday[stats.exerciseKey('Бег')].lastDate === today);

const sum = stats.computeWorkoutSummary(groups);
check('total workouts 5', sum.totalWorkouts === 5);
check('weeks bucket 8', sum.weeks.length === 8);
check('week counts sum ≤ total', sum.weeks.reduce((a, w) => a + w.workouts, 0) <= 5);
check('streak ≥ 1', sum.weekStreak >= 1, String(sum.weekStreak));
check('volume', sum.totalVolume === 70 * 8 * 2 + 90 * 5 + 100 * 3 + 75 * 6 + 80 * 3 + 50 * 10 + 60 * 10, String(sum.totalVolume));
const empty = stats.computeWorkoutSummary({ keys: [], map: new Map() });
check('empty summary', empty.totalWorkouts === 0 && empty.weekStreak === 0 && empty.lastWorkoutDate === null);
check('formatVolume', stats.formatVolume(12345) === '12,3 т' && stats.formatVolume(850) === '850 кг', stats.formatVolume(12345));

check('plural', date.plural(1, ['день', 'дня', 'дней']) === 'день' && date.plural(3, ['день', 'дня', 'дней']) === 'дня' && date.plural(11, ['день', 'дня', 'дней']) === 'дней' && date.plural(22, ['день', 'дня', 'дней']) === 'дня');
check('muscle group library', comp.muscleGroupOf('Жим штанги лёжа') === 'Грудь');
check('muscle group keyword', comp.muscleGroupOf('жим лёжа узким хватом') === 'Грудь' && comp.muscleGroupOf('Выпады с гантелями') === 'Ноги', comp.muscleGroupOf('жим лёжа узким хватом'));

const ctx = comp.buildCompanionContext({
  name: 'Тест', role: 'client', goal: 'lose', currentWeight: 82, startWeight: 86, targetWeight: 75,
  weightLogs: [{ weight: 84, created_at: new Date(Date.now() - 20 * 864e5).toISOString() }, { weight: 82, created_at: new Date().toISOString() }],
  dailyCalorieNorm: 2200, maintenanceCalories: 2700, dailyMacros: { protein: 160, fat: 60, carb: 240 },
  consumedCalories: 900, consumedMacros: { protein: 70, fat: 30, carb: 90 },
  selfMeals: [{ id: '1', user_id: 'u', date: today, name: 'овсянка', meal_type: 'breakfast', calories: 350, protein: 12, fat: 6, carbs: 60, source: 'self' }],
  assignedMeals: [], waterLiters: 1.2, dayGroups: groups, exerciseStats: st, summary: sum,
  trainerPlanToday: [{ exercise: 'Становая тяга', weight: 100, reps: 5, completed: true }, { exercise: 'Становая тяга', weight: 100, reps: 5 }],
  upcomingSessions: [{ id: 's', group_id: 'g', client_id: 'u', trainer_id: 't', session_date: d(2), session_time: '18:00', group_name: 'Power' }],
  builderBlocks: [{ id: 'b', exercise: 'Выпады', source: 'manual', sets: [{ id: 'x', reps: '10', weight: '20', completed: true }] }],
});
check('ctx has groups-last-trained', /Ноги — 8 дней назад/.test(ctx) && /Спина — вчера/.test(ctx), '');
check('ctx has recent days', ctx.includes(`${d(-3)} (3 дня назад)`));
check('ctx has PR', ctx.includes('Жим штанги лёжа 80 кг × 3'));
check('ctx has nutrition left', ctx.includes('осталось 1300'));
check('ctx has trainer plan', ctx.includes('ПЛАН ОТ ТРЕНЕРА НА СЕГОДНЯ: Становая тяга — выполнено 1 из 2'));
check('ctx has builder', ctx.includes('Выпады (1 подх., выполнено 1)'));
check('ctx has weight dynamics', ctx.includes('за 30 дней -2.0 кг') && !ctx.includes('за 7 дней'));
check('ctx merges exercise case', ctx.includes('Присед со штангой: 90 кг × 5, 100 кг × 3'));
check('ctx size', ctx.length < 8500, String(ctx.length));
const emptyCtx = comp.buildCompanionContext({
  name: 'X', role: null, goal: 'maintain', currentWeight: 0, startWeight: null, targetWeight: null, weightLogs: [],
  dailyCalorieNorm: 0, maintenanceCalories: 0, dailyMacros: { protein: 0, fat: 0, carb: 0 }, consumedCalories: 0, consumedMacros: { protein: 0, fat: 0, carb: 0 },
  selfMeals: [], assignedMeals: [], waterLiters: 0, dayGroups: { keys: [], map: new Map() }, exerciseStats: {}, summary: empty,
  trainerPlanToday: null, upcomingSessions: [], builderBlocks: [],
});
check('empty ctx says journal empty', emptyCtx.includes('Журнал пуст'));
check('level in companion context', !emptyCtx.includes('Уровень подготовки') && comp.buildCompanionContext({ name: 'X', role: null, goal: 'maintain', currentWeight: 0, startWeight: null, targetWeight: null, weightLogs: [], dailyCalorieNorm: 0, maintenanceCalories: 0, dailyMacros: { protein: 0, fat: 0, carb: 0 }, consumedCalories: 0, consumedMacros: { protein: 0, fat: 0, carb: 0 }, selfMeals: [], assignedMeals: [], waterLiters: 0, dayGroups: { keys: [], map: new Map() }, exerciseStats: {}, summary: empty, trainerPlanToday: null, upcomingSessions: [], builderBlocks: [], trainingLevel: 'advanced' }).includes('Уровень подготовки (выбран пользователем): Профи'));

check('auth error translate', auth.translateAuthError({ message: 'Invalid login credentials' }) === 'Неверный email или пароль.');
check('auth unknown passthrough', auth.translateAuthError({ message: 'weird thing' }) === 'weird thing');
check('email validation', auth.isValidEmail(' a@b.co ') && !auth.isValidEmail('a@b') && !auth.isValidEmail('ab.com'));

// --- Премиум: тарифы из Google Play → карточки на экране оформления ---
const phase = (period, micros, fmt, mode = 1, cycles = 0) => ({ billingPeriod: period, priceAmountMicros: String(micros), formattedPrice: fmt, priceCurrencyCode: 'UAH', recurrenceMode: mode, billingCycleCount: cycles });
const offer = (plan, token, phases) => ({ basePlanIdAndroid: plan, offerTokenAndroid: token, pricingPhasesAndroid: { pricingPhaseList: phases } });
const PLANS = [{ id: 'monthly', label: '1 месяц', months: 1 }, { id: 'quarterly', label: '3 месяца', months: 3 }, { id: 'yearly', label: '12 месяцев', months: 12 }];
const fmt = (m, c) => `${Math.round(m / 1e6)} ${c}`;
const storeOffers = [
  offer('yearly', 'tok-y-trial', [phase('P7D', 0, 'Бесплатно', 3, 1), phase('P1Y', 1990e6, '1 990 ₴')]),
  offer('monthly', 'tok-m', [phase('P1M', 299e6, '299 ₴')]),
  offer('yearly', 'tok-y', [phase('P1Y', 1990e6, '1 990 ₴')]),
  offer('quarterly', 'tok-q', [phase('P3M', 749e6, '749 ₴')]),
  offer('weekly', 'tok-w', [phase('P1W', 99e6, '99 ₴')]),   // не наш план — игнорируется
  { basePlanIdAndroid: 'monthly', offerTokenAndroid: null }, // битое предложение — игнорируется
];
const cards = prem.buildPlanOffers(storeOffers, PLANS, fmt);
check('plans in config order', cards.map(c => c.planId).join() === 'monthly,quarterly,yearly', cards.map(c => c.planId).join());
const yr = cards.find(c => c.planId === 'yearly');
check('trial offer preferred', yr.offerToken === 'tok-y-trial' && yr.trialDays === 7, JSON.stringify(yr));
check('regular price, not trial', yr.price === '1 990 ₴' && yr.priceMicros === 1990e6);
check('per month for year', yr.perMonth === '166 UAH', String(yr.perMonth));
check('savings yearly 45%', yr.savingsPct === 45, String(yr.savingsPct));
const q = cards.find(c => c.planId === 'quarterly');
check('savings quarterly 16%', q.savingsPct === 16 && q.perMonth === '250 UAH', JSON.stringify(q));
check('monthly has no per-month/savings', cards[0].perMonth === null && cards[0].savingsPct === 0);
check('missing base plan skipped', prem.buildPlanOffers([offer('monthly', 't', [phase('P1M', 299e6, '299 ₴')])], PLANS, fmt).length === 1);
check('no offers → empty', prem.buildPlanOffers(null, PLANS).length === 0 && prem.buildPlanOffers([], PLANS).length === 0);
check('tiny saving hidden', prem.buildPlanOffers([offer('monthly', 'a', [phase('P1M', 100e6, '100')]), offer('quarterly', 'b', [phase('P3M', 295e6, '295')])], PLANS, fmt)[1].savingsPct === 0);
check('period days', prem.periodDays('P7D') === 7 && prem.periodDays('P1W') === 7 && prem.periodDays('P1M') === 30 && prem.periodDays('P1Y') === 365 && prem.periodDays('x') === 0);
check('premium active', prem.isPremiumActive(new Date(Date.now() + 60000).toISOString()) && !prem.isPremiumActive(new Date(Date.now() - 1000).toISOString()) && !prem.isPremiumActive(null) && !prem.isPremiumActive('garbage'));
check('premium date ru', prem.formatPremiumDate('2026-12-15T10:00:00Z') === '15 декабря 2026' && prem.formatPremiumDate(null) === '');
check('default money format', /1\s?990/.test(prem.defaultMoneyFormat(1990e6, 'UAH')), prem.defaultMoneyFormat(1990e6, 'UAH'));

// --- синхронизация истории ИИ-чата между устройствами (utils/chatSync.ts) ---
const M = (id, text, sender = 'user') => ({ id, text, sender });
const chat = (id, updatedAt, msgs) => ({ id, title: 't' + id, messages: msgs || [M(id + 'm', 'hi')], updatedAt });
const row = (c, deleted = false) => ({ id: c.id, title: c.title, messages: c.messages, updated_at: String(c.updatedAt), deleted });
const meta = r => ({ id: r.id, updated_at: r.updated_at, deleted: r.deleted });
// Новое устройство: локально пусто → всё с сервера, удалённые не показываем.
{
  const srv = [row(chat('1', 100)), row(chat('2', 300)), row(chat('3', 200), true)];
  const need = cs.chatIdsToFetch([], srv.map(meta));
  check('new device fetches live chats', need.join() === '1,2', need.join());
  const merged = cs.applyRemoteChats([], srv.map(meta), srv.filter(r => need.includes(r.id)));
  check('new device sees history, newest first', merged.map(c => c.id).join() === '2,1' && merged[0].updatedAt === 300, merged.map(c => c.id).join());
  check('remote messages kept', merged[1].messages.length === 1 && merged[1].messages[0].text === 'hi');
}
// Свежее локально — не скачиваем и не затираем; свежее на сервере — берём серверное.
{
  const local = [chat('1', 500, [M('a', 'local')]), chat('2', 100, [M('b', 'old')])];
  const srv = [row(chat('1', 400, [M('x', 'srv')])), row(chat('2', 200, [M('y', 'new'), M('z', 'more', 'ai')]))];
  const need = cs.chatIdsToFetch(local, srv.map(meta));
  check('fetch only newer remote', need.join() === '2', need.join());
  const merged = cs.applyRemoteChats(local, srv.map(meta), srv.filter(r => need.includes(r.id)));
  const byId = Object.fromEntries(merged.map(c => [c.id, c]));
  check('local newer wins', byId['1'].messages[0].text === 'local');
  check('remote newer wins', byId['2'].messages.length === 2 && byId['2'].updatedAt === 200);
  const synced = cs.syncedVersions(srv.map(meta));
  check('dirty = local newer only', cs.dirtyChats(merged, synced).map(c => c.id).join() === '1');
}
// Удаление: на другом устройстве (надгробие свежее) — убираем; локально ожидающее — не воскрешаем.
{
  const local = [chat('1', 100), chat('2', 100), chat('4', 50)];
  const srv = [row(chat('1', 150), true), row(chat('2', 100)), row(chat('5', 90))];
  const merged = cs.applyRemoteChats(local, srv.map(meta), [row(chat('5', 90))], ['5']);
  check('deleted elsewhere removed', !merged.some(c => c.id === '1'), merged.map(c => c.id).join());
  check('pending local delete not resurrected', !merged.some(c => c.id === '5'));
  check('local-only chat kept', merged.some(c => c.id === '4'));
  check('local-only chat is dirty', cs.dirtyChats(merged, cs.syncedVersions(srv.map(meta))).map(c => c.id).join() === '4');
  check('stale copy of deleted chat not dirty', cs.dirtyChats([chat('1', 100)], cs.syncedVersions(srv.map(meta))).length === 0);
  check('pending delete not fetched', cs.chatIdsToFetch([], srv.map(meta), ['5']).join() === '2');
}
// Мусор с сервера не роняет экран; отметка времени монотонная даже при отстающих часах.
{
  const bad = cs.rowToSession({ id: 7, title: '', messages: [{ id: 'ok', text: 'x', sender: 'ai' }, null, { text: 1 }], updated_at: 'nope', deleted: false });
  check('garbage messages filtered', bad.id === '7' && bad.messages.length === 1 && bad.updatedAt === 0 && bad.title);
  check('non-array messages → []', cs.rowToSession({ id: '8', title: 'x', messages: { a: 1 }, updated_at: 5, deleted: false }).messages.length === 0);
  check('stamp beats skewed clock', cs.nextChatStamp({ updatedAt: 5000 }, 1000) === 5001 && cs.nextChatStamp({ updatedAt: 5 }, 1000) === 1000 && cs.nextChatStamp(undefined, 7) === 7);
}

if (process.argv.includes('--print')) console.log('\n--- пример снимка для компаньона ---\n' + ctx);
fs.rmSync(out, { recursive: true, force: true });
console.log(ok ? '\nALL OK' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
