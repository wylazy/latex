(function () {
  'use strict';
  var DATA = window.LATEX_DATA;
  var EXAMPLE = '\\int_{0}^{\\infty} e^{-x^{2}} \\,\\mathrm{d}x = \\frac{\\sqrt{\\pi}}{2}';

  var editor = document.getElementById('editor');
  var preview = document.getElementById('preview');
  var errorBox = document.getElementById('error');
  var tabsEl = document.getElementById('tabs');
  var gridEl = document.getElementById('grid');
  var searchEl = document.getElementById('search');
  var completionEl = document.getElementById('completion');
  var toastEl = document.getElementById('toast');
  var charCount = document.getElementById('char-count');

  /* ---------- 本地存储（file:// 或沙箱里可能不可用，全部容错） ---------- */
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };
  function loadJSON(k, fallback) {
    try { var v = JSON.parse(store.get(k)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }

  var settings = loadJSON('latex-editor-settings', {});
  var state = {
    display: settings.display !== false,
    zoom: settings.zoom || 100,
    autopair: settings.autopair !== false,
    recent: loadJSON('latex-editor-recent', []),
    activeCat: 'common',
    placeholders: [],       /* [{pos, len}] 绝对偏移 */
    lastJumpPos: -1,
    composing: false,
    suppressInput: false,
    oldValue: ''
  };
  function saveSettings() {
    store.set('latex-editor-settings', JSON.stringify({
      display: state.display, zoom: state.zoom, autopair: state.autopair
    }));
  }

  /* ---------- 工具 ---------- */
  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 1800);
  }
  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 用 execCommand 插入以保留浏览器撤销历史，失败时退回 setRangeText */
  function replaceRange(start, end, text) {
    editor.focus();
    editor.setSelectionRange(start, end);
    state.suppressInput = true;
    var ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
    if (!ok) {
      editor.setRangeText(text, start, end, 'end');
    }
    state.suppressInput = false;
    state.oldValue = editor.value;
  }

  /* ---------- 片段插入与占位符 ---------- */
  function parseSnippet(item, selectionText, nextChar) {
    var insert = item.insert;
    var placeholders = [];
    var finalOffset = -1;
    var out = '';
    var last = 0;
    var re = /\$(\d+)/g;
    var m;
    var filledFirst = false;
    while ((m = re.exec(insert)) !== null) {
      out += insert.slice(last, m.index);
      var n = parseInt(m[1], 10);
      if (n === 0) {
        finalOffset = out.length;
      } else if (item.wrap === 'first' && n === 1 && selectionText) {
        out += selectionText;
        filledFirst = true;
      } else {
        placeholders.push({ offset: out.length, len: 0, n: n });
      }
      last = m.index + m[0].length;
    }
    out += insert.slice(last);

    if (item.wrap === 'before' && selectionText) {
      var shift = selectionText.length;
      placeholders.forEach(function (p) { p.offset += shift; });
      if (finalOffset >= 0) finalOffset += shift;
      out = selectionText + out;
    }
    /* 纯字母命令后接字母或位于文末时补一个空格，避免 \alphax 粘连 */
    if (item.wrap === 'none' && /^\\[A-Za-z]+$/.test(insert) &&
        (nextChar === '' || /[A-Za-z]/.test(nextChar))) {
      out += ' ';
    }
    placeholders.sort(function (a, b) { return a.n - b.n; });
    return { text: out, placeholders: placeholders, finalOffset: finalOffset, filledFirst: filledFirst };
  }

  function insertItem(item, replaceStart, replaceEnd) {
    var start = replaceStart != null ? replaceStart : editor.selectionStart;
    var end = replaceEnd != null ? replaceEnd : editor.selectionEnd;
    var selectionText = editor.value.slice(
      replaceStart != null ? editor.selectionStart : start,
      replaceStart != null ? editor.selectionEnd : end);
    if (replaceStart != null) selectionText = ''; /* 补全替换命令本身，不包选中内容 */

    if (item.wrap === 'replace') {
      var cur = editor.value.trim();
      if (!cur || cur === EXAMPLE) {
        replaceRange(0, editor.value.length, item.insert);
        editor.setSelectionRange(item.insert.length, item.insert.length);
        state.placeholders = [];
        afterEdit();
        rememberRecent(item.id);
        return;
      }
      var prefix = (start > 0 && editor.value[start - 1] !== '\n') ? '\n' : '';
      replaceRange(start, end, prefix + item.insert);
      var pos = start + prefix.length + item.insert.length;
      editor.setSelectionRange(pos, pos);
      state.placeholders = [];
      afterEdit();
      rememberRecent(item.id);
      return;
    }

    var nextChar = editor.value[end] || '';
    var parsed = parseSnippet(item, selectionText, nextChar);
    replaceRange(start, end, parsed.text);
    state.placeholders = parsed.placeholders.map(function (p) {
      return { pos: start + p.offset, len: p.len };
    });
    var cursor;
    if (state.placeholders.length) {
      cursor = state.placeholders[0].pos;
    } else if (parsed.finalOffset >= 0) {
      cursor = start + parsed.finalOffset;
    } else {
      cursor = start + parsed.text.length;
    }
    editor.setSelectionRange(cursor, cursor);
    state.lastJumpPos = cursor;
    afterEdit();
    if (item.id) rememberRecent(item.id);
    if (item.thenEnv) {
      setTimeout(updateCompletion, 0);
    }
  }

  function afterEdit() {
    closeCompletion();
    updateCharCount();
    autoResizeEditor();
    schedulePreview();
    saveDraft();
  }

  /* 输入框随内容自动长高（上限 480px，超出滚动），适配长公式 */
  function autoResizeEditor() {
    var scrollTop = editor.scrollTop;
    editor.style.height = 'auto';
    editor.style.height = Math.min(editor.scrollHeight + 2, 480) + 'px';
    editor.scrollTop = scrollTop;
  }

  function rememberRecent(id) {
    if (!id || !DATA.byId[id]) return;
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 12);
    store.set('latex-editor-recent', JSON.stringify(state.recent));
    renderTabs();
    if (state.activeCat === 'recent' && !searchEl.value.trim()) renderGrid();
  }

  /* 用户手动编辑时，平移/消耗占位符位置 */
  function adjustPlaceholders(oldVal, newVal) {
    if (!state.placeholders.length) return;
    var prefix = 0;
    var maxPrefix = Math.min(oldVal.length, newVal.length);
    while (prefix < maxPrefix && oldVal[prefix] === newVal[prefix]) prefix++;
    var suffix = 0;
    while (suffix < Math.min(oldVal.length, newVal.length) - prefix &&
           oldVal[oldVal.length - 1 - suffix] === newVal[newVal.length - 1 - suffix]) suffix++;
    var oldEnd = oldVal.length - suffix;
    var delta = newVal.length - oldVal.length;
    state.placeholders = state.placeholders.filter(function (p) {
      if (p.pos > prefix && p.pos < oldEnd) return false;      /* 编辑区间内，作废 */
      if (p.pos === prefix && delta !== 0) return false;       /* 在占位符处输入，消耗它 */
      return true;
    }).map(function (p) {
      if (p.pos >= oldEnd && p.pos > prefix) p.pos += delta;
      return p;
    });
  }

  function jumpPlaceholder(dir) {
    var cursor = editor.selectionStart;
    var target = null;
    var i;
    if (dir > 0) {
      for (i = 0; i < state.placeholders.length; i++) {
        var p = state.placeholders[i];
        if (p.pos > cursor || (p.pos === cursor && cursor !== state.lastJumpPos)) { target = p; break; }
      }
    } else {
      for (i = state.placeholders.length - 1; i >= 0; i--) {
        if (state.placeholders[i].pos < cursor) { target = state.placeholders[i]; break; }
      }
    }
    if (!target) return false;
    editor.setSelectionRange(target.pos, target.pos + target.len);
    state.lastJumpPos = target.pos;
    return true;
  }

  /* ---------- 自动补全 ---------- */
  var completionItems = (function () {
    var byCmd = {};
    DATA.items.forEach(function (it) {
      if (!it.cmd) return;
      if (it.insert.indexOf('\\begin') === 0) return; /* 环境走专门补全 */
      if (!byCmd[it.cmd] || it.weight > byCmd[it.cmd].weight) byCmd[it.cmd] = it;
    });
    var list = Object.keys(byCmd).map(function (cmd) {
      var it = byCmd[cmd];
      return { cmd: cmd, name: it.name, glyph: it.glyph, item: it,
               weight: it.weight, keywords: it.keywords };
    });
    DATA.extraCommands.forEach(function (c) {
      list.push({ cmd: c.cmd, name: c.name, glyph: c.glyph, weight: 45,
        keywords: c.keywords || '',
        item: { insert: c.insert, wrap: 'none', thenEnv: !!c.thenEnv } });
    });
    return list;
  })();

  var comp = { open: false, candidates: [], active: 0, rangeStart: 0, rangeEnd: 0, kind: 'cmd', envKind: '' };

  function fuzzyScore(query, cmd) {
    var qi = 0;
    for (var i = 0; i < cmd.length && qi < query.length; i++) {
      if (cmd[i].toLowerCase() === query[qi]) qi++;
    }
    return qi === query.length;
  }

  function rankCandidates(query) {
    var q = query.toLowerCase();
    var scored = [];
    completionItems.forEach(function (c) {
      var score = -1;
      var cmdLower = c.cmd.toLowerCase();
      if (!q) score = 50;
      else if (cmdLower.indexOf(q) === 0) score = 100 - (c.cmd.length - q.length);
      else if (cmdLower.indexOf(q) > 0) score = 60;
      else if (fuzzyScore(q, c.cmd)) score = 40;
      else if ((c.name + ' ' + c.keywords).toLowerCase().indexOf(q) >= 0) score = 30;
      if (score < 0) return;
      score += c.weight / 5;
      if (c.item.id && state.recent.indexOf(c.item.id) >= 0) score += 8;
      scored.push({ c: c, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 9).map(function (s) { return s.c; });
  }

  function detectCompletion() {
    var cursor = editor.selectionStart;
    if (cursor !== editor.selectionEnd) return null;
    var before = editor.value.slice(0, cursor);
    var env = before.match(/\\(begin|end)\{([A-Za-z]*)$/);
    if (env) {
      return { kind: 'env', envKind: env[1], query: env[2],
               start: cursor - env[2].length, end: cursor };
    }
    var m = before.match(/\\([A-Za-z]*)$/);
    if (!m) return null;
    var start = cursor - m[0].length;
    if (start > 0 && before[start - 1] === '\\') return null; /* \\ 换行后的普通字母 */
    return { kind: 'cmd', query: m[1], start: start, end: cursor };
  }

  function updateCompletion() {
    if (state.composing) return;
    var det = detectCompletion();
    if (!det) { closeCompletion(); return; }
    var candidates;
    if (det.kind === 'env') {
      var q = det.query.toLowerCase();
      candidates = DATA.environments
        .filter(function (e) { return e.toLowerCase().indexOf(q) === 0; })
        .map(function (e) {
          return { cmd: e, name: det.envKind === 'begin' ? '环境' : '结束环境', glyph: 'env', env: e };
        });
    } else {
      candidates = rankCandidates(det.query);
    }
    if (!candidates.length) { closeCompletion(); return; }
    /* 已经完整输入且唯一候选就是它本身时不打扰 */
    if (det.kind === 'cmd' && candidates.length === 1 &&
        candidates[0].cmd === det.query && det.query.length > 2) {
      closeCompletion();
      return;
    }
    comp.open = true;
    comp.candidates = candidates;
    comp.active = 0;
    comp.rangeStart = det.start;
    comp.rangeEnd = det.end;
    comp.kind = det.kind;
    comp.envKind = det.envKind || '';
    renderCompletion();
  }

  function renderCompletion() {
    completionEl.innerHTML = comp.candidates.map(function (c, i) {
      return '<button type="button" class="comp-item' + (i === comp.active ? ' active' : '') +
        '" data-i="' + i + '" role="option" aria-selected="' + (i === comp.active) + '">' +
        '<span class="glyph">' + escapeHTML(c.glyph || '') + '</span>' +
        '<span class="cmd">' + escapeHTML(comp.kind === 'env' ? c.cmd : '\\' + c.cmd) + '</span>' +
        '<span class="name">' + escapeHTML(c.name || '') + '</span></button>';
    }).join('');
    completionEl.hidden = false;
    positionCompletion();
    var activeEl = completionEl.querySelector('.comp-item.active');
    if (activeEl && activeEl.scrollIntoView) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function closeCompletion() {
    comp.open = false;
    comp.candidates = [];
    completionEl.hidden = true;
  }

  function confirmCompletion(index) {
    var c = comp.candidates[index != null ? index : comp.active];
    if (!c) return;
    var start = comp.rangeStart, end = comp.rangeEnd, kind = comp.kind, envKind = comp.envKind;
    closeCompletion();
    if (kind === 'env') {
      /* 光标后若已有 }（\end 片段自带的，或手动输入 { 时自动配对的），
         一并替换掉，否则补全插入的 } 会让它变成 }} 直接报错 */
      var replaceEnd = editor.value[end] === '}' ? end + 1 : end;
      if (envKind === 'begin') {
        /* array 必须带列格式参数，否则第一个字符会被当成参数吃掉 */
        var text = c.env === 'array'
          ? c.env + '}{cc}\n$1\n\\end{' + c.env + '}$0'
          : c.env + '}\n$1\n\\end{' + c.env + '}$0';
        var parsed = parseSnippet({ insert: text, wrap: 'none' }, '', '');
        replaceRange(start, replaceEnd, parsed.text);
        state.placeholders = parsed.placeholders.map(function (p) {
          return { pos: start + p.offset, len: 0 };
        });
        var cursor = state.placeholders.length ? state.placeholders[0].pos : start + parsed.text.length;
        editor.setSelectionRange(cursor, cursor);
        state.lastJumpPos = cursor;
        afterEdit();
      } else {
        replaceRange(start, replaceEnd, c.env + '}');
        var pos = start + c.env.length + 1;
        editor.setSelectionRange(pos, pos);
        afterEdit();
      }
      return;
    }
    insertItem(c.item, start, end);
  }

  /* 测量光标在文本框中的像素位置（镜像 div 法） */
  var mirror = null;
  function caretCoords(pos) {
    var style = window.getComputedStyle(editor);
    if (!mirror) {
      mirror = document.createElement('div');
      mirror.setAttribute('aria-hidden', 'true');
      document.body.appendChild(mirror);
    }
    var props = ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing',
      'paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth',
      'borderLeftWidth','boxSizing','whiteSpace','wordWrap','overflowWrap'];
    mirror.style.cssText = 'position:absolute;visibility:hidden;top:0;left:-9999px;white-space:pre-wrap;word-wrap:break-word;';
    props.forEach(function (p) { mirror.style[p] = style[p]; });
    mirror.style.width = editor.clientWidth + 'px';
    mirror.textContent = editor.value.slice(0, pos);
    var marker = document.createElement('span');
    marker.textContent = '​';
    mirror.appendChild(marker);
    return {
      left: marker.offsetLeft - editor.scrollLeft,
      top: marker.offsetTop - editor.scrollTop,
      lineHeight: parseFloat(style.lineHeight) || 24
    };
  }
  function positionCompletion() {
    try {
      var coords = caretCoords(editor.selectionStart);
      var wrapWidth = editor.parentElement.clientWidth;
      var left = Math.max(0, Math.min(coords.left, wrapWidth - 270));
      completionEl.style.left = left + 'px';
      var below = coords.top + coords.lineHeight + 4;
      if (below + 180 > editor.offsetHeight + 140) {
        completionEl.style.top = Math.max(0, coords.top - 268) + 'px';
      } else {
        completionEl.style.top = below + 'px';
      }
    } catch (e) { /* 定位失败时保持默认位置 */ }
  }

  completionEl.addEventListener('mousedown', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.comp-item') : null;
    if (!btn) return;
    ev.preventDefault();
    confirmCompletion(parseInt(btn.getAttribute('data-i'), 10));
  });

  /* ---------- 实时预览 ---------- */
  /* 把源码转换成真正行内/行间的写法：去掉与目标模式冲突的强制样式命令。
     预览和复制共用，保证复制出去的和看到的一致；源码本身不改。 */
  function toInlineTex(tex) {
    return tex
      .replace(/\\displaystyle(?![A-Za-z])/g, '')
      .replace(/\\limits(?![A-Za-z])/g, '')
      .replace(/\\dfrac(?![A-Za-z])/g, '\\frac')
      .replace(/\\lcm(?![A-Za-z])/g, '\\operatorname{lcm}')
      .trim();
  }
  function toDisplayTex(tex) {
    return tex
      .replace(/\\textstyle(?![A-Za-z])/g, '')
      .replace(/\\nolimits(?![A-Za-z])/g, '')
      .replace(/\\tfrac(?![A-Za-z])/g, '\\frac')
      .replace(/\\lcm(?![A-Za-z])/g, '\\operatorname{lcm}')
      .trim();
  }
  var renderToken = 0;
  var lastGoodHTML = '';
  function renderPreview() {
    var tex = editor.value.trim();
    if (!tex) {
      preview.innerHTML = '<span class="placeholder">预览会显示在这里</span>';
      errorBox.hidden = true;
      lastGoodHTML = '';
      return;
    }
    if (!window.MathJax || !MathJax.tex2svgPromise) {
      preview.innerHTML = '<span class="placeholder">渲染引擎加载中…</span>';
      return;
    }
    /* 行内/行间切换要真正改变排版样式：源码里若写了 \limits、\displaystyle
       这类强制样式的命令，预览时按当前模式忽略它们（不改源码本身），
       否则求和、积分的上下限在行内模式下仍会排在正上下方。 */
    var renderTex = state.display ? toDisplayTex(tex) : '\\textstyle ' + toInlineTex(tex);
    var token = ++renderToken;
    MathJax.tex2svgPromise(renderTex, { display: state.display }).then(function (node) {
      if (token !== renderToken) return;
      var html = node.outerHTML;
      var errMatch = html.match(/data-mjx-error="([^"]*)"/);
      if (errMatch || html.indexOf('merror') >= 0) {
        showError(errMatch ? errMatch[1] : '公式语法有误');
        return;
      }
      if (!state.display) {
        html = '<div class="inline-context"><span>行内公式示例：</span>' + html +
          '<span>，与文字同行排版。</span></div>';
      }
      lastGoodHTML = html;
      preview.innerHTML = html;
      /* 未定义命令被 MathJax 以红色原文显示（noundefined），给出明确提示 */
      if (html.indexOf('fill="red"') >= 0) {
        errorBox.textContent = '⚠ 有未定义的命令（红色部分），请检查拼写，或改用 \\operatorname{...}';
        errorBox.hidden = false;
      } else {
        errorBox.hidden = true;
      }
    }).catch(function (err) {
      if (token !== renderToken) return;
      showError(err && err.message ? err.message : '公式语法有误');
    });
  }
  function showError(msg) {
    if (lastGoodHTML) preview.innerHTML = lastGoodHTML;
    errorBox.textContent = '⚠ ' + msg;
    errorBox.hidden = false;
  }
  var schedulePreview = debounce(renderPreview, 120);
  var saveDraft = debounce(function () {
    store.set('latex-editor-draft', editor.value);
  }, 300);

  function updateCharCount() {
    charCount.textContent = editor.value.length + ' 字符';
  }

  /* ---------- 模板面板 ---------- */
  function categoryItems(catId) {
    if (catId === 'recent') {
      return state.recent.map(function (id) { return DATA.byId[id]; }).filter(Boolean);
    }
    if (catId === 'common') {
      return DATA.commonIds.map(function (id) { return DATA.byId[id]; }).filter(Boolean);
    }
    return DATA.items.filter(function (it) { return it.cat === catId; });
  }

  function renderTabs() {
    tabsEl.innerHTML = DATA.categories
      .filter(function (c) { return c.id !== 'recent' || state.recent.length; })
      .map(function (c) {
        return '<button type="button" class="tab' +
          (c.id === state.activeCat && !searchEl.value.trim() ? ' active' : '') +
          '" data-cat="' + c.id + '">' + c.name + '</button>';
      }).join('');
  }

  var btnCache = {};
  function renderGrid() {
    var query = searchEl.value.trim().toLowerCase();
    var list, wide = false;
    if (query) {
      list = DATA.items.filter(function (it) {
        return (it.name + ' ' + it.keywords + ' \\' + it.cmd).toLowerCase().indexOf(query) >= 0;
      }).slice(0, 60);
      wide = true;
    } else {
      list = categoryItems(state.activeCat);
      var cat = DATA.categories.filter(function (c) { return c.id === state.activeCat; })[0];
      wide = !!(cat && cat.wide);
    }
    gridEl.className = 'grid' + (wide ? ' wide' : '');
    if (!list.length) {
      gridEl.innerHTML = '<p class="grid-empty">' +
        (query ? '没有找到匹配的符号，换个关键词试试。' : '这里还没有内容。') + '</p>';
      return;
    }
    gridEl.innerHTML = list.map(function (it) {
      return '<button type="button" class="cell" data-id="' + it.id + '" role="option" title="' +
        escapeHTML(it.name + '  ' + it.insert.replace(/\$\d+/g, '')) + '">' +
        '<span class="glyph" data-glyph="' + it.id + '">' + escapeHTML(it.glyph) + '</span>' +
        '<span class="name">' + escapeHTML(it.name) + '</span></button>';
    }).join('');
    renderButtonGlyphs(list);
  }

  /* 按钮上的符号用 MathJax 渲染并缓存；先显示 Unicode 字形占位 */
  function renderButtonGlyphs(list) {
    if (!window.MathJax || !MathJax.tex2svgPromise) return;
    list.forEach(function (it) {
      var slot = gridEl.querySelector('[data-glyph="' + it.id + '"]');
      if (!slot) return;
      if (btnCache[it.id]) { slot.innerHTML = btnCache[it.id]; return; }
      MathJax.tex2svgPromise(it.tex, { display: false }).then(function (node) {
        var html = node.outerHTML;
        if (html.indexOf('merror') >= 0) return;
        btnCache[it.id] = html;
        var current = gridEl.querySelector('[data-glyph="' + it.id + '"]');
        if (current) current.innerHTML = html;
      }).catch(function () { /* 保留字形 */ });
    });
  }

  tabsEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.tab') : null;
    if (!btn) return;
    state.activeCat = btn.getAttribute('data-cat');
    searchEl.value = '';
    renderTabs();
    renderGrid();
  });
  gridEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.cell') : null;
    if (!btn) return;
    var item = DATA.byId[btn.getAttribute('data-id')];
    if (item) insertItem(item);
  });
  searchEl.addEventListener('input', debounce(function () {
    renderTabs();
    renderGrid();
  }, 120));
  searchEl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { searchEl.value = ''; renderTabs(); renderGrid(); }
  });

  /* ---------- 编辑器事件 ---------- */
  editor.addEventListener('compositionstart', function () { state.composing = true; });
  editor.addEventListener('compositionend', function () {
    state.composing = false;
    updateCompletion();
  });
  editor.addEventListener('input', function () {
    if (state.suppressInput) return;
    adjustPlaceholders(state.oldValue, editor.value);
    state.oldValue = editor.value;
    updateCharCount();
    autoResizeEditor();
    schedulePreview();
    saveDraft();
    updateCompletion();
  });
  editor.addEventListener('click', function () { closeCompletion(); });
  editor.addEventListener('blur', function () {
    setTimeout(closeCompletion, 120);
  });
  editor.addEventListener('scroll', function () {
    if (comp.open) positionCompletion();
  });

  var PAIRS = { '{': '}', '[': ']', '(': ')' };
  var CLOSERS = { '}': '{', ']': '[', ')': '(' };

  editor.addEventListener('keydown', function (ev) {
    if (state.composing) return;
    var start = editor.selectionStart, end = editor.selectionEnd;

    if (comp.open) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        var dir = ev.key === 'ArrowDown' ? 1 : -1;
        comp.active = (comp.active + dir + comp.candidates.length) % comp.candidates.length;
        renderCompletion();
        return;
      }
      if (ev.key === 'Enter' || ev.key === 'Tab') {
        ev.preventDefault();
        confirmCompletion();
        return;
      }
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeCompletion();
        return;
      }
    }

    if (ev.key === ' ' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      var det = detectCompletion();
      if (det) { updateCompletion(); }
      else {
        replaceRange(start, end, '\\');
        editor.setSelectionRange(start + 1, start + 1);
        afterEdit();
        updateCompletion();
      }
      return;
    }

    if (ev.key === 'Tab') {
      ev.preventDefault();
      if (!jumpPlaceholder(ev.shiftKey ? -1 : 1) && !ev.shiftKey) {
        replaceRange(start, end, '  ');
        editor.setSelectionRange(start + 2, start + 2);
        afterEdit();
      }
      return;
    }

    if (!state.autopair) return;

    if (PAIRS[ev.key]) {
      ev.preventDefault();
      var close = PAIRS[ev.key];
      if (start !== end) {
        var selected = editor.value.slice(start, end);
        replaceRange(start, end, ev.key + selected + close);
        editor.setSelectionRange(start + 1, start + 1 + selected.length);
      } else {
        replaceRange(start, end, ev.key + close);
        editor.setSelectionRange(start + 1, start + 1);
      }
      afterEdit();
      return;
    }
    if (CLOSERS[ev.key] && start === end && editor.value[start] === ev.key) {
      ev.preventDefault();
      editor.setSelectionRange(start + 1, start + 1);
      return;
    }
    if (ev.key === 'Backspace' && start === end && start > 0 &&
        PAIRS[editor.value[start - 1]] === editor.value[start]) {
      ev.preventDefault();
      replaceRange(start - 1, start + 1, '');
      editor.setSelectionRange(start - 1, start - 1);
      afterEdit();
    }
  });

  /* 粘贴时剥掉 $...$ 等外层标记 */
  editor.addEventListener('paste', function (ev) {
    var text = (ev.clipboardData || window.clipboardData).getData('text');
    if (!text) return;
    var trimmed = text.trim();
    var stripped = null;
    var m;
    if ((m = trimmed.match(/^\$\$([\s\S]*)\$\$$/))) stripped = m[1].trim();
    else if ((m = trimmed.match(/^\\\[([\s\S]*)\\\]$/))) stripped = m[1].trim();
    else if ((m = trimmed.match(/^\\\(([\s\S]*)\\\)$/))) stripped = m[1].trim();
    else if ((m = trimmed.match(/^\$([^$]*)\$$/))) stripped = m[1].trim();
    if (stripped == null) return;
    ev.preventDefault();
    var start = editor.selectionStart, end = editor.selectionEnd;
    replaceRange(start, end, stripped);
    editor.setSelectionRange(start + stripped.length, start + stripped.length);
    state.placeholders = [];
    afterEdit();
    toast('已去掉外层 $ 标记');
  });

  /* ---------- 工具栏 ---------- */
  function setMode(display) {
    state.display = display;
    document.getElementById('mode-display').classList.toggle('active', display);
    document.getElementById('mode-inline').classList.toggle('active', !display);
    /* 复制按钮的高亮跟随当前模式，所见即所复制 */
    document.querySelectorAll('[data-copy]').forEach(function (btn) {
      var kind = btn.getAttribute('data-copy');
      btn.classList.toggle('primary',
        (display && kind === 'display') || (!display && kind === 'inline'));
    });
    saveSettings();
    renderPreview();
  }
  document.getElementById('mode-display').addEventListener('click', function () { setMode(true); });
  document.getElementById('mode-inline').addEventListener('click', function () { setMode(false); });

  function setZoom(z) {
    state.zoom = Math.max(50, Math.min(200, z));
    document.getElementById('zoom-label').textContent = state.zoom + '%';
    preview.style.fontSize = (20 * state.zoom / 100) + 'px';
    saveSettings();
  }
  document.getElementById('zoom-in').addEventListener('click', function () { setZoom(state.zoom + 10); });
  document.getElementById('zoom-out').addEventListener('click', function () { setZoom(state.zoom - 10); });

  var autopairBox = document.getElementById('opt-autopair');
  autopairBox.checked = state.autopair;
  autopairBox.addEventListener('change', function () {
    state.autopair = autopairBox.checked;
    saveSettings();
  });

  document.getElementById('btn-clear').addEventListener('click', function () {
    replaceRange(0, editor.value.length, '');
    state.placeholders = [];
    afterEdit();
    editor.focus();
  });
  document.getElementById('btn-example').addEventListener('click', function () {
    replaceRange(0, editor.value.length, EXAMPLE);
    editor.setSelectionRange(EXAMPLE.length, EXAMPLE.length);
    state.placeholders = [];
    afterEdit();
    editor.focus();
  });

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tex = editor.value.trim();
      if (!tex) { toast('先输入公式'); return; }
      var kind = btn.getAttribute('data-copy');
      var text = kind === 'inline' ? '$' + toInlineTex(tex) + '$'
        : kind === 'display' ? '$$' + toDisplayTex(tex) + '$$' : tex;
      var msg = kind === 'inline' ? '已复制行内公式'
        : kind === 'display' ? '已复制行间公式' : '已复制源码';
      copyText(text).then(function () { toast(msg); })
        .catch(function () { toast('复制失败，请手动选中复制'); });
    });
  });
  /* ---------- 导出 SVG / PNG ---------- */
  /* 按当前行间/行内模式重新渲染一份干净的 SVG（不带行内示例文字），
     尺寸跟随预览缩放；PNG 以 3 倍尺寸绘制保证清晰，透明背景、黑色公式。 */
  document.querySelectorAll('[data-export]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      exportFormula(btn.getAttribute('data-export'));
    });
  });
  function exportFormula(kind) {
    var tex = editor.value.trim();
    if (!tex) { toast('先输入公式'); return; }
    if (!window.MathJax || !MathJax.tex2svgPromise) { toast('渲染引擎加载中…'); return; }
    var renderTex = state.display ? toDisplayTex(tex) : '\\textstyle ' + toInlineTex(tex);
    MathJax.tex2svgPromise(renderTex, { display: state.display }).then(function (node) {
      var svg = node.querySelector('svg');
      if (!svg) throw new Error('no svg');
      var clone = svg.cloneNode(true);
      var widthEx = parseFloat(clone.getAttribute('width')) || 10;
      var heightEx = parseFloat(clone.getAttribute('height')) || 3;
      var pxPerEx = 20 * state.zoom / 100;
      var widthPx = Math.max(1, Math.round(widthEx * pxPerEx));
      var heightPx = Math.max(1, Math.round(heightEx * pxPerEx));
      /* 扩大 viewBox 留边距，避免斜体字形边缘被裁掉 */
      var vb = (clone.getAttribute('viewBox') || '').split(/\s+/).map(Number);
      if (vb.length === 4 && vb.every(isFinite)) {
        var pad = Math.max(40, vb[3] * 0.06);
        clone.setAttribute('viewBox',
          (vb[0] - pad) + ' ' + (vb[1] - pad) + ' ' + (vb[2] + pad * 2) + ' ' + (vb[3] + pad * 2));
        widthPx = Math.round(widthPx * (vb[2] + pad * 2) / vb[2]);
        heightPx = Math.round(heightPx * (vb[3] + pad * 2) / vb[3]);
      }
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', widthPx);
      clone.setAttribute('height', heightPx);
      clone.removeAttribute('style');
      clone.removeAttribute('role');
      clone.removeAttribute('focusable');
      clone.setAttribute('color', '#000000');
      var svgText = new XMLSerializer().serializeToString(clone);
      if (kind === 'svg') {
        downloadBlob(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), 'formula.svg');
        toast('已导出 SVG');
        return;
      }
      var scale = 3;
      var img = new Image();
      var url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = widthPx * scale;
        canvas.height = heightPx * scale;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) {
          if (!blob) { toast('导出 PNG 失败'); return; }
          downloadBlob(blob, 'formula.png');
          toast('已导出 PNG');
        }, 'image/png');
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        toast('导出 PNG 失败');
      };
      img.src = url;
    }).catch(function () { toast('公式语法有误，无法导出'); });
  }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        if (document.execCommand('copy')) resolve(); else reject(new Error('copy failed'));
      } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* ---------- 初始化 ---------- */
  var draft = store.get('latex-editor-draft');
  editor.value = draft != null && draft !== '' ? draft : EXAMPLE;
  state.oldValue = editor.value;
  setMode(state.display);
  setZoom(state.zoom);
  renderTabs();
  renderGrid();
  updateCharCount();
  autoResizeEditor();
  renderPreview();
  if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
    MathJax.startup.promise.then(function () {
      renderPreview();
      renderGrid();
    });
  }
  editor.focus();
  editor.setSelectionRange(editor.value.length, editor.value.length);
})();
