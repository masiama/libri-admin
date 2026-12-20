type Barcode = { type: string; value: string };

export const splitIsbns = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((part) => part.replace(/[\s-]/g, ""))
      .filter(Boolean),
  ),
];

export const tidyBarcodes = (isbn: string, barcodes: Barcode[]) => {
  const seen = new Set(isbn ? [isbn] : []);
  return barcodes.flatMap((row) => {
    if (row.type !== "isbn") return [row];
    const values = splitIsbns(row.value);
    if (!values.length) return [row];
    return values.flatMap((value) => {
      if (seen.has(value)) return [];
      seen.add(value);
      return [{ ...row, value }];
    });
  });
};
