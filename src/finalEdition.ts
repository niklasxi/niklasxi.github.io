export function printFinalEdition(canvas: HTMLCanvasElement,
  frame: HTMLCanvasElement, completedAt: Date) {
  const ink = "#181714";
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const utc = completedAt.toISOString().slice(11, 19) + " UTC";
  const paper = ctx.createRadialGradient(570, 425, 0, 570, 425, 1080);
  paper.addColorStop(0, "#f1eee5");
  paper.addColorStop(0.74, "#ebe8de");
  paper.addColorStop(1, "#e4e0d4");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ink;

  function rule(y: number, weight = 1) {
    ctx.fillRect(47, y, width - 94, weight);
  }

  function text(value: string, x: number, y: number, font: string, align: CanvasTextAlign = "left") {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function paragraph(value: string, x: number, y: number, maxWidth: number) {
    ctx.font = "23px Georgia";
    ctx.textAlign = "left";
    let line = "";
    for (const word of value.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        ctx.fillText(line, x, y);
        y += 30;
        line = word;
      } else {
        line = next;
      }
    }
    ctx.fillText(line, x, y);
    return y + 43;
  }

  text("A PAPER OCEAN", 47, 88, "bold 17px Georgia");
  text("The Daily Chronicle", width / 2, 99, "bold 61px Georgia", "center");
  text("NIKLASXI", width - 47, 88, "bold 17px Georgia", "right");
  rule(111, 2);
  rule(116);
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" })
    .format(completedAt).toUpperCase();
  text(date, 47, 145, "17px Georgia");
  text("PERSONAL ARCHIVE", width - 47, 145, "bold 17px Georgia", "right");
  rule(161);

  text("STILL BUILDING", width / 2, 286, "bold 118px 'Times New Roman'", "center");
  text("From my first line of C++ to the things I make today.", width / 2, 348,
    "italic 37px Georgia", "center");
  rule(374);
  text("BY NIKLAS", 47, 411, "bold 21px Georgia");
  text("PHOTOGRAPHED AT  ·  " + utc, width - 47, 411, "bold 19px Georgia", "right");
  rule(430, 2);
  // Preserve the final camera's aspect ratio so the printed photograph can
  // occupy the entire viewport at the start of the reveal, even in portrait.
  const photoAspect = frame.width / frame.height;
  const photoWidth = Math.min(820, 397 * photoAspect);
  const photoHeight = photoWidth / photoAspect;
  const leadWidth = Math.max(510, photoWidth + 18);
  const cover = {
    x: 47 + (leadWidth - photoWidth) / 2,
    y: 465 + (397 - photoHeight) / 2,
    width: photoWidth,
    height: photoHeight,
  };
  ctx.drawImage(frame, cover.x, cover.y, cover.width, cover.height);
  const photoX = Math.floor(cover.x), photoY = Math.floor(cover.y);
  const photo = ctx.getImageData(photoX, photoY,
    Math.ceil(cover.x + cover.width) - photoX, Math.ceil(cover.y + cover.height) - photoY);
  for (let i = 0; i < photo.data.length; i += 4) {
    const gray = 0.2126 * photo.data[i] + 0.7152 * photo.data[i + 1] + 0.0722 * photo.data[i + 2];
    photo.data[i] = photo.data[i + 1] = photo.data[i + 2] = gray;
  }
  ctx.putImageData(photo, photoX, photoY);
  text("The last light, held by the ocean.", cover.x + cover.width / 2,
    cover.y + cover.height + 24, "italic 17px Georgia", "center");

  const columnX = 47 + leadWidth + 37;
  const columnWidth = width - columnX - 47;
  ctx.fillRect(columnX - 19, 465, 1, 397);
  let y = paragraph("My dad helped me put my first C++ program on GitHub. Scratch made it easier to experiment. A Minecraft server taught me to build for other people.", columnX, 495, columnWidth);
  text("CURRENT WORK", columnX, y, "bold 20px Georgia");
  y = paragraph("I maintain Air-Client at AeroAlpine. My Fly Mod passed 3,500 downloads, and Packet Flow makes network traffic visible on macOS.", columnX, y + 38, columnWidth);
  paragraph("Today I study computer science at LMU.", columnX, y, columnWidth);

  rule(892, 2);
  text("There’s more to build.", width / 2, 975, "italic 46px Georgia", "center");
  rule(1011);
  return { utc, cover };
}
