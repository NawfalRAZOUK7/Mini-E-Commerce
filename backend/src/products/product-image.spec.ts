import { detectImageType } from './product-image';

describe('detectImageType (#82)', () => {
  it('recognises JPEG, PNG and WebP from their first bytes', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe(
      'jpg',
    );
    expect(
      detectImageType(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
      ),
    ).toBe('png');
    expect(
      detectImageType(Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ', 'latin1')),
    ).toBe('webp');
  });

  it('refuses anything else, whatever its name', () => {
    expect(detectImageType(Buffer.from('<svg onload="alert(1)">'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});
