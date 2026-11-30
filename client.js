/**
 * Work countdown — browser half.
 *
 * Two seats in the left sidebar, both fed by ONE clock:
 *   - `sidebar.footer.action`: the live readout (countdown · worked time · today's progress),
 *     always visible above Settings, wide row or 56px rail;
 *   - `sidebar.panellist` + `main`: the entry, and the page it opens, where the user
 *     changes the start/end times and sees the same numbers large.
 *
 * Saved times live in this browser's localStorage under a package-scoped key, so they
 * survive unload, reload and reinstall, and no Host route, file or network access is
 * involved. Everything registered here is released by the plugin's own effect, and the
 * panel is only handed back to the conversation while this plugin still owns it.
 */
window.__ModuleLoader__.load({
  id: 'dsh-work-countdown',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var React = require('react');
    // React arrives as the module table's namespace; fall back to `default` if a
    // build exposes CJS interop that way. Hooks are read once, not per render.
    var R = React && React.createElement ? React : React && React.default ? React.default : React;
    var h = R.createElement;
    var useState = R.useState;
    var useEffect = R.useEffect;

    /** Locale namespace and dictionary keys owned by this plugin. */
    var NS = 'dsh-work-countdown:countdown';

    /** The id shared by the sidebar entry, its `main` page, and the footer readout. */
    var PANEL_ID = 'dsh-work-countdown.countdown';

    /** Where the two clock times are kept: this browser, this origin. */
    var STORAGE_KEY = 'dsh-work-countdown:work-hours';

    /** Style element id, so a second mount cannot double-inject. */
    var STYLE_ID = 'dsh-work-countdown-style';

    var DEFAULT_START = '09:00';
    var DEFAULT_END = '18:00';

    var zh = {
      'panel.label': '下班倒计时',
      'page.title': '下班倒计时',
      'page.back': '返回对话',
      'countdown.to': '距下班',
      'countdown.tomorrow': '距明日下班',
      'stat.worked': '已上班',
      'stat.progress': '今日进度',
      'phase.before': '还没到上班时间',
      'phase.working': '工作中',
      'phase.off': '今天已下班',
      'field.start': '上班时间',
      'field.end': '下班时间',
      'action.save': '保存',
      'action.saved': '已保存',
      'hint.storage': '这两个时间只保存在本机浏览器里，清除站点数据会一起清掉。',
      'hint.scope': '按本机时区的自然日计算，不区分周末与节假日。',
      'error.format': '时间要写成 HH:MM，例如 09:00。',
      'error.order': '下班时间必须晚于上班时间。',
      'error.storage': '本机存储不可用，这次没能保存。',
      'bar.label': '今日进度',
    };

    var en = {
      'panel.label': 'Off-work countdown',
      'page.title': 'Off-work countdown',
      'page.back': 'Back to conversation',
      'countdown.to': 'Until clock-out',
      'countdown.tomorrow': 'Until tomorrow clock-out',
      'stat.worked': 'Worked',
      'stat.progress': 'Today',
      'phase.before': 'Before start',
      'phase.working': 'Working',
      'phase.off': 'Clocked out today',
      'field.start': 'Start time',
      'field.end': 'End time',
      'action.save': 'Save',
      'action.saved': 'Saved',
      'hint.storage': 'These two times are stored only in this browser; clearing site data removes them.',
      'hint.scope': 'Counted on this machine local day, without weekend or holiday rules.',
      'error.format': 'Use HH:MM, for example 09:00.',
      'error.order': 'The end time must be later than the start time.',
      'error.storage': 'Local storage is unavailable, so nothing was saved.',
      'bar.label': 'Today progress',
    };

    var CSS = [
      '.dswc-page{box-sizing:border-box;flex:1;min-height:0;width:100%;overflow:auto;',
      'padding:28px 24px 40px;color:var(--dsw-alias-label-primary);font-size:14px;',
      '--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l1)}',
      'html[data-platform="darwin"] .dswc-page{padding-top:calc(28px + var(--dsh-frame-top-clearance, 0px))}',
      '.dswc-inner{display:flex;flex-direction:column;gap:18px;max-width:560px;margin:0 auto}',
      '.dswc-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '.dswc-title{flex:1;min-width:0;margin:0;font-size:16px;font-weight:600;line-height:24px}',
      '.dswc-btn{box-sizing:border-box;height:32px;padding:0 14px;border:none;border-radius:9px;cursor:pointer;',
      'background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-on-color);',
      'font:inherit;font-size:13px;line-height:32px;white-space:nowrap}',
      '.dswc-btn:hover{background:var(--dsw-alias-button-primary-hover)}',
      '.dswc-btn-ghost{background:transparent;color:var(--dsw-alias-label-secondary);',
      'border:1px solid var(--dsw-alias-border-l2);font-weight:400}',
      '.dswc-btn-ghost:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dswc-card{display:flex;flex-direction:column;gap:14px;padding:18px 18px 16px;border-radius:14px;',
      'background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-card-fill));',
      'border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2))}',
      '.dswc-caption{display:flex;align-items:center;gap:8px;margin:0;font-size:12px;line-height:16px;',
      'color:var(--dsw-alias-label-tertiary)}',
      '.dswc-chip{flex:none;padding:2px 8px;border-radius:999px;font-size:11.5px;line-height:16px;',
      'background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,0.06));color:var(--dsw-alias-label-secondary)}',
      '.dswc-big{margin:0;font-size:44px;line-height:52px;font-weight:500;letter-spacing:0.01em;',
      'font-variant-numeric:tabular-nums}',
      '.dswc-big[data-phase="before"]{color:var(--dsw-alias-label-secondary)}',
      '.dswc-big[data-phase="off"]{color:var(--dsw-alias-state-success-primary)}',
      '.dswc-stats{display:flex;flex-wrap:wrap;gap:10px 28px}',
      '.dswc-stat{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.dswc-stat-k{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dswc-stat-v{font-size:18px;line-height:24px;font-weight:500;font-variant-numeric:tabular-nums}',
      '.dswc-bar{height:8px;border-radius:999px;overflow:hidden;',
      'background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,0.08))}',
      '.dswc-bar-fill{height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary);',
      'transition:width 300ms ease}',
      '@media (prefers-reduced-motion: reduce){.dswc-bar-fill{transition:none}}',
      '.dswc-form{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap}',
      '.dswc-field{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.dswc-field-k{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dswc-input{box-sizing:border-box;height:32px;padding:0 10px;border-radius:9px;',
      'border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2,transparent);',
      'color:inherit;font:inherit;font-size:13px;font-variant-numeric:tabular-nums}',
      '.dswc-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dswc-meta{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.dswc-error{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
      '.dswc-ok{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-success-primary)}',
      '.dswc-foot{box-sizing:border-box;flex:none;display:flex;flex-direction:column;justify-content:center;',
      'gap:1px;width:100%;margin:8px 0 0;padding:7px 10px;border:none;border-radius:12px;',
      'background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;',
      'appearance:none}',
      '.dswc-foot:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dswc-foot:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dswc-foot-row1{display:flex;align-items:center;gap:8px;min-width:0}',
      '.dswc-foot-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
      'font-size:13px;line-height:18px}',
      '.dswc-foot-time{flex:none;font-size:13px;line-height:18px;font-variant-numeric:tabular-nums}',
      '.dswc-foot-meta{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
      'font-size:11.5px;line-height:15px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}',
      '.dswc-foot-rail{width:36px;height:36px;margin:0;padding:0;border-radius:50%;',
      'align-items:center;justify-content:center}',
      '.dswc-icon{display:block;flex:none}',
    ].join('');

    /** Pad a number to two digits. */
    function pad2(n) {
      return n < 10 ? '0' + String(n) : String(n);
    }

    /** Render a non-negative duration as HH:MM:SS. */
    function formatDuration(ms) {
      var total = Math.max(0, Math.floor(ms / 1000));
      var hh = Math.floor(total / 3600);
      var mm = Math.floor((total % 3600) / 60);
      var ss = total % 60;
      return pad2(hh) + ':' + pad2(mm) + ':' + pad2(ss);
    }

    /**
     * Parse "HH:MM" into minutes since midnight, or null when it is not that shape.
     * A trailing ":SS" is accepted and dropped: some platforms hand a time input back
     * with seconds, and the seconds are never part of the saved pair.
     */
    function parseClock(text) {
      if (typeof text !== 'string') return null;
      var match = /^([01][0-9]|2[0-3]):([0-5][0-9])(?::[0-5][0-9])?$/.exec(text.trim());
      if (match === null) return null;
      return Number(match[1]) * 60 + Number(match[2]);
    }

    /** Stable "HH:MM" text for minutes since midnight. */
    function clockText(minutes) {
      return pad2(Math.floor(minutes / 60)) + ':' + pad2(minutes % 60);
    }

    /** The two saved clock times, or the pair of defaults. */
    function defaultTimes() {
      return { start: DEFAULT_START, end: DEFAULT_END };
    }

    /** Whether a candidate pair is usable: both parse, and the day is positive. */
    function usableTimes(start, end) {
      var s = parseClock(start);
      var e = parseClock(end);
      return s !== null && e !== null && e > s;
    }

    /** Read the saved pair; any missing or unusable value falls back to the defaults. */
    function readTimes() {
      var raw;
      try {
        raw = window.localStorage.getItem(STORAGE_KEY);
      } catch (error) {
        return defaultTimes();
      }
      if (typeof raw !== 'string' || raw === '') return defaultTimes();
      var parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        return defaultTimes();
      }
      if (parsed === null || typeof parsed !== 'object') return defaultTimes();
      var start = typeof parsed.start === 'string' ? parsed.start : '';
      var end = typeof parsed.end === 'string' ? parsed.end : '';
      if (!usableTimes(start, end)) return defaultTimes();
      return { start: clockText(parseClock(start)), end: clockText(parseClock(end)) };
    }

    /**
     * Write the pair. A storage refusal is reported rather than silently dropped, so the
     * page never claims a save that did not happen.
     */
    function writeTimes(times) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ start: times.start, end: times.end }));
        return true;
      } catch (error) {
        return false;
      }
    }

    /**
     * The workday model for one instant.
     * @param nowMs - milliseconds since the epoch.
     * @param times - the saved "HH:MM" pair.
     * @returns phase, elapsed work, planned span, progress in 0..1, and the clock-out target.
     */
    function derive(nowMs, times) {
      var startMin = parseClock(times.start);
      var endMin = parseClock(times.end);
      if (startMin === null || endMin === null || endMin <= startMin) {
        startMin = 9 * 60;
        endMin = 18 * 60;
      }
      var now = new Date(nowMs);
      var dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(startMin / 60), startMin % 60, 0, 0);
      var dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(endMin / 60), endMin % 60, 0, 0);
      var plannedMs = dayEnd.getTime() - dayStart.getTime();
      if (plannedMs <= 0) plannedMs = 9 * 60 * 60 * 1000;
      var phase;
      var workedMs;
      var target;
      if (nowMs < dayStart.getTime()) {
        phase = 'before';
        workedMs = 0;
        target = dayEnd.getTime();
      } else if (nowMs < dayEnd.getTime()) {
        phase = 'working';
        workedMs = nowMs - dayStart.getTime();
        target = dayEnd.getTime();
      } else {
        phase = 'off';
        workedMs = plannedMs;
        target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1,
          Math.floor(endMin / 60), endMin % 60, 0, 0).getTime();
      }
      var progress = Math.min(1, Math.max(0, workedMs / plannedMs));
      return {
        phase: phase,
        workedMs: workedMs,
        plannedMs: plannedMs,
        progress: progress,
        targetMs: target,
        remainingMs: Math.max(0, target - nowMs),
      };
    }

    /**
     * One clock for both seats: a cached snapshot object plus a 1 Hz publisher.
     * The interval only runs while something is subscribed, so a sidebar the user
     * has switched away from costs nothing.
     */
    function createWorkdayStore() {
      var times = readTimes();
      var nowMs = Date.now();
      var listeners = new Set();
      var timer = 0;

      function snapshotOf(nextNow, nextTimes) {
        return { nowMs: nextNow, times: nextTimes };
      }

      var current = snapshotOf(nowMs, times);

      function publish(next) {
        current = next;
        for (var fn of Array.from(listeners)) {
          try {
            fn();
          } catch (error) {
            console.error('[work-countdown] subscriber failed:', error);
          }
        }
      }

      function tick() {
        nowMs = Date.now();
        publish(snapshotOf(nowMs, times));
      }

      function startTimer() {
        if (timer !== 0) return;
        timer = window.setInterval(tick, 1000);
      }

      function stopTimer() {
        if (timer === 0) return;
        window.clearInterval(timer);
        timer = 0;
      }

      return {
        getSnapshot: function () {
          return current;
        },
        subscribe: function (fn) {
          listeners.add(fn);
          startTimer();
          return function () {
            listeners.delete(fn);
            if (listeners.size === 0) stopTimer();
          };
        },
        /** Persist a pair the page already validated; returns the refusal reason, or null. */
        save: function (nextStart, nextEnd) {
          if (parseClock(nextStart) === null || parseClock(nextEnd) === null) return 'error.format';
          if (parseClock(nextEnd) <= parseClock(nextStart)) return 'error.order';
          var next = { start: clockText(parseClock(nextStart)), end: clockText(parseClock(nextEnd)) };
          if (!writeTimes(next)) return 'error.storage';
          times = next;
          nowMs = Date.now();
          publish(snapshotOf(nowMs, times));
          return null;
        },
        dispose: function () {
          listeners.clear();
          stopTimer();
        },
      };
    }

    /** Subscribe a component to the shared clock. */
    function useWorkday(store) {
      var pair = useState(function () {
        return store.getSnapshot();
      });
      var snapshot = pair[0];
      var setSnapshot = pair[1];
      useEffect(function () {
        setSnapshot(store.getSnapshot());
        return store.subscribe(function () {
          setSnapshot(store.getSnapshot());
        });
      }, [store]);
      return snapshot;
    }

    /** The clock glyph, drawn with the row's current colour at the requested edge. */
    function ClockIcon(props) {
      var size = typeof props.size === 'number' && props.size > 0 ? props.size : 16;
      return h('svg', {
        className: 'dswc-icon',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, [
        h('circle', { key: 'face', cx: 12, cy: 12, r: 8.2 }),
        h('path', { key: 'hands', d: 'M12 7.3V12l3.2 1.9' }),
      ]);
    }

    /** The live readout above Settings: a wide row, or a glyph in the rail. */
    function FooterCountdown(props) {
      var store = props.store;
      var t = props.t;
      var wide = props.wide !== false;
      var snapshot = useWorkday(store);
      var view = derive(snapshot.nowMs, snapshot.times);
      var remaining = formatDuration(view.remainingMs);
      var label = view.phase === 'off' ? t('countdown.tomorrow') : t('countdown.to');

      if (!wide) {
        return h('button', {
          type: 'button',
          className: 'dswc-foot dswc-foot-rail',
          title: t('panel.label') + ' ' + remaining,
          'aria-label': t('panel.label') + ' ' + remaining,
          'data-dsh-work-countdown': 'rail',
          onClick: props.openPanel,
        }, h(ClockIcon, { size: 18 }));
      }

      var percent = Math.round(view.progress * 1000) / 10;
      return h('button', {
        type: 'button',
        className: 'dswc-foot',
        title: t('panel.label'),
        'aria-label': t('panel.label') + ' ' + label + ' ' + remaining,
        'data-dsh-work-countdown': 'row',
        onClick: props.openPanel,
      }, [
        h('span', { key: 'row', className: 'dswc-foot-row1' }, [
          h(ClockIcon, { key: 'icon', size: 15 }),
          h('span', { key: 'label', className: 'dswc-foot-label' }, label),
          h('span', { key: 'time', className: 'dswc-foot-time' }, remaining),
        ]),
        h('span', { key: 'meta', className: 'dswc-foot-meta' },
          t('stat.worked') + ' ' + formatDuration(view.workedMs) + ' · ' + t('stat.progress') + ' ' + percent.toFixed(1) + '%'),
      ]);
    }

    /** The page: the same numbers, large, plus the two editable times. */
    function CountdownPage(props) {
      var store = props.store;
      var t = props.t;
      var snapshot = useWorkday(store);
      var view = derive(snapshot.nowMs, snapshot.times);

      var draftState = useState(function () {
        return { start: snapshot.times.start, end: snapshot.times.end };
      });
      var draft = draftState[0];
      var setDraft = draftState[1];
      var feedbackState = useState('');
      var feedback = feedbackState[0];
      var setFeedback = feedbackState[1];

      /* Clear the transient "saved" note, and never leave its timer behind. */
      useEffect(function () {
        if (feedback !== 'action.saved') return undefined;
        var handle = window.setTimeout(function () {
          setFeedback('');
        }, 2200);
        return function () {
          window.clearTimeout(handle);
        };
      }, [feedback]);

      var percentage = Math.round(view.progress * 1000) / 10;
      var failed = feedback === 'error.format' || feedback === 'error.order' || feedback === 'error.storage';

      /** Edit a draft field and retire any earlier verdict, so no stale note outlives the edit. */
      function edit(field, value) {
        setDraft(function (prev) {
          var next = { start: prev.start, end: prev.end };
          next[field] = value;
          return next;
        });
        if (feedback !== '') setFeedback('');
      }

      function submit() {
        var refusal = store.save(draft.start, draft.end);
        setFeedback(refusal === null ? 'action.saved' : refusal);
      }

      var phaseText = view.phase === 'before' ? t('phase.before') : view.phase === 'working' ? t('phase.working') : t('phase.off');
      var countdownLabel = view.phase === 'off' ? t('countdown.tomorrow') : t('countdown.to');

      return h('div', { className: 'dswc-page', 'data-dsh-work-countdown': 'page' },
        h('div', { className: 'dswc-inner' }, [
          h('div', { key: 'head', className: 'dswc-head' }, [
            h(ClockIcon, { key: 'icon', size: 20 }),
            h('h2', { key: 'title', className: 'dswc-title' }, t('page.title')),
            h('button', {
              key: 'back',
              type: 'button',
              className: 'dswc-btn dswc-btn-ghost',
              onClick: props.closePanel,
            }, t('page.back')),
          ]),

          h('section', { key: 'now', className: 'dswc-card' }, [
            h('p', { key: 'cap', className: 'dswc-caption' }, [
              h('span', { key: 'chip', className: 'dswc-chip' }, phaseText),
              h('span', { key: 'label' }, countdownLabel),
            ]),
            h('p', { key: 'big', className: 'dswc-big', 'data-phase': view.phase }, formatDuration(view.remainingMs)),
            h('div', { key: 'stats', className: 'dswc-stats' }, [
              h('div', { key: 'worked', className: 'dswc-stat' }, [
                h('span', { key: 'k', className: 'dswc-stat-k' }, t('stat.worked')),
                h('span', { key: 'v', className: 'dswc-stat-v' }, formatDuration(view.workedMs)),
              ]),
              h('div', { key: 'progress', className: 'dswc-stat' }, [
                h('span', { key: 'k', className: 'dswc-stat-k' }, t('stat.progress')),
                h('span', { key: 'v', className: 'dswc-stat-v' }, percentage.toFixed(1) + '%'),
              ]),
              h('div', { key: 'span', className: 'dswc-stat' }, [
                h('span', { key: 'k', className: 'dswc-stat-k' },
                  snapshot.times.start + ' – ' + snapshot.times.end),
                h('span', { key: 'v', className: 'dswc-stat-v' }, formatDuration(view.plannedMs)),
              ]),
            ]),
            h('div', {
              key: 'bar',
              className: 'dswc-bar',
              role: 'progressbar',
              'aria-label': t('bar.label'),
              'aria-valuemin': 0,
              'aria-valuemax': 100,
              'aria-valuenow': percentage,
            }, h('div', { className: 'dswc-bar-fill', style: { width: percentage + '%' } })),
          ]),

          h('section', { key: 'form', className: 'dswc-card' }, [
            h('div', { key: 'row', className: 'dswc-form' }, [
              h('label', { key: 'start', className: 'dswc-field' }, [
                h('span', { key: 'k', className: 'dswc-field-k' }, t('field.start')),
                h('input', {
                  key: 'v',
                  className: 'dswc-input',
                  type: 'time',
                  value: draft.start,
                  onChange: function (event) {
                    edit('start', event.target.value);
                  },
                }),
              ]),
              h('label', { key: 'end', className: 'dswc-field' }, [
                h('span', { key: 'k', className: 'dswc-field-k' }, t('field.end')),
                h('input', {
                  key: 'v',
                  className: 'dswc-input',
                  type: 'time',
                  value: draft.end,
                  onChange: function (event) {
                    edit('end', event.target.value);
                  },
                }),
              ]),
              h('button', {
                key: 'save',
                type: 'button',
                className: 'dswc-btn',
                onClick: submit,
              }, t('action.save')),
            ]),
            feedback === ''
              ? null
              : h('p', {
                key: 'feedback',
                className: failed ? 'dswc-error' : 'dswc-ok',
                role: failed ? 'alert' : 'status',
              }, t(feedback)),
            h('p', { key: 'hint', className: 'dswc-meta' }, t('hint.storage')),
            h('p', { key: 'scope', className: 'dswc-meta' }, t('hint.scope')),
          ]),
        ]),
      );
    }

    /**
     * Browser plugin body: one clock, one style sheet, and three seats, all released by
     * this plugin's own effects. `layout` is soft-probed so a host without it still
     * renders both surfaces, minus the cross-panel navigation.
     * @param ctx - client root context.
     */
    function apply(ctx) {
      ctx.effect(function () {
        return ctx.locale.register(NS, { zh: zh, en: en });
      }, 'work-countdown: dictionaries');
      var t = ctx.locale.bind(NS);

      var store = createWorkdayStore();
      ctx.effect(function () {
        return function () {
          store.dispose();
        };
      }, 'work-countdown: clock');

      ctx.effect(function () {
        if (typeof document === 'undefined' || document.getElementById(STYLE_ID) !== null) return undefined;
        var el = document.createElement('style');
        el.id = STYLE_ID;
        el.dataset.plugin = 'dsh-work-countdown';
        el.textContent = CSS;
        document.head.appendChild(el);
        return function () {
          el.remove();
        };
      }, 'work-countdown: styles');

      /** Resolve a client service without making it a hard activation dependency. */
      function softGet(name) {
        try {
          return ctx.get(name);
        } catch (error) {
          return undefined;
        }
      }

      function selectPanel(id) {
        var layout = softGet('layout');
        if (layout === undefined || typeof layout.selectPanel !== 'function') return;
        try {
          layout.selectPanel(id);
        } catch (error) {
          console.error('[work-countdown] panel navigation failed:', error);
        }
      }

      function openPanel() {
        selectPanel(PANEL_ID);
      }

      function closePanel() {
        selectPanel(null);
      }

      ctx.effect(function () {
        var disposers = [];

        disposers.push(ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: function () {
              return { store: store, closePanel: closePanel };
            },
          }, CountdownPage);
        }));

        disposers.push(ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 3,
            label: function () {
              return t('panel.label');
            },
            locale: NS,
          }, function (owner) {
            var size = owner && typeof owner.size === 'number' ? owner.size : 16;
            return h(ClockIcon, { size: size });
          });
        }));

        disposers.push(ctx.slots.inject('sidebar.footer.action', function () {
          return ctx.slots.register({
            name: 'sidebar.footer.action',
            id: PANEL_ID + '.foot',
            locale: NS,
            inject: function () {
              return { store: store, openPanel: openPanel };
            },
          }, FooterCountdown);
        }));

        return function () {
          for (var dispose of disposers) {
            try {
              dispose();
            } catch (error) {
              console.error('[work-countdown] seat disposal failed:', error);
            }
          }
        };
      }, 'work-countdown: seats');

      /* Give the centre column back, but only while this plugin still owns it. */
      ctx.effect(function () {
        return function () {
          var layout = softGet('layout');
          if (layout === undefined || typeof layout.selectPanel !== 'function') return;
          var info = layout.panelInfo;
          if (info === undefined || typeof info.getSnapshot !== 'function') return;
          try {
            if (info.getSnapshot().activePanelId === PANEL_ID) layout.selectPanel(null);
          } catch (error) {
            console.error('[work-countdown] leaving the panel failed:', error);
          }
        };
      }, 'work-countdown: leave own panel');
    }

    exports.apply = apply;
    exports.inject = ['slots', 'locale'];
    exports.name = 'work-countdown';
    return module.exports;
  },
});
