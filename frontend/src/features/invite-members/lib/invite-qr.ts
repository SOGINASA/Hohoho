import QRCode from 'qrcode';

/** Отступ вокруг кода в модулях: сканеру нужна светлая «тихая зона» */
export const QR_MARGIN = 2;

export interface QrMatrix {
  size: number;
  /** SVG path всех тёмных модулей, координаты в модулях без отступа */
  path: string;
}

/** Строит матрицу QR для ссылки. Уровень M держит до 15% повреждений — хватит для экрана и печати. */
export function buildQrMatrix(text: string): QrMatrix {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const { size, data } = modules;
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { size, path };
}

/** PNG для скачивания и печати: тёмный код на белом, независимо от темы */
export function renderQrPng(text: string, width = 1024): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 4,
    width,
    color: { dark: '#2a2320', light: '#ffffff' },
  });
}
