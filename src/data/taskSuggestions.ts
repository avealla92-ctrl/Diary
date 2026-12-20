export type TaskSuggestionCategory = 'home' | 'work' | 'communication' | 'selfcare';

export interface TaskSuggestionItem {
  id: string;
  ru: string;
  en: string;
  suggestedSlot: 'anytime' | 'morning' | 'afternoon' | 'evening';
}

export interface TaskSuggestionGroup {
  category: TaskSuggestionCategory;
  labelRu: string;
  labelEn: string;
  shortRu: string;
  shortEn: string;
  items: TaskSuggestionItem[];
}

export const TASK_SUGGESTION_GROUPS: TaskSuggestionGroup[] = [
  {
    category: 'home',
    labelRu: 'Дом и уют',
    labelEn: 'Home & chores',
    shortRu: 'Дом',
    shortEn: 'Home',
    items: [
      { id: 'home_wipe_table', ru: 'Протереть стол', en: 'Wipe the table', suggestedSlot: 'anytime' },
      { id: 'home_mop_floor', ru: 'Помыть пол', en: 'Mop the floor', suggestedSlot: 'anytime' },
      { id: 'home_vacuum', ru: 'Пропылесосить', en: 'Vacuum the floor', suggestedSlot: 'anytime' },
      { id: 'home_laundry', ru: 'Постирать бельё', en: 'Do the laundry', suggestedSlot: 'anytime' },
      { id: 'home_hang_laundry', ru: 'Развесить или разобрать стирку', en: 'Hang or fold laundry', suggestedSlot: 'anytime' },
      { id: 'home_iron', ru: 'Погладить одежду', en: 'Iron clothes', suggestedSlot: 'anytime' },
      { id: 'home_dishes', ru: 'Помыть посуду', en: 'Wash the dishes', suggestedSlot: 'anytime' },
      { id: 'home_dishwasher', ru: 'Разобрать посудомойку', en: 'Unload the dishwasher', suggestedSlot: 'morning' },
      { id: 'home_kitchen', ru: 'Навести порядок на кухне', en: 'Tidy up the kitchen', suggestedSlot: 'evening' },
      { id: 'home_fridge', ru: 'Разобрать холодильник', en: 'Clean out the fridge', suggestedSlot: 'anytime' },
      { id: 'home_stove', ru: 'Протереть плиту и столешницу', en: 'Wipe the stove and counters', suggestedSlot: 'evening' },
      { id: 'home_dust', ru: 'Вытереть пыль', en: 'Dust the surfaces', suggestedSlot: 'anytime' },
      { id: 'home_mirrors', ru: 'Протереть зеркала и стёкла', en: 'Clean mirrors and glass', suggestedSlot: 'anytime' },
      { id: 'home_bathroom', ru: 'Убрать в ванной', en: 'Clean the bathroom', suggestedSlot: 'anytime' },
      { id: 'home_trash', ru: 'Вынести мусор', en: 'Take out the trash', suggestedSlot: 'evening' },
      { id: 'home_bed', ru: 'Заправить постель', en: 'Make the bed', suggestedSlot: 'morning' },
      { id: 'home_sheets', ru: 'Сменить постельное бельё', en: 'Change the bed sheets', suggestedSlot: 'anytime' },
      { id: 'home_towels', ru: 'Сменить полотенца', en: 'Swap out fresh towels', suggestedSlot: 'anytime' },
      { id: 'home_air_out', ru: 'Проветрить комнаты', en: 'Air out the rooms', suggestedSlot: 'morning' },
      { id: 'home_plants', ru: 'Полить цветы', en: 'Water the plants', suggestedSlot: 'morning' },
      { id: 'home_groceries', ru: 'Купить продукты', en: 'Buy groceries', suggestedSlot: 'afternoon' },
      { id: 'home_cook', ru: 'Приготовить еду', en: 'Cook a meal', suggestedSlot: 'anytime' },
      { id: 'home_wardrobe', ru: 'Разобрать шкаф или полку', en: 'Organize a closet or shelf', suggestedSlot: 'anytime' },
      { id: 'home_shoes', ru: 'Навести порядок в прихожей', en: 'Tidy the entryway and shoes', suggestedSlot: 'anytime' },
      { id: 'home_declutter', ru: 'Разобрать одно захламлённое место', en: 'Declutter one spot', suggestedSlot: 'anytime' },
      { id: 'home_pet', ru: 'Покормить и позаботиться о питомце', en: 'Feed and care for pet', suggestedSlot: 'anytime' },
      { id: 'home_household', ru: 'Докупить бытовые мелочи', en: 'Restock household essentials', suggestedSlot: 'afternoon' },
      { id: 'home_reset_10', ru: 'Быстрая уборка на 10 минут', en: '10-minute home reset', suggestedSlot: 'evening' },
      { id: 'home_clothes_ready', ru: 'Подготовить одежду на завтра', en: 'Lay out clothes for tomorrow', suggestedSlot: 'evening' },
      { id: 'home_sink', ru: 'Почистить раковину', en: 'Scrub the sink', suggestedSlot: 'evening' },
      { id: 'home_desk_home', ru: 'Разобрать вещи на тумбочке', en: 'Clear off the nightstand', suggestedSlot: 'evening' },
      { id: 'home_repair', ru: 'Починить мелкую поломку дома', en: 'Fix one small thing at home', suggestedSlot: 'anytime' },
    ],
  },
  {
    category: 'work',
    labelRu: 'Работа и дела',
    labelEn: 'Work & focus',
    shortRu: 'Работа',
    shortEn: 'Work',
    items: [
      { id: 'work_plan', ru: 'Составить план на день', en: 'Plan out today', suggestedSlot: 'morning' },
      { id: 'work_mit', ru: 'Закрыть одну главную задачу', en: 'Finish one top priority', suggestedSlot: 'morning' },
      { id: 'work_email', ru: 'Разобрать почту', en: 'Clear the email inbox', suggestedSlot: 'morning' },
      { id: 'work_messages', ru: 'Ответить на рабочие сообщения', en: 'Reply to work messages', suggestedSlot: 'anytime' },
      { id: 'work_desk', ru: 'Навести порядок на рабочем столе', en: 'Clear and wipe my desk', suggestedSlot: 'morning' },
      { id: 'work_files', ru: 'Разобрать файлы и загрузки', en: 'Sort files and downloads', suggestedSlot: 'anytime' },
      { id: 'work_tabs', ru: 'Закрыть лишние вкладки', en: 'Close extra browser tabs', suggestedSlot: 'afternoon' },
      { id: 'work_meeting_prep', ru: 'Подготовиться к встрече', en: 'Prepare for a meeting', suggestedSlot: 'morning' },
      { id: 'work_notes', ru: 'Записать итоги и шаги после встречи', en: 'Write follow-up notes', suggestedSlot: 'afternoon' },
      { id: 'work_focus_block', ru: 'Поработать 25 минут без отвлечений', en: 'Do one 25-minute focus block', suggestedSlot: 'anytime' },
      { id: 'work_bills', ru: 'Оплатить счета и подписки', en: 'Pay bills and check subscriptions', suggestedSlot: 'anytime' },
      { id: 'work_budget', ru: 'Проверить расходы и бюджет', en: 'Review expenses and budget', suggestedSlot: 'anytime' },
      { id: 'work_docs', ru: 'Разобрать документы и бумаги', en: 'Organize paperwork and receipts', suggestedSlot: 'anytime' },
      { id: 'work_appointment', ru: 'Записаться к врачу или на услугу', en: 'Book an appointment', suggestedSlot: 'afternoon' },
      { id: 'work_errands', ru: 'Сходить на почту или забрать заказ', en: 'Pick up a package or run an errand', suggestedSlot: 'afternoon' },
      { id: 'work_learn', ru: 'Поучиться новому 20 минут', en: 'Study or practice for 20 minutes', suggestedSlot: 'anytime' },
      { id: 'work_backup', ru: 'Сделать резервную копию важных файлов', en: 'Back up important files', suggestedSlot: 'anytime' },
      { id: 'work_delegate', ru: 'Передать или уточнить задачу', en: 'Clarify or hand off a task', suggestedSlot: 'afternoon' },
      { id: 'work_deadline', ru: 'Продвинуть задачу с ближайшим сроком', en: 'Move an upcoming deadline forward', suggestedSlot: 'anytime' },
      { id: 'work_calendar', ru: 'Сверить календарь на неделю', en: 'Check the calendar for the week', suggestedSlot: 'evening' },
      { id: 'work_wrap', ru: 'Подвести итоги рабочего дня', en: 'Wrap up the workday', suggestedSlot: 'evening' },
      { id: 'work_tomorrow', ru: 'Наметить 3 дела на завтра', en: 'Pick 3 tasks for tomorrow', suggestedSlot: 'evening' },
    ],
  },
  {
    category: 'communication',
    labelRu: 'Общение',
    labelEn: 'Communication',
    shortRu: 'Общение',
    shortEn: 'People',
    items: [
      { id: 'comm_family_call', ru: 'Позвонить маме, папе или близким', en: 'Call parents or family', suggestedSlot: 'evening' },
      { id: 'comm_family_msg', ru: 'Написать родным, узнать как дела', en: 'Check in with family', suggestedSlot: 'anytime' },
      { id: 'comm_friend_msg', ru: 'Написать другу или подруге', en: 'Text a friend', suggestedSlot: 'anytime' },
      { id: 'comm_pending', ru: 'Ответить на отложенные сообщения', en: 'Reply to overdue messages', suggestedSlot: 'anytime' },
      { id: 'comm_thank', ru: 'Поблагодарить человека за помощь', en: 'Thank someone for their help', suggestedSlot: 'anytime' },
      { id: 'comm_compliment', ru: 'Сказать тёплые слова близкому', en: 'Share a kind word with someone', suggestedSlot: 'anytime' },
      { id: 'comm_meetup', ru: 'Договориться о встрече или прогулке', en: 'Plan a coffee or walk together', suggestedSlot: 'afternoon' },
      { id: 'comm_listen', ru: 'Выслушать близкого без спешки', en: 'Listen to someone without rushing', suggestedSlot: 'evening' },
      { id: 'comm_birthday', ru: 'Поздравить с днём рождения или событием', en: 'Send birthday or congrats wishes', suggestedSlot: 'morning' },
      { id: 'comm_support', ru: 'Поддержать того, кому сейчас непросто', en: 'Support someone going through a tough time', suggestedSlot: 'anytime' },
      { id: 'comm_confirm', ru: 'Подтвердить встречу или время', en: 'Confirm plans or a time', suggestedSlot: 'morning' },
      { id: 'comm_boundary', ru: 'Спокойно обозначить свои границы', en: 'Set a gentle boundary', suggestedSlot: 'anytime' },
      { id: 'comm_apologize', ru: 'Прояснить недопонимание', en: 'Clear up a misunderstanding', suggestedSlot: 'anytime' },
      { id: 'comm_ask_help', ru: 'Попросить о помощи, если тяжело', en: 'Ask for help if needed', suggestedSlot: 'anytime' },
      { id: 'comm_colleague', ru: 'Обсудить рабочий вопрос голосом', en: 'Sync with a colleague quickly', suggestedSlot: 'afternoon' },
      { id: 'comm_voice', ru: 'Отправить голосовое вместо длинного текста', en: 'Send a quick voice note', suggestedSlot: 'anytime' },
      { id: 'comm_reconnect', ru: 'Вспомнить о человеке, с которым давно не общались', en: 'Reconnect with an old friend', suggestedSlot: 'anytime' },
      { id: 'comm_quality_time', ru: 'Провести время вместе без телефонов', en: 'Spend phone-free time together', suggestedSlot: 'evening' },
    ],
  },
  {
    category: 'selfcare',
    labelRu: 'Забота о себе',
    labelEn: 'Self-care',
    shortRu: 'О себе',
    shortEn: 'Self-care',
    items: [
      { id: 'self_water', ru: 'Выпить стакан воды с утра', en: 'Drink a glass of water', suggestedSlot: 'morning' },
      { id: 'self_walk', ru: 'Выйти на прогулку 20–30 минут', en: 'Go for a 20–30 minute walk', suggestedSlot: 'afternoon' },
      { id: 'self_stretch', ru: 'Сделать разминку или растяжку', en: 'Do a quick stretch', suggestedSlot: 'morning' },
      { id: 'self_breakfast', ru: 'Позавтракать спокойно, без экрана', en: 'Have a calm, screen-free breakfast', suggestedSlot: 'morning' },
      { id: 'self_lunch', ru: 'Сделать нормальный перерыв на обед', en: 'Take a proper lunch break', suggestedSlot: 'afternoon' },
      { id: 'self_rest', ru: 'Отдохнуть 20 минут без телефона', en: 'Rest 20 minutes without screens', suggestedSlot: 'afternoon' },
      { id: 'self_read', ru: 'Почитать 15 страниц книги', en: 'Read 15 pages of a book', suggestedSlot: 'evening' },
      { id: 'self_breathe', ru: 'Сделать 5 минут спокойного дыхания', en: 'Take 5 minutes to breathe slowly', suggestedSlot: 'anytime' },
      { id: 'self_shower', ru: 'Принять тёплый душ или ванну', en: 'Take a warm shower or bath', suggestedSlot: 'evening' },
      { id: 'self_skin', ru: 'Сделать базовый уход за собой', en: 'Do my skincare routine', suggestedSlot: 'evening' },
      { id: 'self_tea', ru: 'Заварить любимый чай и сделать паузу', en: 'Make tea and pause for a moment', suggestedSlot: 'anytime' },
      { id: 'self_vitamins', ru: 'Выпить витамины или лекарства', en: 'Take vitamins or medication', suggestedSlot: 'morning' },
      { id: 'self_sleep', ru: 'Лечь спать вовремя', en: 'Go to bed on time', suggestedSlot: 'evening' },
      { id: 'self_no_scroll', ru: 'Убрать телефон за час до сна', en: 'Put the phone away before bed', suggestedSlot: 'evening' },
      { id: 'self_workout', ru: 'Сделать лёгкую тренировку', en: 'Do a light workout', suggestedSlot: 'anytime' },
      { id: 'self_fresh_air', ru: 'Выйти на свежий воздух на 10 минут', en: 'Step outside for 10 minutes of fresh air', suggestedSlot: 'anytime' },
      { id: 'self_music', ru: 'Послушать любимую музыку', en: 'Listen to favorite music', suggestedSlot: 'anytime' },
      { id: 'self_diary', ru: 'Записать мысли в дневник', en: 'Write thoughts in the diary', suggestedSlot: 'evening' },
    ],
  },
];

export const ALL_TASK_SUGGESTIONS: TaskSuggestionItem[] = TASK_SUGGESTION_GROUPS.flatMap(
  (g) => g.items
);
