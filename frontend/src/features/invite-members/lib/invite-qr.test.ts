import QRCode from 'qrcode';
import { buildQrMatrix } from './invite-qr';

describe('QR приглашения', () => {
  it('строит квадратную матрицу, совпадающую с эталоном библиотеки', () => {
    const link = 'https://hohoho.example/join/K7MQX4';
    const qr = buildQrMatrix(link);
    const reference = QRCode.create(link, { errorCorrectionLevel: 'M' }).modules;
    const dark = reference.data.reduce((sum, cell) => sum + (cell ? 1 : 0), 0);
    expect(qr.size).toBe(reference.size);
    expect(qr.path.match(/M/g)).toHaveLength(dark);
  });

  it('даёт разные коды для разных приглашений', () => {
    expect(buildQrMatrix('https://x/join/AAAAAA').path).not.toBe(buildQrMatrix('https://x/join/BBBBBB').path);
  });
});
