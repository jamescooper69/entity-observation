// records.js stays data-only so editing the journals cannot replace the CRT code.
function makeArchive(T) {
  const canvas = document.createElement('canvas'),
    W = (canvas.width = 1080),
    H = (canvas.height = 784);
  const g = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  const ink = '#bcffce',
    dim = '#73c79a',
    dark = '#061912',
    amber = '#ffb579';
  const font = 'Consolas, "Courier New", monospace';
  const buttons = [
    [58, 657, 222, 76],
    [781, 657, 241, 76],
  ];
  const total = logs.length + 1;
  const padded = (n) => String(n).padStart(2, '0');

  function hit(page, uv) {
    if (!uv || page === logs.length) return 0;
    const x = uv.x * W,
      y = (1 - uv.y) * H;
    for (let i = 0; i < buttons.length; i++) {
      const [l, t, w, h] = buttons[i];
      if ((page || i) && x >= l - 9 && x <= l + w + 9 && y >= t - 9 && y <= t + h + 9) return i ? 1 : -1;
    }
    return 0;
  }
  function label(text, x, y, size, color = ink, bold = false, align = 'left') {
    g.font = (bold ? 'bold ' : '') + size + 'px ' + font;
    g.textAlign = align;
    g.fillStyle = color;
    g.shadowBlur = color === dark ? 0 : 6;
    g.shadowColor = color + '49';
    g.fillText(text, x, y);
    g.shadowBlur = 0;
  }
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  // Wrap using actual glyph widths, including the browser's fallback font.
  const pages = logs.map((item) => {
    for (let size = 35; size >= 12; size--) {
      g.font = size + 'px ' + font;
      const rows = [''];
      for (const word of item.text.split(/\s+/)) {
        const test = (rows.at(-1) + ' ' + word).trim();
        if (g.measureText(test).width > 955) rows.push(word);
        else rows[rows.length - 1] = test;
      }
      const spacing = Math.min(44, Math.floor(312 / rows.length));
      if (spacing >= size * 1.1 || size === 12) return { rows, size, spacing };
    }
  });
  function paint(page, hover) {
    rect(0, 0, W, H, '#061811');
    const current = logs[page],
      id = padded(page + 1);
    rect(50, 46, 980, 65, '#8ee7ac');
    for (let i = 0; i < 3; i++) {
      rect(70 + i * 12, 65, 8, 29, dark);
      rect(70 + i * 12, 63 + i * 6, 8, 6, dark);
    }
    label('T.A.H.   /   PERSONNEL ARCHIVE', 127, 90, 33, dark, true);
    label('VOL. 07', 1004, 89, 30, dark, true, 'right');
    label('OBS.  ' + (current?.tag || '----') + '   /   ' + id, 61, 163, 30, dim, true);
    label(current?.date || '04 NOV 1991', 1017, 163, 30, dim, false, 'right');
    const title = current?.subject || 'Awaiting first entry';
    g.font = 'bold 53px ' + font;
    label(title, 58, 228, Math.min(53, Math.floor((53 * 952) / g.measureText(title).width)), ink, true);
    const author = current?.name || operatorName || 'Current operator';
    label(author, 61, 278, 34, ink, true);
    label(current ? '[DECEASED]' : '[ON DUTY]', 88 + g.measureText(author).width, 277, 31, amber, true);
    rect(61, 304, 958, 2, '#448964');
    rect(61, 639, 958, 2, '#448964');
    if (current) {
      const { rows, size, spacing } = pages[page];
      rows.forEach((text, i) => label(text, 62, 316 + spacing * (i + 1), size));
      for (let i = 0; i < 2; i++) {
        const [x, y, w, h] = buttons[i],
          hot = hover === (i ? 1 : -1),
          disabled = !i && !page;
        const on = hot || i,
          fg = disabled ? '#396449' : on ? dark : dim;
        if (on) rect(x, y, w, h, hot ? '#d2ffd4' : '#8ee7ac');
        else {
          g.strokeStyle = fg;
          g.lineWidth = 3;
          g.strokeRect(x + 2, y + 2, w - 4, h - 4);
        }
        const px = i ? x + w - 36 : x + 36;
        for (let k = 0; k < 5; k++) rect(px + (i ? -1 : 1) * k * 5, y + 34 - k * 4, 6, 8 + k * 8, fg);
        label(i ? 'NEXT' : 'PREV', x + w / 2 + (i ? -18 : 18), y + 51, 36, fg, true, 'center');
      }
      label(id + ' / ' + padded(total), 540, 706, 32, ink, true, 'center');
      const step = Math.min(39, 312 / total);
      for (let j = 0; j < total; j++)
        rect(540 + (j - total / 2) * step, 723, step * 0.74, 5, j <= page ? ink : '#28513d');
    } else {
      label('> _', 62, 370, 36);
      label('STAND BY FOR FIELD TEST', 62, 703, 32, dim);
    }
    map.needsUpdate = true;
  }
  paint(0, 0);
  return { paint, hit, map };
}
