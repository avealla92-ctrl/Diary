import { Language } from '../types/diary';

export type KarmaBlockId = 'mood' | 'tasks' | 'habits' | 'gratitudes' | 'dayComplete';

export interface KarmaInsight {
  blockTitle: string;
  concept: string;
  source: string;
  phrase: string;
}

export const KARMA_INSIGHTS: Record<Language, Record<KarmaBlockId, KarmaInsight[]>> = {
  ru: {
    mood: [
      {
        blockTitle: 'Настроение дня отмечено',
        concept: 'Манах-прасадах',
        source: 'Бхагавад-гита, 17.16',
        phrase:
          'Замечая своё внутреннее состояние без осуждения, вы развиваете ясность ума (манах-прасадах) — именно из спокойного ума рождаются решения с чистой кармой.',
      },
      {
        blockTitle: 'Настроение дня отмечено',
        concept: 'Брахмастхана',
        source: 'Васту-шастра · Центр пространства',
        phrase:
          'Как пустой и тихий центр дома (брахмастхана) удерживает баланс всех направлений, так честное осознание чувств выравнивает внутреннюю энергию дня.',
      },
      {
        blockTitle: 'Настроение дня отмечено',
        concept: 'Саттва',
        source: 'Веды · Гуна гармонии',
        phrase:
          'Наблюдение за эмоциями переводит реактивность в саттву — спокойное присутствие, в котором старые кармические импульсы теряют власть.',
      },
    ],
    tasks: [
      {
        blockTitle: 'Все задачи дня выполнены',
        concept: 'Нишкама-карма',
        source: 'Бхагавад-гита · Карма-йога',
        phrase:
          'Доводя намеченные дела до конца без суеты и тревоги о результате, вы практикуете нишкама-карму: это очищает сознание (читта-шуддхи) и ослабляет груз прошлых привычек.',
      },
      {
        blockTitle: 'Все задачи дня выполнены',
        concept: 'Стихия огня · Агнея',
        source: 'Васту-шастра · Юго-Восток',
        phrase:
          'Каждое завершённое дело гармонизирует юго-восточный сектор огня (агнея): незакрытые задачи рассеивают прану, а выполненные возвращают силу и ясность.',
      },
      {
        blockTitle: 'Все задачи дня выполнены',
        concept: 'Шауча',
        source: 'Йога-сутры Патанджали · Ниямы',
        phrase:
          'Завершённость в делах — это тонкая чистота (шауча). Освобождая разум от долгов и «хвостов», вы открываете место более светлым событиям завтрашнего дня.',
      },
    ],
    habits: [
      {
        blockTitle: 'Привычки дня соблюдены',
        concept: 'Тапас',
        source: 'Йога-сутры Патанджали · Внутренний огонь',
        phrase:
          'Мягкая ежедневная дисциплина (тапас) бережно переплавляет старые реакции в новую, устойчивую карму — шаг за шагом меняя саму траекторию судьбы.',
      },
      {
        blockTitle: 'Привычки дня соблюдены',
        concept: 'Вак-тапас и мауна',
        source: 'Бхагавад-гита, 17.15–16',
        phrase:
          'Сдержанность в словах и верность личному обету (санкальпа) берегут тонкую энергию и защищают душевный покой — в Ведах это одна из высших форм очищения кармы.',
      },
      {
        blockTitle: 'Привычки дня соблюдены',
        concept: 'Санкальпа',
        source: 'Ведическая традиция',
        phrase:
          'Когда вы выполняете обещание, данное себе, усиливается сила намерения (санкальпа). В Васту это сравнимо с крепким фундаментом — на нём легко держится вся жизнь.',
      },
    ],
    gratitudes: [
      {
        blockTitle: 'Пять благодарностей записаны',
        concept: 'Сантоша и критаджнята',
        source: 'Йога-сутры · Бхагавад-гита',
        phrase:
          'Благодарность (критаджнята) и довольство настоящим (сантоша) мгновенно переводят ум из дефицита в изобилие — в Ведах именно это притягивает благоприятные обстоятельства.',
      },
      {
        blockTitle: 'Пять благодарностей записаны',
        concept: 'Ишанья · Поток света',
        source: 'Васту-шастра · Северо-Восток',
        phrase:
          'В Васту северо-восток (Ишанья) отвечает за ясность и благословение. Искренняя благодарность очищает этот канал в сознании, и прана начинает течь свободнее.',
      },
      {
        blockTitle: 'Пять благодарностей записаны',
        concept: 'Гармония рина',
        source: 'Веды · Закон равновесия',
        phrase:
          'Замечая хорошее в людях и простых моментах, вы мягко уравновешиваете закон обмена (рина) и умножаете добрую карму, не требуя ничего взамен.',
      },
    ],
    dayComplete: [
      {
        blockTitle: 'День полностью завершён',
        concept: 'Диначарья · Полный круг',
        source: 'Веды и Аюрведа',
        phrase:
          'Вы закрыли все четыре опоры дня: осознание чувств, действие, верность привычке и благодарность. Такой ритм (диначарья) выравнивает карму в чистую саттву.',
      },
      {
        blockTitle: 'День полностью завершён',
        concept: 'Пурна · Целостность',
        source: 'Васту-шастра · Баланс сторон',
        phrase:
          'Как гармоничный дом открыт утреннему свету востока и тишине запада, так ваш завершённый день держит внутренний баланс — отпустите остальное с лёгким сердцем.',
      },
    ],
  },
  en: {
    mood: [
      {
        blockTitle: 'Daily mood logged',
        concept: 'Manah-prasadah',
        source: 'Bhagavad Gita, 17.16',
        phrase:
          'Noticing your inner state without judgment cultivates serenity of mind (manah-prasadah) — calm awareness is the ground from which clear karma grows.',
      },
      {
        blockTitle: 'Daily mood logged',
        concept: 'Brahmasthana',
        source: 'Vastu Shastra · Center of space',
        phrase:
          'Just as a quiet, open center of the home (brahmasthana) balances every direction, honest awareness of your feelings steadies the energy of your day.',
      },
      {
        blockTitle: 'Daily mood logged',
        concept: 'Sattva',
        source: 'Vedas · Quality of harmony',
        phrase:
          'Witnessing emotion shifts reactivity into sattva — calm presence where old habitual impulses quietly loosen their grip.',
      },
    ],
    tasks: [
      {
        blockTitle: 'All daily tasks completed',
        concept: 'Nishkama karma',
        source: 'Bhagavad Gita · Karma Yoga',
        phrase:
          'Completing what you planned without frantic attachment practices nishkama karma: it clarifies the mind (chitta-shuddhi) and lightens lingering patterns.',
      },
      {
        blockTitle: 'All daily tasks completed',
        concept: 'Agneya · Fire element',
        source: 'Vastu Shastra · South-East',
        phrase:
          'Each finished task harmonizes the south-east fire zone (agneya): open loops scatter prana, while closure restores strength and focus.',
      },
      {
        blockTitle: 'All daily tasks completed',
        concept: 'Shaucha',
        source: 'Yoga Sutras · Niyamas',
        phrase:
          'Follow-through is subtle cleanliness (shaucha). Clearing unfinished threads frees your mind to welcome calmer events tomorrow.',
      },
    ],
    habits: [
      {
        blockTitle: 'Daily habits held steady',
        concept: 'Tapas',
        source: 'Yoga Sutras · Inner discipline',
        phrase:
          'Gentle daily discipline (tapas) refines old reflexes into steadier karma — patiently reshaping the direction of your days.',
      },
      {
        blockTitle: 'Daily habits held steady',
        concept: 'Vak-tapas & Mauna',
        source: 'Bhagavad Gita, 17.15–16',
        phrase:
          'Measured speech and honoring a personal vow (sankalpa) protect subtle energy and inner peace — honored in the Vedas as deep karmic clarity.',
      },
      {
        blockTitle: 'Daily habits held steady',
        concept: 'Sankalpa',
        source: 'Vedic tradition',
        phrase:
          'Keeping a promise to yourself strengthens intention (sankalpa). In Vastu, it mirrors a solid foundation that effortlessly supports the whole home.',
      },
    ],
    gratitudes: [
      {
        blockTitle: 'Five gratitudes written',
        concept: 'Santosha & Kritajnata',
        source: 'Yoga Sutras · Bhagavad Gita',
        phrase:
          'Gratitude (kritajnata) and contentment (santosha) immediately shift the mind from scarcity to abundance — inviting steadier, brighter circumstances.',
      },
      {
        blockTitle: 'Five gratitudes written',
        concept: 'Ishanya · Flow of light',
        source: 'Vastu Shastra · North-East',
        phrase:
          'In Vastu, the north-east (Ishanya) governs clarity and grace. Sincere gratitude clears this inner channel so prana flows more freely.',
      },
      {
        blockTitle: 'Five gratitudes written',
        concept: 'Harmony of Rina',
        source: 'Vedas · Law of balance',
        phrase:
          'Appreciating people and quiet moments gently balances the law of exchange (rina), cultivating goodwill without expecting anything in return.',
      },
    ],
    dayComplete: [
      {
        blockTitle: 'Day fully complete',
        concept: 'Dinacharya · Full circle',
        source: 'Vedas & Ayurveda',
        phrase:
          'You closed all four pillars of the day: awareness of mood, action, steady habits, and gratitude. This rhythm (dinacharya) aligns karma toward pure sattva.',
      },
      {
        blockTitle: 'Day fully complete',
        concept: 'Purna · Wholeness',
        source: 'Vastu Shastra · Balance of directions',
        phrase:
          'Like a balanced home open to morning light in the east and stillness in the west, your completed day holds equilibrium — release the rest lightly.',
      },
    ],
  },
};

export function pickKarmaInsight(
  blockId: KarmaBlockId,
  lang: Language,
  avoidIndex?: number
): {
  insight: KarmaInsight;
  index: number;
} {
  const list = KARMA_INSIGHTS[lang][blockId];
  if (list.length === 1) return { insight: list[0], index: 0 };
  if (avoidIndex !== undefined) {
    const nextIndex = (avoidIndex + 1) % list.length;
    return { insight: list[nextIndex], index: nextIndex };
  }
  const index = Math.floor(Math.random() * list.length);
  return { insight: list[index], index };
}
