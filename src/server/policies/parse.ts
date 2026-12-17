export interface ParsedPolicy {
  id: string;
  version: number;
  title: string;
  status: 'active' | 'archived';
  roles: string[];
  validFrom: string;
  validTo: string | null;
  /** Only on the document that defines the processing rule. */
  threshold: { currency: string; amount: string } | null;
  sections: { number: number; heading: string; body: string }[];
}

/** Reads one procedure: "key: value" lines between --- marks, then sections titled "## 1. ...". */
export function parsePolicy(markdown: string): ParsedPolicy {
  const file = /^---\n(.*?)\n---\n(.*)$/s.exec(markdown.replace(/\r\n/g, '\n'));
  if (!file) throw new Error('Policy header is missing');
  const header = new Map(
    file[1]!.split('\n').map((line): [string, string] => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  );
  const field = (name: string, pattern: RegExp): string => {
    const value = header.get(name);
    if (!value || !pattern.test(value)) throw new Error(`Policy header field "${name}" is missing or invalid`);
    return value;
  };
  const day = /^\d{4}-\d{2}-\d{2}$/;

  const sections = file[2]!
    .split(/^## /m)
    .slice(1)
    .map((part, index) => {
      const section = /^(\d+)\. (.+)\n([\s\S]+)$/.exec(part);
      if (!section || Number(section[1]) !== index + 1) {
        throw new Error(`Section ${index + 1} must be titled "## ${index + 1}. ..."`);
      }
      return { number: index + 1, heading: section[2]!.trim(), body: section[3]!.trim() };
    });
  if (sections.length === 0) throw new Error('Policy has no sections');

  return {
    id: field('id', /^[A-Z-]+$/),
    version: Number(field('version', /^\d+$/)),
    title: field('title', /./),
    status: field('status', /^(active|archived)$/) as ParsedPolicy['status'],
    roles: field('roles', /./).split(',').map((role) => role.trim()),
    validFrom: field('valid_from', day),
    validTo: header.get('valid_to') ? field('valid_to', day) : null,
    threshold: header.has('threshold_amount')
      ? { currency: field('threshold_currency', /^[A-Z]{3}$/), amount: field('threshold_amount', /^\d+(\.\d{1,2})?$/) }
      : null,
    sections,
  };
}
