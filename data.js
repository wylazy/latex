/* 模板与符号数据：面板、搜索、自动补全共用同一份。
   insert 中的 $1 $2 … 是占位符，$0 是最终光标位置；
   tex 是按钮上渲染的示例；glyph 是补全列表里的快速预览字形。 */
window.LATEX_DATA = (function () {
  'use strict';
  var items = [];
  var byId = {};

  function add(it) {
    it.weight = it.weight || 0;
    it.keywords = (it.keywords || '') + ' ' + it.name + ' ' + (it.cmd || '');
    items.push(it);
    byId[it.id] = it;
    return it;
  }
  /* 纯符号：点击/补全插入命令本身 */
  function sym(cat, id, name, cmd, glyph, kw, weight) {
    return add({ id: id, cat: cat, name: name, cmd: cmd, glyph: glyph,
      insert: '\\' + cmd, tex: '\\' + cmd, keywords: kw || '', weight: weight || 0, wrap: 'none' });
  }
  /* 结构模板：带占位符的骨架 */
  function struct(cat, id, name, insert, tex, glyph, kw, wrap, weight) {
    var m = insert.match(/^\\([A-Za-z]+)/);
    return add({ id: id, cat: cat, name: name, cmd: m ? m[1] : '', glyph: glyph,
      insert: insert, tex: tex, keywords: kw || '', wrap: wrap || 'first', weight: weight || 0 });
  }
  /* 数学公式 */
  function formula(id, name, insert, glyph, kw, cat) {
    return add({ id: id, cat: cat || 'formula', name: name, cmd: '', glyph: glyph,
      insert: insert, tex: insert, keywords: kw || '', wrap: 'replace', weight: 0 });
  }
  function physics(id, name, insert, glyph, kw) {
    return formula(id, name, insert, glyph, 'wuli physics ' + (kw || ''), 'physics');
  }

  /* ---------- 结构 ---------- */
  struct('structure', 'frac', '分数', '\\frac{$1}{$2}$0', '\\frac{a}{b}', 'a⁄b', 'fenshu fraction 分之', 'first', 100);
  struct('structure', 'dfrac', '大分数', '\\dfrac{$1}{$2}$0', '\\dfrac{a}{b}', 'a⁄b', 'dfrac', 'first', 40);
  struct('structure', 'tfrac', '小分数', '\\tfrac{$1}{$2}$0', '\\tfrac{a}{b}', 'a⁄b', 'tfrac', 'first', 10);
  struct('structure', 'sqrt', '根号', '\\sqrt{$1}$0', '\\sqrt{x}', '√x', 'genhao sqrt square root', 'first', 95);
  struct('structure', 'sqrtn', 'n 次根', '\\sqrt[$1]{$2}$0', '\\sqrt[n]{x}', 'ⁿ√x', 'sqrt nth root', 'first', 60);
  struct('structure', 'sup', '上标', '^{$1}$0', 'x^{2}', 'x²', 'shangbiao superscript power', 'before', 95);
  struct('structure', 'sub', '下标', '_{$1}$0', 'x_{i}', 'xᵢ', 'xiabiao subscript', 'before', 95);
  struct('structure', 'subsup', '上下标', '_{$1}^{$2}$0', 'x_{i}^{2}', 'xᵢ²', 'subscript superscript', 'before', 70);
  struct('structure', 'overline', '上划线', '\\overline{$1}$0', '\\overline{AB}', 'AB̅', 'overline', 'first', 50);
  struct('structure', 'underline', '下划线', '\\underline{$1}$0', '\\underline{x}', 'x̲', 'underline', 'first', 40);
  struct('structure', 'not', '否定斜杠', '\\not$1$0', '\\not=', '≠', 'not fouding xiegang negation', 'first', 35);
  struct('structure', 'hat', '帽子', '\\hat{$1}$0', '\\hat{x}', 'x̂', 'hat', 'first', 55);
  struct('structure', 'widehat', '宽帽子', '\\widehat{$1}$0', '\\widehat{ABC}', 'ABĈ', 'widehat', 'first', 30);
  struct('structure', 'vec', '向量', '\\vec{$1}$0', '\\vec{F}', 'F⃗', 'xiangliang vector vec jiantou arrow shangfangjiantou', 'first', 60);
  struct('structure', 'overrightarrow', '长向量箭头', '\\overrightarrow{$1}$0', '\\overrightarrow{AB}', 'AB⃗', 'overrightarrow jiantou arrow xiangliang', 'first', 35);
  struct('structure', 'bar', '横杠', '\\bar{$1}$0', '\\bar{x}', 'x̄', 'bar mean', 'first', 55);
  struct('structure', 'dot', '一点', '\\dot{$1}$0', '\\dot{x}', 'ẋ', 'dot derivative', 'first', 45);
  struct('structure', 'ddot', '两点', '\\ddot{$1}$0', '\\ddot{x}', 'ẍ', 'ddot', 'first', 40);
  struct('structure', 'tilde', '波浪', '\\tilde{$1}$0', '\\tilde{x}', 'x̃', 'tilde', 'first', 45);
  struct('structure', 'overbrace', '上括号', '\\overbrace{$1}^{$2}$0', '\\overbrace{a+b}^{n}', '⏞', 'overbrace', 'first', 35);
  struct('structure', 'underbrace', '下括号', '\\underbrace{$1}_{$2}$0', '\\underbrace{a+b}_{n}', '⏟', 'underbrace', 'first', 35);
  struct('structure', 'overset', '上方标注', '\\overset{$1}{$2}$0', '\\overset{def}{=}', '≜', 'overset', 'first', 30);
  struct('structure', 'underset', '下方标注', '\\underset{$1}{$2}$0', '\\underset{x}{\\min}', 'min', 'underset', 'first', 30);
  struct('structure', 'paren', '圆括号', '\\left($1\\right)$0', '\\left(\\frac{a}{b}\\right)', '( )', 'kuohao parentheses left right', 'first', 85);
  struct('structure', 'bracket', '方括号', '\\left[$1\\right]$0', '\\left[\\frac{a}{b}\\right]', '[ ]', 'bracket', 'first', 70);
  struct('structure', 'brace', '花括号', '\\left\\{$1\\right\\}$0', '\\left\\{x\\right\\}', '{ }', 'brace', 'first', 60);
  struct('structure', 'abs', '绝对值', '\\left|$1\\right|$0', '\\left|x\\right|', '|x|', 'jueduizhi absolute', 'first', 75);
  struct('structure', 'norm', '范数', '\\left\\|$1\\right\\|$0', '\\left\\|x\\right\\|', '‖x‖', 'fanshu norm', 'first', 50);
  struct('structure', 'floor', '向下取整', '\\left\\lfloor $1\\right\\rfloor$0', '\\left\\lfloor x\\right\\rfloor', '⌊x⌋', 'floor quzheng', 'first', 45);
  struct('structure', 'ceil', '向上取整', '\\left\\lceil $1\\right\\rceil$0', '\\left\\lceil x\\right\\rceil', '⌈x⌉', 'ceil quzheng', 'first', 45);
  struct('structure', 'anglebracket', '尖括号', '\\left\\langle $1\\right\\rangle$0', '\\left\\langle x,y\\right\\rangle', '⟨ ⟩', 'langle rangle inner product', 'first', 50);
  struct('structure', 'binom', '组合数', '\\binom{$1}{$2}$0', '\\binom{n}{k}', 'C(n,k)', 'zuhe binom combination', 'first', 65);
  struct('structure', 'comb-cr', '组合 C_n^m', 'C_{$1}^{$2}$0', 'C_{n}^{m}', 'Cₙᵐ', 'zuhe combination C', 'none', 60);
  struct('structure', 'perm-pr', '排列 P_n^m', 'P_{$1}^{$2}$0', 'P_{n}^{m}', 'Pₙᵐ', 'pailie permutation P', 'none', 50);
  struct('structure', 'boxed', '框选', '\\boxed{$1}$0', '\\boxed{x}', '▣', 'boxed', 'first', 25);

  /* ---------- 希腊字母 ---------- */
  var greek = [
    ['alpha','α','阿尔法'],['beta','β','贝塔'],['gamma','γ','伽马'],['delta','δ','德尔塔'],
    ['epsilon','ε','伊普西龙'],['varepsilon','ε','伊普西龙变体'],['zeta','ζ','泽塔'],
    ['eta','η','伊塔'],['theta','θ','西塔'],['vartheta','ϑ','西塔变体'],['iota','ι','约塔'],
    ['kappa','κ','卡帕'],['lambda','λ','兰姆达'],['mu','μ','缪'],['nu','ν','纽'],
    ['xi','ξ','克西'],['pi','π','派'],['rho','ρ','柔'],['sigma','σ','西格玛'],
    ['tau','τ','陶'],['upsilon','υ','宇普西龙'],['phi','φ','斐'],['varphi','φ','斐变体'],
    ['chi','χ','希'],['psi','ψ','普西'],['omega','ω','欧米伽'],
    ['Gamma','Γ','大写伽马'],['Delta','Δ','大写德尔塔'],['Theta','Θ','大写西塔'],
    ['Lambda','Λ','大写兰姆达'],['Xi','Ξ','大写克西'],['Pi','Π','大写派'],
    ['Sigma','Σ','大写西格玛'],['Upsilon','Υ','大写宇普西龙'],['Phi','Φ','大写斐'],
    ['Psi','Ψ','大写普西'],['Omega','Ω','大写欧米伽']
  ];
  greek.forEach(function (g) {
    sym('greek', 'greek-' + g[0], g[2], g[0], g[1], 'xila greek ' + g[0],
      (g[0] === 'alpha' || g[0] === 'pi' || g[0] === 'theta') ? 80 : 30);
  });

  /* ---------- 运算与关系 ---------- */
  var ops = [
    ['times','×','乘','cheng multiply'],['div','÷','除','chu divide'],
    ['pm','±','正负','zhengfu plus minus'],['mp','∓','负正','minus plus'],
    ['cdot','·','点乘','diancheng dot'],['ast','∗','星号','asterisk'],
    ['star','⋆','星','star'],['circ','∘','复合','circ compose'],
    ['bullet','•','圆点','bullet'],['oplus','⊕','直和','oplus'],
    ['otimes','⊗','张量积','otimes tensor'],['leq','≤','小于等于','xiaoyu dengyu less equal'],
    ['geq','≥','大于等于','dayu dengyu greater equal'],
    ['leqslant','⩽','小于等于（斜）','xiaoyu dengyu leqslant less equal slant'],
    ['geqslant','⩾','大于等于（斜）','dayu dengyu geqslant greater equal slant'],
    ['neq','≠','不等于','budengyu not equal'],
    ['approx','≈','约等于','yuedengyu approximately'],['equiv','≡','恒等于','hengdengyu identical'],
    ['sim','∼','相似','xiangsi similar'],['simeq','≃','同构','simeq'],
    ['cong','≅','全等','quandeng congruent'],['propto','∝','正比于','zhengbi proportional'],
    ['ll','≪','远小于','much less'],['gg','≫','远大于','much greater'],
    ['perp','⊥','垂直','chuizhi perpendicular'],['parallel','∥','平行','pingxing parallel'],
    ['angle','∠','角','jiao angle'],['triangle','△','三角形','sanjiaoxing triangle'],
    ['infty','∞','无穷','wuqiong infinity'],['partial','∂','偏导符号','piandao partial'],
    ['nabla','∇','梯度算子','tidu nabla gradient'],['degree','°','度','du degree'],
    ['prime','′','撇','prime'],['emptyset','∅','空集','kongji empty set'],
    ['therefore','∴','所以','suoyi therefore'],['because','∵','因为','yinwei because']
  ];
  ops.forEach(function (o) {
    var it;
    if (o[0] === 'degree') {
      it = struct('ops', 'ops-degree', o[2], '^{\\circ}$0', '45^{\\circ}', '°', o[3], 'before', 40);
    } else {
      it = sym('ops', 'ops-' + o[0], o[2], o[0], o[1], o[3],
        ['times','leq','geq','neq','approx','infty'].indexOf(o[0]) >= 0 ? 80 : 30);
    }
    return it;
  });

  /* ---------- 函数与极限 ---------- */
  var funcs = ['sin','cos','tan','cot','sec','csc','arcsin','arccos','arctan',
    'sinh','cosh','tanh','log','ln','lg','exp','max','min','sup','inf',
    'arg','det','dim','ker','gcd','deg','Pr'];
  funcs.forEach(function (f) {
    if (f === 'log') {
      struct('function', 'fn-log', 'log', '\\log_{$1}{$2}$0', '\\log_{a}{b}', 'log',
        'hanshu function log duishu', 'none', 70);
      return;
    }
    sym('function', 'fn-' + f, f, f, f, 'hanshu function ' + f,
      ['sin','cos','tan','ln','max','min'].indexOf(f) >= 0 ? 70 : 25);
  });
  /* \lcm 不是 LaTeX/MathJax 内置命令，模板插入可移植的 \operatorname{lcm}；
     编辑器预览另外定义了 \lcm 宏，手写 \lcm 也能渲染，复制时展开。 */
  var lcmItem = struct('function', 'fn-lcm', 'lcm', '\\operatorname{lcm}$0',
    '\\operatorname{lcm}', 'lcm', 'hanshu function lcm zuixiao gongbeishu', 'none', 30);
  lcmItem.cmd = 'lcm';
  lcmItem.keywords += ' lcm';
  struct('function', 'lim', '极限', '\\lim_{$1 \\to $2}$0', '\\lim_{x \\to 0}', 'lim', 'jixian limit lim', 'none', 90);
  struct('function', 'limsup', '上极限', '\\limsup_{$1 \\to $2}$0', '\\limsup_{n \\to \\infty}', 'lim sup', 'limsup', 'none', 30);
  struct('function', 'liminf', '下极限', '\\liminf_{$1 \\to $2}$0', '\\liminf_{n \\to \\infty}', 'lim inf', 'liminf', 'none', 30);
  struct('function', 'pmod', '模', '\\pmod{$1}$0', '\\pmod{n}', 'mod', 'mo modulo pmod', 'first', 35);

  /* ---------- 微积分 ---------- */
  struct('calculus', 'int', '积分', '\\int_{$1}^{$2} $3 \\,\\mathrm{d}$4$0',
    '\\int_{a}^{b} f(x) \\,\\mathrm{d}x', '∫', 'jifen integral int', 'none', 95);
  struct('calculus', 'intplain', '不定积分', '\\int $1 \\,\\mathrm{d}$2$0',
    '\\int f(x) \\,\\mathrm{d}x', '∫', 'buding jifen indefinite integral', 'none', 70);
  struct('calculus', 'iint', '二重积分', '\\iint_{$1} $2 \\,\\mathrm{d}$3$0',
    '\\iint_{D} f \\,\\mathrm{d}\\sigma', '∬', 'erchong jifen double integral', 'none', 55);
  struct('calculus', 'iiint', '三重积分', '\\iiint_{$1} $2 \\,\\mathrm{d}$3$0',
    '\\iiint_{\\Omega} f \\,\\mathrm{d}v', '∭', 'sanchong jifen triple integral', 'none', 40);
  struct('calculus', 'oint', '曲线积分', '\\oint_{$1} $2 \\,\\mathrm{d}$3$0',
    '\\oint_{C} \\vec{F} \\cdot \\mathrm{d}\\vec{r}', '∮', 'quxian jifen contour integral', 'none', 50);
  struct('calculus', 'sum', '求和', '\\sum_{$1}^{$2} $3$0', '\\sum_{i=1}^{n} a_i', '∑', 'qiuhe sum sigma', 'none', 95);
  struct('calculus', 'prod', '连乘', '\\prod_{$1}^{$2} $3$0', '\\prod_{i=1}^{n} a_i', '∏', 'liancheng product prod', 'none', 65);
  struct('calculus', 'coprod', '余积', '\\coprod_{$1}^{$2} $3$0', '\\coprod_{i=1}^{n} A_i', '∐', 'coprod', 'none', 20);
  struct('calculus', 'bigcup', '大并集', '\\bigcup_{$1}^{$2} $3$0', '\\bigcup_{i=1}^{n} A_i', '⋃', 'bigcup union', 'none', 40);
  struct('calculus', 'textstyle-bigcup', '行内大并集', '{\\textstyle \\bigcup_{$1}^{$2}} $3$0', '{\\textstyle \\bigcup_{i=1}^{n}} A_i', '⋃', 'textstyle bigcup hangnei bingji', 'none', 35);
  struct('calculus', 'textstyle-bigcap', '行内大交集', '{\\textstyle \\bigcap_{$1}^{$2}} $3$0', '{\\textstyle \\bigcap_{i=1}^{n}} A_i', '⋂', 'textstyle bigcap hangnei jiaoji', 'none', 30);
  struct('calculus', 'bigcap', '大交集', '\\bigcap_{$1}^{$2} $3$0', '\\bigcap_{i=1}^{n} A_i', '⋂', 'bigcap intersection', 'none', 40);
  struct('calculus', 'deriv', '导数', '\\frac{\\mathrm{d}$1}{\\mathrm{d}$2}$0',
    '\\frac{\\mathrm{d}y}{\\mathrm{d}x}', 'dy/dx', 'daoshu derivative', 'none', 80);
  struct('calculus', 'pderiv', '偏导数', '\\frac{\\partial $1}{\\partial $2}$0',
    '\\frac{\\partial f}{\\partial x}', '∂f/∂x', 'piandaoshu partial derivative', 'none', 80);
  struct('calculus', 'fprime', '一阶导', "$1'$0", "f'", "f′", 'daoshu prime derivative', 'none', 60);
  struct('calculus', 'fsecond', '二阶导', "$1''$0", "f''", "f″", 'erjie dao second derivative', 'none', 50);
  struct('calculus', 'diff', '微分', '\\mathrm{d}$1$0', '\\mathrm{d}x', 'dx', 'weifen differential', 'none', 55);
  struct('calculus', 'grad', '梯度', '\\nabla $1$0', '\\nabla f', '∇f', 'tidu gradient nabla', 'none', 50);
  struct('calculus', 'divergence', '散度', '\\nabla \\cdot \\vec{$1}$0', '\\nabla \\cdot \\vec{F}', '∇·F', 'sandu divergence', 'none', 40);
  struct('calculus', 'curl', '旋度', '\\nabla \\times \\vec{$1}$0', '\\nabla \\times \\vec{F}', '∇×F', 'xuandu curl', 'none', 40);
  struct('calculus', 'laplacian', '拉普拉斯', '\\nabla^{2} $1$0', '\\nabla^{2} u', '∇²u', 'laplacian', 'none', 35);

  /* ---------- 集合与逻辑 ---------- */
  var sets = [
    ['in','∈','属于','shuyu belongs'],['notin','∉','不属于','bushuyu'],
    ['subset','⊂','真子集','zhenziji subset'],['subseteq','⊆','子集','ziji subset'],
    ['supset','⊃','真超集','supset'],['supseteq','⊇','超集','supseteq'],
    ['cup','∪','并集','bingji union'],['cap','∩','交集','jiaoji intersection'],
    ['setminus','∖','差集','chaji setminus'],['varnothing','∅','空集','kongji empty'],
    ['forall','∀','任意','renyi for all'],['exists','∃','存在','cunzai exists'],
    ['nexists','∄','不存在','bucunzai'],['land','∧','且','qie and'],
    ['lor','∨','或','huo or'],['neg','¬','非','fei not'],
    ['mid','∣','整除/条件','zhengchu divides given'],['nmid','∤','不整除','buzhengchu']
  ];
  sets.forEach(function (s) {
    sym('set', 'set-' + s[0], s[2], s[0], s[1], s[3],
      ['in','subseteq','cup','cap','forall','exists'].indexOf(s[0]) >= 0 ? 65 : 30);
  });
  struct('set', 'setbuilder', '集合描述', '\\left\\{$1 \\mid $2\\right\\}$0',
    '\\left\\{x \\mid x > 0\\right\\}', '{x∣…}', 'jihe set builder', 'none', 50);

  /* ---------- 箭头 ---------- */
  var arrows = [
    ['to','→','趋向','quxiang to'],['rightarrow','→','右箭头','youjiantou rightarrow'],
    ['leftarrow','←','左箭头','zuojiantou leftarrow'],
    ['leftrightarrow','↔','双向箭头','leftrightarrow'],
    ['Rightarrow','⇒','推出','tuichu implies'],['Leftarrow','⇐','被推出','Leftarrow'],
    ['Leftrightarrow','⇔','等价','dengjia iff'],['mapsto','↦','映射','yingshe mapsto'],
    ['longrightarrow','⟶','长右箭头','longrightarrow'],
    ['implies','⟹','蕴含','yunhan implies'],['iff','⟺','当且仅当','dangqiejindang iff'],
    ['uparrow','↑','上箭头','uparrow'],['downarrow','↓','下箭头','downarrow'],
    ['updownarrow','↕','上下箭头','updownarrow'],['nearrow','↗','右上箭头','nearrow'],
    ['searrow','↘','右下箭头','searrow'],['hookrightarrow','↪','钩箭头','hookrightarrow'],
    ['rightleftharpoons','⇌','可逆','keni equilibrium']
  ];
  arrows.forEach(function (a) {
    sym('arrow', 'arrow-' + a[0], a[2], a[0], a[1], a[3],
      ['to','rightarrow','Rightarrow','mapsto'].indexOf(a[0]) >= 0 ? 65 : 25);
  });
  struct('arrow', 'xrightarrow', '上方标注箭头', '\\xrightarrow{$1}$0',
    '\\xrightarrow{\\text{def}}', '—→', 'xrightarrow', 'first', 40);
  struct('arrow', 'xleftarrow', '左标注箭头', '\\xleftarrow{$1}$0',
    '\\xleftarrow{\\text{def}}', '←—', 'xleftarrow', 'first', 25);

  /* ---------- 矩阵与方程组 ---------- */
  function matrix(id, name, env, rows, kw, weight) {
    var cells = [];
    var n = 1;
    for (var r = 0; r < rows; r++) {
      var row = [];
      for (var c = 0; c < rows; c++) row.push('$' + (n++));
      cells.push(row.join(' & '));
    }
    var sample = [];
    var letters = 'abcdefghi';
    var k = 0;
    for (var r2 = 0; r2 < rows; r2++) {
      var row2 = [];
      for (var c2 = 0; c2 < rows; c2++) row2.push(letters[k++]);
      sample.push(row2.join(' & '));
    }
    struct('matrix', id, name,
      '\\begin{' + env + '}\n' + cells.join(' \\\\\n') + '\n\\end{' + env + '}$0',
      '\\begin{' + env + '}' + sample.join(' \\\\ ') + '\\end{' + env + '}',
      name, kw, 'none', weight);
  }
  matrix('pmatrix2', '圆括号矩阵 2×2', 'pmatrix', 2, 'juzhen matrix pmatrix', 85);
  matrix('pmatrix3', '圆括号矩阵 3×3', 'pmatrix', 3, 'juzhen matrix pmatrix', 70);
  matrix('bmatrix2', '方括号矩阵 2×2', 'bmatrix', 2, 'juzhen matrix bmatrix', 75);
  matrix('bmatrix3', '方括号矩阵 3×3', 'bmatrix', 3, 'juzhen matrix bmatrix', 60);
  matrix('vmatrix2', '行列式 2×2', 'vmatrix', 2, 'hanglieshi determinant vmatrix', 65);
  matrix('vmatrix3', '行列式 3×3', 'vmatrix', 3, 'hanglieshi determinant vmatrix', 50);
  matrix('Bmatrix2', '花括号矩阵 2×2', 'Bmatrix', 2, 'juzhen matrix Bmatrix', 30);
  matrix('matrix2', '无括号矩阵 2×2', 'matrix', 2, 'juzhen matrix', 35);
  struct('matrix', 'cases2', '分段函数', '\\begin{cases}\n$1, & $2 \\\\\n$3, & $4\n\\end{cases}$0',
    '\\begin{cases} x, & x \\ge 0 \\\\ -x, & x < 0 \\end{cases}', '分段', 'fenduan cases piecewise', 'none', 85);
  struct('matrix', 'cases3', '分段函数三段', '\\begin{cases}\n$1, & $2 \\\\\n$3, & $4 \\\\\n$5, & $6\n\\end{cases}$0',
    '\\begin{cases} 1, & x>0 \\\\ 0, & x=0 \\\\ -1, & x<0 \\end{cases}', '分段×3', 'fenduan cases piecewise', 'none', 55);
  struct('matrix', 'aligned2', '多行对齐', '\\begin{aligned}\n$1 &= $2 \\\\\n&= $3\n\\end{aligned}$0',
    '\\begin{aligned} a &= b + c \\\\ &= d \\end{aligned}', '对齐', 'duihang aligned align', 'none', 80);
  struct('matrix', 'aligned3', '多行对齐三行', '\\begin{aligned}\n$1 &= $2 \\\\\n&= $3 \\\\\n&= $4\n\\end{aligned}$0',
    '\\begin{aligned} a &= b \\\\ &= c \\\\ &= d \\end{aligned}', '对齐×3', 'duihang aligned align', 'none', 55);
  struct('matrix', 'system', '方程组', '\\left\\{\\begin{aligned}\n$1 \\\\\n$2\n\\end{aligned}\\right.$0',
    '\\left\\{\\begin{aligned} x + y &= 1 \\\\ x - y &= 0 \\end{aligned}\\right.', '方程组', 'fangchengzu system equations', 'none', 70);
  struct('matrix', 'colvec', '列向量', '\\begin{pmatrix} $1 \\\\ $2 \\\\ $3 \\end{pmatrix}$0',
    '\\begin{pmatrix} x \\\\ y \\\\ z \\end{pmatrix}', '列向量', 'liexiangliang column vector', 'none', 55);
  struct('matrix', 'rowvec', '行向量', '\\begin{pmatrix} $1 & $2 & $3 \\end{pmatrix}$0',
    '\\begin{pmatrix} x & y & z \\end{pmatrix}', '行向量', 'hangxiangliang row vector', 'none', 45);

  /* ---------- 字体与文本 ---------- */
  struct('font', 'mathbb', '黑板粗体', '\\mathbb{$1}$0', '\\mathbb{R}', 'ℝ', 'mathbb blackboard', 'first', 70);
  struct('font', 'mathbbR', '实数集', '\\mathbb{R}$0', '\\mathbb{R}', 'ℝ', 'shishuji real numbers mathbb', 'none', 75);
  struct('font', 'mathbbZ', '整数集', '\\mathbb{Z}$0', '\\mathbb{Z}', 'ℤ', 'zhengshuji integers mathbb', 'none', 55);
  struct('font', 'mathbbN', '自然数集', '\\mathbb{N}$0', '\\mathbb{N}', 'ℕ', 'ziran natural mathbb', 'none', 55);
  struct('font', 'mathbbQ', '有理数集', '\\mathbb{Q}$0', '\\mathbb{Q}', 'ℚ', 'youli rational mathbb', 'none', 45);
  struct('font', 'mathbbC', '复数集', '\\mathbb{C}$0', '\\mathbb{C}', 'ℂ', 'fushu complex mathbb', 'none', 50);
  struct('font', 'mathcal', '花体', '\\mathcal{$1}$0', '\\mathcal{F}', 'ℱ', 'huati mathcal calligraphic', 'first', 50);
  struct('font', 'mathbf', '粗体', '\\mathbf{$1}$0', '\\mathbf{x}', '𝐱', 'cuti mathbf bold', 'first', 55);
  struct('font', 'mathit', '斜体', '\\mathit{$1}$0', '\\mathit{x}', '𝑥', 'xieti mathit italic', 'first', 30);
  struct('font', 'mathrm', '正体', '\\mathrm{$1}$0', '\\mathrm{d}', 'dx', 'zhengti mathrm roman', 'first', 55);
  struct('font', 'mathsf', '无衬线', '\\mathsf{$1}$0', '\\mathsf{x}', '𝗑', 'mathsf sans', 'first', 20);
  struct('font', 'mathtt', '打字机体', '\\mathtt{$1}$0', '\\mathtt{x}', '𝚡', 'mathtt typewriter', 'first', 15);
  struct('font', 'mathfrak', '哥特体', '\\mathfrak{$1}$0', '\\mathfrak{g}', '𝔤', 'mathfrak fraktur', 'first', 20);
  struct('font', 'text', '文本', '\\text{$1}$0', '\\text{text}', 'text', 'wenben text', 'first', 65);
  struct('font', 'operatorname', '算子名', '\\operatorname{$1}$0', '\\operatorname{rank}', 'rank', 'suanzi operatorname', 'first', 40);
  struct('font', 'displaystyle', '行间样式', '\\displaystyle \\sum_{$1}^{$2} $3$0', '\\displaystyle \\sum_{i=1}^{n} a_i', '∑', 'displaystyle hangjian', 'none', 35);
  struct('font', 'textstyle', '行内样式', '\\textstyle \\sum_{$1}^{$2} $3$0', '\\textstyle \\sum_{i=1}^{n} a_i', '∑', 'textstyle hangnei', 'none', 35);
  struct('font', 'scriptstyle', '角标样式', '\\scriptstyle \\sum_{$1}^{$2} $3$0', '\\scriptstyle \\sum_{i=1}^{n} a_i', '∑', 'scriptstyle jiaobiao', 'none', 15);
  struct('font', 'scriptscriptstyle', '小角标样式', '\\scriptscriptstyle \\sum_{$1}^{$2} $3$0', '\\scriptscriptstyle \\sum_{i=1}^{n} a_i', '∑', 'scriptscriptstyle', 'none', 10);
  struct('font', 'limits', '上下限正上下', '\\limits$0', '\\sum\\limits_{i=1}^{n}', '∑', 'limits shangxiaxian', 'before', 40);
  struct('font', 'nolimits', '上下限侧边', '\\nolimits$0', '\\sum\\nolimits_{i=1}^{n}', '∑', 'nolimits shangxiaxian cebian', 'before', 35);
  struct('font', 'quad', '宽空格', '\\quad$0', 'a \\quad b', '␣␣', 'kongge quad space', 'none', 40);
  struct('font', 'qquad', '更宽空格', '\\qquad$0', 'a \\qquad b', '␣␣␣', 'kongge qquad space', 'none', 30);
  struct('font', 'thinspace', '窄空格', '\\,$0', 'a \\, b', '␣', 'kongge thin space', 'none', 45);
  struct('font', 'negspace', '负空格', '\\!$0', 'a \\! b', '⌫', 'kongge negative space', 'none', 20);

  /* ---------- 数学公式 ---------- */
  formula('f-quadratic', '求根公式', 'x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}', '求根', 'qiugen quadratic formula');
  formula('f-euler-id', '欧拉恒等式', 'e^{i\\pi} + 1 = 0', '欧拉', 'oula euler identity');
  formula('f-euler', '欧拉公式', 'e^{ix} = \\cos x + i\\sin x', '欧拉公式', 'oula euler formula');
  formula('f-pythagoras', '勾股定理', 'a^{2} + b^{2} = c^{2}', '勾股', 'gougu pythagoras');
  formula('f-binomial', '二项式定理', '(a+b)^{n} = \\sum_{k=0}^{n} \\binom{n}{k} a^{n-k} b^{k}', '二项式', 'erxiangshi binomial theorem');
  formula('f-taylor', '泰勒展开', 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!} (x-a)^{n}', '泰勒', 'taile taylor series');
  formula('f-geometric', '等比级数', '\\sum_{k=0}^{\\infty} ar^{k} = \\frac{a}{1-r} \\quad (|r|<1)', '等比', 'dengbi geometric series');
  formula('f-arithsum', '等差求和', '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}', '等差', 'dengcha arithmetic sum gauss');
  formula('f-normal', '正态分布', 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^{2}}{2\\sigma^{2}}}', '正态', 'zhengtai normal distribution gaussian');
  formula('f-bayes', '贝叶斯公式', 'P(A\\mid B) = \\frac{P(B\\mid A)P(A)}{P(B)}', '贝叶斯', 'beiyesi bayes');
  formula('f-derivdef', '导数定义', "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h)-f(x)}{h}", '导数定义', 'daoshu dingyi derivative definition');
  formula('f-newton', '牛顿-莱布尼茨', '\\int_{a}^{b} f(x) \\,\\mathrm{d}x = F(b) - F(a)', '微积分基本', 'newton leibniz fundamental theorem');
  formula('f-distance', '两点距离', 'd = \\sqrt{(x_2-x_1)^{2} + (y_2-y_1)^{2}}', '距离', 'juli distance formula');
  formula('f-trig-id', '三角恒等式', '\\sin^{2}\\theta + \\cos^{2}\\theta = 1', '三角恒等', 'sanjiao trig identity');
  formula('f-coslaw', '余弦定理', 'c^{2} = a^{2} + b^{2} - 2ab\\cos C', '余弦定理', 'yuxian law of cosines');
  formula('f-gauss-int', '高斯积分', '\\int_{-\\infty}^{\\infty} e^{-x^{2}} \\,\\mathrm{d}x = \\sqrt{\\pi}', '高斯积分', 'gaosi gaussian integral');
  formula('f-sinlaw', '正弦定理', '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R', '正弦定理', 'zhengxian law of sines');
  formula('f-tri-area', '三角形面积', 'S = \\frac{1}{2}ab\\sin C', '三角形面积', 'sanjiaoxing mianji triangle area');
  formula('f-heron', '海伦公式', 'S = \\sqrt{p(p-a)(p-b)(p-c)}, \\quad p = \\frac{a+b+c}{2}', '海伦', 'hailun heron formula');
  formula('f-arith-seq', '等差数列求和', 'S_n = \\frac{n(a_1 + a_n)}{2}', '等差数列', 'dengcha shulie arithmetic sequence sum');
  formula('f-geom-seq', '等比数列求和', 'S_n = \\frac{a_1(1-q^{n})}{1-q} \\quad (q \\ne 1)', '等比数列', 'dengbi shulie geometric sequence sum');
  formula('f-comb-formula', '组合数公式', 'C_n^{k} = \\frac{n!}{k!(n-k)!}', '组合数', 'zuhe combination formula factorial');
  formula('f-binomial-dist', '二项分布', 'P(X=k) = C_n^{k} p^{k} (1-p)^{n-k}', '二项分布', 'erxiang fenbu binomial distribution');
  formula('f-poisson', '泊松分布', 'P(X=k) = \\frac{\\lambda^{k} e^{-\\lambda}}{k!}', '泊松', 'bosong poisson distribution');
  formula('f-expect-var', '期望与方差', 'E(X) = \\sum_i x_i p_i, \\quad D(X) = E(X^{2}) - [E(X)]^{2}', '期望方差', 'qiwang fangcha expectation variance');
  formula('f-log-base', '换底公式', '\\log_a b = \\frac{\\ln b}{\\ln a}', '换底', 'huandi logarithm change of base');
  formula('f-amgm', '基本不等式', '\\frac{a+b}{2} \\ge \\sqrt{ab} \\quad (a, b \\ge 0)', '基本不等式', 'jiben budengshi am gm mean inequality');
  formula('f-cauchy', '柯西不等式', '\\left(\\sum_i a_i b_i\\right)^{2} \\le \\left(\\sum_i a_i^{2}\\right)\\left(\\sum_i b_i^{2}\\right)', '柯西', 'kexi cauchy schwarz inequality');
  formula('f-point-line', '点到直线距离', 'd = \\frac{|Ax_0 + By_0 + C|}{\\sqrt{A^{2} + B^{2}}}', '点线距离', 'dian dao zhixian juli point line distance');
  formula('f-circle', '圆的方程', '(x-a)^{2} + (y-b)^{2} = r^{2}', '圆方程', 'yuan fangcheng circle equation');
  formula('f-ellipse', '椭圆方程', '\\frac{x^{2}}{a^{2}} + \\frac{y^{2}}{b^{2}} = 1', '椭圆', 'tuoyuan ellipse equation');
  formula('f-hyperbola', '双曲线方程', '\\frac{x^{2}}{a^{2}} - \\frac{y^{2}}{b^{2}} = 1', '双曲线', 'shuangquxian hyperbola equation');
  formula('f-parabola', '抛物线方程', 'y^{2} = 2px', '抛物线', 'paowuxian parabola equation');
  formula('f-sphere', '球体积与表面积', 'V = \\frac{4}{3}\\pi r^{3}, \\quad S = 4\\pi r^{2}', '球', 'qiu tiji sphere volume surface area');
  formula('f-parts', '分部积分', '\\int u \\,\\mathrm{d}v = uv - \\int v \\,\\mathrm{d}u', '分部积分', 'fenbu jifen integration by parts');
  formula('f-lhopital', '洛必达法则', '\\lim_{x \\to a} \\frac{f(x)}{g(x)} = \\lim_{x \\to a} \\frac{f\'(x)}{g\'(x)}', '洛必达', 'luobida lhopital rule limit');
  formula('f-exp-series', 'e^x 展开', 'e^{x} = \\sum_{n=0}^{\\infty} \\frac{x^{n}}{n!}', 'e^x展开', 'maclaurin exponential series');
  formula('f-fourier', '傅里叶级数', 'f(x) = \\frac{a_0}{2} + \\sum_{n=1}^{\\infty} \\left(a_n\\cos nx + b_n\\sin nx\\right)', '傅里叶', 'fuliye fourier series');
  formula('f-demoivre', '棣莫弗公式', '(\\cos\\theta + i\\sin\\theta)^{n} = \\cos n\\theta + i\\sin n\\theta', '棣莫弗', 'dimofu de moivre complex');
  formula('f-dot', '向量点积', '\\vec{a} \\cdot \\vec{b} = |\\vec{a}|\\,|\\vec{b}|\\cos\\theta', '点积', 'xiangliang dianji dot product vector');
  formula('f-det2', '二阶行列式', '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix} = ad - bc', '行列式', 'hanglieshi determinant matrix');
  formula('f-basel', '巴塞尔问题', '\\sum_{n=1}^{\\infty} \\frac{1}{n^{2}} = \\frac{\\pi^{2}}{6}', '巴塞尔', 'basaier basel zeta');
  formula('f-stirling', '斯特林公式', 'n! \\sim \\sqrt{2\\pi n}\\left(\\frac{n}{e}\\right)^{n}', '斯特林', 'siteling stirling factorial approximation');
  formula('f-golden', '黄金比例', '\\varphi = \\frac{1 + \\sqrt{5}}{2} \\approx 1.618', '黄金比例', 'huangjin bili golden ratio');

  /* ---------- 物理公式 ---------- */
  physics('p-newton2', '牛顿第二定律', '\\vec{F} = m\\vec{a}', '牛顿二', 'niudun newton second law');
  physics('p-gravity', '万有引力', 'F = G\\frac{m_1 m_2}{r^{2}}', '万有引力', 'wanyouyinli gravitation');
  physics('p-kinetic', '动能', 'E_k = \\frac{1}{2}mv^{2}', '动能', 'dongneng kinetic energy');
  physics('p-potential', '重力势能', 'E_p = mgh', '势能', 'shineng potential energy');
  physics('p-momentum', '动量', '\\vec{p} = m\\vec{v}', '动量', 'dongliang momentum');
  physics('p-centripetal', '向心加速度', 'a = \\frac{v^{2}}{r} = \\omega^{2}r', '向心', 'xiangxin centripetal');
  physics('p-shm', '简谐运动', 'x = A\\cos(\\omega t + \\varphi), \\quad T = 2\\pi\\sqrt{\\frac{m}{k}}', '简谐', 'jianxie harmonic oscillation');
  physics('p-pendulum', '单摆周期', 'T = 2\\pi\\sqrt{\\frac{l}{g}}', '单摆', 'danbai pendulum period');
  physics('p-wave', '波速', 'v = \\lambda f', '波速', 'bosu wave speed');
  physics('p-coulomb', '库仑定律', 'F = k\\frac{q_1 q_2}{r^{2}}', '库仑', 'kulun coulomb law');
  physics('p-efield', '电场强度', '\\vec{E} = \\frac{\\vec{F}}{q}, \\quad E = k\\frac{Q}{r^{2}}', '电场', 'dianchang electric field');
  physics('p-ohm', '欧姆定律', 'I = \\frac{U}{R}', '欧姆', 'oumu ohm law');
  physics('p-power', '电功率', 'P = UI = I^{2}R = \\frac{U^{2}}{R}', '电功率', 'diangonglv electric power');
  physics('p-joule', '焦耳定律', 'Q = I^{2}Rt', '焦耳', 'jiaoer joule heating');
  physics('p-ampere-force', '安培力', 'F = BIL\\sin\\theta', '安培力', 'anpeili ampere force');
  physics('p-lorentz', '洛伦兹力', 'f = qvB\\sin\\theta', '洛伦兹力', 'luolunzi lorentz force');
  physics('p-faraday', '法拉第电磁感应', '\\mathcal{E} = -\\frac{\\mathrm{d}\\Phi_B}{\\mathrm{d}t}', '法拉第', 'faladi faraday induction');
  physics('p-gauss-e', '高斯定理', '\\oint_S \\vec{E} \\cdot \\mathrm{d}\\vec{S} = \\frac{Q}{\\varepsilon_0}', '高斯定理', 'gaosi gauss law electric flux');
  physics('p-loop-e', '静电场环路定理',
    '\\oint_L { \\mathord{ \\buildrel{ \\lower3pt \\hbox{$ \\scriptscriptstyle \\rightharpoonup$}} \\over E} } \\cdot { \\rm{d}} \\mathord{ \\buildrel{ \\lower3pt \\hbox{$ \\scriptscriptstyle \\rightharpoonup$}}  \\over l}  = 0',
    '环路定理', 'huanlu jingdianchang circulation electrostatic');
  physics('p-maxwell', '麦克斯韦方程组',
    '\\begin{aligned}\n\\nabla \\cdot \\vec{E} &= \\frac{\\rho}{\\varepsilon_0} \\\\\n\\nabla \\cdot \\vec{B} &= 0 \\\\\n\\nabla \\times \\vec{E} &= -\\frac{\\partial \\vec{B}}{\\partial t} \\\\\n\\nabla \\times \\vec{B} &= \\mu_0\\vec{J} + \\mu_0\\varepsilon_0\\frac{\\partial \\vec{E}}{\\partial t}\n\\end{aligned}',
    '麦克斯韦', 'maikesiwei maxwell equations');
  physics('p-ideal-gas', '理想气体状态方程', 'pV = nRT', '理想气体', 'lixiangqiti ideal gas');
  physics('p-thermo1', '热力学第一定律', '\\Delta U = Q + W', '热力学一', 'reliuxue thermodynamics first law');
  physics('p-snell', '折射定律', 'n_1\\sin\\theta_1 = n_2\\sin\\theta_2', '折射', 'zheshe snell refraction');
  physics('p-lens', '薄透镜公式', '\\frac{1}{f} = \\frac{1}{u} + \\frac{1}{v}', '透镜', 'toujing lens formula');
  physics('p-photoelectric', '光电效应', 'E = h\\nu, \\quad E_{k,\\max} = h\\nu - W_0', '光电', 'guangdian photoelectric einstein');
  physics('p-debroglie', '德布罗意波长', '\\lambda = \\frac{h}{p}', '德布罗意', 'debuluoyi de broglie wavelength');
  physics('p-schrodinger', '薛定谔方程', 'i\\hbar\\frac{\\partial \\Psi}{\\partial t} = \\hat{H}\\Psi', '薛定谔', 'xuetinge schrodinger equation');
  physics('p-heisenberg', '不确定性原理', '\\Delta x \\, \\Delta p \\ge \\frac{\\hbar}{2}', '不确定性', 'buquedingxing heisenberg uncertainty');
  physics('p-lorentz-factor', '洛伦兹因子', '\\gamma = \\frac{1}{\\sqrt{1 - \\frac{v^{2}}{c^{2}}}}', '洛伦兹因子', 'luolunzi yinzi lorentz factor relativity');
  physics('p-time-dilation', '时间膨胀', '\\Delta t\' = \\gamma \\Delta t, \\quad L = \\frac{L_0}{\\gamma}', '时间膨胀', 'shijian pengzhang time dilation length contraction');
  physics('p-emc2', '质能方程', 'E = mc^{2}', '质能', 'zhineng einstein energy');

  /* ---------- 常用（引用已有条目） ---------- */
  var commonIds = ['frac','dfrac','tfrac','sqrt','sup','sub','sum','int','lim','ops-infty','ops-approx',
    'ops-neq','ops-leq','ops-geq','ops-times','ops-cdot','ops-pm',
    'greek-alpha','greek-pi','greek-theta','arrow-to','set-in','set-subseteq',
    'mathbbR','cases2','pmatrix2','aligned2','binom','comb-cr','abs','paren',
    'displaystyle','textstyle','limits','nolimits'];

  var categories = [
    { id: 'recent', name: '最近使用' },
    { id: 'common', name: '常用' },
    { id: 'structure', name: '结构' },
    { id: 'greek', name: '希腊字母' },
    { id: 'ops', name: '运算关系' },
    { id: 'function', name: '函数极限' },
    { id: 'calculus', name: '微积分' },
    { id: 'set', name: '集合逻辑' },
    { id: 'arrow', name: '箭头' },
    { id: 'matrix', name: '矩阵方程组', wide: true },
    { id: 'font', name: '字体文本' },
    { id: 'physics', name: '物理公式', wide: true },
    { id: 'formula', name: '数学公式', wide: true }
  ];

  /* 只出现在补全里、不上按钮的命令 */
  var extraCommands = [
    { cmd: 'left', name: '左定界符', glyph: '(', insert: '\\left$1', keywords: 'left delimiter' },
    { cmd: 'right', name: '右定界符', glyph: ')', insert: '\\right$1', keywords: 'right delimiter' },
    { cmd: 'big', name: '大定界符', glyph: '(', insert: '\\big$1', keywords: 'big' },
    { cmd: 'Big', name: '较大定界符', glyph: '(', insert: '\\Big$1', keywords: 'Big' },
    { cmd: 'bigg', name: '更大定界符', glyph: '(', insert: '\\bigg$1', keywords: 'bigg' },
    { cmd: 'Bigg', name: '最大定界符', glyph: '(', insert: '\\Bigg$1', keywords: 'Bigg' },
    { cmd: 'hspace', name: '水平间距', glyph: '␣', insert: '\\hspace{$1}', keywords: 'hspace space' },
    { cmd: 'phantom', name: '占位空白', glyph: '□', insert: '\\phantom{$1}', keywords: 'phantom' },
    { cmd: 'vphantom', name: '竖直占位', glyph: '□', insert: '\\vphantom{$1}', keywords: 'vphantom' },
    { cmd: 'hphantom', name: '水平占位', glyph: '□', insert: '\\hphantom{$1}', keywords: 'hphantom' },
    { cmd: 'smash', name: '压缩高度', glyph: 'x', insert: '\\smash{$1}', keywords: 'smash' },
    { cmd: 'begin', name: '开始环境', glyph: 'env', insert: '\\begin{$1', keywords: 'begin environment', thenEnv: true },
    { cmd: 'end', name: '结束环境', glyph: 'env', insert: '\\end{$1}$0', keywords: 'end environment' }
  ];

  /* 不含 split：它在真实 LaTeX 里只能嵌在 equation 等环境内，
     单独复制成 $$...$$ 会报错，多行对齐用 aligned 代替。 */
  var environments = ['matrix','pmatrix','bmatrix','vmatrix','Bmatrix','cases',
    'aligned','gathered','array'];

  return {
    items: items,
    byId: byId,
    categories: categories,
    commonIds: commonIds,
    extraCommands: extraCommands,
    environments: environments
  };
})();
