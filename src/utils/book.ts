import { getGetImageUrl } from "@/generated/api/endpoints";
import type { GetImageSide } from "@/generated/api/models";

import { tidyBarcodes } from "./isbn";
import type { Book } from "./types";

export const getBookImageUrl = (book: Book, side: GetImageSide) =>
  getGetImageUrl(book.isbn, { side });

export const cloneBook = (book: Book): Book => ({
  ...book,
  authors: [...book.authors],
  barcodes: tidyBarcodes(book.isbn, book.barcodes),
});

export const createEmptyBook = (): Book => ({
  isbn: "",
  title: "",
  authors: [],
  url: "",
  sourceName: "",
  barcodes: [],
  verified: null,
  series: null,
  seriesIndex: null,
});
