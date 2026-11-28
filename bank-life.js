/**
 * Банк жизни — монеты, 90-дневный цикл, выписка, витрина наград.
 * Не связан с голосовым Навигатором: разговоры монет не дают.
 */
(function (global) {
  'use strict';

  const BANK_KEY = 'navigator.bank.v1';
  const DAY_MS = 86400000;

  /** Подставляйте реальные промокоды сюда — витрина читает только этот объект. */
  const REWARDS_CATALOG = {
    box3day: {
      id: 'box3day',
      title: 'Бокс-сюрприз',
      cost: 1000,
      kind: 'loot',
      blurb: 'Открытие за 1000 монет · примерно раз в 2–3 недели при шагах +20/+40/+60.',
      pools: [
        {
          weight: 50,
          label: 'Внутриигровой бонус',
          items: [
            {
              id: 'shield-freeze-1',
              title: 'Щит «Заморозка 1 дня»',
              code: 'SHIELD-1DAY',
              note: 'Пропуск одного дня без потери серии визитов и маршрута 90 дней',
              effect: 'shield1',
            },
            {
              id: 'boost-x2-next',
              title: 'Бустер «x2 монеты»',
              code: 'BOOST-X2-NEXT',
              note: 'Удваивает монеты за следующее закрытие шага',
              effect: 'x2next',
            },
            {
              id: 'coins-plus-100',
              title: '+100 монет',
              code: 'COINS-PLUS-100',
              note: 'Сразу на баланс Банка жизни',
              effect: 'coins100',
            },
          ],
        },
        {
          weight: 35,
          label: 'Партнёрская скидка',
          items: [
            { id: 'food-ready-10', title: '−10% на готовую еду', code: 'NAV-FOOD-10', note: 'Партнёрский промокод · полезная еда / рацион' },
            { id: 'grocery-15', title: '−15% на доставку еды', code: 'NAV-GROCERY-15', note: 'Партнёрский промокод · доставка готовой еды' },
          ],
        },
        {
          weight: 15,
          label: 'Джекпот',
          items: [
            { id: 'pizza-cheat', title: 'Промокод на пиццу', code: 'NAV-PIZZA', note: 'Редкий джекпот · подставьте свой код' },
          ],
        },
      ],
    },
    guaranteed: [
      {
        id: 'ration',
        title: 'Готовый рацион',
        cost: 1400,
        code: 'NAV-RATION',
        blurb: 'Прямой обмен без рандома · промокод на рацион',
      },
      {
        id: 'pizza',
        title: 'Пицца',
        cost: 1200,
        code: 'NAV-PIZZA-FIX',
        blurb: 'Прямой обмен · промокод на пиццу',
      },
      {
        id: 'access',
        title: 'Продление доступа',
        cost: 2000,
        code: 'NAV-ACCESS',
        blurb: 'Прямой обмен · продление доступа (внутренний код)',
      },
    ],
    milestones: [
      { day: 3, title: 'Чекпоинт 3-го дня', costHint: 1000, note: 'Голосовой отчёт · без доп. монет · стартовый бокс отдельно' },
      { day: 30, title: 'Чекпоинт «Разгон»', note: 'Отчёт этапа · бонус +100 только после голосового среза' },
      { day: 60, title: 'Чекпоинт «Закрепление»', note: 'Отчёт этапа · бонус +100 только после голосового среза' },
      { day: 90, title: 'Финал 90 дней', note: 'Финальный отчёт · бонус +100 только после голосового среза' },
    ],
  };

  function todayKey(t) {
    const d = new Date(t == null ? Date.now() : t);
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }

  function dateLabel(ts) {
    const t = Number(ts) || Date.now();
    const key = todayKey(t);
    const y = todayKey(Date.now() - DAY_MS);
    if (key === todayKey()) return 'Сегодня';
    if (key === y) return 'Вчера';
    return new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function defaultState() {
    return {
      coinsBalance: 0,
      streakDays: 0,
      lastVisitDay: 0,
      cycleActive: false,
      cycle90Progress: 0,
      cycleRouteDays: 0,
      cycleDifficulty: '',
      cycleStartedAt: 0,
      lastCycleCloseDay: 0,
      cycleStepId: '',
      cycleStepSphere: '',
      cycleStepTitle: '',
      lastCycleBonusDay: 0,
      closesTotal: 0,
      closesToday: 0,
      closesDayKey: 0,
      claimedMilestones: [],
      starterBoxClaimed: false,
      streakShieldCharges: 0,
      lastShieldUseDay: 0,
      stepCoinBoostCharges: 0,
      lastVoiceReports: [],
      lastPhotoProofs: [],
      voiceReportDays: [],
      stageCoinsEarned: 0,
      stageBaseline: null,
      pendingStageReport: null,
      stageReports: [],
      stageTaskPaid: {},
      inventory: [],
      transactions: [],
    };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(BANK_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return defaultState();
      const state = Object.assign(defaultState(), raw, {
        transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
        claimedMilestones: Array.isArray(raw.claimedMilestones) ? raw.claimedMilestones : [],
        inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
        lastVoiceReports: Array.isArray(raw.lastVoiceReports) ? raw.lastVoiceReports.slice(0, 3) : [],
        lastPhotoProofs: Array.isArray(raw.lastPhotoProofs) ? raw.lastPhotoProofs.slice(0, 5) : [],
        voiceReportDays: Array.isArray(raw.voiceReportDays)
          ? raw.voiceReportDays.map(Number).filter((n) => n > 0).slice(-40)
          : [],
        stageReports: Array.isArray(raw.stageReports) ? raw.stageReports : [],
        stageBaseline: raw.stageBaseline && typeof raw.stageBaseline === 'object' ? raw.stageBaseline : null,
        pendingStageReport: raw.pendingStageReport && typeof raw.pendingStageReport === 'object'
          ? raw.pendingStageReport : null,
        stageTaskPaid: raw.stageTaskPaid && typeof raw.stageTaskPaid === 'object' ? raw.stageTaskPaid : {},
      });
      // Миграция: цикл живёт только от закрытий шагов, не от визитов
      if (!raw.cycleActive) {
        if ((raw.closesTotal || 0) > 0 && (raw.cycle90Progress || 0) > 0) {
          state.cycleActive = true;
        } else {
          state.cycleActive = false;
          state.cycle90Progress = 0;
        }
      }
      return state;
    } catch {
      return defaultState();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(BANK_KEY, JSON.stringify(state));
    } catch { /* ignore */ }
  }

  /** Голосовые чекпоинты 30-дневного этапа (средний / трудный). */
  const STAGE_VOICE_DAYS = [5, 10, 15, 25];
  const STAGE_FINALE_DAY = 30;
  const STAGE_CHECKPOINTS = [
    { stageDay: 5, kind: 'mic', label: 'День 5' },
    { stageDay: 10, kind: 'mic', label: 'День 10' },
    { stageDay: 15, kind: 'mic', label: 'День 15' },
    { stageDay: 25, kind: 'mic', label: 'День 25' },
    { stageDay: 30, kind: 'finale', label: 'День 30 · итог' },
  ];
  const EASY_CHECKPOINTS = [
    { stageDay: 5, kind: 'mic', label: 'День 5' },
    { stageDay: 7, kind: 'finale', label: 'День 7 · итог' },
  ];

  /** Срок маршрута по сложности шага: easy=7, medium=30, hard=90. */
  function routeDaysFromHard(hard) {
    const h = Number(hard) || 2;
    if (h <= 1) return 7;
    if (h >= 3) return 90;
    return 30;
  }

  function resolveRouteDays(state, step) {
    // Если передан шаг — срок по его сложности (лёгкий 7, не чужой cycleRouteDays=30)
    if (step) return routeDaysFromHard(stepHard(step));
    const stored = state && Number(state.cycleRouteDays);
    if (stored === 7 || stored === 30 || stored === 90) return stored;
    return 90;
  }

  function checkpointsForRoute(routeDays) {
    if (Number(routeDays) === 7) return EASY_CHECKPOINTS;
    return STAGE_CHECKPOINTS;
  }

  /**
   * Полоска прогресса зависит от срока маршрута:
   * 7 — один спринт; 30 — один месяц; 90 — 3 этапа по 30.
   */
  function phaseOf(day, routeDays) {
    const max = Number(routeDays) === 7 || Number(routeDays) === 30 || Number(routeDays) === 90
      ? Number(routeDays)
      : 90;
    const d = Math.max(0, Math.min(max, Number(day) || 0));

    if (max === 7) {
      if (d < 1) {
        return {
          id: 0, name: 'Не запущен', mult: 1, stageOf: 1, stageDay: 0, stageNeed: 7,
          pct: 0, badges: [], label: 'Маршрут 7 дней', totalDay: 0, routeDays: 7,
        };
      }
      return {
        id: 1, name: 'Спринт', mult: 1, stageOf: 1, stageDay: d, stageNeed: 7,
        pct: Math.min(100, Math.round((d / 7) * 100)),
        badges: d >= 7 ? [{ day: 7, label: '7д ✓' }] : [],
        label: `День ${d} из 7`, totalDay: d, routeDays: 7,
      };
    }

    if (max === 30) {
      if (d < 1) {
        return {
          id: 0, name: 'Не запущен', mult: 1, stageOf: 1, stageDay: 0, stageNeed: 30,
          pct: 0, badges: [], label: 'Маршрут 30 дней', totalDay: 0, routeDays: 30,
        };
      }
      return {
        id: 1, name: 'Месяц', mult: 1, stageOf: 1, stageDay: d, stageNeed: 30,
        pct: Math.min(100, Math.round((d / 30) * 100)),
        badges: d >= 30 ? [{ day: 30, label: '30д ✓' }] : [],
        label: `День ${d} из 30`, totalDay: d, routeDays: 30,
      };
    }

    // 90 дней = 3 этапа по 30
    if (d < 1) {
      return {
        id: 0, name: 'Не запущен', mult: 1, stageOf: 3, stageDay: 0, stageNeed: 30,
        pct: 0, badges: [], label: 'Этап 1 из 3 · Разгон', totalDay: 0, routeDays: 90,
      };
    }
    let id;
    let name;
    let stageBase;
    let mult;
    if (d <= 30) {
      id = 1; name = 'Разгон'; stageBase = 0; mult = 1;
    } else if (d <= 60) {
      id = 2; name = 'Закрепление'; stageBase = 30; mult = 1.5;
    } else {
      id = 3; name = 'Автопилот'; stageBase = 60; mult = 1.25;
    }
    const stageDay = Math.min(30, Math.max(0, d - stageBase));
    const pct = Math.min(100, Math.round((stageDay / 30) * 100));
    const badges = [];
    if (d >= 30) badges.push({ day: 30, label: '30д ✓' });
    if (d >= 60) badges.push({ day: 60, label: '60д ✓' });
    return {
      id, name, mult, stageOf: 3, stageDay, stageNeed: 30, pct, badges,
      label: `Этап ${id} из 3 · ${name}`, totalDay: d, routeDays: 90,
    };
  }

  function stageDayOf(cycleDay, routeDays) {
    const max = Number(routeDays) || 90;
    const d = Math.max(0, Math.min(max, Number(cycleDay) || 0));
    if (d < 1) return 0;
    if (max === 7 || max === 30) return d;
    if (d <= 30) return d;
    if (d <= 60) return d - 30;
    return d - 60;
  }

  function isStageVoiceDay(cycleDay, stateOrRoute) {
    const routeDays = typeof stateOrRoute === 'number'
      ? stateOrRoute
      : resolveRouteDays(stateOrRoute);
    const sd = stageDayOf(cycleDay, routeDays);
    if (routeDays === 7) return sd === 5;
    return STAGE_VOICE_DAYS.includes(sd);
  }

  function isStageFinaleDay(cycleDay, stateOrRoute) {
    const routeDays = typeof stateOrRoute === 'number'
      ? stateOrRoute
      : resolveRouteDays(stateOrRoute);
    const d = Math.max(0, Number(cycleDay) || 0);
    if (routeDays === 7) return d === 7;
    if (routeDays === 30) return d === 30;
    return stageDayOf(d, 90) === STAGE_FINALE_DAY;
  }

  function daysWordRu(n) {
    const x = Math.abs(Number(n) || 0) % 100;
    const n1 = x % 10;
    if (x > 10 && x < 20) return 'дней';
    if (n1 === 1) return 'день';
    if (n1 >= 2 && n1 <= 4) return 'дня';
    return 'дней';
  }

  /** До следующего голосового чек-ина (зависит от срока маршрута). */
  function bonusBeacon(day, stateOrRoute) {
    const routeDays = typeof stateOrRoute === 'number'
      ? stateOrRoute
      : resolveRouteDays(stateOrRoute);
    const d = Math.max(0, Math.min(routeDays, Number(day) || 0));
    const cps = checkpointsForRoute(routeDays).map((c) => c.stageDay);
    const finaleDay = cps[cps.length - 1];
    if (d < 1) {
      return {
        left: cps[0],
        nextAt: cps[0],
        today: false,
        label: `До голосового чек-ина (день ${cps[0]}): осталось ${cps[0]} ${daysWordRu(cps[0])}`,
      };
    }
    const sd = stageDayOf(d, routeDays);
    if (cps.includes(sd)) {
      if (sd === finaleDay) {
        return {
          left: 0,
          nextAt: d,
          today: true,
          finale: true,
          label: `Сегодня итог маршрута — голосовой отчёт (+100)`,
        };
      }
      return {
        left: 0,
        nextAt: d,
        today: true,
        label: `Сегодня голосовой чек-ин (день ${sd}) — микро-отчёт обязателен`,
      };
    }
    const next = cps.find((c) => c > sd);
    if (!next) {
      return { left: 0, nextAt: d, today: false, label: 'Чекпоинты пройдены' };
    }
    const left = next - sd;
    const kind = next === finaleDay ? 'итог' : `день ${next}`;
    return {
      left,
      nextAt: d + left,
      today: false,
      label: `До голосового чек-ина (${kind}): осталось ${left} ${daysWordRu(left)}`,
    };
  }

  function cycleStageView(day, stateOrRoute) {
    const routeDays = typeof stateOrRoute === 'number'
      ? stateOrRoute
      : resolveRouteDays(stateOrRoute);
    const phase = phaseOf(day, routeDays);
    const beacon = bonusBeacon(day, routeDays);
    return { phase, beacon, day: phase.totalDay, routeDays };
  }

  function markVoiceReportDay(state, day) {
    const max = resolveRouteDays(state);
    const d = Math.max(0, Math.min(max, Number(day) || 0));
    if (d < 1) return state;
    const list = Array.isArray(state.voiceReportDays) ? state.voiceReportDays.map(Number) : [];
    if (!list.includes(d)) {
      state.voiceReportDays = [...list, d].sort((a, b) => a - b).slice(-40);
    }
    return state;
  }

  /**
   * Отметки голосовых чекпоинтов текущего маршрута/этапа.
   */
  function microReportMarks(cycleDay, state, step) {
    const s = state || load();
    const routeDays = resolveRouteDays(s, step);
    const d = Math.max(0, Math.min(routeDays, Number(cycleDay) || 0));
    const phase = phaseOf(d < 1 ? 1 : d, routeDays);
    const cps = checkpointsForRoute(routeDays);
    const stageBase = routeDays === 90
      ? (phase.id <= 1 ? 0 : phase.id === 2 ? 30 : 60)
      : 0;
    const denom = routeDays === 90 ? 30 : routeDays;
    const doneSet = new Set((s.voiceReportDays || []).map(Number));
    const stageDone = new Set((s.stageReports || []).map((r) => Number(r.day)));
    const marks = cps.map((cp) => {
      const abs = stageBase + cp.stageDay;
      const done = doneSet.has(abs) || (cp.kind === 'finale' && stageDone.has(abs));
      return {
        absDay: abs,
        stageDay: cp.stageDay,
        kind: cp.kind,
        label: cp.label,
        left: `${(cp.stageDay / denom) * 100}%`,
        done,
        today: d === abs,
        due: d > abs && !done,
        upcoming: d < abs,
      };
    }).filter((m) => m.absDay <= routeDays);
    return {
      marks,
      phase,
      routeDays,
      doneCount: marks.filter((m) => m.done).length,
      total: marks.length,
    };
  }

  const STAGE_REPORT_META = {
    7: {
      day: 7,
      title: 'Итог 7 дней · Спринт завершён',
      nextLabel: null,
    },
    30: {
      day: 30,
      title: 'Итоги Этапа 1 (30 дней) · Разгон завершён',
      nextLabel: 'Этап 2 из 3 · Закрепление',
    },
    60: {
      day: 60,
      title: 'Итоги Этапа 2 (60 дней) · Закрепление',
      nextLabel: 'Этап 3 из 3 · Автопилот',
    },
    90: {
      day: 90,
      title: 'Финал 90 дней · Привычка закреплена',
      nextLabel: null,
    },
  };

  function stageReportMetaFor(day, routeDays) {
    const d = Number(day) || 0;
    const rd = Number(routeDays) || 90;
    if (rd === 7 && d === 7) return STAGE_REPORT_META[7];
    if (rd === 30 && d === 30) {
      return {
        day: 30,
        title: 'Итог 30 дней · Маршрут завершён',
        nextLabel: null,
      };
    }
    if (rd === 90) return STAGE_REPORT_META[d] || null;
    return null;
  }

  /** % к сфере только по финалу маршрута: easy 0, medium +1, hard +3. */
  function sphereGainForRoute(routeDays) {
    const rd = Number(routeDays) || 0;
    if (rd === 30) return 1;
    if (rd === 90) return 3;
    return 0;
  }
  const STAGE_REPORT_BONUS = 100;

  function resetStageTracking(state, baseline) {
    state.stageCoinsEarned = 0;
    state.stageBaseline = baseline || null;
  }

  function stageReportAlreadyDone(state, day) {
    return (state.stageReports || []).some((r) => Number(r.day) === Number(day));
  }

  function buildPendingStageReport(state, day) {
    const routeDays = resolveRouteDays(state);
    const meta = stageReportMetaFor(day, routeDays);
    if (!meta) return null;
    const base = state.stageBaseline || {};
    const cat = (global.StepsCatalog && state.cycleStepId)
      ? global.StepsCatalog.byId(state.cycleStepId)
      : null;
    const hint = stepReportHint(cat || { id: state.cycleStepId, title: state.cycleStepTitle });
    return {
      day,
      title: meta.title,
      nextLabel: meta.nextLabel,
      routeDays,
      sphere: state.cycleStepSphere || '',
      stepTitle: state.cycleStepTitle || '',
      stepId: state.cycleStepId || '',
      proofType: hint.proofType,
      reportPrompt: hint.reportPrompt,
      reportExample: hint.reportExample,
      sphereFrom: base.spherePct != null ? base.spherePct : null,
      sphereTo: null,
      wheelFrom: base.wheelPct != null ? base.wheelPct : null,
      wheelTo: null,
      coinsEarned: Math.max(0, Number(state.stageCoinsEarned) || 0),
      bonus: STAGE_REPORT_BONUS,
      createdAt: Date.now(),
    };
  }

  function pushTx(state, tx) {
    const row = Object.assign({
      id: uid('tx'),
      timestamp: Date.now(),
      dateLabel: dateLabel(Date.now()),
      type: 'earn',
      coinsDelta: 0,
      wheelDeltaText: '',
      sphere: '',
      title: '',
    }, tx);
    state.transactions.unshift(row);
    if (state.transactions.length > 400) state.transactions.length = 400;
    return row;
  }

  function applyCoins(state, delta, meta) {
    const n = Math.round(Number(delta) || 0);
    if (!n && !(meta && meta.type === 'wheel_shift')) return null;
    state.coinsBalance = Math.max(0, Math.round((Number(state.coinsBalance) || 0) + n));
    return pushTx(state, Object.assign({ coinsDelta: n }, meta || {}));
  }

  function ensureCloseDay(state) {
    const key = todayKey();
    if (state.closesDayKey !== key) {
      state.closesDayKey = key;
      state.closesToday = 0;
    }
  }

  function dailyCloseLimit() {
    return 1; // жёстко: 1 закрытие шага в календарные сутки
  }

  // Плоские ставки: 3-й день маршрута — только микро-отчёт, без повышенной выплаты
  const COINS_BY_HARD = {
    1: { day: 20, bonus3: 20, label: 'Лёгкий' },
    2: { day: 40, bonus3: 40, label: 'Средний' },
    3: { day: 60, bonus3: 60, label: 'Трудный' },
  };

  function stepHard(step) {
    return Math.min(3, Math.max(1, Number(step && step.hard) || 2));
  }

  function coinRates(stepOrHard) {
    const hard = typeof stepOrHard === 'number' ? stepOrHard : stepHard(stepOrHard);
    return COINS_BY_HARD[hard] || COINS_BY_HARD[2];
  }

  function isSleepStep(step) {
    const id = String((step && step.id) || '');
    const title = String((step && step.title) || '');
    return /sleep|сон|режим/i.test(id) || /сон|режим дня|лечь спать/i.test(title);
  }

  function catalogEntry(step) {
    if (step && step.catalog) return step.catalog;
    if (step && step.timeWindow) return step;
    if (global.StepsCatalog && step && step.id) return global.StepsCatalog.byId(step.id);
    return null;
  }

  function isMorningStep(step) {
    const cat = catalogEntry(step);
    if (cat && cat.timeWindow) {
      const end = Number(cat.timeWindow.endHour);
      return Number(cat.timeWindow.startHour) <= 6 && end > 6 && end <= 12;
    }
    if (isSleepStep(step)) return true;
    const blob = [
      (step && step.id) || '',
      (step && step.title) || '',
      (step && step.text) || '',
    ].join(' ');
    return /утр|morning|завтрак|подъ[её]м|рассвет|зарядк/i.test(blob);
  }

  /** Окно суток вместо таймера «с момента старта». */
  function lockStatus(goal, step, now) {
    const h = new Date(now || Date.now()).getHours();
    const cat = catalogEntry(step);
    if (cat && cat.timeWindow) {
      const start = Number(cat.timeWindow.startHour) || 0;
      const end = Number(cat.timeWindow.endHour) || 24;
      const ok = h >= start && h < end;
      const label = cat.timeWindow.label || `${start}:00–${end}:00`;
      return {
        ok,
        reason: ok ? '' : `Шаг закрывается в окне: ${label}.`,
        unlockAt: null,
        kind: 'window',
        window: label,
        morning: start <= 6 && end <= 12,
      };
    }
    if (isMorningStep(step)) {
      const ok = h >= 6 && h < 12;
      return {
        ok,
        reason: ok ? '' : 'Утренний шаг закрывается с 06:00 до 12:00.',
        unlockAt: null,
        kind: 'window',
        window: '06:00–12:00',
        morning: true,
      };
    }
    const ok = h >= 12;
    return {
      ok,
      reason: ok ? '' : 'Дневной/вечерний шаг закрывается после 12:00.',
      unlockAt: null,
      kind: 'window',
      window: 'после 12:00',
      morning: false,
    };
  }

  /** Какой день маршрута будет после ближайшего закрытия (для превью награды). */
  function previewCycleDayAfterClose(state) {
    const s = state || load();
    const max = resolveRouteDays(s);
    const key = todayKey();
    if (s.lastCycleCloseDay === key && s.cycleActive && (s.cycle90Progress || 0) > 0) {
      return Math.max(1, Math.min(max, s.cycle90Progress || 1));
    }
    const yKey = todayKey(Date.now() - DAY_MS);
    if (!s.cycleActive || !(s.cycle90Progress > 0)) return 1;
    if (s.lastCycleCloseDay === yKey) return Math.min(max, (s.cycle90Progress || 1) + 1);
    return 1;
  }

  /** Нужен ли голосовой микро-отчёт при ближайшем закрытии. */
  function isBonus3Day(state) {
    const s = state || load();
    return isStageVoiceDay(previewCycleDayAfterClose(s), s);
  }

  function isMicReportRequired(state) {
    const s = state || load();
    return isStageVoiceDay(previewCycleDayAfterClose(s), s);
  }

  /** Награда по сложности: лёгкий +20, средний +40, трудный +60 (без надбавки на 3-й день). */
  function coinsForStep(step) {
    return coinRates(step).day;
  }

  /** Ключ выплаты задания этапа: строго один раз навсегда (даже после повторного старта шага). */
  function stageTaskOnceKey(stepId, taskId) {
    return `stageTask:${stepId}:${taskId}`;
  }

  function isStageTaskPaid(onceKeyOrStepId, taskId) {
    const s = load();
    const payKey = taskId != null
      ? stageTaskOnceKey(onceKeyOrStepId, taskId)
      : String(onceKeyOrStepId || '');
    if (!payKey) return false;
    return !!(s.stageTaskPaid && s.stageTaskPaid[payKey]);
  }

  /** Начислить монеты (курс Антиалкоголь и др. модули). */
  function awardCoins(amount, meta) {
    const s = load();
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (!n) return { ok: false, awarded: 0, state: s };
    // Антидубль заданий этапа: один ключ stepId|taskId — одна выплата навсегда
    const payKey = meta && meta.onceKey ? String(meta.onceKey) : '';
    if (payKey) {
      if (!s.stageTaskPaid || typeof s.stageTaskPaid !== 'object') s.stageTaskPaid = {};
      if (s.stageTaskPaid[payKey]) {
        return { ok: false, awarded: 0, already: true, state: s };
      }
    }
    applyCoins(s, n, {
      type: 'earn',
      title: (meta && meta.title) || 'Награда',
      sphere: (meta && meta.sphere) || '',
      wheelDeltaText: (meta && meta.wheelDeltaText) || `+${n}`,
    });
    if (payKey) {
      if (!s.stageTaskPaid || typeof s.stageTaskPaid !== 'object') s.stageTaskPaid = {};
      s.stageTaskPaid[payKey] = true;
    }
    save(s);
    return { ok: true, awarded: n, state: s };
  }

  /** Штраф за отмену / смену шага с активным маршрутом. */
  const CANCEL_STEP_COST = 100;
  /** Анти-срыв: зафиксировать пропуск без обнуления серии (−20 монет или −1 день). */
  const SOFT_SKIP_COST = 20;

  /** Есть ли разрыв суточного окна (последнее закрытие старше вчера). */
  function cycleHasCloseGap(state) {
    const s = state || load();
    if (!s.cycleActive || !(s.cycle90Progress > 0) || !s.lastCycleCloseDay) return false;
    const key = todayKey();
    const yKey = todayKey(Date.now() - DAY_MS);
    if (s.lastCycleCloseDay === key || s.lastCycleCloseDay === yKey) return false;
    return true;
  }

  /**
   * Анти-срыв: зафиксировать пропуск и продолжить.
   * Серия не сгорает в 0: мост через lastCycleCloseDay = сегодня.
   * Штраф: −20 монет (если хватает баланса) иначе откат прогресса на 1 день (пол ≥ 1).
   */
  function softSkipCycleDay(state) {
    const s = state || load();
    if (!s.cycleActive || !(s.cycle90Progress > 0)) {
      return { ok: false, error: 'Нет активного маршрута' };
    }
    const key = todayKey();
    if (s.lastCycleCloseDay === key) {
      return { ok: false, error: 'Сегодня уже закрыто или пропуск уже зафиксирован' };
    }
    if (!cycleHasCloseGap(s)) {
      return { ok: false, error: 'Пропуска ещё нет — можно просто закрыть шаг сегодня' };
    }
    const bal = Math.max(0, Number(s.coinsBalance) || 0);
    let mode = 'coins';
    let charged = 0;
    let rolled = 0;
    if (bal >= SOFT_SKIP_COST) {
      charged = SOFT_SKIP_COST;
      applyCoins(s, -charged, {
        type: 'spend',
        title: 'Пропуск дня · продолжить',
        wheelDeltaText: `−${charged} · анти-срыв`,
      });
    } else {
      mode = 'rollback';
      const prev = Math.max(1, Number(s.cycle90Progress) || 1);
      s.cycle90Progress = Math.max(1, prev - 1);
      rolled = prev - s.cycle90Progress;
    }
    // Мост: сегодня «обработано», завтра закрытие продолжит серию
    s.lastCycleCloseDay = key;
    s._lastSoftSkip = { at: Date.now(), mode, charged, rolled, day: s.cycle90Progress };
    save(s);
    return {
      ok: true,
      mode,
      charged,
      rolled,
      progress: s.cycle90Progress,
      routeDays: resolveRouteDays(s),
      message: mode === 'coins'
        ? `Пропуск зафиксирован · −${charged} монет · серия сохранена (день ${s.cycle90Progress})`
        : `Пропуск зафиксирован · откат на ${rolled || 1} дн. · серия сохранена (день ${s.cycle90Progress})`,
    };
  }

  function resetCycleRoute(state, opts) {
    const s = state || load();
    const charge = !!(opts && opts.chargeCancel);
    let charged = 0;
    if (charge) {
      const bal = Math.max(0, Number(s.coinsBalance) || 0);
      charged = Math.min(CANCEL_STEP_COST, bal);
      if (charged > 0) {
        applyCoins(s, -charged, {
          type: 'spend',
          title: 'Отмена шага',
          wheelDeltaText: `−${charged} · сброс маршрута`,
        });
      }
    }
    s.cycleActive = false;
    s.cycle90Progress = 0;
    s.cycleRouteDays = 0;
    s.cycleDifficulty = '';
    s.cycleStartedAt = 0;
    s.lastCycleCloseDay = 0;
    s.cycleStepId = '';
    s.cycleStepSphere = '';
    s.cycleStepTitle = '';
    s.claimedMilestones = [];
    s.pendingStageReport = null;
    s.voiceReportDays = [];
    resetStageTracking(s, null);
    save(s);
    s._lastCancelCharge = charged;
    return s;
  }

  const HARD_UNLOCK_STREAK = 14;
  const CLICHE_RE = /^(вс[её]\s+супер|вс[её]\s+ок|вс[её]\s+нормально|сделал|сделала|ок|окей|норм|готово|выполнил|выполнила|да|хорошо|супер|отлично|как обычно|то же самое|тоже самое)$/i;
  const CLICHE_SOFT_RE = /\b(вс[её]\s+супер|вс[её]\s+ок|просто сделал|как всегда|как обычно|то же самое|без изменений)\b/i;

  function hardStepsUnlocked(state) {
    const s = state || load();
    return (Number(s.streakDays) || 0) >= HARD_UNLOCK_STREAK;
  }

  function canStartHardStep(step, state) {
    if (stepHard(step) < 3) return { ok: true, unlocked: true };
    const s = state || load();
    if (hardStepsUnlocked(s)) return { ok: true, unlocked: true, streakDays: s.streakDays || 0 };
    return {
      ok: false,
      unlocked: false,
      streakDays: s.streakDays || 0,
      need: HARD_UNLOCK_STREAK,
      error: 'Откроется после 14 дней серии',
    };
  }

  function normalizeReportText(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/[ё]/g, 'е')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function reportTokens(raw) {
    return normalizeReportText(raw).split(/\s+/).filter((w) => w.length > 1);
  }

  /** Сходство 0..1 по пересечению токенов (Жаккар) + доля общего префикса. */
  function reportSimilarity(a, b) {
    const ta = reportTokens(a);
    const tb = reportTokens(b);
    if (!ta.length || !tb.length) return 0;
    const na = normalizeReportText(a);
    const nb = normalizeReportText(b);
    if (na === nb) return 1;
    if (na.includes(nb) || nb.includes(na)) {
      const shorter = Math.min(na.length, nb.length);
      const longer = Math.max(na.length, nb.length);
      if (shorter / longer >= 0.7) return Math.max(0.71, shorter / longer);
    }
    const setA = new Set(ta);
    const setB = new Set(tb);
    let inter = 0;
    for (const w of setA) if (setB.has(w)) inter += 1;
    const union = setA.size + setB.size - inter;
    const jaccard = union ? inter / union : 0;
    // биграммы слов
    const bi = (arr) => {
      const out = new Set();
      for (let i = 0; i < arr.length - 1; i++) out.add(arr[i] + ' ' + arr[i + 1]);
      return out;
    };
    const ba = bi(ta);
    const bb = bi(tb);
    let biInter = 0;
    for (const x of ba) if (bb.has(x)) biInter += 1;
    const biUnion = ba.size + bb.size - biInter || 1;
    const biScore = biInter / biUnion;
    return Math.max(jaccard, biScore);
  }

  function stepProofType(step) {
    const cat = (step && step.catalog) || (step && step.id && global.StepsCatalog && global.StepsCatalog.byId(step.id)) || null;
    const t = (cat && cat.proofType) || (step && step.proofType) || 'voice';
    return t === 'photo_or_voice' ? 'photo_or_voice' : 'voice';
  }

  function stepReportHint(step) {
    const cat = (step && step.catalog) || (step && step.id && global.StepsCatalog && global.StepsCatalog.byId(step.id)) || null;
    return {
      proofType: stepProofType(step),
      reportPrompt: (cat && cat.reportPrompt) || (step && step.reportPrompt) || 'Назовите один конкретный факт выполнения за сегодня',
      reportExample: (cat && cat.reportExample) || (step && step.reportExample) || 'Пример: «Сделал в 20:15 — вот деталь»',
    };
  }

  /**
   * Фото/скриншот: в LocalStorage только лёгкий отпечаток (без base64).
   * opts.history — fingerprint прошлых фото.
   */
  function validatePhotoProof(photo, opts) {
    const history = (opts && opts.history) || [];
    const softReject = 'Прикрепите реальное фото/скриншот факта — пустые и повторные файлы не засчитываются.';
    if (!photo || typeof photo !== 'object') {
      return { ok: false, error: softReject };
    }
    const w = Number(photo.w) || 0;
    const h = Number(photo.h) || 0;
    const bytes = Number(photo.bytes) || 0;
    const fp = String(photo.fingerprint || '').trim();
    if (!fp || fp.length < 8) return { ok: false, error: softReject };
    if (bytes < 1200) return { ok: false, error: 'Файл слишком лёгкий — похоже на пустышку. Сделайте нормальный снимок.' };
    if (w < 48 || h < 48) return { ok: false, error: 'Слишком маленькое изображение — нужен читаемый кадр или скрин.' };
    if (history.some((prev) => String(prev) === fp)) {
      return { ok: false, error: softReject, similar: true };
    }
    const name = String(photo.name || 'фото').replace(/[^\wа-яёА-ЯЁ.\- ]+/gi, '').slice(0, 40) || 'фото';
    const caption = String(photo.caption || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const meta = `📷 ${name} · ${w}×${h}`;
    const text = caption.length >= 8 ? `${caption} · ${meta}` : meta;
    return {
      ok: true,
      text: text.slice(0, 240),
      proofKind: 'photo',
      fingerprint: fp,
      photoMeta: { name, w, h, bytes, at: Date.now() },
    };
  }

  function rememberPhotoProof(state, fingerprint) {
    const fp = String(fingerprint || '').trim();
    if (!fp) return state;
    const prev = Array.isArray(state.lastPhotoProofs) ? state.lastPhotoProofs : [];
    state.lastPhotoProofs = [fp, ...prev.filter((x) => x !== fp)].slice(0, 5);
    return state;
  }

  /**
   * Анти-чит микро-отчёта.
   * opts.strict — усиленная проверка на каждом 3-м дне маршрута.
   * opts.history — последние отчёты (lastVoiceReports).
   */
  function validateMicroReport(raw, opts) {
    const strict = !!(opts && opts.strict);
    const history = (opts && opts.history) || [];
    const softReject = 'Добавьте конкретную деталь сегодняшнего дня — шаблонные отчёты не засчитываются';
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (t.length < 8) {
      return { ok: false, error: strict ? softReject : 'Слишком коротко — напишите или наговорите один факт (от 8 символов).' };
    }
    const words = t.split(/\s+/).filter(Boolean);
    const meaningful = reportTokens(t);
    if (words.length < 2) {
      return { ok: false, error: strict ? softReject : 'Нужен факт хотя бы из двух слов: что сделали.' };
    }
    if (CLICHE_RE.test(normalizeReportText(t)) || (strict && CLICHE_SOFT_RE.test(t) && meaningful.length < 6)) {
      return { ok: false, error: softReject };
    }
    if (strict && meaningful.length < 4) {
      return { ok: false, error: softReject };
    }
    const filler = (t.match(/\b(ну|типа|короче|ээ+|мм+|блин|хз|фиг|тест|asdf|qwer)\b/gi) || []).length;
    if (filler >= 3) {
      return { ok: false, error: strict ? softReject : 'Похоже на набор слов — скажите один конкретный факт выполнения.' };
    }
    const hasFact = /\d/.test(t)
      || meaningful.length >= (strict ? 5 : 4)
      || /(час|минут|утром|вечером|сегодня|вчера|сделал|сделала|прошёл|прошла|убрал|лёг|легла|спал|ела|ел|тренир|прогул|выпил|написал|ходил|ходила|бег|зал|йог|душ|читал|завтрак|обед|ужин|воду|шаг)/i.test(t);
    if (!hasFact) {
      return { ok: false, error: strict ? softReject : 'Добавьте конкретику: время, действие или результат (например: «Убрал телефон в 22:30»).' };
    }
    if (strict) {
      for (const prev of history) {
        if (reportSimilarity(t, prev) > 0.7) {
          return { ok: false, error: softReject, similar: true };
        }
      }
    }
    return { ok: true, text: t.slice(0, 240) };
  }

  function rememberVoiceReport(state, text) {
    const t = String(text || '').trim();
    if (!t) return state;
    const prev = Array.isArray(state.lastVoiceReports) ? state.lastVoiceReports : [];
    state.lastVoiceReports = [t, ...prev.filter((x) => normalizeReportText(x) !== normalizeReportText(t))].slice(0, 3);
    return state;
  }

  function registerDailyVisit() {
    const state = load();
    const key = todayKey();
    if (state.lastVisitDay === key) {
      save(state);
      return { state, awarded: 0, streakBonus: 0 };
    }
    const yKey = todayKey(Date.now() - DAY_MS);
    if (state.lastVisitDay === yKey) {
      state.streakDays = (state.streakDays || 0) + 1;
    } else if (consumeStreakShield(state) && state.lastVisitDay) {
      // Щит: один пропуск дня без потери серии визитов
      state.streakDays = (state.streakDays || 0) + 1;
    } else {
      state.streakDays = 1;
    }

    // Визит даёт только монеты. 90-дневный цикл двигается только закрытием шагов.
    state.lastVisitDay = key;
    applyCoins(state, 10, {
      type: 'earn',
      title: 'Ежедневный визит',
      sphere: '',
      wheelDeltaText: '',
    });
    // Серийный бонус убран: без лишних выплат на дистанции, ценность бокса сохраняется
    save(state);
    return { state, awarded: 10, streakBonus: 0 };
  }

  /** Маршрут 7 / 30 / 90 дней: +1 день только при закрытии шага (раз в календарные сутки). */
  function advanceCycleOnClose(state, goal, step) {
    const key = todayKey();
    if (state.lastCycleCloseDay === key) {
      return { advanced: false, started: false };
    }
    const yKey = todayKey(Date.now() - DAY_MS);
    let started = false;
    const routeDays = state.cycleRouteDays
      ? resolveRouteDays(state, step)
      : routeDaysFromHard(stepHard(step));
    if (!state.cycleActive || !(state.cycle90Progress > 0)) {
      state.cycleActive = true;
      state.cycle90Progress = 1;
      state.cycleRouteDays = routeDays;
      state.cycleDifficulty = routeDays === 7 ? 'easy' : routeDays === 90 ? 'hard' : 'medium';
      state.cycleStartedAt = Date.now();
      state.claimedMilestones = [];
      resetStageTracking(state, null);
      state.pendingStageReport = null;
      state.voiceReportDays = [];
      started = true;
    } else if (state.lastCycleCloseDay === yKey) {
      state.cycle90Progress = Math.min(routeDays, (state.cycle90Progress || 1) + 1);
    } else if (consumeStreakShield(state)) {
      state.cycle90Progress = Math.min(routeDays, (state.cycle90Progress || 1) + 1);
    } else {
      // Срыв серии закрытий — мягкий перезапуск маршрута (срок тот же)
      state.cycle90Progress = 1;
      state.cycleRouteDays = routeDays;
      state.cycleDifficulty = routeDays === 7 ? 'easy' : routeDays === 90 ? 'hard' : 'medium';
      state.cycleStartedAt = Date.now();
      state.claimedMilestones = (state.claimedMilestones || []).filter((d) => d < 3);
      resetStageTracking(state, null);
      state.pendingStageReport = null;
      state.voiceReportDays = [];
      started = true;
    }
    state.lastCycleCloseDay = key;
    state.cycleActive = true;
    if (!state.cycleRouteDays) {
      state.cycleRouteDays = routeDays;
      state.cycleDifficulty = routeDays === 7 ? 'easy' : routeDays === 90 ? 'hard' : 'medium';
    }
    if (goal) {
      state.cycleStepId = goal.id || state.cycleStepId || '';
      state.cycleStepSphere = goal.sphere || state.cycleStepSphere || '';
    }
    if (step && step.title) state.cycleStepTitle = String(step.title).slice(0, 72);
    claimMilestones(state);
    return { advanced: true, started, routeDays: state.cycleRouteDays };
  }

  function claimMilestones(state) {
    const day = state.cycle90Progress || 1;
    const claimed = new Set(state.claimedMilestones || []);
    for (const m of REWARDS_CATALOG.milestones) {
      if (!m.bonus || day < m.day || claimed.has(m.day)) continue;
      claimed.add(m.day);
      applyCoins(state, m.bonus, {
        type: 'earn',
        title: m.title,
        wheelDeltaText: m.note || '',
      });
      if (STAGE_REPORT_META[m.day]) {
        state.stageCoinsEarned = (Number(state.stageCoinsEarned) || 0) + Number(m.bonus || 0);
      }
    }
    state.claimedMilestones = [...claimed].sort((a, b) => a - b);
  }

  function canCloseStep(goal, step) {
    const state = load();
    ensureCloseDay(state);
    const limit = dailyCloseLimit(state);
    if ((state.closesToday || 0) >= limit) {
      return { ok: false, error: `Лимит на сегодня: ${limit} ${limit === 1 ? 'шаг' : 'шага'}. Завтра снова.` };
    }
    const lock = lockStatus(goal, step);
    if (!lock.ok) return { ok: false, error: lock.reason, lock };
    return { ok: true, state, limit, lock };
  }

  function closeStepEarn(goal, step, reportText, wheelDeltaText, proof) {
    const gate = canCloseStep(goal, step);
    if (!gate.ok) return gate;
    const state = gate.state;
    const rates = coinRates(step);
    // Перед стартом маршрута срок берём из сложности шага
    if (!state.cycleRouteDays) {
      state.cycleRouteDays = routeDaysFromHard(stepHard(step));
      state.cycleDifficulty = state.cycleRouteDays === 7 ? 'easy'
        : state.cycleRouteDays === 90 ? 'hard' : 'medium';
    }
    const needVoice = isMicReportRequired(state);
    const allowPhoto = stepProofType(step) === 'photo_or_voice';
    // Голос/фото обязательны на чекпоинтах маршрута; остальные дни — простое закрытие
    let report = { ok: true, text: String(reportText || '').replace(/\s+/g, ' ').trim().slice(0, 240) };
    if (needVoice) {
      if (proof && proof.kind === 'photo' && allowPhoto) {
        report = validatePhotoProof(proof, { history: state.lastPhotoProofs || [] });
      } else {
        report = validateMicroReport(reportText, {
          strict: true,
          history: state.lastVoiceReports || [],
        });
      }
      if (!report.ok) {
        return Object.assign({ needReport: true, bonus3: true, needVoice: true }, report);
      }
    }
    ensureCloseDay(state);
    state.closesToday = (state.closesToday || 0) + 1;
    state.closesTotal = (state.closesTotal || 0) + 1;
    if (needVoice && report.text) {
      if (report.proofKind === 'photo') rememberPhotoProof(state, report.fingerprint);
      else rememberVoiceReport(state, report.text);
    }
    const cycle = advanceCycleOnClose(state, goal, step);
    const routeDays = resolveRouteDays(state, step);
    const day = Math.max(1, Math.min(routeDays, state.cycle90Progress || 1));
    const voiceDay = !!(cycle && cycle.advanced && isStageVoiceDay(day, state));
    if (voiceDay) markVoiceReportDay(state, day);
    let coins = rates.day;
    let boosted = false;
    if ((state.stepCoinBoostCharges || 0) > 0) {
      state.stepCoinBoostCharges = Math.max(0, (state.stepCoinBoostCharges || 0) - 1);
      coins *= 2;
      boosted = true;
    }
    applyCoins(state, coins, {
      type: 'earn',
      title: boosted
        ? `Шаг · ${String((step && step.title) || 'привычка').slice(0, 36)} · x2`
        : `Шаг · ${String((step && step.title) || 'привычка').slice(0, 48)}`,
      sphere: (goal && goal.sphere) || '',
      wheelDeltaText: wheelDeltaText || (boosted ? `x2 · день ${day} · +${coins}` : (voiceDay ? `День ${day} · отчёт` : '')),
    });
    // Монеты этапа (закрытие шага); вехи claimMilestones уже вошли в баланс отдельно
    state.stageCoinsEarned = (Number(state.stageCoinsEarned) || 0) + coins;
    if (cycle && cycle.started && !state.stageBaseline) {
      state.stageBaseline = {
        fromDay: 1,
        spherePct: null,
        wheelPct: null,
        coinsBalance: Math.max(0, (state.coinsBalance || 0) - coins),
      };
    }
    let stageReport = null;
    if (cycle && cycle.advanced && stageReportMetaFor(day, routeDays) && !stageReportAlreadyDone(state, day)) {
      state.pendingStageReport = buildPendingStageReport(state, day);
      stageReport = state.pendingStageReport;
    }
    save(state);
    return {
      ok: true,
      coins,
      bonus3: voiceDay,
      needVoice: voiceDay,
      boosted,
      report: report.text,
      state,
      cycle,
      day,
      routeDays,
      stageReport,
      remainingToday: Math.max(0, dailyCloseLimit() - state.closesToday),
    };
  }

  /** Дополняет pending-отчёт цифрами сферы/колеса после сдвига в UI. */
  function fillStageReportMetrics(metrics) {
    const state = load();
    const pending = state.pendingStageReport;
    if (!pending) return { ok: false, error: 'Нет отчёта этапа.' };
    const m = metrics || {};
    if (!state.stageBaseline) {
      state.stageBaseline = {
        fromDay: pending.day <= 30 ? 1 : pending.day <= 60 ? 31 : 61,
        spherePct: m.sphereFrom != null ? m.sphereFrom : m.sphereTo,
        wheelPct: m.wheelFrom != null ? m.wheelFrom : m.wheelTo,
        coinsBalance: null,
      };
    }
    if (pending.sphereFrom == null && (m.sphereFrom != null || state.stageBaseline.spherePct != null)) {
      pending.sphereFrom = m.sphereFrom != null ? m.sphereFrom : state.stageBaseline.spherePct;
    }
    if (pending.wheelFrom == null && (m.wheelFrom != null || state.stageBaseline.wheelPct != null)) {
      pending.wheelFrom = m.wheelFrom != null ? m.wheelFrom : state.stageBaseline.wheelPct;
    }
    if (m.sphereTo != null) pending.sphereTo = m.sphereTo;
    if (m.wheelTo != null) pending.wheelTo = m.wheelTo;
    if (m.sphereFrom != null && state.stageBaseline.spherePct == null) state.stageBaseline.spherePct = m.sphereFrom;
    if (m.wheelFrom != null && state.stageBaseline.wheelPct == null) state.stageBaseline.wheelPct = m.wheelFrom;
    state.pendingStageReport = pending;
    save(state);
    return { ok: true, report: pending, state };
  }

  function getPendingStageReport() {
    return load().pendingStageReport || null;
  }

  /**
   * Подтверждение промежуточного отчёта этапа: голосовой срез +100 монет,
   * переход ползунка к следующему 30-дневному отрезку (рубеж уже пройден).
   */
  function confirmStageReport(reportText, proof) {
    const state = load();
    const pending = state.pendingStageReport;
    if (!pending) return { ok: false, error: 'Нет отчёта этапа для подтверждения.' };
    if (stageReportAlreadyDone(state, pending.day)) {
      state.pendingStageReport = null;
      save(state);
      return { ok: false, error: 'Отчёт этого этапа уже сохранён.' };
    }
    const stepHint = {
      id: state.cycleStepId,
      title: state.cycleStepTitle,
      proofType: pending.proofType,
      catalog: global.StepsCatalog && state.cycleStepId ? global.StepsCatalog.byId(state.cycleStepId) : null,
    };
    const allowPhoto = stepProofType(stepHint) === 'photo_or_voice'
      || pending.proofType === 'photo_or_voice';
    let report;
    if (proof && proof.kind === 'photo' && allowPhoto) {
      report = validatePhotoProof(proof, { history: state.lastPhotoProofs || [] });
    } else {
      const history = (state.stageReports || []).map((r) => r.text).filter(Boolean);
      report = validateMicroReport(reportText, { strict: true, history });
    }
    if (!report.ok) {
      return Object.assign({ needReport: true }, report);
    }
    applyCoins(state, STAGE_REPORT_BONUS, {
      type: 'earn',
      title: `Отчёт этапа · день ${pending.day}`,
      sphere: pending.sphere || '',
      wheelDeltaText: pending.title,
    });
    const entry = Object.assign({}, pending, {
      text: report.text,
      proofKind: report.proofKind || 'voice',
      bonus: STAGE_REPORT_BONUS,
      at: Date.now(),
    });
    state.stageReports = [...(state.stageReports || []), entry];
    state.pendingStageReport = null;
    if (report.proofKind === 'photo') rememberPhotoProof(state, report.fingerprint);
    else rememberVoiceReport(state, report.text);
    markVoiceReportDay(state, pending.day);
    // Только для трудного 90-дневного: следующий 30-дневный отрезок
    const rd = resolveRouteDays(state);
    if (rd === 90 && (pending.day === 30 || pending.day === 60)) {
      resetStageTracking(state, {
        fromDay: pending.day + 1,
        spherePct: pending.sphereTo != null ? pending.sphereTo : pending.sphereFrom,
        wheelPct: pending.wheelTo != null ? pending.wheelTo : pending.wheelFrom,
        coinsBalance: state.coinsBalance,
      });
    }
    // % к сфере — только финал 30/90 (не промежуточные 30/60 трудного и не лёгкий 7)
    const routeComplete = !pending.nextLabel;
    const sphereGain = routeComplete ? sphereGainForRoute(rd) : 0;
    save(state);
    return {
      ok: true,
      entry,
      bonus: STAGE_REPORT_BONUS,
      nextLabel: pending.nextLabel,
      routeDays: rd,
      routeComplete,
      sphereGain,
      sphere: pending.sphere || state.cycleStepSphere || '',
      stepTitle: pending.stepTitle || state.cycleStepTitle || '',
      state,
    };
  }

  function logWheelShift(title, wheelDeltaText, sphere) {
    const state = load();
    applyCoins(state, 0, {
      type: 'wheel_shift',
      title: String(title || 'Сдвиг колеса').slice(0, 72),
      wheelDeltaText: String(wheelDeltaText || '').slice(0, 120),
      sphere: sphere || '',
      coinsDelta: 0,
    });
    save(state);
    return state;
  }

  function pickLoot(box) {
    const pools = (box && box.pools) || [];
    const total = pools.reduce((s, p) => s + (Number(p.weight) || 0), 0) || 1;
    let r = Math.random() * total;
    let pool = pools[0];
    for (const p of pools) {
      r -= Number(p.weight) || 0;
      if (r <= 0) { pool = p; break; }
    }
    const items = (pool && pool.items) || [];
    const item = items[Math.floor(Math.random() * Math.max(1, items.length))] || {
      id: 'empty', title: 'Пусто', code: '—', note: '',
    };
    return { pool: pool ? pool.label : '', item };
  }

  function starterBoxAvailable(state) {
    const s = state || load();
    return !s.starterBoxClaimed && (s.streakDays || 0) >= 3;
  }

  /** Один щит закрывает один пропуск: визит и маршрут в тот же день не тратят второй заряд. */
  function consumeStreakShield(state) {
    const key = todayKey();
    if (state.lastShieldUseDay === key) return true;
    if ((state.streakShieldCharges || 0) <= 0) return false;
    state.streakShieldCharges = Math.max(0, (state.streakShieldCharges || 0) - 1);
    state.lastShieldUseDay = key;
    return true;
  }

  /** Применяет мгновенный эффект приза из бокса (щит / x2 / +монеты). */
  function applyLootEffects(state, item) {
    const effect = String((item && (item.effect || item.id || item.code)) || '');
    const applied = { shield: false, boost: false, coins: 0 };
    if (/shield1|shield-freeze|SHIELD-1DAY|freeze/i.test(effect)) {
      state.streakShieldCharges = (state.streakShieldCharges || 0) + 1;
      applied.shield = true;
    } else if (/x2next|boost-x2|BOOST-X2/i.test(effect)) {
      state.stepCoinBoostCharges = (state.stepCoinBoostCharges || 0) + 1;
      applied.boost = true;
    } else if (/coins100|coins10|coins-plus-100|coins-plus-10|COINS-PLUS-100|COINS-PLUS-10/i.test(effect)) {
      applied.coins = 100;
      applyCoins(state, 100, {
        type: 'earn',
        title: 'Бокс · +100 монет',
        wheelDeltaText: 'Внутриигровой бонус',
      });
    }
    return applied;
  }

  function buyBox() {
    const state = load();
    const box = REWARDS_CATALOG.box3day;
    const cost = Number(box.cost) || 1000;
    if ((state.coinsBalance || 0) < cost) {
      return { ok: false, error: `Нужно ${cost} монет. Сейчас ${state.coinsBalance || 0}.` };
    }
    applyCoins(state, -cost, {
      type: 'spend',
      title: `Открыт · ${box.title}`,
    });
    const loot = pickLoot(box);
    const effects = applyLootEffects(state, loot.item);
    const reward = {
      id: uid('rw'),
      at: Date.now(),
      source: box.id,
      title: loot.item.title,
      code: loot.item.code,
      note: loot.item.note || '',
      pool: loot.pool,
      effect: loot.item.effect || '',
    };
    state.inventory.unshift(reward);
    if (state.inventory.length > 80) state.inventory.length = 80;
    save(state);
    return { ok: true, reward, state, cost, effects };
  }

  /** Бесплатная затравка новичка: серия ≥3 дня, один раз. */
  function claimStarterBox() {
    const state = load();
    if (state.starterBoxClaimed) {
      return { ok: false, error: 'Бонус 3-го дня уже получен.' };
    }
    if ((state.streakDays || 0) < 3) {
      return { ok: false, error: 'Нужна серия 3 дня подряд.' };
    }
    const box = REWARDS_CATALOG.box3day;
    let reward;
    let coinGift = 0;
    // ~30% — монеты, иначе партнёрская скидка / джекпот (без внутриигровых бонусов)
    if (Math.random() < 0.3) {
      coinGift = 100;
      applyCoins(state, coinGift, {
        type: 'earn',
        title: 'Бонус 3-го дня · монеты',
        wheelDeltaText: 'Бесплатная затравка',
      });
      reward = {
        id: uid('rw'),
        at: Date.now(),
        source: 'starter',
        title: `+${coinGift} монет`,
        code: 'STARTER-COINS',
        note: 'Приветственный бонус за серию 3 дня',
        pool: 'Затравка',
      };
    } else {
      const welcome = {
        pools: (box.pools || []).filter((p) => /партнёр|скидк|джекпот|пицц|еда|доставк/i.test(String(p.label || ''))),
      };
      const loot = pickLoot(welcome.pools.length ? welcome : box);
      applyCoins(state, 0, {
        type: 'earn',
        title: 'Бонус 3-го дня · бесплатный бокс',
        wheelDeltaText: `${loot.item.title} · ${loot.item.code}`,
      });
      reward = {
        id: uid('rw'),
        at: Date.now(),
        source: 'starter',
        title: loot.item.title,
        code: loot.item.code,
        note: loot.item.note || 'Приветственный бокс · 0 монет',
        pool: loot.pool || 'Затравка',
      };
    }
    state.starterBoxClaimed = true;
    state.inventory.unshift(reward);
    if (state.inventory.length > 80) state.inventory.length = 80;
    save(state);
    return { ok: true, reward, state, cost: 0, coinGift, starter: true };
  }

  function buyGuaranteed(id) {
    const state = load();
    const item = (REWARDS_CATALOG.guaranteed || []).find((x) => x.id === id);
    if (!item) return { ok: false, error: 'Награда не найдена.' };
    const cost = Number(item.cost) || 0;
    if ((state.coinsBalance || 0) < cost) {
      return { ok: false, error: `Нужно ${cost} монет. Сейчас ${state.coinsBalance || 0}.` };
    }
    applyCoins(state, -cost, {
      type: 'spend',
      title: `Витрина · ${item.title}`,
    });
    const reward = {
      id: uid('rw'),
      at: Date.now(),
      source: item.id,
      title: item.title,
      code: item.code,
      note: item.blurb || '',
      pool: 'Гарантия',
    };
    state.inventory.unshift(reward);
    save(state);
    return { ok: true, reward, state, cost };
  }

  function groupTransactions(state) {
    const map = new Map();
    for (const tx of state.transactions || []) {
      const label = tx.dateLabel || dateLabel(tx.timestamp);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(tx);
    }
    return [...map.entries()].map(([label, rows]) => ({ label, rows }));
  }

  /**
   * Двухфазный ползунок золотой карточки:
   * 1) до стартовой награды — дни серии (1/3 → 33%, 2/3 → 67%, 3/3 → забрать);
   * 2) после — накопление монет до цены бокса (50).
   */
  function nextBoxProgress(state) {
    const s = state || load();
    const cost = Number(REWARDS_CATALOG.box3day.cost) || 1000;
    const bal = Number(s.coinsBalance) || 0;
    const streak = Math.max(0, Number(s.streakDays) || 0);

    if (!s.starterBoxClaimed) {
      const have = Math.min(3, streak);
      const need = 3;
      const pct = have <= 0 ? 0 : Math.min(100, Math.round((have / need) * 100));
      const ready = have >= need;
      return {
        phase: 'starter',
        unit: 'days',
        have,
        need,
        pct,
        ready,
        coinsBalance: bal,
        boxCost: cost,
        label: ready
          ? '3 из 3 дней — можно забрать награду'
          : `${have} из ${need} дней до награды`,
      };
    }

    const have = bal;
    const need = cost;
    const pct = Math.min(100, Math.round((have / Math.max(1, need)) * 100));
    const ready = have >= need;
    return {
      phase: 'box',
      unit: 'coins',
      have,
      need,
      pct,
      ready,
      coinsBalance: bal,
      boxCost: cost,
      label: ready
        ? `Готово: ${need} монет — можно открыть бокс-сюрприз`
        : `${Math.min(have, need)} / ${need} монет до бокса-сюрприза`,
    };
  }

  function snapshot() {
    const state = load();
    ensureCloseDay(state);
    save(state);
    const routeDays = resolveRouteDays(state);
    const active = !!(state.cycleActive && (state.cycle90Progress || 0) > 0);
    const day = active ? Math.max(1, Math.min(routeDays, state.cycle90Progress || 1)) : 0;
    const boxProgress = nextBoxProgress(state);
    const stage = cycleStageView(day, state);
    return {
      state,
      cycleActive: active,
      cycleDay: day,
      routeDays,
      cycleDifficulty: state.cycleDifficulty || '',
      phase: stage.phase,
      beacon: stage.beacon,
      stage,
      barPhase: boxProgress.phase,
      closeLimit: dailyCloseLimit(state),
      closesLeft: Math.max(0, dailyCloseLimit(state) - (state.closesToday || 0)),
      groups: groupTransactions(state),
      boxProgress,
      catalog: REWARDS_CATALOG,
      boxCost: Number(REWARDS_CATALOG.box3day.cost) || 1000,
      starterAvailable: starterBoxAvailable(state),
      pendingStageReport: state.pendingStageReport || null,
      stageReports: state.stageReports || [],
      microMarks: microReportMarks(day, state),
    };
  }

  global.LifeBank = {
    REWARDS_CATALOG,
    BANK_KEY,
    COINS_BY_HARD,
    HARD_UNLOCK_STREAK,
    STAGE_REPORT_META,
    STAGE_REPORT_BONUS,
    load,
    save,
    snapshot,
    registerDailyVisit,
    advanceCycleOnClose,
    resetCycleRoute,
    softSkipCycleDay,
    cycleHasCloseGap,
    awardCoins,
    stageTaskOnceKey,
    isStageTaskPaid,
    CANCEL_STEP_COST,
    SOFT_SKIP_COST,
    canCloseStep,
    closeStepEarn,
    fillStageReportMetrics,
    getPendingStageReport,
    confirmStageReport,
    validateMicroReport,
    validatePhotoProof,
    stepProofType,
    stepReportHint,
    reportSimilarity,
    rememberVoiceReport,
    rememberPhotoProof,
    hardStepsUnlocked,
    canStartHardStep,
    lockStatus,
    coinsForStep,
    coinRates,
    stepHard,
    isMorningStep,
    isBonus3Day,
    isMicReportRequired,
    isStageVoiceDay,
    isStageFinaleDay,
    stageDayOf,
    routeDaysFromHard,
    resolveRouteDays,
    checkpointsForRoute,
    stageReportMetaFor,
    sphereGainForRoute,
    STAGE_VOICE_DAYS,
    STAGE_CHECKPOINTS,
    EASY_CHECKPOINTS,
    previewCycleDayAfterClose,
    logWheelShift,
    buyBox,
    claimStarterBox,
    starterBoxAvailable,
    nextBoxProgress,
    buyGuaranteed,
    phaseOf,
    bonusBeacon,
    cycleStageView,
    microReportMarks,
    markVoiceReportDay,
    dailyCloseLimit,
    dateLabel,
  };
})(typeof window !== 'undefined' ? window : globalThis);
