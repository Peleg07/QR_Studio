import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { allowedTypes, cleanFilename, isAllowedMime, validateUploadedBytes } from '../src/lib/supabase/file-validation';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

function officeArchive(names: string[], localEntryCount = names.length): Uint8Array {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [index, name] of names.entries()) {
    const encoded = Buffer.from(name);
    const local = Buffer.alloc(30 + encoded.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(encoded.length, 26);
    encoded.copy(local, 30);
    const entry = Buffer.alloc(46 + encoded.length);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(encoded.length, 28);
    entry.writeUInt32LE(offset, 42);
    encoded.copy(entry, 46);
    central.push(entry);
    if (index < localEntryCount) { locals.push(local); offset += local.length; }
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(names.length, 8);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

describe('upload file validation', () => {
  it('allowlists only supported image and document MIME types', () => {
    expect(Object.keys(allowedTypes)).toHaveLength(7);
    for (const type of Object.keys(allowedTypes)) expect(isAllowedMime(type)).toBe(true);
    for (const type of ['text/html', 'image/svg+xml', 'application/javascript', 'application/octet-stream']) expect(isAllowedMime(type)).toBe(false);
  });

  it('sanitizes path separators and control characters in file names', () => {
    expect(cleanFilename('foo/bar\\baz\u0000.pdf')).toBe('foo_bar_baz_.pdf');
    expect(() => cleanFilename('..')).toThrow();
  });

  it('accepts real image and PDF fixtures', () => {
    expect(() => validateUploadedBytes(fixture('tiny.jpg'), 'image/jpeg')).not.toThrow();
    expect(() => validateUploadedBytes(fixture('tiny.png'), 'image/png')).not.toThrow();
    expect(() => validateUploadedBytes(fixture('tiny.webp'), 'image/webp')).not.toThrow();
    expect(() => validateUploadedBytes(fixture('tiny.pdf'), 'application/pdf')).not.toThrow();
  });

  it('rejects empty, oversized, and mismatched signatures', () => {
    expect(() => validateUploadedBytes(new Uint8Array(), 'image/png')).toThrow();
    expect(() => validateUploadedBytes(new Uint8Array(10*1024*1024+1), 'image/png')).toThrow();
    expect(() => validateUploadedBytes(Buffer.from('<svg/>'), 'image/png')).toThrow();
    expect(() => validateUploadedBytes(Buffer.from('%PDF-1.7'), 'application/pdf')).toThrow();
  });

  it('rejects truncated files that only imitate image or PDF signatures', () => {
    expect(() => validateUploadedBytes(Uint8Array.from([0xff,0xd8,0xff,0x00,0xff,0xd9]), 'image/jpeg')).toThrow();
    expect(() => validateUploadedBytes(Uint8Array.from([137,80,78,71,13,10,26,10]), 'image/png')).toThrow();
    expect(() => validateUploadedBytes(Buffer.from('RIFF0000WEBP'), 'image/webp')).toThrow();
    expect(() => validateUploadedBytes(Buffer.from('%PDF-1.7\n%%EOF'), 'application/pdf')).toThrow();
  });

  it.each([[DOCX,'docx'],[XLSX,'xlsx'],[PPTX,'pptx']] as const)('accepts a real Office archive for %s', (mime, extension) => {
    expect(() => validateUploadedBytes(fixture(`tiny.${extension}`), mime)).not.toThrow();
  });

  it('rejects missing Office content types and mismatched main parts', () => {
    expect(() => validateUploadedBytes(officeArchive(['word/document.xml','other.xml']), DOCX)).toThrow();
    expect(() => validateUploadedBytes(officeArchive(['[Content_Types].xml','xl/workbook.xml']), DOCX)).toThrow();
  });

  it.each(['../evil.xml','/root.xml','word\\evil.xml','word/vbaProject.bin','word/activeX/control.xml','word/oleObjects/obj.bin'])('rejects unsafe Office entry %s', name => {
    expect(() => validateUploadedBytes(officeArchive(['[Content_Types].xml','word/document.xml',name]), DOCX)).toThrow();
  });

  it('rejects central-directory entries with no corresponding local files', () => {
    expect(() => validateUploadedBytes(officeArchive(['[Content_Types].xml','word/document.xml'], 1), DOCX)).toThrow();
  });
});
