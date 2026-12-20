import { Language } from '../types/diary';

export type FeelingTone = 'calm' | 'positive' | 'heavy';

export type FeelingCategory =
  | 'anger'
  | 'fear'
  | 'sadness'
  | 'joy'
  | 'love'
  | 'calm'
  | 'specificFears';

export interface FeelingOption {
  id: string;
  category: FeelingCategory;
  tone: FeelingTone;
  en: string;
  ru: string;
}

export interface FeelingGroup {
  category: FeelingCategory;
  labelRu: string;
  labelEn: string;
  shortRu: string;
  shortEn: string;
  tone: FeelingTone;
  items: FeelingOption[];
}

function makeItem(
  id: string,
  category: FeelingCategory,
  tone: FeelingTone,
  en: string,
  ru: string
): FeelingOption {
  return { id, category, tone, en, ru };
}

export const FEELING_GROUPS: FeelingGroup[] = [
  {
    category: 'anger',
    labelRu: 'Гнев',
    labelEn: 'Anger',
    shortRu: 'Гнев',
    shortEn: 'Anger',
    tone: 'heavy',
    items: [
      // Table: Гнев
      makeItem('fury', 'anger', 'heavy', 'Fury', 'Бешенство'),
      makeItem('rage', 'anger', 'heavy', 'Rage', 'Ярость'),
      makeItem('hatred', 'anger', 'heavy', 'Hatred', 'Ненависть'),
      makeItem('hysteria', 'anger', 'heavy', 'Hysteria', 'Истерия'),
      makeItem('anger', 'anger', 'heavy', 'Anger', 'Злость'),
      makeItem('irritation', 'anger', 'heavy', 'Irritation', 'Раздражение'),
      makeItem('contempt', 'anger', 'heavy', 'Contempt', 'Презрение'),
      makeItem('indignation', 'anger', 'heavy', 'Indignation', 'Негодование'),
      makeItem('resentment', 'anger', 'heavy', 'Resentment', 'Обида'),
      makeItem('jealousy', 'anger', 'heavy', 'Jealousy', 'Ревность'),
      makeItem('wounded', 'anger', 'heavy', 'Wounded', 'Уязвлённость'),
      makeItem('annoyance', 'anger', 'heavy', 'Annoyance', 'Досада'),
      makeItem('envy', 'anger', 'heavy', 'Envy', 'Зависть'),
      makeItem('dislike', 'anger', 'heavy', 'Dislike', 'Неприязнь'),
      makeItem('outrage', 'anger', 'heavy', 'Outrage', 'Возмущение'),
      makeItem('disgust', 'anger', 'heavy', 'Disgust', 'Отвращение'),
      // Table states: Гнев
      makeItem('nervousness', 'anger', 'heavy', 'Nervousness', 'Нервозность'),
      makeItem('disregard', 'anger', 'heavy', 'Disregard', 'Пренебрежение'),
      makeItem('dissatisfaction', 'anger', 'heavy', 'Dissatisfaction', 'Недовольство'),
      makeItem('spitefulness', 'anger', 'heavy', 'Spitefulness', 'Вредность'),
      makeItem('chagrin', 'anger', 'heavy', 'Distress', 'Огорчение'),
      makeItem('intolerance', 'anger', 'heavy', 'Intolerance', 'Нетерпимость'),
      makeItem('permissiveness', 'anger', 'heavy', 'Recklessness', 'Вседозволенность'),
      // Extended psychology & NVC
      makeItem('frustration', 'anger', 'heavy', 'Frustration', 'Фрустрация'),
      makeItem('hostility', 'anger', 'heavy', 'Hostility', 'Враждебность'),
      makeItem('embitterment', 'anger', 'heavy', 'Embitterment', 'Озлобленность'),
      makeItem('helpless_rage', 'anger', 'heavy', 'Helpless rage', 'Бессильная злость'),
      makeItem('offended', 'anger', 'heavy', 'Offended', 'Задетость'),
      makeItem('crankiness', 'anger', 'heavy', 'Crankiness', 'Ворчливость'),
      makeItem('exasperation', 'anger', 'heavy', 'Exasperation', 'Измотанная досада'),
      makeItem('defiance', 'anger', 'heavy', 'Defiance', 'Бунт'),
      makeItem('sarcasm', 'anger', 'heavy', 'Bitterness / Sarcasm', 'Язвительность'),
      makeItem('cynicism', 'anger', 'heavy', 'Cynicism', 'Цинизм'),
      makeItem('pent_up_anger', 'anger', 'heavy', 'Pent-up anger', 'Накопленная злость'),
      makeItem('disapproval', 'anger', 'heavy', 'Disapproval', 'Неприятие'),
      makeItem('aggravation', 'anger', 'heavy', 'Aggravation', 'Обострённое раздражение'),
      makeItem('livid', 'anger', 'heavy', 'Livid', 'Взбешённость'),
      makeItem('repulsed', 'anger', 'heavy', 'Repulsed', 'Омерзение'),
      makeItem('animosity', 'anger', 'heavy', 'Animosity', 'Зложелательство'),
      makeItem('vindictiveness', 'anger', 'heavy', 'Vindictiveness', 'Мстительность'),
      makeItem('stubbornness', 'anger', 'heavy', 'Stubbornness', 'Упрямство'),
      makeItem('impatience_anger', 'anger', 'heavy', 'Snappishness', 'Вспыльчивость'),
    ],
  },
  {
    category: 'fear',
    labelRu: 'Страх',
    labelEn: 'Fear',
    shortRu: 'Страх',
    shortEn: 'Fear',
    tone: 'heavy',
    items: [
      // Table: Страх
      makeItem('fear', 'fear', 'heavy', 'Fear', 'Страх'),
      makeItem('terror', 'fear', 'heavy', 'Terror', 'Ужас'),
      makeItem('despair_fear', 'fear', 'heavy', 'Desperation', 'Отчаяние (от страха)'),
      makeItem('fright', 'fear', 'heavy', 'Fright', 'Испуг'),
      makeItem('numbness', 'fear', 'heavy', 'Freezing / Numbness', 'Оцепенение'),
      makeItem('suspicion', 'fear', 'heavy', 'Suspicion', 'Подозрение'),
      makeItem('anxiety', 'fear', 'heavy', 'Anxiety', 'Тревога'),
      makeItem('stunned', 'fear', 'heavy', 'Stunned', 'Ошарашенность'),
      makeItem('worry', 'fear', 'heavy', 'Worry', 'Беспокойство'),
      makeItem('dread', 'fear', 'heavy', 'Dread', 'Боязнь'),
      makeItem('humiliation', 'fear', 'heavy', 'Humiliation', 'Унижение'),
      makeItem('dismay', 'fear', 'heavy', 'Dismay', 'Замешательство'),
      makeItem('confusion', 'fear', 'heavy', 'Confusion', 'Растерянность'),
      makeItem('guilt', 'fear', 'heavy', 'Guilt', 'Вина'),
      makeItem('shame', 'fear', 'heavy', 'Shame', 'Стыд'),
      makeItem('doubt', 'fear', 'heavy', 'Doubt', 'Сомнение'),
      makeItem('shyness', 'fear', 'heavy', 'Shyness', 'Застенчивость'),
      makeItem('apprehension', 'fear', 'heavy', 'Apprehension', 'Опасение'),
      makeItem('embarrassment', 'fear', 'heavy', 'Embarrassment', 'Смущение'),
      makeItem('brokenness', 'fear', 'heavy', 'Feeling crushed', 'Сломленность'),
      makeItem('catch_wariness', 'fear', 'heavy', 'Sensing a catch', 'Подвох'),
      makeItem('haughtiness', 'fear', 'heavy', 'Haughtiness', 'Надменность'),
      makeItem('astounded_shock', 'fear', 'heavy', 'Overwhelmed / Stunned', 'Ошеломлённость'),
      // Table states: Страх
      makeItem('remorse', 'fear', 'heavy', 'Remorse', 'Раскаяние'),
      makeItem('no_way_out', 'fear', 'heavy', 'Trapped', 'Безвыходность'),
      makeItem('superiority', 'fear', 'heavy', 'Superiority', 'Превосходство'),
      makeItem('arrogance', 'fear', 'heavy', 'Arrogance', 'Высокомерие'),
      makeItem('inferiority', 'fear', 'heavy', 'Inferiority', 'Неполноценность'),
      makeItem('discomfort', 'fear', 'heavy', 'Discomfort', 'Неудобство'),
      makeItem('awkwardness', 'fear', 'heavy', 'Awkwardness', 'Неловкость'),
      makeItem('apathy', 'fear', 'heavy', 'Apathy', 'Апатия'),
      makeItem('indifference_fear', 'fear', 'heavy', 'Indifference', 'Безразличие'),
      makeItem('insecurity', 'fear', 'heavy', 'Insecurity', 'Неуверенность'),
      // Extended psychology & NVC
      makeItem('tension', 'fear', 'heavy', 'Tension', 'Напряжение'),
      makeItem('panic', 'fear', 'heavy', 'Panic', 'Паника'),
      makeItem('overwhelm', 'fear', 'heavy', 'Overwhelm', 'Перегруженность'),
      makeItem('wariness', 'fear', 'heavy', 'Wariness', 'Настороженность'),
      makeItem('distrust', 'fear', 'heavy', 'Distrust', 'Недоверие'),
      makeItem('caution', 'fear', 'heavy', 'Caution', 'Осторожность'),
      makeItem('turmoil', 'fear', 'heavy', 'Turmoil', 'Смятение'),
      makeItem('inhibited', 'fear', 'heavy', 'Inhibited', 'Зажатость'),
      makeItem('foreboding', 'fear', 'heavy', 'Foreboding', 'Дурное предчувствие'),
      makeItem('trepidation', 'fear', 'heavy', 'Trepidation', 'Трепет'),
      makeItem('jittery', 'fear', 'heavy', 'Jittery', 'Внутренняя дрожь'),
      makeItem('hypervigilance', 'fear', 'heavy', 'Hypervigilance', 'Сверхбдительность'),
      makeItem('restlessness', 'fear', 'heavy', 'Restlessness', 'Метушливость'),
      makeItem('self_consciousness', 'fear', 'heavy', 'Self-consciousness', 'Скованность'),
      makeItem('helpless_vulnerability', 'fear', 'heavy', 'Fragility', 'Хрупкость'),
      makeItem('hesitation', 'fear', 'heavy', 'Hesitation', 'Колебание'),
      makeItem('uncertainty', 'fear', 'heavy', 'Uncertainty', 'Неопределённость'),
      makeItem('guarded', 'fear', 'heavy', 'Guarded', 'Закрытость'),
      makeItem('shaky', 'fear', 'heavy', 'Shaky', 'Шаткость'),
      makeItem('alarmed', 'fear', 'heavy', 'Alarmed', 'Настороженная тревога'),
      makeItem('distraught', 'fear', 'heavy', 'Distraught', 'Обезумевшая тревога'),
      makeItem('panicked_rush', 'fear', 'heavy', 'Frenzy', 'Лихорадочность'),
    ],
  },
  {
    category: 'sadness',
    labelRu: 'Грусть',
    labelEn: 'Sadness',
    shortRu: 'Грусть',
    shortEn: 'Sad',
    tone: 'heavy',
    items: [
      // Table: Грусть
      makeItem('sadness', 'sadness', 'heavy', 'Sadness', 'Грусть'),
      makeItem('bitterness', 'sadness', 'heavy', 'Bitterness', 'Горечь'),
      makeItem('longing', 'sadness', 'heavy', 'Longing', 'Тоска'),
      makeItem('grief', 'sadness', 'heavy', 'Grief', 'Скорбь'),
      makeItem('laziness', 'sadness', 'heavy', 'Sluggishness / Laziness', 'Лень'),
      makeItem('pity', 'sadness', 'heavy', 'Pity', 'Жалость'),
      makeItem('detachment', 'sadness', 'heavy', 'Detachment', 'Отрешённость'),
      makeItem('despair', 'sadness', 'heavy', 'Despair', 'Отчаяние'),
      makeItem('helplessness', 'sadness', 'heavy', 'Helplessness', 'Беспомощность'),
      makeItem('heartache', 'sadness', 'heavy', 'Heartache', 'Душевная боль'),
      makeItem('hopelessness', 'sadness', 'heavy', 'Hopelessness', 'Безнадёжность'),
      makeItem('alienation', 'sadness', 'heavy', 'Alienation', 'Отчуждённость'),
      makeItem('disappointment', 'sadness', 'heavy', 'Disappointment', 'Разочарование'),
      makeItem('shock_grief', 'sadness', 'heavy', 'Shock / Devastation', 'Потрясение'),
      makeItem('regret', 'sadness', 'heavy', 'Regret', 'Сожаление'),
      makeItem('boredom', 'sadness', 'heavy', 'Boredom', 'Скука'),
      makeItem('desperation', 'sadness', 'heavy', 'Dead end / Hopeless', 'Безысходность'),
      makeItem('sorrow', 'sadness', 'heavy', 'Sorrow', 'Печаль'),
      makeItem('cornered', 'sadness', 'heavy', 'Cornered', 'Загнанность'),
      // Table states: Грусть
      makeItem('impasse', 'sadness', 'heavy', 'Stuck / Impasse', 'Тупик'),
      makeItem('fatigue', 'sadness', 'heavy', 'Fatigue', 'Усталость'),
      makeItem('coercion', 'sadness', 'heavy', 'Feeling forced', 'Принуждение'),
      makeItem('loneliness', 'sadness', 'heavy', 'Loneliness', 'Одиночество'),
      makeItem('rejection', 'sadness', 'heavy', 'Rejection', 'Отверженность'),
      makeItem('dejection', 'sadness', 'heavy', 'Dejection', 'Подавленность'),
      makeItem('coldness', 'sadness', 'heavy', 'Coldness', 'Холодность'),
      makeItem('aloofness', 'sadness', 'heavy', 'Aloofness', 'Безучастность'),
      makeItem('unconcern', 'sadness', 'heavy', 'Indifference', 'Равнодушие'),
      // Extended psychology & NVC
      makeItem('gloom', 'sadness', 'heavy', 'Gloom', 'Уныние'),
      makeItem('melancholy', 'sadness', 'heavy', 'Melancholy', 'Меланхолия'),
      makeItem('emptiness', 'sadness', 'heavy', 'Emptiness', 'Опустошённость'),
      makeItem('nostalgia', 'sadness', 'heavy', 'Nostalgia', 'Ностальгия'),
      makeItem('burnout', 'sadness', 'heavy', 'Burnout', 'Выгорание'),
      makeItem('exhaustion', 'sadness', 'heavy', 'Exhaustion', 'Изнурённость'),
      makeItem('lethargy', 'sadness', 'heavy', 'Lethargy', 'Вялость'),
      makeItem('depleted', 'sadness', 'heavy', 'Depleted', 'Обессиленность'),
      makeItem('undervalued', 'sadness', 'heavy', 'Undervalued', 'Недооценённость'),
      makeItem('misunderstood', 'sadness', 'heavy', 'Misunderstood', 'Непонятость'),
      makeItem('heavy_hearted', 'sadness', 'heavy', 'Heavy-hearted', 'Тяжесть на душе'),
      makeItem('heartbroken', 'sadness', 'heavy', 'Heartbroken', 'Разбитость'),
      makeItem('sleepiness', 'sadness', 'heavy', 'Sleepiness', 'Сонливость'),
      makeItem('oppressed', 'sadness', 'heavy', 'Oppressed', 'Угнетённость'),
      makeItem('homesickness', 'sadness', 'heavy', 'Homesickness', 'Тоска по дому'),
      makeItem('bereavement', 'sadness', 'heavy', 'Loss / Bereavement', 'Утрата'),
      makeItem('discouragement', 'sadness', 'heavy', 'Discouragement', 'Обескураженность'),
      makeItem('wistfulness', 'sadness', 'heavy', 'Wistfulness', 'Щемящая грусть'),
      makeItem('forlorn', 'sadness', 'heavy', 'Forlorn', 'Покинутость'),
      makeItem('weary', 'sadness', 'heavy', 'Weary', 'Утомлённость'),
      makeItem('distant', 'sadness', 'heavy', 'Distant', 'Отстранённость'),
      makeItem('social_fatigue', 'sadness', 'heavy', 'Social fatigue', 'Усталость от общения'),
      makeItem('unseen', 'sadness', 'heavy', 'Unseen', 'Незамеченность'),
      makeItem('resignation', 'sadness', 'heavy', 'Resignation', 'Усталая покорность'),
    ],
  },
  {
    category: 'joy',
    labelRu: 'Радость',
    labelEn: 'Joy',
    shortRu: 'Радость',
    shortEn: 'Joy',
    tone: 'positive',
    items: [
      // Table: Радость
      makeItem('joy', 'joy', 'positive', 'Joy', 'Радость'),
      makeItem('happiness', 'joy', 'positive', 'Happiness', 'Счастье'),
      makeItem('delight', 'joy', 'positive', 'Delight', 'Восторг'),
      makeItem('jubilation', 'joy', 'positive', 'Jubilation', 'Ликование'),
      makeItem('elation', 'joy', 'positive', 'Elation', 'Приподнятость'),
      makeItem('liveliness', 'joy', 'positive', 'Liveliness', 'Оживление'),
      makeItem('peace', 'joy', 'positive', 'Serenity / Peace', 'Умиротворение'),
      makeItem('fascination', 'joy', 'positive', 'Fascination', 'Увлечение'),
      makeItem('interest', 'joy', 'positive', 'Interest', 'Интерес'),
      makeItem('care', 'joy', 'positive', 'Care', 'Забота'),
      makeItem('expectation', 'joy', 'positive', 'Expectation', 'Ожидание'),
      makeItem('excitement', 'joy', 'positive', 'Excitement', 'Возбуждение'),
      makeItem('anticipation', 'joy', 'positive', 'Anticipation', 'Предвкушение'),
      makeItem('hope', 'joy', 'positive', 'Hope', 'Надежда'),
      makeItem('curiosity', 'joy', 'positive', 'Curiosity', 'Любопытство'),
      makeItem('liberation', 'joy', 'positive', 'Liberation', 'Освобождение'),
      makeItem('acceptance', 'joy', 'positive', 'Acceptance', 'Принятие'),
      makeItem('eagerness', 'joy', 'positive', 'Eagerness', 'Нетерпение (приятное)'),
      makeItem('faith', 'joy', 'positive', 'Faith', 'Вера'),
      makeItem('amazement', 'joy', 'positive', 'Amazement', 'Изумление'),
      // Table states: Радость
      makeItem('satisfaction', 'joy', 'positive', 'Satisfaction', 'Удовлетворение'),
      makeItem('confidence', 'joy', 'positive', 'Confidence', 'Уверенность'),
      makeItem('contentment', 'joy', 'positive', 'Contentment', 'Довольство'),
      makeItem('exhilaration', 'joy', 'positive', 'Exhilaration', 'Окрылённость'),
      makeItem('triumph', 'joy', 'positive', 'Triumph', 'Торжественность'),
      makeItem('cheerfulness', 'joy', 'positive', 'Cheerfulness', 'Жизнерадостность'),
      makeItem('relief', 'joy', 'positive', 'Relief', 'Облегчение'),
      makeItem('encouragement', 'joy', 'positive', 'Encouragement', 'Ободренность'),
      makeItem('surprise', 'joy', 'positive', 'Surprise', 'Удивление'),
      // Extended psychology & NVC
      makeItem('energy', 'joy', 'positive', 'Energy', 'Бодрость'),
      makeItem('amusement', 'joy', 'positive', 'Amusement', 'Веселье'),
      makeItem('playfulness', 'joy', 'positive', 'Playfulness', 'Игривость'),
      makeItem('lightness', 'joy', 'positive', 'Lightness', 'Лёгкость'),
      makeItem('thrill', 'joy', 'positive', 'Thrill', 'Азарт'),
      makeItem('euphoria', 'joy', 'positive', 'Euphoria', 'Эйфория'),
      makeItem('drive', 'joy', 'positive', 'Drive / Flow', 'Кураж'),
      makeItem('radiance', 'joy', 'positive', 'Radiance', 'Сияние'),
      makeItem('optimism', 'joy', 'positive', 'Optimism', 'Оптимизм'),
      makeItem('discovery', 'joy', 'positive', 'Discovery', 'Открытие'),
      makeItem('vitality', 'joy', 'positive', 'Vitality', 'Полнота сил'),
      makeItem('renewal', 'joy', 'positive', 'Renewal', 'Обновлённость'),
      makeItem('freshness', 'joy', 'positive', 'Freshness', 'Свежесть'),
      makeItem('flow', 'joy', 'positive', 'Flow', 'Состояние потока'),
      makeItem('engagement', 'joy', 'positive', 'Engagement', 'Вовлечённость'),
      makeItem('absorption', 'joy', 'positive', 'Absorption', 'Поглощённость'),
      makeItem('spontaneity', 'joy', 'positive', 'Spontaneity', 'Спонтанность'),
      makeItem('freedom', 'joy', 'positive', 'Freedom', 'Свобода'),
      makeItem('determination', 'joy', 'positive', 'Determination', 'Решимость'),
      makeItem('gladness', 'joy', 'positive', 'Gladness', 'Отрада'),
      makeItem('glee', 'joy', 'positive', 'Glee', 'Озорная радость'),
      makeItem('wonder', 'joy', 'positive', 'Wonder', 'Трепетное удивление'),
      makeItem('fulfillment', 'joy', 'positive', 'Fulfillment', 'Наполненность'),
    ],
  },
  {
    category: 'love',
    labelRu: 'Любовь',
    labelEn: 'Love',
    shortRu: 'Любовь',
    shortEn: 'Love',
    tone: 'positive',
    items: [
      // Table: Любовь
      makeItem('love', 'love', 'positive', 'Love', 'Любовь'),
      makeItem('tenderness', 'love', 'positive', 'Tenderness', 'Нежность'),
      makeItem('warmth', 'love', 'positive', 'Warmth', 'Теплота'),
      makeItem('compassion', 'love', 'positive', 'Compassion', 'Сочувствие'),
      makeItem('bliss', 'love', 'positive', 'Bliss', 'Блаженство'),
      makeItem('trust', 'love', 'positive', 'Trust', 'Доверие'),
      makeItem('safe', 'love', 'positive', 'Safety', 'Безопасность'),
      makeItem('gratitude', 'love', 'positive', 'Gratitude', 'Благодарность'),
      makeItem('calm', 'love', 'calm', 'Calmness', 'Спокойствие'),
      makeItem('fondness', 'love', 'positive', 'Affection', 'Симпатия'),
      makeItem('identity', 'love', 'positive', 'Identity', 'Идентичность'),
      makeItem('pride', 'love', 'positive', 'Pride', 'Гордость'),
      makeItem('admiration', 'love', 'positive', 'Admiration', 'Восхищение'),
      makeItem('respect', 'love', 'positive', 'Respect', 'Уважение'),
      makeItem('self_worth', 'love', 'positive', 'Self-worth', 'Самоценность'),
      makeItem('infatuation', 'love', 'positive', 'Being in love', 'Влюблённость'),
      makeItem('self_love', 'love', 'positive', 'Self-love', 'Любовь к себе'),
      makeItem('enchantment', 'love', 'positive', 'Enchantment', 'Очарованность'),
      makeItem('humility', 'love', 'calm', 'Humility', 'Смирение'),
      makeItem('sincerity', 'love', 'positive', 'Sincerity', 'Искренность'),
      makeItem('friendliness', 'love', 'positive', 'Friendliness', 'Дружелюбие'),
      makeItem('kindness', 'love', 'positive', 'Kindness', 'Доброта'),
      makeItem('unity', 'love', 'positive', 'Unity', 'Единство'),
      makeItem('mutual_support', 'love', 'positive', 'Mutual support', 'Взаимовыручка'),
      // Table states: Любовь
      makeItem('empathy', 'love', 'positive', 'Empathy', 'Сопереживание'),
      makeItem('belonging', 'love', 'positive', 'Belonging', 'Сопричастность'),
      makeItem('equanimity', 'love', 'calm', 'Equanimity', 'Уравновешенность'),
      makeItem('naturalness', 'love', 'calm', 'Authenticity', 'Естественность'),
      makeItem('zest_for_life', 'love', 'positive', 'Zest for life', 'Жизнелюбие'),
      makeItem('inspiration', 'love', 'positive', 'Inspiration', 'Вдохновение'),
      makeItem('enthusiasm', 'love', 'positive', 'Enthusiasm', 'Воодушевление'),
      // Extended psychology & NVC
      makeItem('appreciation', 'love', 'positive', 'Appreciation', 'Признательность'),
      makeItem('touched', 'love', 'positive', 'Touched / Moved', 'Тронутость'),
      makeItem('closeness', 'love', 'positive', 'Closeness', 'Близость'),
      makeItem('open_hearted', 'love', 'positive', 'Open-hearted', 'Открытость сердцем'),
      makeItem('generosity', 'love', 'positive', 'Generosity', 'Великодушие'),
      makeItem('forgiveness', 'love', 'positive', 'Forgiveness', 'Прощение'),
      makeItem('reverence', 'love', 'positive', 'Reverence', 'Благоговение'),
      makeItem('gentleness', 'love', 'positive', 'Gentleness', 'Бережность'),
      makeItem('devotion', 'love', 'positive', 'Devotion', 'Преданность'),
      makeItem('affection_touch', 'love', 'positive', 'Warm affection', 'Ласка'),
      makeItem('solidarity', 'love', 'positive', 'Solidarity', 'Поддержка'),
      makeItem('harmony', 'love', 'positive', 'Harmony', 'Гармония'),
    ],
  },
  {
    category: 'calm',
    labelRu: 'Покой и опора',
    labelEn: 'Calm & grounded',
    shortRu: 'Покой',
    shortEn: 'Calm',
    tone: 'calm',
    items: [
      makeItem('grounded', 'calm', 'calm', 'Grounded', 'Устойчивость'),
      makeItem('focus', 'calm', 'calm', 'Focus', 'Сосредоточенность'),
      makeItem('rested', 'calm', 'calm', 'Rested', 'Отдохновение'),
      makeItem('clarity', 'calm', 'calm', 'Clarity', 'Ясность'),
      makeItem('neutral', 'calm', 'calm', 'Neutral', 'Нейтрально'),
      makeItem('stillness', 'calm', 'calm', 'Stillness', 'Тишина'),
      makeItem('tranquility', 'calm', 'calm', 'Tranquility', 'Безмятежность'),
      makeItem('cozy', 'calm', 'calm', 'Cozy comfort', 'Уют'),
      makeItem('wholeness', 'calm', 'calm', 'Wholeness', 'Целостность'),
      makeItem('inner_strength', 'calm', 'calm', 'Inner strength', 'Внутренняя сила'),
      makeItem('presence', 'calm', 'calm', 'Presence', 'Присутствие'),
      makeItem('relaxation', 'calm', 'calm', 'Relaxed', 'Расслабленность'),
      makeItem('centered', 'calm', 'calm', 'Centered', 'Собранность'),
      makeItem('lucidity', 'calm', 'calm', 'Lucidity', 'Светлая голова'),
      makeItem('ease', 'calm', 'calm', 'Ease', 'Спокойная лёгкость'),
      makeItem('patience', 'calm', 'calm', 'Patience', 'Терпение'),
      makeItem('poise', 'calm', 'calm', 'Poise', 'Выдержка'),
      makeItem('restored', 'calm', 'calm', 'Restored', 'Восстановленность'),
      makeItem('reflective', 'calm', 'calm', 'Reflective', 'Задумчивость'),
      makeItem('observant', 'calm', 'calm', 'Observant', 'Наблюдательность'),
    ],
  },
  {
    category: 'specificFears',
    labelRu: 'Конкретные страхи',
    labelEn: 'Specific fears',
    shortRu: 'Страхи',
    shortEn: 'Fears',
    tone: 'heavy',
    items: [
      // All 10 from the bottom row of the user's table
      makeItem('fear_judgment', 'specificFears', 'heavy', 'Fear of judgment', 'Страх оценки'),
      makeItem('fear_mistake', 'specificFears', 'heavy', 'Fear of making a mistake', 'Страх ошибки'),
      makeItem('fear_new', 'specificFears', 'heavy', 'Fear of the new', 'Страх нового'),
      makeItem('fear_loneliness', 'specificFears', 'heavy', 'Fear of loneliness', 'Страх одиночества'),
      makeItem('fear_responsibility', 'specificFears', 'heavy', 'Fear of responsibility', 'Страх ответственности'),
      makeItem('fear_dark', 'specificFears', 'heavy', 'Fear of the dark', 'Страх темноты'),
      makeItem('fear_heights', 'specificFears', 'heavy', 'Fear of heights', 'Страх высоты'),
      makeItem('fear_self_disappointment', 'specificFears', 'heavy', 'Fear of disappointing myself', 'Страх разочарования в себе'),
      makeItem('fear_future', 'specificFears', 'heavy', 'Fear of the future', 'Страх будущего'),
      makeItem('fear_life', 'specificFears', 'heavy', 'Fear for my life', 'Страх за свою жизнь'),
      // Additional common psychological fears
      makeItem('fear_rejection', 'specificFears', 'heavy', 'Fear of rejection', 'Страх отвержения'),
      makeItem('fear_intimacy', 'specificFears', 'heavy', 'Fear of intimacy', 'Страх близости'),
      makeItem('fear_change', 'specificFears', 'heavy', 'Fear of change', 'Страх перемен'),
      makeItem('fear_loss', 'specificFears', 'heavy', 'Fear of loss', 'Страх потери'),
      makeItem('fear_criticism', 'specificFears', 'heavy', 'Fear of criticism', 'Страх критики'),
      makeItem('fear_poverty', 'specificFears', 'heavy', 'Fear of scarcity', 'Страх нехватки денег'),
      makeItem('fear_conflict', 'specificFears', 'heavy', 'Fear of conflict', 'Страх конфликта'),
      makeItem('fear_unknown', 'specificFears', 'heavy', 'Fear of the unknown', 'Страх неизвестности'),
    ],
  },
];

export const ALL_FEELINGS: FeelingOption[] = FEELING_GROUPS.flatMap((g) => g.items);

const FEELINGS_BY_ID = new Map<string, FeelingOption>(ALL_FEELINGS.map((f) => [f.id, f]));

export function getFeelingLabel(idOrCustom: string, lang: Language): string {
  const builtin = FEELINGS_BY_ID.get(idOrCustom);
  if (builtin) return builtin[lang];
  return idOrCustom;
}

export function getFeelingTone(idOrCustom: string): FeelingTone {
  return FEELINGS_BY_ID.get(idOrCustom)?.tone ?? 'calm';
}

const CUSTOM_FEELINGS_KEY = 'daybook_custom_feelings_v1';

export function loadCustomFeelings(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_FEELINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 60)
      : [];
  } catch {
    return [];
  }
}

export function saveCustomFeelings(list: string[]): void {
  try {
    localStorage.setItem(CUSTOM_FEELINGS_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore quota errors
  }
}
