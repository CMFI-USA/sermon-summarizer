/**
 * Generate a 1080x1080 sermon quote image using HTML5 Canvas.
 * Call from a client component — requires browser APIs.
 */
export function generateQuoteImage(
  quote: string,
  sermonTitle: string,
): string {
  const SIZE = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, SIZE);
  grad.addColorStop(0, "#1a1a2e");
  grad.addColorStop(1, "#16213e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const GOLD = "#c9a84c";
  const WHITE = "#ffffff";
  const PADDING = 80;
  const MAX_WIDTH = SIZE - PADDING * 2;

  // Cross icon (simple)
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SIZE / 2, 60);
  ctx.lineTo(SIZE / 2, 130);
  ctx.moveTo(SIZE / 2 - 30, 90);
  ctx.lineTo(SIZE / 2 + 30, 90);
  ctx.stroke();

  // Decorative open quote mark
  ctx.fillStyle = GOLD;
  ctx.font = "bold 120px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("\u201C", PADDING - 20, 230);

  // Word-wrap quote text
  ctx.fillStyle = WHITE;
  ctx.font = "italic 36px Georgia, serif";
  ctx.textAlign = "center";
  const lines = wrapText(ctx, quote, MAX_WIDTH);
  const lineHeight = 50;
  const startY = 280;
  lines.forEach((line, i) => {
    ctx.fillText(line, SIZE / 2, startY + i * lineHeight);
  });

  // Closing quote mark
  ctx.fillStyle = GOLD;
  ctx.font = "bold 120px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText("\u201D", SIZE - PADDING + 20, startY + lines.length * lineHeight + 30);

  // Divider line
  const dividerY = startY + lines.length * lineHeight + 70;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SIZE / 2 - 100, dividerY);
  ctx.lineTo(SIZE / 2 + 100, dividerY);
  ctx.stroke();

  // Sermon title
  ctx.fillStyle = GOLD;
  ctx.font = "bold 28px Georgia, serif";
  ctx.textAlign = "center";
  const titleLines = wrapText(ctx, sermonTitle, MAX_WIDTH);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, SIZE / 2, dividerY + 50 + i * 38);
  });

  // Footer
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "18px sans-serif";
  ctx.fillText("Sermon Summarizer", SIZE / 2, SIZE - 40);

  return canvas.toDataURL("image/png");
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}
