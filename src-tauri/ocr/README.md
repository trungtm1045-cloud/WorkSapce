# Offline OCR assets

The x64 Windows PowerToy helper uses the native Tesseract C API and two LSTM models. Each .gz file contains a single original file compressed with gzip. The application embeds the assets and extracts them to a new temporary directory when Text Extractor is enabled. No OCR server is involved.

- Native DLLs from the x64 directory of [Tesseract 5.2.0 on NuGet](https://www.nuget.org/packages/Tesseract/5.2.0). Package SHA-256 `202D82FC7C7D8384DF7DA57206D5E1F456CCDABD648C46E67CDFAA3A911D4795`.
- [Tesseract](https://github.com/tesseract-ocr/tesseract) and [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) use the Apache 2.0 license in LICENSE. See leptonica-license.txt for Leptonica.

| Original file | SHA-256 before gzip |
| --- | --- |
| leptonica-1.82.0.dll | DFCB3E6ED0B16BC55BFDBCF53543CFE42A354B87C3E35BD3A95EEBF005D73E76 |
| tesseract50.dll | DE4D04EC75095374D98F5DD7A60D14D7E2E0F76589DB693ECCF7AE658BE8CB2B |
| vie.traineddata | 79DF64CAF7BCFB2A27DF5042ECB6121E196EADA34DA774956995747636D5BFA1 |
| eng.traineddata | 7D4322BD2A7749724879683FC3912CB542F19906C83BCC1A52132556427170B2 |
