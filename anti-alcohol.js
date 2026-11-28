/**
 * Курс: Антиалкоголь — единый интерактивный модуль сферы «Здоровье».
 * Глобаль: window.AntiAlcohol
 */
(function (global) {
  'use strict';

  const KEY = 'navigator.antiAlcohol.v1';
  const SPHERE = 'Здоровье';
  /** Сквозное задание №1 на всех дистанциях — общий статус выполнения. */
  const HONEST_SPEND_TASK_ID = 'honest_spend';
  const HONEST_SPEND_TASK = {
    id: HONEST_SPEND_TASK_ID,
    shared: true,
    when: 'Сквозное',
    text: 'Честный чек на алкоголь (запись трат): задайте недельную сумму в ячейке «Сэкономлено ₽».',
  };

  const DISTANCES = {
    7: {
      id: 7, tab: '7 дн.', short: 'Старт', coins: 20, gain: 0,
      focus: 'Трезвые выходные и замена ритуала.',
      start10: 'Перед тягой/выходными: убрать бутылки, налить квас/чай, надеть кроссовки на 10‑мин прогулку.',
      dayRule: 'Сутки без алкоголя. Выходные — осознанная замена (баня, чай, прогулка), не «за компанию».',
      report: 'Чекпоинты 5 и 7: одна фраза — чем заменили ритуал и в какое время.',
      cps: [5, 7],
      tasks: [
        HONEST_SPEND_TASK,
        { id: 'd1_2', when: 'День 1–2', text: 'Зачистка триггеров: убрать алкоголь из дома и заранее купить вкусный б/а напиток (чай, квас, минералку) до вечера пятницы.' },
        { id: 'd4_5', when: 'День 4–5', text: 'Пятничный перехват: закрыть вечер пятницы конкретным занятием без застолья (баня, тренировка, прогулка 40 мин или семейный ужин).' },
        { id: 'd7', when: 'День 7', text: 'Утренний замер: зафиксировать в 1 фразу разницу в качестве сна и утренней ясности головы в воскресенье.' },
      ],
    },
    30: {
      id: 30, tab: '30 дн.', short: 'Ритм', coins: 40, gain: 1,
      focus: 'Ноль в будни — от усталости и «за компанию».',
      start10: 'Утром: решить «сегодня ноль», вечером заранее выбрать замену усталости (душ, сон, прогулка).',
      dayRule: 'Полные сутки без алкоголя в будни и выходные. Не брать «одну за компанию».',
      report: 'Чекпоинты 5 / 10 / 15 / 25 / 30: факт дня + один соблазн, который обошли.',
      cps: [5, 10, 15, 25, 30],
      tasks: [
        HONEST_SPEND_TASK,
        { id: 'd5_7', when: 'День 5–7', text: 'Проверка компанией: провести встречу с друзьями, праздник или баню со своим б/а напитком в руке с первой минуты.' },
        { id: 'd14', when: 'День 14', text: 'Тест дневной энергии: отследить самочувствие после обеда (ушла ли дневная сонливость и тяжесть) и записать 1 наблюдение.' },
        { id: 'd21', when: 'День 21', text: 'Перехват стресса: при усталости после работы применить связку «стакан воды + плотный ужин + 15 мин тишины без экрана» вместо спиртного.' },
        { id: 'd30', when: 'День 30', text: 'Ревизия копилки: зафиксировать сумму из ячейки «Сэкономлено ₽» и направить её на полезную цель для себя или семьи.' },
      ],
    },
    90: {
      id: 90, tab: '90 дн.', short: 'Перепрошивка', coins: 60, gain: 3,
      focus: '3 цикла по 30 дней — закрепить новую колею.',
      start10: 'Закрыть триггеры: маршруты мимо бара, отказ по шаблону «не пью».',
      dayRule: '90 суток без алкоголя. Срыв → можно перейти на 7 дн. без потери общих счётчиков.',
      report: 'Чекпоинты 5–30 каждого этапа + итоги 30 / 60 / 90: короткая фиксация замены и состояния.',
      cps: [5, 10, 15, 25, 30, 60, 90],
      tasks: [
        HONEST_SPEND_TASK,
        { id: 'd45', when: 'День 45', text: 'Защита от иллюзии контроля: поймать и закрыть мысль «я уже 1.5 месяца держусь, можно один бокал» без торгов с собой.' },
        { id: 'd60', when: 'День 60', text: 'Новый якорь отдыха: закрепить свой постоянный трезвый ритуал перезагрузки в выходные (природа, спорт, баня, дело руками).' },
        { id: 'd90', when: 'День 90', text: 'Итоговый срез: сравнить сон, энергию, финансы и атмосферу в семье на 1-й и 90-й день.' },
      ],
    },
  };
  /** UI: свёрнуто по умолчанию (не в localStorage — каждый заход списка компактный). */
  let panelOpen = false;
  let spendPopOpen = false;
  let tasksOpen = false;
  const CHECKPOINTS = [5, 10, 15, 25, 30];
  const HEAVY_RE = /запо[йияем]|в\s*штопор|ломк[аиуе]|потеря\s*контрол|не\s*могу\s*останови|пью\s*каждый\s*день|ежедневн\w*\s*(пью|выпива)|абстинен|делири|сорвался\s*на\s*недел|многодневн\w*\s*запо/i;
  /** Метод Аллена Карра — тезисы для модалки «Почему так». */
  const WHY_LOGIC = [
    {
      t: 'Освобождение вместо силы воли',
      b: 'Когда человек говорит себе «мне нельзя, я терплю», он чувствует себя жертвой и рано или поздно срывается. На самом деле ты ничего не теряешь — ты освобождаешься от дорогого вещества, которое забирает ясность головы и энергию.',
    },
    {
      t: 'Миф о снятии стресса',
      b: 'Алкоголь не решает ни одной проблемы — он лишь на пару часов притупляет нервную систему, а наутро добавляет к старым задачам разбитость, тревогу и упадок сил.',
    },
    {
      t: 'Миф о веселье в компании',
      b: 'Атмосферу создают люди и живое общение, а не этанол. Если компания скучна без стакана — проблема в самой компании, а не в трезвости.',
    },
    {
      t: 'Запрет на «торги» и «всего один бокал»',
      b: 'Попытка контролировать дозу выматывает сильнее, чем полный отказ, потому что голова постоянно занята расчётами. Твёрдое решение закрыть тему снимает внутренний торг сразу.',
    },
    {
      t: 'Радость с первого дня вместо ожидания ломки',
      b: 'При бытовой привычке физической боли от отказа нет — есть только автоматический жест. Встречай пятницу не с мыслью «надо терпеть», а с фактом: завтра утром будет ясная голова и полная дневная энергия.',
    },
  ];

  function todayKey(ts) {
    const d = new Date(ts || Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function defaultState() {
    return {
      weeklySpend: null,
      totalCleanDays: 0,
      bestStreak: 0,
      currentStreak: 0,
      lastCleanDay: '',
      distance: 7,
      distanceProgress: 0,
      distanceStartedAt: 0,
      completedRounds: { 7: 0, 30: 0, 90: 0 },
      savedMoney: 0,
      checkpointsDone: {},
      taskChecks: { 7: {}, 30: {}, 90: {}, shared: {} },
      careMode: false,
      careStage: 1,
      careNote: '',
    };
  }

  function load() {
    try {
      const raw = global.localStorage && localStorage.getItem(KEY);
      if (!raw) return defaultState();
      const j = JSON.parse(raw);
      const prevTasks = (j && j.taskChecks) || {};
      return Object.assign(defaultState(), j || {}, {
        completedRounds: Object.assign({ 7: 0, 30: 0, 90: 0 }, (j && j.completedRounds) || {}),
        checkpointsDone: Object.assign({}, (j && j.checkpointsDone) || {}),
        taskChecks: {
          7: Object.assign({}, prevTasks[7] || prevTasks['7'] || {}),
          30: Object.assign({}, prevTasks[30] || prevTasks['30'] || {}),
          90: Object.assign({}, prevTasks[90] || prevTasks['90'] || {}),
          shared: Object.assign({}, prevTasks.shared || {}),
        },
      });
    } catch (_) {
      return defaultState();
    }
  }

  function save(state) {
    try {
      if (global.localStorage) localStorage.setItem(KEY, JSON.stringify(state));
    } catch (_) { /* ignore */ }
    return state;
  }

  function dailySaveRub(state) {
    const w = Number(state.weeklySpend);
    if (!Number.isFinite(w) || w <= 0) return 0;
    return Math.round((w / 7) * 10) / 10;
  }

  function energyStatus(total) {
    const n = Number(total) || 0;
    if (n >= 90) return 'Старая колея полностью закрыта · 90+ чистых дней.';
    if (n >= 30) return '14–30 дн.: обычно уходит сонливость после обеда — держите ритм.';
    if (n >= 14) return '14+ дн.: пропадает сонливость после обеда — тело перестраивается.';
    if (n >= 7) return '7 дн.: уходит утренняя тяжесть — хороший старт.';
    if (n >= 1) return 'Первые чистые дни — замена ритуала важнее силы воли.';
    return 'Отметьте первый чистый день — статистика начнёт расти.';
  }

  function detectHeavyAddiction(text, profile) {
    const low = String(text || '');
    if (HEAVY_RE.test(low)) return { heavy: true, reason: 'маркер тяжёлой зависимости в тексте' };
    const a = profile && profile.anketa && profile.anketa.alcohol;
    if (a === 'daily') return { heavy: true, reason: 'анкета: пью каждый день' };
    if (profile && (profile.route === 'addiction' || profile.focus === 'addiction') && a === 'weekly'
      && /запо|ломк|контрол|каждый\s*день/i.test(low)) {
      return { heavy: true, reason: 'маршрут зависимости + тяжёлые маркеры' };
    }
    return { heavy: false };
  }

  function shouldShowCourse(profile) {
    // Всегда в шагах «Здоровье»: даже при «не пью» карточка видна (можно свернуть статистику / не запускать).
    return true;
  }

  function ensureCareIfNeeded(state, profile, text) {
    const hit = detectHeavyAddiction(text || '', profile);
    if (hit.heavy && !state.careMode) {
      state.careMode = true;
      state.careStage = 1;
      state.careNote = hit.reason || '';
      save(state);
    }
    return state;
  }

  function weeklySpendSet(state) {
    const w = Number(state && state.weeklySpend);
    return Number.isFinite(w) && w > 0;
  }

  function syncHonestSpendFlags(state, done) {
    if (!state.taskChecks) state.taskChecks = { 7: {}, 30: {}, 90: {}, shared: {} };
    if (!state.taskChecks.shared) state.taskChecks.shared = {};
    state.taskChecks.shared[HONEST_SPEND_TASK_ID] = !!done;
    [7, 30, 90].forEach((d) => {
      if (!state.taskChecks[d]) state.taskChecks[d] = {};
      state.taskChecks[d][HONEST_SPEND_TASK_ID] = !!done;
    });
  }

  function isHonestSpendDone(state) {
    if (weeklySpendSet(state)) return true;
    const tc = (state && state.taskChecks) || {};
    if (tc.shared && tc.shared[HONEST_SPEND_TASK_ID]) return true;
    return !!(tc[7] && tc[7][HONEST_SPEND_TASK_ID])
      || !!(tc[30] && tc[30][HONEST_SPEND_TASK_ID])
      || !!(tc[90] && tc[90][HONEST_SPEND_TASK_ID]);
  }

  function isTaskDone(state, taskId) {
    const key = String(taskId || '');
    if (key === HONEST_SPEND_TASK_ID) return isHonestSpendDone(state);
    const d = state.distance;
    return !!(state.taskChecks && state.taskChecks[d] && state.taskChecks[d][key]);
  }

  function setWeeklySpend(amount) {
    const state = load();
    const n = Math.max(0, Math.round(Number(amount) || 0));
    state.weeklySpend = n;
    if (n > 0) syncHonestSpendFlags(state, true);
    save(state);
    return state;
  }

  function switchDistance(days) {
    const state = load();
    const d = DISTANCES[days] ? Number(days) : 7;
    if (state.distance !== d) {
      state.distance = d;
      state.distanceProgress = 0;
      state.distanceStartedAt = Date.now();
      state.checkpointsDone = {};
      save(state);
    }
    return state;
  }

  /** Клик по вкладке: смена дистанции + раскрытие заданий; повтор на активной — свернуть. */
  function selectDistanceTab(days) {
    const state = load();
    const d = DISTANCES[days] ? Number(days) : 7;
    if (state.distance === d) {
      tasksOpen = !tasksOpen;
      return { state, tasksOpen, switched: false };
    }
    switchDistance(d);
    tasksOpen = true;
    return { state: load(), tasksOpen, switched: true };
  }

  function toggleTask(days, taskId) {
    const state = load();
    const d = DISTANCES[days] ? Number(days) : state.distance;
    if (!state.taskChecks[d]) state.taskChecks[d] = {};
    const key = String(taskId || '');
    if (!key) return state;
    if (key === HONEST_SPEND_TASK_ID) {
      // Сумма в «Сэкономлено» держит задание выполненным на всех вкладках
      if (weeklySpendSet(state)) {
        syncHonestSpendFlags(state, true);
        save(state);
        return state;
      }
      syncHonestSpendFlags(state, !isHonestSpendDone(state));
      save(state);
      return state;
    }
    state.taskChecks[d][key] = !state.taskChecks[d][key];
    save(state);
    return state;
  }

  function setTasksOpen(open) {
    tasksOpen = !!open;
    return tasksOpen;
  }

  function restartDistance() {
    const state = load();
    state.distanceProgress = 0;
    state.distanceStartedAt = Date.now();
    state.checkpointsDone = {};
    save(state);
    return state;
  }

  function markCleanDay(opts) {
    const state = load();
    if (state.careMode) {
      return { ok: false, error: 'Сначала режим бережной поддержки — курс временно закрыт.' };
    }
    const key = todayKey();
    if (state.lastCleanDay === key) {
      return { ok: false, error: 'Чистый день сегодня уже отмечен.', state };
    }
    const yKey = todayKey(Date.now() - 86400000);
    if (state.lastCleanDay === yKey) state.currentStreak = (state.currentStreak || 0) + 1;
    else state.currentStreak = 1;
    state.bestStreak = Math.max(state.bestStreak || 0, state.currentStreak);
    state.totalCleanDays = (state.totalCleanDays || 0) + 1;
    state.lastCleanDay = key;
    state.distanceProgress = (state.distanceProgress || 0) + 1;
    if (!state.distanceStartedAt) state.distanceStartedAt = Date.now();

    const daySave = dailySaveRub(state);
    state.savedMoney = Math.round(((Number(state.savedMoney) || 0) + daySave) * 10) / 10;

    const dist = DISTANCES[state.distance] || DISTANCES[7];
    const coins = dist.coins;
    let awarded = 0;
    if (global.LifeBank && typeof LifeBank.awardCoins === 'function') {
      const r = LifeBank.awardCoins(coins, {
        title: `Антиалкоголь · день ${state.distanceProgress}/${dist.id}`,
        sphere: SPHERE,
      });
      awarded = (r && r.awarded) || coins;
    } else if (global.LifeBank && typeof LifeBank.load === 'function') {
      const bank = LifeBank.load();
      bank.coinsBalance = (Number(bank.coinsBalance) || 0) + coins;
      if (typeof LifeBank.save === 'function') LifeBank.save(bank);
      awarded = coins;
    }

    const cp = state.distanceProgress;
    const needCp = CHECKPOINTS.indexOf(cp) >= 0 && cp < dist.id;
    if (needCp) state.checkpointsDone[String(cp)] = true;

    let completed = false;
    let gain = 0;
    if (state.distanceProgress >= dist.id) {
      completed = true;
      state.completedRounds[dist.id] = (state.completedRounds[dist.id] || 0) + 1;
      gain = dist.gain || 0;
      state.distanceProgress = dist.id; // держим полный круг до решения человека
    }

    save(state);
    return {
      ok: true,
      state,
      awarded,
      daySave,
      completed,
      gain,
      needCheckpointReport: needCp,
      checkpointDay: needCp ? cp : null,
      message: completed
        ? `Круг ${dist.id} дн. закрыт · +${awarded} монет` + (gain ? ` · +${gain}% к Здоровью` : '')
        : `Чистый день · +${awarded} монет` + (daySave ? ` · ≈${daySave} ₽` : ''),
    };
  }

  function anotherRound() {
    const state = load();
    state.distanceProgress = 0;
    state.distanceStartedAt = Date.now();
    state.checkpointsDone = {};
    save(state);
    return state;
  }

  function openCareMode(reason) {
    const state = load();
    state.careMode = true;
    state.careStage = 1;
    state.careNote = reason || state.careNote || '';
    save(state);
    return state;
  }

  function setCareStage(n) {
    const state = load();
    state.careStage = Math.min(4, Math.max(1, Number(n) || 1));
    save(state);
    return state;
  }

  function leaveCareToCourse() {
    const state = load();
    // Выход только если человек явно подтвердил — вызывается с UI
    state.careMode = false;
    save(state);
    return state;
  }

  function fmtMoney(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('ru-RU') + ' ₽';
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setPanelOpen(open) {
    panelOpen = !!open;
    if (!panelOpen) {
      spendPopOpen = false;
      tasksOpen = false;
    }
  }
  function togglePanel() {
    setPanelOpen(!panelOpen);
    return panelOpen;
  }
  function setSpendPop(open) {
    spendPopOpen = !!open;
  }

  function careHTML(state) {
    const stage = state.careStage || 1;
    const stages = [
      { n: 1, t: 'Безопасность сегодня', b: 'Не оставайтесь один на один с запоем. Уберите алкоголь из дома, попросите близкого быть на связи, пейте воду.' },
      { n: 2, t: 'Медицинский контур', b: 'При ломке, судорогах, спутанности — скорая 103. Планово: нарколог / психиатр-нарколог по месту жительства.' },
      { n: 3, t: 'Поддержка людей', b: 'Группы АА, анонимные консультации, доверенный человек. Курс «Антиалкоголь» вернётся, когда острый этап спадёт.' },
      { n: 4, t: 'Мягкий возврат', b: 'Когда врач/вы сами подтвердите стабильность — можно снова открыть курс с дистанции «7 дней · Старт».' },
    ];
    const cur = stages[stage - 1];
    return `<div class="aa-card aa-care" data-aa-root>
      <div class="aa-sum-bar">
        <button type="button" class="aa-sum" data-aa-toggle aria-expanded="true">
          <span class="aa-sum-left">
            <span class="aa-sum-top">
              <span class="aa-sum-title">Режим бережной поддержки</span>
              <span class="aa-badge warn">помощь</span>
            </span>
          </span>
        </button>
        <button type="button" class="aa-tool aa-chev-btn" data-aa-toggle aria-label="Свернуть" aria-expanded="true">
          <span class="aa-chev open" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="aa-body">
        <p class="aa-lead">Курс временно закрыт — сначала безопасность и профильная помощь.</p>
        <div class="aa-care-steps">${stages.map((s) =>
          `<button type="button" class="aa-care-pill${s.n === stage ? ' on' : ''}" data-aa-care-stage="${s.n}">${s.n}. ${esc(s.t)}</button>`
        ).join('')}</div>
        <div class="aa-care-body">
          <b>${esc(cur.t)}</b>
          <p>${esc(cur.b)}</p>
          <ul class="aa-care-contacts">
            <li><b>Скорая:</b> 103</li>
            <li><b>Телефон доверия:</b> 8-800-2000-122</li>
            <li>Нарколог / кризисный центр по месту жительства</li>
          </ul>
        </div>
        <button type="button" class="aa-link-btn" data-aa-leave-care>Вернуть курс (если стабильно)</button>
      </div>
    </div>`;
  }

  function passportSheetHTML(state) {
    const st = state || load();
    const dist = DISTANCES[st.distance] || DISTANCES[7];
    const cps = (dist.cps || []).join(', ');
    return `
      <div class="pass-head-meta">
        <span class="pass-diff">Дистанция ${esc(dist.tab)} · ${esc(dist.short)} · +${dist.coins} монет${dist.gain ? ` · +${dist.gain}%` : ''}</span>
      </div>
      <p class="pass-tagline">${esc(dist.focus)}</p>
      <section class="pass-sec"><h3>Что считать выполненным</h3>
        <ul>
          <li><b>Старт (10 сек):</b> ${esc(dist.start10)}</li>
          <li><b>Правило дня:</b> ${esc(dist.dayRule)}</li>
        </ul></section>
      <section class="pass-sec"><h3>Отчёт в чекпоинт</h3>
        <ul>
          <li>${esc(dist.report)}</li>
          <li><b>Точки:</b> день ${esc(cps)}</li>
        </ul></section>
      <section class="pass-sec"><h3>Награды</h3>
        <ul>
          <li>За полный круг ${dist.id} дн.: +${dist.coins} монет${dist.gain ? ` и +${dist.gain}% к сфере «Здоровье»` : ''}.</li>
          <li>Общие счётчики (чистые дни, лучшая серия, сэкономлено) сохраняются при смене или сбросе дистанции.</li>
        </ul></section>`;
  }

  function whySheetHTML() {
    return `
      <section class="pass-sec aa-howto">
        <h3>Как пользоваться курсом</h3>
        <ol>
          <li>Задайте недельный расход — ячейка «Сэкономлено ₽» или кнопка «Задать ₽/нед».</li>
          <li>Выберите темп 7 / 30 / 90 дн. — вкладка открывает чек-лист заданий этапа.</li>
          <li>Отмечайте каждый чистый день — при смене дистанции общая статистика не сгорает.</li>
        </ol>
      </section>
      <p class="pass-tagline">Логика освобождения по методу Аллена Карра — не «терпеть», а снять иллюзии вокруг алкоголя.</p>`
      + WHY_LOGIC.map((x, i) =>
        `<section class="pass-sec"><h3>${i + 1}. ${esc(x.t)}</h3><p>${esc(x.b)}</p></section>`
      ).join('');
  }

  function courseHTML(state, profile) {
    if (!shouldShowCourse(profile)) return '';
    const st = ensureCareIfNeeded(state || load(), profile, '');
    if (st.careMode) return careHTML(st);

    const dist = DISTANCES[st.distance] || DISTANCES[7];
    const prog = Math.min(dist.id, Number(st.distanceProgress) || 0);
    const pct = Math.min(100, Math.round((prog / dist.id) * 100));
    const markedToday = st.lastCleanDay === todayKey();
    const roundDone = prog >= dist.id;
    const streak = st.currentStreak || 0;
    const saved = fmtMoney(st.savedMoney || 0);
    const open = panelOpen;

    const showTasks = tasksOpen;
    const tabs = [7, 30, 90].map((d) => {
      const meta = DISTANCES[d];
      const on = st.distance === d;
      const gain = meta.gain ? ` · +${meta.gain}%` : '';
      const openCls = on && showTasks ? ' tasks-open' : '';
      return `<button type="button" class="aa-tab${on ? ' on' : ''}${openCls}" data-aa-dist="${d}"
        aria-expanded="${on && showTasks ? 'true' : 'false'}"
        title="Задания дистанции ${meta.tab}">[ ${meta.tab} · +${meta.coins}${gain} <span class="aa-tab-chev" aria-hidden="true">▾</span> ]</button>`;
    }).join('');

    const tasksList = showTasks
      ? `<div class="aa-tasks" data-aa-tasks>
          <div class="aa-tasks-h">Задания · ${esc(dist.tab)} · ${esc(dist.short)}
            <span class="aa-tasks-count">${(dist.tasks || []).filter((t) => isTaskDone(st, t.id)).length}/${(dist.tasks || []).length}</span>
          </div>
          ${(dist.tasks || []).map((t) => {
            const done = isTaskDone(st, t.id);
            const sharedCls = t.shared || t.id === HONEST_SPEND_TASK_ID ? ' shared' : '';
            return `<button type="button" class="aa-task${done ? ' done' : ''}${sharedCls}" data-aa-task="${esc(t.id)}" aria-pressed="${done ? 'true' : 'false'}">
              <span class="aa-task-box" aria-hidden="true">${done ? '✓' : ''}</span>
              <span class="aa-task-body"><b>[${esc(t.when)}]</b> ${esc(t.text)}</span>
            </button>`;
          }).join('')}
        </div>`
      : '';

    const spendSet = st.weeklySpend != null && Number.isFinite(Number(st.weeklySpend)) && Number(st.weeklySpend) > 0;
    const spendVal = spendSet ? String(st.weeklySpend) : '';
    const spendBadge = spendSet
      ? `<span class="aa-spend-badge set">Изм. ✎</span>`
      : `<span class="aa-spend-badge need">Задать ₽/нед ✎</span>`;
    const spendPop = spendPopOpen
      ? `<span class="aa-spend-pop" data-aa-spend-pop>
          <input type="number" min="0" step="100" inputmode="numeric" data-aa-spend-input
            placeholder="₽/нед" value="${esc(spendVal)}" aria-label="Траты на алкоголь в неделю" />
          <button type="button" class="aa-mini" data-aa-spend-save>OK</button>
        </span>`
      : '';

    return `<div class="aa-card${open ? ' is-open' : ''}" data-aa-root style="--sc:#39ff88">
      <div class="aa-sum-bar">
        <button type="button" class="aa-sum" data-aa-toggle aria-expanded="${open ? 'true' : 'false'}">
          <span class="aa-sum-left">
            <span class="aa-sum-top">
              <span class="aa-sum-title">Курс: Антиалкоголь</span>
              <span class="aa-badge">7 ↔ 30 ↔ 90 дн.</span>
            </span>
          </span>
          <span class="aa-sum-meta">Серия: ${streak} дн. · Сэкономлено: ${esc(saved)}</span>
        </button>
        <button type="button" class="aa-tool aa-why" data-aa-why title="Почему так · Логика освобождения" aria-label="Почему так · Логика освобождения">?</button>
        <button type="button" class="aa-tool aa-chev-btn" data-aa-toggle aria-expanded="${open ? 'true' : 'false'}" aria-label="${open ? 'Свернуть' : 'Раскрыть'}">
          <span class="aa-chev${open ? ' open' : ''}" aria-hidden="true">▾</span>
        </button>
      </div>
      ${open ? `<div class="aa-body">
        <div class="aa-stats3">
          <div><b>${st.totalCleanDays || 0}</b><span>Чистых дней</span></div>
          <div><b>${st.bestStreak || 0}</b><span>Лучшая серия</span></div>
          <div class="aa-saved-cell" data-aa-spend-toggle role="button" tabindex="0"
            title="Недельные траты на алкоголь" aria-label="${spendSet ? 'Изменить недельные траты' : 'Задать недельные траты'}">
            <b>${esc(saved)}</b>
            <span class="aa-saved-label">Сэкономлено ₽</span>
            ${spendBadge}
            ${spendPop}
          </div>
        </div>
        <div class="aa-tabs-row">${tabs}</div>
        ${tasksList}
        <div class="aa-progress">
          <div class="aa-rail"><i style="width:${pct}%"></i></div>
          <div class="aa-prog-meta">Дистанция <b>${prog}</b> / ${dist.id} · кругов: ${st.completedRounds[dist.id] || 0}</div>
        </div>
        ${(() => {
          const next = (dist.tasks || []).find((t) => !isTaskDone(st, t.id));
          if (!next) return '';
          const short = String(next.text || '').length > 96
            ? `${String(next.text).slice(0, 93)}…`
            : next.text;
          return `<button type="button" class="aa-next-task" data-aa-task="${esc(next.id)}" aria-pressed="false" title="Задание дистанции">
            <span class="aa-task-box" aria-hidden="true"></span>
            <span class="aa-task-body"><b>[${esc(next.when)}]</b> ${esc(short)}</span>
          </button>`;
        })()}
        <div class="aa-actions">
          ${roundDone
            ? `<button type="button" class="aa-btn" data-aa-another>ЕЩЁ КРУГ НА ${dist.id} ДН.</button>`
            : `<button type="button" class="aa-btn" data-aa-mark ${markedToday ? 'disabled' : ''}>${markedToday ? '✓ ЧИСТЫЙ ДЕНЬ ОТМЕЧЕН' : 'ОТМЕТИТЬ ЧИСТЫЙ ДЕНЬ'}</button>`}
          <button type="button" class="aa-link-btn" data-aa-restart>Сбросить текущую дистанцию</button>
        </div>
      </div>` : ''}
    </div>`;
  }

  global.AntiAlcohol = {
    KEY,
    DISTANCES,
    HONEST_SPEND_TASK_ID,
    WHY_LOGIC,
    load,
    save,
    shouldShowCourse,
    detectHeavyAddiction,
    ensureCareIfNeeded,
    setWeeklySpend,
    switchDistance,
    selectDistanceTab,
    toggleTask,
    setTasksOpen,
    restartDistance,
    markCleanDay,
    anotherRound,
    openCareMode,
    setCareStage,
    leaveCareToCourse,
    setPanelOpen,
    togglePanel,
    setSpendPop,
    energyStatus,
    courseHTML,
    careHTML,
    passportSheetHTML,
    whySheetHTML,
    todayKey,
  };
})(typeof window !== 'undefined' ? window : globalThis);
