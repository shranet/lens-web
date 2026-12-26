/** Özgariş bölaklarining birinçi qatorlari (ekrandagi balandligi böyiça). */
export function changeTops(root: ParentNode): number[] {
  const tops: number[] = [];
  root.querySelector('diffs-container')?.shadowRoot?.querySelectorAll('[data-line][data-line-type^="change"]').forEach((el) => {
    if (!el.previousElementSibling?.matches('[data-line-type^="change"], [data-content-buffer]')) tops.push(Math.round(el.getBoundingClientRect().top));
  });
  return Array.from(new Set(tops)).sort((a, b) => a - b);
}

// Ustun kengligi (belgi): eng uzun qatorga qarab, IDE dagi 120-ustun çiziğigaça — undan uzuni öraladi.
const MIN_COLUMNS = 80;
const MAX_COLUMNS = 120;
const TAB = '    ';

export const columnsFor = (text: string) =>
  text.split('\n').reduce((max, line) => Math.min(MAX_COLUMNS, Math.max(max, line.replace(/\t/g, TAB).length + 1)), MIN_COLUMNS);
