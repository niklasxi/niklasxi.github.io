export function printAboutPage(dialog: HTMLDialogElement, drawCranes?: () => void) {
  const bounds = dialog.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, 2, 2048 / Math.max(bounds.width, bounds.height));
  const print = document.createElement("canvas");
  print.width = Math.max(1, Math.round(bounds.width * scale));
  print.height = Math.max(1, Math.round(bounds.height * scale));
  const context = print.getContext("2d")!;
  context.scale(print.width / bounds.width, print.height / bounds.height);
  context.translate(-bounds.left, -bounds.top);
  context.fillStyle = getComputedStyle(dialog).backgroundColor;
  context.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

  // Read the crane canvas in the same frame that WebGL draws it.
  const cranes = dialog.querySelector<HTMLCanvasElement>("#about-cranes")!;
  if (drawCranes) {
    drawCranes();
    const rect = cranes.getBoundingClientRect();
    context.globalAlpha = Number(getComputedStyle(cranes).opacity);
    context.drawImage(cranes, rect.left, rect.top, rect.width, rect.height);
    context.globalAlpha = 1;
  }

  function drawText(node: Text, style: CSSStyleDeclaration, underline: CSSStyleDeclaration | undefined) {
    const text = node.data;
    if (!text.trim()) return;
    const range = document.createRange();
    let start = 0, end = 0;
    let line: DOMRect | undefined;
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    context.textBaseline = "alphabetic";
    const metrics = context.measureText("Ag");

    function paintLine(rect: DOMRect) {
      const content = text.slice(start, end).replace(/\s+/g, " ");
      const baseline = rect.top + (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
      context.fillStyle = style.color;
      context.fillText(style.textTransform === "uppercase" ? content.toUpperCase() : content, rect.left, baseline);
      if (underline) {
        range.setStart(node, start);
        range.setEnd(node, end);
        const { width } = range.getBoundingClientRect();
        const offset = underline.textUnderlineOffset.endsWith("em")
          ? parseFloat(underline.textUnderlineOffset) * parseFloat(underline.fontSize)
          : parseFloat(underline.textUnderlineOffset) || 2;
        context.fillStyle = underline.textDecorationColor;
        context.fillRect(rect.left, baseline + offset, width, Math.max(1, parseFloat(style.fontSize) / 16));
      }
    }

    // Measure the live text runs so wrapping and the current scroll position match the page.
    for (const word of text.matchAll(/\S+/g)) {
      const index = word.index;
      const wordEnd = index + word[0].length;
      range.setStart(node, index);
      range.setEnd(node, wordEnd);
      const rect = range.getBoundingClientRect();
      if (!rect.width) continue;
      if (!line || Math.abs(rect.top - line.top) > 1) {
        if (line) paintLine(line);
        line = rect;
        start = index;
      }
      end = wordEnd;
    }
    if (line) paintLine(line);
  }

  function drawContent(element: Element, underline?: CSSStyleDeclaration) {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility !== "visible") return;
    context.save();
    context.globalAlpha *= Number(style.opacity);
    if (element instanceof HTMLButtonElement) {
      const rect = element.getBoundingClientRect();
      context.beginPath();
      context.roundRect(rect.left, rect.top, rect.width, rect.height, parseFloat(style.borderRadius));
      context.fillStyle = style.backgroundColor;
      context.fill();
      context.strokeStyle = style.borderTopColor;
      context.lineWidth = parseFloat(style.borderTopWidth);
      context.stroke();
    }
    if (style.textDecorationLine.includes("underline")) underline = style;
    for (const child of Array.from(element.childNodes)) {
      if (child instanceof Text) drawText(child, style, underline);
      else if (child instanceof Element) drawContent(child, underline);
    }
    context.restore();
  }

  for (const section of Array.from(dialog.children)) {
    if (section !== cranes) drawContent(section);
  }
  return print;
}
