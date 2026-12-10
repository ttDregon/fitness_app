// Короткие реплики персонажа на тап. Собираются на телефоне из уже загруженных данных,
// поэтому отвечает он сразу и не тратит дневной лимит ИИ.
import { plural } from './date';

export interface BuddyFacts {
  name: string;
  hour: number;
  water: number;          // л за сегодня
  calories: number;       // съедено сегодня
  calorieNorm: number;    // 0 — норма не рассчитана
  weekWorkouts: number;
  weekStreak: number;
}

export const isBuddyAsleep = (hour: number) => hour >= 23 || hour < 6;

export function buddyPhrases(f: BuddyFacts): string[] {
  const hello = isBuddyAsleep(f.hour) ? 'Мм… Пудик спит. И тебе пора.'
    : f.hour < 12 ? `Доброе утро, ${f.name}!`
    : f.hour < 18 ? `Привет, ${f.name}! Я Пудик.`
    : `Добрый вечер, ${f.name}!`;
  const out = [hello];

  out.push(f.water <= 0 ? 'Сегодня ещё ни капли воды. Налей стаканчик, а?'
    : f.water < 1.5 ? `Выпито ${f.water.toFixed(1)} л. Ещё стаканчик не помешает.`
    : `${f.water.toFixed(1)} л воды — отлично идёшь!`);

  if (f.calories <= 0) out.push('Что сегодня в тарелке? Напиши мне — я запишу.');
  else if (f.calorieNorm > 0) {
    const left = f.calorieNorm - f.calories;
    out.push(left > 0 ? `До нормы ещё ${left} ккал.` : 'Норма калорий на сегодня уже закрыта.');
  }

  out.push(f.weekWorkouts > 0
    ? `${f.weekWorkouts} ${plural(f.weekWorkouts, ['тренировка', 'тренировки', 'тренировок'])} за неделю. Горжусь!`
    : 'На этой неделе мы ещё не тренировались. Начнём?');

  if (f.weekStreak > 1) out.push(`${f.weekStreak} ${plural(f.weekStreak, ['неделя', 'недели', 'недель'])} подряд без пропусков 🔥`);

  out.push('Щекотно! Лучше спроси меня что-нибудь.');
  return out;
}
