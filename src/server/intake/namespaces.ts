// An .xlsx file is a zip of XML files. Some generators, including the one behind the brief's sample file,
// write every element with a prefix (<x:workbook>). That is valid, but ExcelJS only reads the unprefixed form.
import JSZip from 'jszip';

const MAIN_NAMESPACE = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PREFIX_DECLARATION = new RegExp(`xmlns:(\\w+)=(["'])${MAIN_NAMESPACE}\\2`);

/** Returns the same workbook with the spreadsheet prefix removed, or the input itself if there is none. */
export async function withoutNamespacePrefix(data: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(data);
  let changed = false;
  for (const file of zip.file(/\.xml$/)) {
    const xml = await file.async('string');
    const declaration = PREFIX_DECLARATION.exec(xml);
    // A file that also has the unprefixed form is one ExcelJS already reads.
    if (!declaration || xml.includes(`xmlns="${MAIN_NAMESPACE}"`)) continue;
    const prefix = declaration[1]!;
    zip.file(
      file.name,
      xml.replace(new RegExp(`(</?)${prefix}:`, 'g'), '$1').replace(declaration[0], `xmlns="${MAIN_NAMESPACE}"`),
    );
    changed = true;
  }
  return changed ? zip.generateAsync({ type: 'nodebuffer' }) : data;
}
