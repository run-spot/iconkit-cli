export interface IcoImage {
  size: number;
  png: Buffer;
}

export function buildIco(images: IcoImage[]): Buffer {
  if (images.length === 0) {
    throw new Error("ICO requires at least one image");
  }

  const headerSize = 6;
  const entrySize = 16;
  const dirSize = headerSize + entrySize * images.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(images.length, 4);

  const entries: Buffer[] = [];
  let offset = dirSize;

  for (const img of images) {
    const entry = Buffer.alloc(entrySize);
    const dim = img.size >= 256 ? 0 : img.size;
    entry.writeUInt8(dim, 0);              // width
    entry.writeUInt8(dim, 1);              // height
    entry.writeUInt8(0, 2);                // color palette
    entry.writeUInt8(0, 3);                // reserved
    entry.writeUInt16LE(1, 4);             // color planes
    entry.writeUInt16LE(32, 6);            // bits per pixel
    entry.writeUInt32LE(img.png.length, 8); // bytes in resource
    entry.writeUInt32LE(offset, 12);       // image offset
    entries.push(entry);
    offset += img.png.length;
  }

  return Buffer.concat([header, ...entries, ...images.map((img) => img.png)]);
}
